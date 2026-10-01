import type { CancelBookingCommand } from '#domain/booking/port/in/commands'
import type { CancellationResult } from '#domain/booking/port/in/results'
import {
  CancelBookingUseCase,
  type PromoteFromWaitlistUseCase,
} from '#domain/booking/port/in/use_cases'
import type { BookingRepository } from '#domain/booking/port/out/booking_repository'
import type { Clock } from '#domain/booking/port/out/clock'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import type { CancellationPolicy } from '#domain/booking/value_object/cancellation_policy'
import { BookingId } from '#domain/booking/value_object/identifiers'
import { BookingNotFoundException } from '../exception/application_exceptions.js'

/**
 * Compose un autre use case : apres une annulation reussie, il declenche
 * automatiquement la promotion de la liste d'attente via le PORT ENTRANT
 * PromoteFromWaitlistUseCase, et non via le handler concret. Les use cases se
 * composent par leurs interfaces, exactement comme les adapters.
 */
export class CancelBookingHandler extends CancelBookingUseCase {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly promoteFromWaitlist: PromoteFromWaitlistUseCase,
    private readonly clock: Clock,
    private readonly policy: CancellationPolicy
  ) {
    super()
  }

  async handle(command: CancelBookingCommand): Promise<CancellationResult> {
    const now = this.clock.now()

    const bookingId = BookingId.fromString(command.bookingId)

    const booking = await this.bookings.ofId(bookingId)
    if (!booking) {
      throw new BookingNotFoundException(bookingId)
    }

    // Peut lever CannotCancelBookingException ou InvalidBookingTransitionException.
    booking.cancel(this.policy, now)
    await this.bookings.save(booking)

    // Une place vient de se liberer : tentative de promotion automatique.
    const promotion = await this.promoteFromWaitlist.handle({
      resourceId: booking.resourceId.toString(),
      startsAt: booking.slot.start.toISOString(),
      endsAt: booking.slot.end.toISOString(),
    })

    return {
      bookingId: booking.id.toString(),
      status: booking.status,
      penaltyApplied: booking.status === BookingStatus.CancelledWithPenalty,
      promotedBookingId: promotion.promotedBookingId,
    }
  }
}
