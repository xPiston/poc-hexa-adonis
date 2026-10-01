import type { Booking } from '../../entity/booking.js'

/**
 * Les resultats neutres des use cases.
 *
 * On expose des scalaires et non l'entite Booking : la couche de presentation
 * ne doit JAMAIS dependre de l'agregat interne, sans quoi un changement de
 * modele metier casserait le contrat de l'API.
 */

export type BookingResult = {
  bookingId: string
  status: string
  waitlisted: boolean
}

export function bookingResultOf(booking: Booking): BookingResult {
  return {
    bookingId: booking.id.toString(),
    status: booking.status,
    waitlisted: booking.waitlisted,
  }
}

export type CancellationResult = {
  bookingId: string
  status: string
  penaltyApplied: boolean
  promotedBookingId: string | null
}

export type ExpirationResult = {
  expiredCount: number
}

export type PromotionResult = {
  promotedBookingId: string | null
}
