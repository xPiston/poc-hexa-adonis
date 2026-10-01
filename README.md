# POC — Architecture hexagonale avec AdonisJS

Même projet que [la version Symfony](../poc-hexa-symfony), [la version Quarkus](../poc-hexa-quarkus) et
[la version Go](../poc-hexa-go) (elles-mêmes portées depuis une
[version Laravel](https://github.com/xPiston/poc-hexa-laravel)), cette fois en TypeScript sur
AdonisJS. L'intérêt de l'exercice : le domaine et les use cases (`app/domain` et `app/application`)
portent exactement les mêmes règles métier que les quatre autres versions — machine à états,
disponibilité, liste d'attente, pénalité d'annulation — traduites en TypeScript idiomatique, sans
qu'aucune ligne n'emprunte au framework. Seuls les adapters changent : Lucid à la place de
Doctrine / Hibernate / `database/sql`, des contrôleurs AdonisJS et des commandes Ace côté adapters
entrants, et une composition root qui est un *service provider* — le conteneur IoC d'Adonis sert les
adapters, jamais le cœur.

Autrement dit, le métier ne sait pas quel langage ni quel framework l'entoure : c'est le but de
l'architecture hexagonale, et le faire tourner à l'identique sous cinq piles techniques (Laravel,
Symfony, Quarkus, Go, AdonisJS) le montre bien.

## Stack

AdonisJS 6, TypeScript 5.8, [Lucid](https://lucid.adonisjs.com) + PostgreSQL,
[VineJS](https://vinejs.dev) pour la validation des requêtes, `@adonisjs/auth` (jetons d'accès),
`@adonisjs/mail`, Ace pour la CLI, React + Vite + Tailwind (même frontend que les autres versions),
[Japa](https://japa.dev) pour les tests, [dependency-cruiser](https://github.com/sverweij/dependency-cruiser)
pour les règles d'architecture, Docker.

## Lancer

```bash
docker compose up --build
```

- API : http://localhost:8092
- Front : http://localhost:5177
- Mails (Mailpit) : http://localhost:8029

Comptes de démo (mot de passe `password`) : `alice@booking.test`, `bob@booking.test`,
`carol@booking.test`.

Les ports sont décalés par rapport aux versions Laravel/Symfony/Quarkus/Go pour pouvoir lancer
plusieurs implémentations en même temps. Ils se règlent dans `docker-compose.yml`.

Pas d'`entrypoint.sh` : les migrations et le seed de démonstration tournent au démarrage (voir
`DomainProvider.ready()` et `app/infrastructure/bootstrap/database_bootstrapper.ts`), pilotés par
`BOOKING_BOOTSTRAP_DB`. Le conteneur `scheduler` réutilise la même image avec
`node ace booking:expire-pending --every=5m` : la répétition est gérée par la commande elle-même,
pas par un `while true; do ...; sleep` externe.

## Développement local (sans Docker)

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

- `tests/domain` — le domaine pur : aucune base, aucun serveur, aucun framework ;
- `tests/application` — les use cases sur adapters en mémoire, toujours sans base ;
- `tests/integration` — le repository Lucid sur une vraie base PostgreSQL ;
- `tests/functional` — le contrat de l'API REST de bout en bout (vrai serveur HTTP, vrais jetons).

Les deux premières tournent en quelques dizaines de millisecondes, et c'est le bénéfice le plus
concret de l'architecture : il se mesure à chaque exécution.

`npm run test:arch` est l'équivalent du `deptrac.yaml` de la version Symfony et du plugin pest-arch
de la version Laravel. Il **échoue** si une couche importe une couche qu'elle n'a pas le droit de
connaître — le domaine ne dépend de rien (pas même d'AdonisJS ; seul `node:crypto` est toléré, pour
les UUID), l'application ne connaît que le domaine, et aucun paquet tiers n'entre dans l'un ou
l'autre. Sans ce fichier, la pureté du cœur serait une intention écrite en commentaire, qu'un
`import` distrait suffirait à perdre.

## Organisation

```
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

Deux pièges rencontrés en construisant la règle d'architecture elle-même, tous deux corrigés et
commentés sur place (`.dependency-cruiser.cjs`, `tsconfig.json`) : dependency-cruiser ne résout pas
les imports par sous-chemin de Node (`#domain/…`) sans un `paths` équivalent dans le `tsconfig`, et
mettre `node_modules` dans `exclude` plutôt que dans `doNotFollow` retire les paquets tiers du
graphe. Dans les deux cas l'outil annonçait fièrement « zéro violation » — sur une architecture
qu'il n'avait pas lue. Les deux règles sont vérifiées par mutation : ajouter un `@inject()` dans un
use case, ou un import de l'infrastructure dans le domaine, les fait bien échouer.

Un détail d'environnement, enfin : `package.json` épingle `jsonschema` en `1.4.1` via `overrides`.
La version 1.5.0 casse la validation des métadonnées de commandes d'Ace (« Invalid URL »), ce qui
rend inutilisable toute commande Ace propre au projet — donc l'adapter entrant CLI, qui est au cœur
de ce POC.
