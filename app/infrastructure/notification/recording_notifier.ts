import type { Booking } from '#domain/booking/entity/booking'
import { Notifier } from '#domain/booking/port/out/notifier'

/**
 * Adapter SORTANT du port Notifier pour les tests : il n'envoie rien, il
 * enregistre.
 *
 * C'est ce qui permet d'affirmer "la personne promue depuis la liste d'attente
 * a bien ete prevenue" sans serveur SMTP, sans attente et sans mock magique :
 * une implementation de plus du meme port.
 */
export class RecordingNotifier extends Notifier {
  readonly reminders: Booking[] = []
  readonly promotions: Booking[] = []

  async remindUpcoming(booking: Booking): Promise<void> {
    this.reminders.push(booking)
  }

  async notifyWaitlistPromotion(booking: Booking): Promise<void> {
    this.promotions.push(booking)
  }
}
