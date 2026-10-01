import type { PromoteFromWaitlistCommand } from '#domain/booking/port/in/commands'
import type { PromotionResult } from '#domain/booking/port/in/results'
import { PromoteFromWaitlistUseCase } from '#domain/booking/port/in/use_cases'
import type { BookingRepository } from '#domain/booking/port/out/booking_repository'
import type { Notifier } from '#domain/booking/port/out/notifier'
import type { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import type { WaitlistPromotionService } from '#domain/booking/service/waitlist_promotion_service'
import { ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'
import { ResourceNotFoundException } from '../exception/application_exceptions.js'
import { parseFlexibleDateTime } from '../support/flexible_date_time.js'

/**
 * Orchestre le service de domaine WaitlistPromotionService - qui, lui, est pur
 * et ne fait aucun effet de bord - puis realise les effets de bord techniques :
 * persistance de la reservation promue et notification via le port Notifier.
 *
 * Sert a la fois de use case autonome ET d'etape declenchee par
 * CancelBookingHandler.
 */
export class PromoteFromWaitlistHandler extends PromoteFromWaitlistUseCase {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly resources: ResourceRepository,
    private readonly promotion: WaitlistPromotionService,
    private readonly notifier: Notifier
  ) {
    super()
  }

  async handle(command: PromoteFromWaitlistCommand): Promise<PromotionResult> {
    const resourceId = ResourceId.fromString(command.resourceId)
    const freedSlot = TimeSlot.create(
      parseFlexibleDateTime(command.startsAt),
      parseFlexibleDateTime(command.endsAt)
    )

    const resource = await this.resources.ofId(resourceId)
    if (!resource) {
      throw new ResourceNotFoundException(resourceId)
    }

    const [confirmed, waitlisted] = await Promise.all([
      this.bookings.confirmedForResource(resourceId),
      this.bookings.waitlistedForResource(resourceId),
    ])

    const promoted = this.promotion.promoteNext(resource, freedSlot, confirmed, waitlisted)
    if (!promoted) {
      return { promotedBookingId: null }
    }

    await this.bookings.save(promoted)
    await this.notifier.notifyWaitlistPromotion(promoted)

    return { promotedBookingId: promoted.id.toString() }
  }
}
