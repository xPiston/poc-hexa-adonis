import { CancelBookingHandler } from '#application/booking/cancel_booking/cancel_booking_handler'
import { ConfirmBookingHandler } from '#application/booking/confirm_booking/confirm_booking_handler'
import { CreateBookingHandler } from '#application/booking/create_booking/create_booking_handler'
import { ExpirePendingBookingsHandler } from '#application/booking/expire_pending_bookings/expire_pending_bookings_handler'
import { PromoteFromWaitlistHandler } from '#application/booking/promote_from_waitlist/promote_from_waitlist_handler'
import { Resource } from '#domain/booking/entity/resource'
import { SlotAvailabilityChecker } from '#domain/booking/service/slot_availability_checker'
import { WaitlistPromotionService } from '#domain/booking/service/waitlist_promotion_service'
import { BookingConstraints } from '#domain/booking/value_object/booking_constraints'
import { CancellationPolicy } from '#domain/booking/value_object/cancellation_policy'
import { AttendeeId, ResourceId } from '#domain/booking/value_object/identifiers'
import { FixedClock } from '#infrastructure/clock/fixed_clock'
import { RecordingNotifier } from '#infrastructure/notification/recording_notifier'
import { InMemoryBookingRepository } from '#infrastructure/persistence/in_memory/in_memory_booking_repository'
import { InMemoryResourceRepository } from '#infrastructure/persistence/in_memory/in_memory_resource_repository'

/**
 * Une composition root miniature, pour les tests de use cases.
 *
 * Elle cable exactement les memes handlers que `providers/domain_provider.ts`,
 * mais sur des adapters en memoire, une horloge figee et un notifieur qui
 * enregistre au lieu d'envoyer. Les use cases, eux, sont rigoureusement les
 * memes objets qu'en production : ils ne savent pas qu'on les teste, et c'est
 * tout l'interet.
 *
 * Aucune base, aucun serveur, aucun conteneur : ces tests tournent en quelques
 * millisecondes. C'est la propriete que l'architecture hexagonale achete, et
 * c'est ici qu'elle se constate.
 */
export class BookingScenario {
  readonly bookings = new InMemoryBookingRepository()
  readonly resources = new InMemoryResourceRepository()
  readonly notifier = new RecordingNotifier()
  readonly clock: FixedClock

  readonly createBooking: CreateBookingHandler
  readonly confirmBooking: ConfirmBookingHandler
  readonly cancelBooking: CancelBookingHandler
  readonly promoteFromWaitlist: PromoteFromWaitlistHandler
  readonly expirePendingBookings: ExpirePendingBookingsHandler

  constructor(
    now: Date,
    readonly constraints: BookingConstraints = BookingConstraints.default(),
    readonly policy: CancellationPolicy = CancellationPolicy.default()
  ) {
    this.clock = new FixedClock(now)

    const availability = new SlotAvailabilityChecker()
    const promotion = new WaitlistPromotionService(availability)

    this.createBooking = new CreateBookingHandler(
      this.bookings,
      this.resources,
      availability,
      this.clock,
      constraints
    )
    this.confirmBooking = new ConfirmBookingHandler(this.bookings, this.resources, availability)
    this.promoteFromWaitlist = new PromoteFromWaitlistHandler(
      this.bookings,
      this.resources,
      promotion,
      this.notifier
    )
    this.cancelBooking = new CancelBookingHandler(
      this.bookings,
      this.promoteFromWaitlist,
      this.clock,
      policy
    )
    this.expirePendingBookings = new ExpirePendingBookingsHandler(
      this.bookings,
      this.clock,
      constraints
    )
  }

  withResource(name = 'Salle Everest', capacity = 1): ResourceId {
    const resource = Resource.create(ResourceId.generate(), name, capacity)
    this.resources.add(resource)

    return resource.id
  }

  attendee(): AttendeeId {
    return AttendeeId.generate()
  }

  /** Cree puis confirme, pour arriver vite a un creneau reellement occupe. */
  async confirmedBooking(
    resourceId: ResourceId,
    attendeeId: AttendeeId,
    startsAt: string,
    endsAt: string
  ): Promise<string> {
    const created = await this.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: attendeeId.toString(),
      startsAt,
      endsAt,
      joinWaitlistIfFull: false,
    })

    await this.confirmBooking.handle({ bookingId: created.bookingId })

    return created.bookingId
  }
}
