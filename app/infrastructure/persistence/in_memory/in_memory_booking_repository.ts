import type { Booking } from '#domain/booking/entity/booking'
import { BookingRepository } from '#domain/booking/port/out/booking_repository'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import type { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import type { TimeSlot } from '#domain/booking/value_object/time_slot'

/**
 * Implementation en memoire du port BookingRepository.
 *
 * Elle existe pour que les tests de use cases tournent sans base de donnees :
 * meme contrat, memes resultats, quelques millisecondes. Si les use cases
 * dependaient de Lucid plutot que du port, ce fichier serait impossible a
 * ecrire - c'est la meilleure preuve que le decouplage est reel.
 */
export class InMemoryBookingRepository extends BookingRepository {
  readonly #bookings = new Map<string, Booking>()

  async save(booking: Booking): Promise<void> {
    this.#bookings.set(booking.id.toString(), booking)
  }

  async ofId(id: BookingId): Promise<Booking | null> {
    return this.#bookings.get(id.toString()) ?? null
  }

  async overlapping(resourceId: ResourceId, slot: TimeSlot): Promise<Booking[]> {
    return this.#all().filter(
      (booking) => booking.resourceId.equals(resourceId) && booking.slot.overlaps(slot)
    )
  }

  async confirmedForResource(resourceId: ResourceId): Promise<Booking[]> {
    return this.#all().filter(
      (booking) => booking.resourceId.equals(resourceId) && booking.isConfirmed
    )
  }

  async waitlistedForResource(resourceId: ResourceId): Promise<Booking[]> {
    return this.#all().filter(
      (booking) =>
        booking.resourceId.equals(resourceId) &&
        booking.waitlisted &&
        booking.status === BookingStatus.Pending
    )
  }

  async pendingRequestedBefore(threshold: Date): Promise<Booking[]> {
    return this.#all().filter(
      (booking) =>
        booking.status === BookingStatus.Pending &&
        booking.requestedAt.getTime() <= threshold.getTime()
    )
  }

  async forAttendee(attendeeId: AttendeeId): Promise<Booking[]> {
    return this.#all()
      .filter((booking) => booking.attendeeId.equals(attendeeId))
      .sort((left, right) => left.slot.start.getTime() - right.slot.start.getTime())
  }

  #all(): Booking[] {
    return [...this.#bookings.values()]
  }
}
