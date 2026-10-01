import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

import { ExpirePendingBookingsUseCase } from '#domain/booking/port/in/use_cases'

/**
 * Adapter ENTRANT NON-HTTP : la meme operation que l'API, declenchee par le
 * scheduler.
 *
 * C'est la demonstration la plus directe de l'interet d'un port entrant. Ce
 * fichier ne sait rien faire : il resout `ExpirePendingBookingsUseCase` et
 * l'appelle. Toute la regle - quelles reservations expirent, et quand - vit
 * dans le use case et dans l'agregat, partagee a l'identique avec l'adapter
 * HTTP.
 *
 * `--every` fait boucler la commande dans le processus plutot que de confier la
 * repetition a un `while true; sleep` shell : l'image Docker n'a pas besoin
 * d'un shell, et le conteneur `scheduler` du docker-compose reutilise
 * exactement la meme image que l'API.
 */
export default class ExpirePendingBookings extends BaseCommand {
  static commandName = 'booking:expire-pending'
  static description = 'Fait expirer les reservations restees EN_ATTENTE au-dela du delai'

  static options: CommandOptions = {
    startApp: true,
    staysAlive: true,
  }

  @flags.string({
    description: 'Repete l operation a cet intervalle (ex: 5m, 30s). Une seule passe si absent.',
  })
  declare every?: string

  async run() {
    const useCase = await this.app.container.make(ExpirePendingBookingsUseCase)

    const once = async () => {
      const { expiredCount } = await useCase.handle()
      this.logger.info(`${expiredCount} reservation(s) expiree(s)`)
    }

    await once()

    if (!this.every) {
      return this.terminate()
    }

    const intervalMs = parseDuration(this.every)
    this.logger.info(`prochaine passe toutes les ${this.every}`)

    const timer = setInterval(() => {
      once().catch((error) => this.logger.error(error))
    }, intervalMs)

    // Sans ca, `docker compose down` attendrait le delai de grace complet.
    this.app.terminating(() => clearInterval(timer))
  }
}

/** Accepte "90" (secondes), "30s", "5m" ou "2h". */
function parseDuration(value: string): number {
  const match = /^(\d+)(s|m|h)?$/.exec(value.trim())
  if (!match) {
    throw new Error(`Intervalle invalide : "${value}". Exemples : 30s, 5m, 2h.`)
  }

  const amount = Number(match[1])
  const unit = match[2] ?? 's'

  return amount * { s: 1_000, m: 60_000, h: 3_600_000 }[unit as 's' | 'm' | 'h']
}
