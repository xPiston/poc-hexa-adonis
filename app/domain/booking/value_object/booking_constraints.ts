import {
  BookingInThePastException,
  BookingTooFarInAdvanceException,
  InvalidBookingDurationException,
} from '../exception/booking_exceptions.js'
import type { TimeSlot } from './time_slot.js'

const DAY_IN_MS = 24 * 60 * 60 * 1000

/**
 * Les regles de VALIDITE d'un creneau a la reservation, reunies dans un seul
 * type parametrable au lieu de constantes disseminees :
 *
 *   - duree minimale / maximale
 *   - horizon maximal de reservation (X jours a l'avance)
 *   - delai d'expiration d'une reservation restee EN_ATTENTE
 *
 * `assertBookable` applique le principe fail-fast : la premiere regle violee
 * leve son exception metier dediee. On ne renvoie pas une liste d'erreurs ici,
 * car c'est un invariant de domaine et non une validation de formulaire - ca,
 * c'est le role de l'adapter HTTP.
 */
export class BookingConstraints {
  constructor(
    readonly minDurationMinutes: number,
    readonly maxDurationMinutes: number,
    readonly maxDaysAhead: number,
    readonly pendingExpirationMinutes: number
  ) {}

  /** Valeurs par defaut du POC : 15 min a 8 h, 30 jours a l'avance, hold de 15 min. */
  static default(): BookingConstraints {
    return new BookingConstraints(15, 8 * 60, 30, 15)
  }

  assertBookable(slot: TimeSlot, now: Date): void {
    if (slot.isInPast(now)) {
      throw new BookingInThePastException(slot.start, now)
    }

    const latestStart = new Date(now.getTime() + this.maxDaysAhead * DAY_IN_MS)
    if (slot.start.getTime() > latestStart.getTime()) {
      throw new BookingTooFarInAdvanceException(slot.start, this.maxDaysAhead)
    }

    const duration = slot.durationInMinutes()
    if (duration < this.minDurationMinutes) {
      throw InvalidBookingDurationException.tooShort(duration, this.minDurationMinutes)
    }
    if (duration > this.maxDurationMinutes) {
      throw InvalidBookingDurationException.tooLong(duration, this.maxDurationMinutes)
    }
  }
}
