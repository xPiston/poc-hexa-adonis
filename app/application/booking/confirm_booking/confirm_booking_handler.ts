import { OverlappingBookingException } from '#domain/booking/exception/booking_exceptions'
import type { ConfirmBookingCommand } from '#domain/booking/port/in/commands'
import { bookingResultOf, type BookingResult } from '#domain/booking/port/in/results'
import { ConfirmBookingUseCase } from '#domain/booking/port/in/use_cases'
import type { BookingRepository } from '#domain/booking/port/out/booking_repository'
import type { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import type { SlotAvailabilityChecker } from '#domain/booking/service/slot_availability_checker'
import { BookingId } from '#domain/booking/value_object/identifiers'
import {
  BookingNotFoundException,
  ResourceNotFoundException,
} from '../exception/application_exceptions.js'

/**
 * Traite la transition EN_ATTENTE -> CONFIRMEE.
 *
 * La disponibilite est RE-VERIFIEE au moment de la confirmation : une creation
 * ne pose qu'un hold EN_ATTENTE, qui ne consomme pas la capacite. Deux
 * personnes peuvent donc tenir le meme creneau ; la premiere qui confirme
 * gagne, la seconde recoit OverlappingBookingException. C'est un modele
 * optimiste, realiste, et entierement teste.
 */
export class ConfirmBookingHandler extends ConfirmBookingUseCase {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly resources: ResourceRepository,
    private readonly availability: SlotAvailabilityChecker
  ) {
    super()
  }

  async handle(command: ConfirmBookingCommand): Promise<BookingResult> {
    const bookingId = BookingId.fromString(command.bookingId)

    const booking = await this.bookings.ofId(bookingId)
    if (!booking) {
      throw new BookingNotFoundException(bookingId)
    }

    const resource = await this.resources.ofId(booking.resourceId)
    if (!resource) {
      throw new ResourceNotFoundException(booking.resourceId)
    }

    // Les reservations concurrentes sur le creneau, en excluant celle que l'on
    // est justement en train de confirmer.
    const overlapping = await this.bookings.overlapping(booking.resourceId, booking.slot)
    const others = overlapping.filter((other) => !other.id.equals(bookingId))

    if (!this.availability.isAvailable(resource, booking.slot, others)) {
      throw new OverlappingBookingException(booking.resourceId, booking.slot)
    }

    booking.confirm()
    await this.bookings.save(booking)

    return bookingResultOf(booking)
  }
}
