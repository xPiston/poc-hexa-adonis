import type { MailService } from '@adonisjs/mail/types'

import type { Booking } from '#domain/booking/entity/booking'
import { Notifier } from '#domain/booking/port/out/notifier'

/**
 * Adapter SORTANT du port Notifier : envoie un vrai e-mail.
 *
 * Le domaine a dit QUOI notifier ; ce fichier est le seul a savoir COMMENT, et
 * le seul des deux cotes a importer quoi que ce soit du framework. En dev, le
 * docker-compose pointe le SMTP sur Mailpit : les messages sont consultables
 * dans un navigateur plutot qu'envoyes pour de vrai.
 *
 * L'adresse du destinataire pose une question interessante : le domaine ne
 * connait qu'un AttendeeId opaque, pas un e-mail. On resout donc l'adresse ici,
 * dans l'infrastructure, a partir du compte applicatif - c'est exactement la
 * frontiere que l'architecture cherche a tenir.
 */
export class MailNotifier extends Notifier {
  constructor(
    private readonly mail: MailService,
    private readonly from: string,
    private readonly resolveEmail: (attendeeId: string) => Promise<string | null>
  ) {
    super()
  }

  async remindUpcoming(booking: Booking): Promise<void> {
    await this.#send(
      booking,
      'Rappel : votre reservation approche',
      `Votre reservation ${booking.id.toString()} commence le ${booking.slot.start.toISOString()}.`
    )
  }

  async notifyWaitlistPromotion(booking: Booking): Promise<void> {
    await this.#send(
      booking,
      'Votre reservation est confirmee',
      `Une place s'est liberee : votre reservation ${booking.id.toString()} du ${booking.slot.start.toISOString()} est confirmee.`
    )
  }

  async #send(booking: Booking, subject: string, text: string): Promise<void> {
    const to = await this.resolveEmail(booking.attendeeId.toString())
    if (!to) {
      return
    }

    await this.mail.send((message) => {
      message.from(this.from).to(to).subject(subject).text(text)
    })
  }
}
