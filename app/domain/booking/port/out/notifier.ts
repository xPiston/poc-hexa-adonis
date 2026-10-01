import type { Booking } from '../../entity/booking.js'

/**
 * Port SORTANT : la notification du participant.
 *
 * Le domaine exprime QUOI notifier (rappel de creneau, promotion depuis la
 * liste d'attente), jamais COMMENT. Le canal reel - e-mail, SMS, journal - est
 * un detail d'infrastructure.
 */
export abstract class Notifier {
  abstract remindUpcoming(booking: Booking): Promise<void>

  abstract notifyWaitlistPromotion(booking: Booking): Promise<void>
}
