<div align="center">

# POC — Architecture hexagonale avec AdonisJS

*Le même domaine métier, en TypeScript, avec une règle de dépendance qui échoue au lieu de se commenter*

![AdonisJS](https://img.shields.io/badge/AdonisJS-6-5a45ff?style=flat-square&logo=adonisjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?style=flat-square&logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react&logoColor=black)
![dependency-cruiser](https://img.shields.io/badge/dependency--cruiser-règles%20vérifiées-6f42c1?style=flat-square)

[Pourquoi ce POC](#pourquoi-ce-poc) • [Stack](#stack) • [Lancer la démo](#lancer-la-démo) • [Tests](#tests) • [Organisation](#organisation) • [Choix propres à TypeScript](#choix-propres-à-typescript)

</div>

Même projet que [la version Symfony](https://github.com/xPiston/poc-hexa-symfony),
[la version Quarkus](https://github.com/xPiston/poc-hexa-quarkus) et
[la version Go](https://github.com/xPiston/poc-hexa-go) (elles-mêmes portées depuis une
[version Laravel](https://github.com/xPiston/poc-hexa-laravel)), cette fois en TypeScript sur
AdonisJS. L'intérêt de l'exercice : le domaine et les use cases (`app/domain` et `app/application`)
portent exactement les mêmes règles métier que les quatre autres versions — machine à états,
disponibilité, liste d'attente, pénalité d'annulation — traduites en TypeScript idiomatique, sans
qu'aucune ligne n'emprunte au framework. Seuls les adapters changent : Lucid à la place de
Doctrine / Hibernate / `database/sql`, des contrôleurs AdonisJS et des commandes Ace côté adapters
entrants, et une composition root qui est un *service provider* — le conteneur IoC d'Adonis sert les
adapters, jamais le cœur.

## Pourquoi ce POC

**Le métier ne sait ni quel langage ni quel framework l'entoure.** C'est le but de l'architecture
hexagonale, et le faire tourner à l'identique sous cinq piles techniques (Laravel, Symfony, Quarkus,
Go, AdonisJS) le montre bien. `app/domain` ne dépend de rien, pas même d'AdonisJS ; seul
`node:crypto` est toléré, pour les UUID.

**La règle de dépendance est exécutable.** `npm run test:arch` échoue si une couche importe une
couche qu'elle n'a pas le droit de connaître — l'équivalent du `deptrac.yaml` de la version Symfony
et du plugin pest-arch de la version Laravel. Sans ce fichier, la pureté du cœur serait une
intention écrite en commentaire, qu'un `import` distrait suffirait à perdre.

**Le conteneur IoC sert les adapters, pas le cœur.** `providers/domain_provider.ts` est le seul
fichier qui sait quelle implémentation se cache derrière quel port, et les handlers applicatifs sont
instanciés à la main, par de simples `new` : pas de décorateur dans la couche application.

> [!TIP]
> Le test qui résume le POC : les suites domaine et application tournent en quelques dizaines de
> millisecondes, sans base et sans serveur. C'est le bénéfice le plus concret de l'architecture, et
> il se mesure à chaque exécution.

## Stack

| Composant | Version / choix |
| --- | --- |
| Langage | TypeScript 5.8 |
| Framework | [AdonisJS](https://adonisjs.com) 6 |
| Base | PostgreSQL via [Lucid](https://lucid.adonisjs.com) |
| Validation | [VineJS](https://vinejs.dev) |
| Auth / mail | `@adonisjs/auth` (jetons d'accès), `@adonisjs/mail` |
| Console | Ace |
| Front | React 18 + Vite + Tailwind (même frontend que les autres versions) |
| Tests | [Japa](https://japa.dev) |
| Architecture | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) |
| Déploiement | Docker Compose |

## Lancer la démo

```bash
docker compose up --build
```

| Service | URL |
| --- | --- |
| API | http://localhost:8092 |
| Front | http://localhost:5177 |
| Mails (Mailpit) | http://localhost:8029 |

Comptes de démo (mot de passe `password`) : `alice@booking.test`, `bob@booking.test`,
`carol@booking.test`.

Pas d'`entrypoint.sh` : les migrations et le seed de démonstration tournent au démarrage (voir
`DomainProvider.ready()` et `app/infrastructure/bootstrap/database_bootstrapper.ts`), pilotés par
`BOOKING_BOOTSTRAP_DB`. Le conteneur `scheduler` réutilise la même image avec
`node ace booking:expire-pending --every=5m` : la répétition est gérée par la commande elle-même,
pas par un `while true; do ...; sleep` externe.

> [!TIP]
> Les ports sont décalés par rapport aux versions Laravel/Symfony/Quarkus/Go pour pouvoir lancer
> plusieurs implémentations en même temps. Ils se règlent dans `docker-compose.yml`.

### Ce qu'il faut regarder dans la démo

1. Connectez-vous avec Alice et ouvrez le planning de la **Salle Everest** : demain, de 11 h à 12 h,
   est occupé.
2. Cliquez dessus. La ressource est complète, donc l'application propose la **liste d'attente** au
   lieu d'afficher une erreur.
3. Bob est déjà en liste d'attente sur ce créneau (c'est le jeu de données de démonstration).
4. Annulez la réservation d'Alice de 11 h : elle est à moins de 24 h, donc **annulée avec pénalité**,
   et Bob est **promu et notifié** dans la même opération. Le mail est visible dans Mailpit.

## Développement local

```bash
cp .env.example .env && node ace generate:key
npm install
npm run dev
```

Nécessite un PostgreSQL accessible (par défaut `localhost:5437`, soit le service `db` du
docker-compose : `docker compose up -d db`).

## Tests

```bash
npm test          # les quatre suites
npm run test:arch # les règles de dépendance entre couches
```

Quatre niveaux, qui ne demandent pas la même chose :

| Suite | Où | Ce qu'il touche |
| --- | --- | --- |
| Domaine | `tests/domain` | Rien : aucune base, aucun serveur, aucun framework. |
| Use cases | `tests/application` | Des adapters en mémoire, toujours sans base. |
| Intégration | `tests/integration` | Le repository Lucid sur une vraie base PostgreSQL. |
| Fonctionnel | `tests/functional` | Le contrat REST de bout en bout (vrai serveur HTTP, vrais jetons). |

Les deux premières tournent en quelques dizaines de millisecondes, et c'est le bénéfice le plus
concret de l'architecture : il se mesure à chaque exécution.

`npm run test:arch` échoue si une couche importe une couche qu'elle n'a pas le droit de connaître —
le domaine ne dépend de rien (pas même d'AdonisJS ; seul `node:crypto` est toléré, pour les UUID),
l'application ne connaît que le domaine, et aucun paquet tiers n'entre dans l'un ou l'autre.

Autres vérifications utiles :

```bash
npm run typecheck
npm run lint
```

## Organisation

```text
app/
  domain/booking/      metier pur (repris des versions Laravel/Symfony/Quarkus/Go)
    entity/            Booking (racine d agregat), Resource
    value_object/      TimeSlot, BookingStatus, BookingConstraints, CancellationPolicy, identifiants
    service/           services de domaine : disponibilite, promotion de liste d attente
    port/in/           ports entrants : un par use case, + commandes et resultats
    port/out/          ports sortants : repositories, horloge, notification
  application/booking/ use cases (repris des versions Laravel/Symfony/Quarkus/Go)
  infrastructure/      adapters sortants (Lucid, mail, horloge) + bootstrap
  ui/http/             adapters entrants HTTP : controleurs, presentation, validation
commands/              adapters entrants CLI (Ace)
providers/             composition root
database/              migrations et donnees de demonstration
frontend/              la MEME SPA React que les autres versions
```

Le seul fichier qui relie les ports à leurs implémentations est `providers/domain_provider.ts` —
l'équivalent du `config/services.yaml` côté Symfony, de `CompositionRoot.java` côté Quarkus et de
`config/container.go` côté Go.

Deux adapters entrants exposent les mêmes use cases : l'API HTTP (`app/ui/http`) et les commandes
Ace (`commands/`), servies par la même image Docker — `node bin/server.js` démarre l'API,
`node ace booking:expire-pending` exécute la commande puis rend la main (sauf `--every`, qui boucle),
exactement comme le même exécutable PHP sert `php-fpm` et le scheduler côté Symfony.

## Choix propres à TypeScript

Trois endroits où la traduction du même modèle a demandé une décision, documentée dans le code :

- **Les ports sont des classes abstraites, pas des `interface`.** Une interface TypeScript disparaît
  à la compilation : il ne reste rien à passer au conteneur IoC comme clé de binding. Une classe
  abstraite sans implémentation est le même contrat au niveau des types, mais elle existe encore à
  l'exécution, ce qui permet `container.bind(BookingRepository, …)` et l'injection par constructeur.
- **Les identifiants portent un marqueur nominal.** TypeScript type de façon *structurelle* : sans
  un champ privé qui les distingue, `BookingId` et `ResourceId` seraient interchangeables et la
  type-safety annoncée serait une illusion.
- **Les handlers applicatifs sont instanciés à la main**, par de simples `new`, dans la composition
  root. Pas de décorateur `@inject` dans la couche application : ce serait une dépendance au
  framework, et `npm run test:arch` la refuse.

### Deux pièges, et pourquoi ils comptent

Rencontrés en construisant la règle d'architecture elle-même, tous deux corrigés et commentés sur
place (`.dependency-cruiser.cjs`, `tsconfig.json`) : dependency-cruiser ne résout pas les imports par
sous-chemin de Node (`#domain/…`) sans un `paths` équivalent dans le `tsconfig`, et mettre
`node_modules` dans `exclude` plutôt que dans `doNotFollow` retire les paquets tiers du graphe.

Dans les deux cas l'outil annonçait fièrement « zéro violation » — sur une architecture qu'il n'avait
pas lue. Les deux règles sont donc vérifiées par mutation : ajouter un `@inject()` dans un use case,
ou un import de l'infrastructure dans le domaine, les fait bien échouer.

> [!IMPORTANT]
> `package.json` épingle `jsonschema` en `1.4.1` via `overrides`. La version 1.5.0 casse la
> validation des métadonnées de commandes d'Ace (« Invalid URL »), ce qui rend inutilisable toute
> commande Ace propre au projet — donc l'adapter entrant CLI, qui est au cœur de ce POC.

## Les autres versions

Le même projet, porté sur d'autres piles techniques. Le domaine et les use cases sont les mêmes
partout ; seuls les adapters changent.

| Version | Dépôt |
| --- | --- |
| Laravel | [poc-hexa-laravel](https://github.com/xPiston/poc-hexa-laravel) |
| Symfony | [poc-hexa-symfony](https://github.com/xPiston/poc-hexa-symfony) |
| Quarkus | [poc-hexa-quarkus](https://github.com/xPiston/poc-hexa-quarkus) |
| Go | [poc-hexa-go](https://github.com/xPiston/poc-hexa-go) |
| Laravel for Rust | [poc-hexa-laravel-rust](https://github.com/xPiston/poc-hexa-laravel-rust) |
