import type { ApplicationService } from '@adonisjs/core/types'
import type { Database } from '@adonisjs/lucid/database'
import { MigrationRunner } from '@adonisjs/lucid/migration'

/**
 * Applique les migrations puis les donnees de demonstration au demarrage.
 *
 * Les trois autres implementations font la meme chose, chacune a sa facon :
 * `entrypoint.sh` cote Symfony, un `StartupEvent` cote Quarkus, `config.Load`
 * cote Go. Le but est identique : `docker compose up` doit suffire, sans une
 * commande manuelle a lancer avant de pouvoir se connecter.
 *
 * Pilote par BOOKING_BOOTSTRAP_DB, mis a false sur le conteneur `scheduler`
 * pour que deux conteneurs ne migrent pas la meme base en meme temps.
 */
export class DatabaseBootstrapper {
  constructor(
    private readonly app: ApplicationService,
    private readonly db: Database
  ) {}

  async run(): Promise<void> {
    await this.#migrate()
    await this.#seed()
  }

  async #migrate(): Promise<void> {
    const runner = new MigrationRunner(this.db, this.app, { direction: 'up', dryRun: false })

    await runner.run()

    if (runner.error) {
      throw runner.error
    }
  }

  /**
   * Le seeder est idempotent (il ne fait rien si des ressources existent deja),
   * ce qui permet de redemarrer le conteneur sans dupliquer la demo.
   */
  async #seed(): Promise<void> {
    const { default: DemoSeeder } = await import('#database/seeders/demo_seeder')

    await new DemoSeeder(this.db.connection()).run()
  }
}
