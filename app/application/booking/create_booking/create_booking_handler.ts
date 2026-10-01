import { Booking } from '#domain/booking/entity/booking'
import { OverlappingBookingException } from '#domain/booking/exception/booking_exceptions'
import type { CreateBookingCommand } from '#domain/booking/port/in/commands'
import { bookingResultOf, type BookingResult } from '#domain/booking/port/in/results'
import { CreateBookingUseCase } from '#domain/booking/port/in/use_cases'
import type { BookingRepository } from '#domain/booking/port/out/booking_repository'
import type { Clock } from '#domain/booking/port/out/clock'
import type { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import type { SlotAvailabilityChecker } from '#domain/booking/service/slot_availability_checker'
import type { BookingConstraints } from '#domain/booking/value_object/booking_constraints'
import { BookingId, ResourceId, AttendeeId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'
import { ResourceNotFoundException } from '../exception/application_exceptions.js'
import { parseFlexibleDateTime } from '../support/flexible_date_time.js'

/**
 * Orchestre le domaine ; il ne contient lui-meme aucune regle metier :
 *   - il lit l'heure via le port Clock, jamais `new Date()` ;
 *   - il delegue la validite du creneau a BookingConstraints ;
 *   - il delegue la disponibilite a SlotAvailabilityChecker ;
 *   - il persiste via le port BookingRepository.
 *
 * Toutes ses dependances sont des PORTS : il est totalement decouple de
 * PostgreSQL, de Lucid, du framework HTTP et du canal de notification. Aucun
 * import `@adonisjs/*` ici - c'est verifie par dependency-cruiser (npm run
 * test:arch), pas seulement promis en commentaire.
 *
 * Regle de creation : une reservation nait EN_ATTENTE, c'est un "hold". Elle
 * devra etre confirmee sous peine d'expiration.
 */
export class CreateBookingHandler extends CreateBookingUseCase {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly resources: ResourceRepository,
    private readonly availability: SlotAvailabilityChecker,
    private readonly clock: Clock,
    private readonly constraints: BookingConstraints
  ) {
    super()
  }

  async handle(command: CreateBookingCommand): Promise<BookingResult> {
    const now = this.clock.now()

    const resourceId = ResourceId.fromString(command.resourceId)
    const attendeeId = AttendeeId.fromString(command.attendeeId)
    const slot = TimeSlot.create(
      parseFlexibleDateTime(command.startsAt),
      parseFlexibleDateTime(command.endsAt)
    )

    const resource = await this.resources.ofId(resourceId)
    if (!resource) {
      throw new ResourceNotFoundException(resourceId)
    }

    // Invariants de creation (passe, horizon, duree) : leve une exception
    // metier dediee, remontee telle quelle a l'adapter.
    this.constraints.assertBookable(slot, now)

    const existing = await this.bookings.overlapping(resourceId, slot)
    const isAvailable = this.availability.isAvailable(resource, slot, existing)

    if (!isAvailable && !command.joinWaitlistIfFull) {
      throw new OverlappingBookingException(resourceId, slot)
    }

    const booking = Booking.request(
      BookingId.generate(),
      resourceId,
      attendeeId,
      slot,
      now,
      !isAvailable
    )

    await this.bookings.save(booking)

    return bookingResultOf(booking)
  }
}
