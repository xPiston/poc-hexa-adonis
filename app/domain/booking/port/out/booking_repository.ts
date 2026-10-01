import type { Booking } from '../../entity/booking.js'
import type { AttendeeId, BookingId, ResourceId } from '../../value_object/identifiers.js'
import type { TimeSlot } from '../../value_object/time_slot.js'

/**
 * Port SORTANT : la persistance des reservations.
 *
 * Le domaine l'exprime dans SON vocabulaire (Booking, TimeSlot), jamais dans
 * celui d'une techno. Il ignore totalement s'il y a derriere PostgreSQL, un
 * tableau en memoire ou une API distante. Deux implementations dans ce POC :
 * LucidBookingRepository (execution reelle) et InMemoryBookingRepository
 * (tests de use cases, sans base).
 *
 * POURQUOI une classe abstraite et pas une `interface` TypeScript ?
 * Une interface disparait a la compilation : il ne reste rien a passer au
 * conteneur IoC comme cle de binding. Une classe abstraite sans implementation
 * est le meme contrat au niveau des types, mais elle existe encore a
 * l'execution, ce qui permet `container.bind(BookingRepository, ...)` et
 * l'injection par constructeur. C'est l'equivalent TypeScript des interfaces
 * `Port\Out` cote Symfony/Quarkus et des interfaces Go - la contrainte vient
 * du langage, pas de l'architecture.
 */
export abstract class BookingRepository {
  abstract save(booking: Booking): Promise<void>

  /** null si la reservation n'existe pas. */
  abstract ofId(id: BookingId): Promise<Booking | null>

  /**
   * Les reservations (tous statuts) de la ressource dont le creneau chevauche
   * celui passe en argument. C'est le use case qui y applique la regle de
   * capacite.
   */
  abstract overlapping(resourceId: ResourceId, slot: TimeSlot): Promise<Booking[]>

  /**
   * Les reservations confirmees restantes sur la ressource, pour recalculer la
   * disponibilite lors d'une promotion de liste d'attente.
   */
  abstract confirmedForResource(resourceId: ResourceId): Promise<Booking[]>

  /** Les demandes EN_ATTENTE en liste d'attente sur la ressource. */
  abstract waitlistedForResource(resourceId: ResourceId): Promise<Booking[]>

  /**
   * Les reservations EN_ATTENTE demandees avant l'instant donne : les
   * candidates a l'expiration par le scheduler.
   */
  abstract pendingRequestedBefore(threshold: Date): Promise<Booking[]>

  /** Toutes les reservations d'un participant, pour l'espace "mes reservations". */
  abstract forAttendee(attendeeId: AttendeeId): Promise<Booking[]>
}
