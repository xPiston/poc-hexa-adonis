import { DomainException } from '../../shared/exception/domain_exception.js'
import type { BookingId, ResourceId } from '../value_object/identifiers.js'
import type { BookingStatus } from '../value_object/booking_status.js'
import type { TimeSlot } from '../value_object/time_slot.js'

/**
 * Les erreurs METIER du contexte Reservation, regroupees ici.
 *
 * Les versions Symfony et Quarkus en font un fichier par classe, la version Go
 * un seul fichier `errors.go` : c'est la convention du langage qui tranche, pas
 * l'architecture. Ce qui compte, et qui est identique partout, c'est que chaque
 * violation de regle ait son TYPE propre - jamais un `Error` generique avec un
 * message a parser. C'est ce qui permet a l'adapter HTTP de traduire une regle
 * metier en code de statut sans jamais inspecter de texte.
 *
 * `InvalidTimeSlotException` vit a part (voir son fichier) et n'est reexportee
 * ici que pour garder un point d'entree unique.
 */
export { InvalidTimeSlotException } from './invalid_time_slot_exception.js'

/** Le creneau demande commence dans le passe. */
export class BookingInThePastException extends DomainException {
  readonly code = 'BookingInThePastException'

  constructor(
    readonly slotStart: Date,
    readonly now: Date
  ) {
    super(
      `Impossible de reserver dans le passe : le creneau debute le ${slotStart.toISOString()}, il est ${now.toISOString()}.`
    )
  }
}

/** Le creneau demande depasse l'horizon de reservation autorise. */
export class BookingTooFarInAdvanceException extends DomainException {
  readonly code = 'BookingTooFarInAdvanceException'

  constructor(
    readonly slotStart: Date,
    readonly maxDaysAhead: number
  ) {
    super(
      `Impossible de reserver plus de ${maxDaysAhead} jours a l'avance (creneau demande : ${slotStart.toISOString()}).`
    )
  }
}

/** La duree du creneau sort des bornes autorisees. */
export class InvalidBookingDurationException extends DomainException {
  readonly code = 'InvalidBookingDurationException'

  constructor(
    readonly actualMinutes: number,
    readonly limitMinutes: number,
    readonly tooShort: boolean
  ) {
    super(
      tooShort
        ? `Duree trop courte : ${actualMinutes} minutes, minimum ${limitMinutes}.`
        : `Duree trop longue : ${actualMinutes} minutes, maximum ${limitMinutes}.`
    )
  }

  static tooShort(actualMinutes: number, minimumMinutes: number): InvalidBookingDurationException {
    return new InvalidBookingDurationException(actualMinutes, minimumMinutes, true)
  }

  static tooLong(actualMinutes: number, maximumMinutes: number): InvalidBookingDurationException {
    return new InvalidBookingDurationException(actualMinutes, maximumMinutes, false)
  }
}

/** La capacite de la ressource est deja atteinte sur ce creneau. */
export class OverlappingBookingException extends DomainException {
  readonly code = 'OverlappingBookingException'

  constructor(
    readonly resourceId: ResourceId,
    readonly slot: TimeSlot
  ) {
    super(
      `La ressource ${resourceId.toString()} n'a plus de place sur le creneau ${slot.start.toISOString()} -> ${slot.end.toISOString()}.`
    )
  }
}

/** Transition refusee par la machine a etats (voir BookingStatus). */
export class InvalidBookingTransitionException extends DomainException {
  readonly code = 'InvalidBookingTransitionException'

  constructor(
    readonly from: BookingStatus,
    readonly to: BookingStatus
  ) {
    super(`Transition interdite : ${from} -> ${to}.`)
  }
}

/** Le creneau est deja passe ou termine : l'annulation n'a plus de sens. */
export class CannotCancelBookingException extends DomainException {
  readonly code = 'CannotCancelBookingException'

  constructor(readonly bookingId: BookingId) {
    super(`La reservation ${bookingId.toString()} ne peut plus etre annulee.`)
  }
}

/** On a tente de promouvoir une reservation qui n'etait pas en liste d'attente. */
export class NotWaitlistedException extends DomainException {
  readonly code = 'NotWaitlistedException'

  constructor(readonly bookingId: BookingId) {
    super(`La reservation ${bookingId.toString()} n'est pas en liste d'attente.`)
  }
}

/** Invariants simples de la ressource. */
export class InvalidResourceException extends DomainException {
  readonly code = 'InvalidResourceException'

  static emptyName(): InvalidResourceException {
    return new InvalidResourceException('Le nom de la ressource ne peut pas etre vide.')
  }

  static invalidCapacity(capacity: number): InvalidResourceException {
    return new InvalidResourceException(
      `La capacite d'une ressource doit etre >= 1, recu ${capacity}.`
    )
  }
}
