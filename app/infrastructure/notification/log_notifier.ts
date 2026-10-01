import type { Logger } from '@adonisjs/core/logger'

import type { Booking } from '#domain/booking/entity/booking'
import { Notifier } from '#domain/booking/port/out/notifier'

/**
 * Adapter SORTANT du port Notifier qui se contente de journaliser.
 *
 * Utile quand aucun SMTP n'est disponible (BOOKING_NOTIFIER=log) : on echange
 * une implementation contre une autre dans la composition root, et ni le
 * domaine ni les use cases ne s'en apercoivent. C'est tout l'interet d'un port.
 */
export class LogNotifier extends Notifier {
  constructor(private readonly logger: Logger) {
    super()
  }

  async remindUpcoming(booking: Booking): Promise<void> {
    this.logger.info(
      { bookingId: booking.id.toString(), startsAt: booking.slot.start.toISOString() },
      'rappel de reservation'
    )
  }

  async notifyWaitlistPromotion(booking: Booking): Promise<void> {
    this.logger.info(
      { bookingId: booking.id.toString(), attendeeId: booking.attendeeId.toString() },
      'promotion depuis la liste d attente'
    )
  }
}
