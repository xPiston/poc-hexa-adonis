import {
  CannotCancelBookingException,
  InvalidBookingTransitionException,
  NotWaitlistedException,
} from '../exception/booking_exceptions.js'
import { BookingStatus, canTransition } from '../value_object/booking_status.js'
import type { CancellationPolicy } from '../value_object/cancellation_policy.js'
import type { AttendeeId, BookingId, ResourceId } from '../value_object/identifiers.js'
import type { TimeSlot } from '../value_object/time_slot.js'

const MINUTE_IN_MS = 60_000

/**
 * La racine d'agregat du contexte Reservation.
 *
 * C'est le SEUL objet autorise a modifier son propre statut, et il le fait
 * exclusivement via `#transitionTo`, qui consulte la machine a etats
 * (BookingStatus). Toute transition illegale leve une exception : il est donc
 * IMPOSSIBLE de placer une reservation dans un etat incoherent.
 *
 * Les champs sont PRIVES (`#`, prives au sens du runtime JavaScript, pas
 * seulement de TypeScript) : l'entite ne peut etre construite que via `request`
 * ou `reconstitute`, et lue que via ses accesseurs. Aucun code exterieur ne peut
 * court-circuiter les invariants en assignant un champ.
 */
export class Booking {
  #status: BookingStatus

  private constructor(
    readonly id: BookingId,
    readonly resourceId: ResourceId,
    readonly attendeeId: AttendeeId,
    readonly slot: TimeSlot,
    status: BookingStatus,
    readonly waitlisted: boolean,
    readonly requestedAt: Date
  ) {
    this.#status = status
  }

  /**
   * Cree une nouvelle demande de reservation, toujours EN_ATTENTE.
   *
   * La validation des contraintes (passe, duree, horizon) et de la
   * disponibilite (chevauchement, capacite) est faite AVANT par le use case,
   * car elle depend d'informations exterieures a l'agregat : l'horloge et les
   * autres reservations de la ressource. L'agregat, lui, garantit ses
   * invariants internes et sa machine a etats.
   *
   * `waitlisted` vaut true si la demande entre directement en liste d'attente
   * (ressource complete + choix explicite du demandeur).
   */
  static request(
    id: BookingId,
    resourceId: ResourceId,
    attendeeId: AttendeeId,
    slot: TimeSlot,
    requestedAt: Date,
    waitlisted: boolean
  ): Booking {
    return new Booking(
      id,
      resourceId,
      attendeeId,
      slot,
      BookingStatus.Pending,
      waitlisted,
      requestedAt
    )
  }

  /**
   * Rehydrate une reservation depuis le stockage. Aucune regle n'est rejouee :
   * on reconstruit un etat qui a deja ete valide.
   */
  static reconstitute(
    id: BookingId,
    resourceId: ResourceId,
    attendeeId: AttendeeId,
    slot: TimeSlot,
    status: BookingStatus,
    waitlisted: boolean,
    requestedAt: Date
  ): Booking {
    return new Booking(id, resourceId, attendeeId, slot, status, waitlisted, requestedAt)
  }

  get status(): BookingStatus {
    return this.#status
  }

  get isConfirmed(): boolean {
    return this.#status === BookingStatus.Confirmed
  }

  confirm(): void {
    this.#transitionTo(BookingStatus.Confirmed)
  }

  expire(): void {
    this.#transitionTo(BookingStatus.Expired)
  }

  complete(): void {
    this.#transitionTo(BookingStatus.Completed)
  }

  /**
   * Annule la reservation et applique la penalite selon la politique fournie.
   *
   * Leve CannotCancelBookingException si le creneau est deja passe ou termine,
   * InvalidBookingTransitionException si la reservation n'est pas confirmee.
   */
  cancel(policy: CancellationPolicy, now: Date): void {
    if (this.slot.hasEndedBy(now) || this.#status === BookingStatus.Completed) {
      throw new CannotCancelBookingException(this.id)
    }

    this.#transitionTo(
      policy.appliesPenalty(this.slot, now)
        ? BookingStatus.CancelledWithPenalty
        : BookingStatus.Cancelled
    )
  }

  /**
   * Promeut la reservation depuis la liste d'attente (EN_ATTENTE -> CONFIRMEE).
   * Leve NotWaitlistedException si elle n'y etait pas.
   */
  promoteFromWaitlist(): void {
    if (!this.waitlisted) {
      throw new NotWaitlistedException(this.id)
    }

    this.#transitionTo(BookingStatus.Confirmed)
  }

  /**
   * Une reservation EN_ATTENTE est expirable si elle n'a pas ete confirmee dans
   * le delai imparti depuis sa demande.
   */
  isExpirable(now: Date, expirationMinutes: number): boolean {
    if (this.#status !== BookingStatus.Pending) {
      return false
    }

    const deadline = this.requestedAt.getTime() + expirationMinutes * MINUTE_IN_MS

    return now.getTime() >= deadline
  }

  #transitionTo(target: BookingStatus): void {
    if (!canTransition(this.#status, target)) {
      throw new InvalidBookingTransitionException(this.#status, target)
    }

    this.#status = target
  }
}
