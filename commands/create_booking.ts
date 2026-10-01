import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

import { CreateBookingUseCase } from '#domain/booking/port/in/use_cases'

/**
 * Le use case de creation, expose en ligne de commande.
 *
 * Exactement le meme objet que celui qu'appelle `POST /api/bookings`, avec les
 * memes regles : reserver dans le passe echoue ici comme la-bas, sans qu'une
 * seule ligne de metier soit dupliquee. Ce qui change entre les deux adapters
 * se limite a la facon de lire les parametres et d'afficher le resultat.
 */
export default class CreateBooking extends BaseCommand {
  static commandName = 'booking:create'
  static description = 'Cree une reservation (le meme use case que POST /api/bookings)'

  static options: CommandOptions = {
    startApp: true,
  }

  @args.string({ description: 'UUID de la ressource' })
  declare resourceId: string

  @args.string({ description: 'UUID du participant' })
  declare attendeeId: string

  @args.string({ description: 'Debut du creneau (ISO 8601)' })
  declare startsAt: string

  @args.string({ description: 'Fin du creneau (ISO 8601)' })
  declare endsAt: string

  @flags.boolean({ description: 'Entrer en liste d attente si la ressource est complete' })
  declare waitlist?: boolean

  async run() {
    const useCase = await this.app.container.make(CreateBookingUseCase)

    const result = await useCase.handle({
      resourceId: this.resourceId,
      attendeeId: this.attendeeId,
      startsAt: this.startsAt,
      endsAt: this.endsAt,
      joinWaitlistIfFull: this.waitlist ?? false,
    })

    this.logger.success(
      `reservation ${result.bookingId} - ${result.status}${result.waitlisted ? ' (liste d attente)' : ''}`
    )
  }
}
