/**
 * Les regles de dependance entre couches, VERIFIEES.
 *
 * C'est l'equivalent AdonisJS du `deptrac.yaml` de la version Symfony et du
 * plugin pest-arch de la version Laravel : `npm run test:arch` echoue si une
 * couche importe une couche qu'elle n'a pas le droit de connaitre.
 *
 * Sans ce fichier, la purete du domaine serait une intention ecrite en
 * commentaire, qu'un `import` distrait suffirait a perdre - typiquement le jour
 * ou quelqu'un ajoute un `@inject()` dans un handler parce que "c'est plus
 * pratique". Ici, la regle est executable.
 *
 * Les quatre regles, de la plus stricte a la plus permissive :
 *
 *   domain         ne depend de RIEN - ni des autres couches, ni d'un paquet
 *                  tiers, ni meme d'AdonisJS. Seul `node:crypto` est tolere,
 *                  pour la generation d'UUID (bibliotheque standard).
 *   application     ne connait que le domaine. Aucun framework.
 *   infrastructure  peut utiliser domaine, application et framework.
 *   ui              peut utiliser tout ce qui precede : un adapter entrant a
 *                   le droit de connaitre l'infrastructure (l'authentification
 *                   en est).
 */
module.exports = {
  forbidden: [
    {
      name: 'domaine-pur',
      comment:
        "Le domaine ne doit dependre d'aucune autre couche : ni application, ni infrastructure, ni UI, ni providers.",
      severity: 'error',
      from: { path: '^app/domain' },
      to: { path: '^(app/(application|infrastructure|ui|models|middleware|exceptions)|providers|config|start|commands|database)' },
    },
    {
      name: 'domaine-sans-framework',
      comment:
        "Le domaine ne doit dependre d'aucun paquet tiers. `node:crypto` (bibliotheque standard) est la seule exception, pour les UUID.",
      severity: 'error',
      from: { path: '^app/domain' },
      to: {
        dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'npm-no-pkg', 'core'],
        // Le resolveur rend "crypto" pour un import ecrit "node:crypto".
        pathNot: '^(node:)?crypto$',
      },
    },
    {
      name: 'application-ne-connait-que-le-domaine',
      comment:
        "La couche application n'orchestre que le domaine : ni infrastructure, ni UI, ni framework.",
      severity: 'error',
      from: { path: '^app/application' },
      to: {
        path: '^(app/(infrastructure|ui|models|middleware|exceptions)|providers|config|start|commands|database)',
      },
    },
    {
      name: 'application-sans-framework',
      comment:
        'Aucun paquet tiers dans les use cases : pas de decorateur @inject, pas de Lucid, pas de HttpContext.',
      severity: 'error',
      from: { path: '^app/application' },
      to: {
        dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer', 'npm-no-pkg', 'core'],
      },
    },
    {
      name: 'infrastructure-ne-remonte-pas-vers-l-ui',
      comment:
        "Un adapter sortant n'a aucune raison de connaitre les controleurs : la dependance va dans l'autre sens.",
      severity: 'error',
      from: { path: '^app/infrastructure' },
      to: { path: '^app/ui' },
    },
    {
      name: 'pas-de-cycle',
      comment:
        "Un cycle entre modules signale une frontiere mal placee. Les imports de TYPE sont exclus : ils disparaissent a la compilation, et une exception qui type son contexte (`InvalidTimeSlotException` porte un TimeSlot) formerait sinon un faux cycle avec la valeur qu'elle decrit.",
      severity: 'error',
      from: {},
      to: { circular: true, dependencyTypesNot: ['type-only'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // `exclude` RETIRE les modules du graphe ; `doNotFollow` se contente de ne
    // pas les traverser. node_modules releve du second : exclu, aucun paquet
    // tiers n'apparait plus, et les regles "sans-framework" ne peuvent plus
    // rien attraper. Verifie : en l'excluant, un `@inject()` ajoute dans un use
    // case passe inapercu.
    exclude: { path: '(^build|^frontend|^tests)' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.js', '.ts'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
}
