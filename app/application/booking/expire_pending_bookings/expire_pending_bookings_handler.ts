import type { ExpirationResult } from '#domain/booking/port/in/results'
import { ExpirePendingBookingsUseCase } from '#domain/booking/port/in/use_cases'
import type { BookingRepository } from '#domain/booking/port/out/booking_repository'
import type { Clock } from '#domain/booking/port/out/clock'
import type { BookingConstraints } from '#domain/booking/value_object/booking_constraints'

const MINUTE_IN_MS = 60_000

/**
 * Traite la transition EN_ATTENTE -> EXPIREE.
 *
 * Declenche par un adapter entrant NON-HTTP : la commande Ace
 * `booking:expire-pending`, planifiee par le conteneur scheduler. Meme coeur,
 * adapter different - c'est la preuve "un use case, plusieurs adapters
 * entrants".
 *
 * Le repository ne fait qu'une PRE-SELECTION (les demandes anterieures au
 * seuil) ; la decision d'expirer reste dans l'agregat, via `isExpirable`. Si on
 * laissait la clause SQL decider seule, la regle vivrait dans la base.
 */
export class ExpirePendingBookingsHandler extends ExpirePendingBookingsUseCase {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
    private readonly constraints: BookingConstraints
  ) {
    super()
  }

  async handle(): Promise<ExpirationResult> {
    const now = this.clock.now()
    const threshold = new Date(
      now.getTime() - this.constraints.pendingExpirationMinutes * MINUTE_IN_MS
    )

    const candidates = await this.bookings.pendingRequestedBefore(threshold)

    let expiredCount = 0
    for (const booking of candidates) {
      if (booking.isExpirable(now, this.constraints.pendingExpirationMinutes)) {
        booking.expire()
        await this.bookings.save(booking)
        expiredCount++
      }
    }

    return { expiredCount }
  }
}
