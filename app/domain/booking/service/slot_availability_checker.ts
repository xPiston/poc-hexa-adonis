import type { Booking } from '../entity/booking.js'
import type { Resource } from '../entity/resource.js'
import { BookingStatus } from '../value_object/booking_status.js'
import type { TimeSlot } from '../value_object/time_slot.js'

/**
 * Decide si un creneau est disponible sur une ressource.
 *
 * POURQUOI un service et pas une methode de l'entite ?
 *   - La disponibilite depend de PLUSIEURS reservations (les autres bookings de
 *     la ressource), pas d'un seul agregat. Cette logique n'appartient donc a
 *     aucune entite en particulier : c'est un "Domain Service" au sens DDD.
 *   - Il reste PUR : on lui passe les reservations existantes (que le use case
 *     a lues via le repository), il ne va rien chercher lui-meme.
 *
 * Regle : disponible si le nombre de reservations CONFIRMEES qui chevauchent le
 * creneau est strictement inferieur a la capacite de la ressource.
 */
export class SlotAvailabilityChecker {
  isAvailable(resource: Resource, slot: TimeSlot, existingBookings: readonly Booking[]): boolean {
    return this.#confirmedOverlapCount(slot, existingBookings) < resource.capacity
  }

  #confirmedOverlapCount(slot: TimeSlot, existingBookings: readonly Booking[]): number {
    return existingBookings.filter(
      (booking) => booking.status === BookingStatus.Confirmed && booking.slot.overlaps(slot)
    ).length
  }
}
