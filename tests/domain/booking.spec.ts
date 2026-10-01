import { test } from '@japa/runner'

import { Booking } from '#domain/booking/entity/booking'
import {
  CannotCancelBookingException,
  InvalidBookingTransitionException,
  NotWaitlistedException,
} from '#domain/booking/exception/booking_exceptions'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import { CancellationPolicy } from '#domain/booking/value_object/cancellation_policy'
import { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'

const NOW = new Date(Date.UTC(2026, 2, 1, 8, 0))
const at = (hour: number, day = 1) => new Date(Date.UTC(2026, 2, day, hour))

function pending(start = at(10), end = at(11), requestedAt = NOW, waitlisted = false): Booking {
  return Booking.request(
    BookingId.generate(),
    ResourceId.generate(),
    AttendeeId.generate(),
    TimeSlot.create(start, end),
    requestedAt,
    waitlisted
  )
}

test.group('Booking - machine a etats', () => {
  test('nait EN_ATTENTE', ({ assert }) => {
    assert.equal(pending().status, BookingStatus.Pending)
  })

  test('va de EN_ATTENTE a CONFIRMEE puis TERMINEE', ({ assert }) => {
    const booking = pending()

    booking.confirm()
    assert.equal(booking.status, BookingStatus.Confirmed)

    booking.complete()
    assert.equal(booking.status, BookingStatus.Completed)
  })

  test('refuse de confirmer deux fois', ({ assert }) => {
    const booking = pending()
    booking.confirm()

    assert.throws(() => booking.confirm(), InvalidBookingTransitionException)
  })

  test('refuse de terminer une reservation non confirmee', ({ assert }) => {
    assert.throws(() => pending().complete(), InvalidBookingTransitionException)
  })

  test('refuse de ressusciter une reservation expiree', ({ assert }) => {
    const booking = pending()
    booking.expire()

    assert.throws(() => booking.confirm(), InvalidBookingTransitionException)
  })
})

test.group('Booking - annulation', () => {
  const policy = CancellationPolicy.fromHours(24)

  test('annule sans penalite au-dela du seuil', ({ assert }) => {
    const booking = pending(at(10, 5), at(11, 5))
    booking.confirm()

    booking.cancel(policy, NOW)

    assert.equal(booking.status, BookingStatus.Cancelled)
  })

  test('annule AVEC penalite en-deca du seuil', ({ assert }) => {
    const booking = pending(at(10), at(11))
    booking.confirm()

    booking.cancel(policy, NOW)

    assert.equal(booking.status, BookingStatus.CancelledWithPenalty)
  })

  test('refuse d annuler une reservation seulement EN_ATTENTE', ({ assert }) => {
    assert.throws(
      () => pending(at(10, 5), at(11, 5)).cancel(policy, NOW),
      InvalidBookingTransitionException
    )
  })

  /**
   * Distinction qui compte : un creneau deja termine donne
   * CannotCancelBookingException - "trop tard" - et non une transition
   * interdite. Les deux donnent un 409, mais le message envoye au client n'est
   * pas le meme.
   */
  test('refuse d annuler un creneau deja termine', ({ assert }) => {
    const booking = pending(at(10), at(11))
    booking.confirm()

    assert.throws(() => booking.cancel(policy, at(12)), CannotCancelBookingException)
  })
})

test.group('Booking - liste d attente', () => {
  test('promeut une demande en liste d attente', ({ assert }) => {
    const booking = pending(at(10), at(11), NOW, true)

    booking.promoteFromWaitlist()

    assert.equal(booking.status, BookingStatus.Confirmed)
  })

  test('refuse de promouvoir une demande qui n y etait pas', ({ assert }) => {
    assert.throws(() => pending().promoteFromWaitlist(), NotWaitlistedException)
  })
})

test.group('Booking - expiration', () => {
  test('devient expirable passe le delai, et pas avant', ({ assert }) => {
    const booking = pending(at(10), at(11), NOW)

    assert.isFalse(booking.isExpirable(new Date(NOW.getTime() + 14 * 60_000), 15))
    assert.isTrue(booking.isExpirable(new Date(NOW.getTime() + 15 * 60_000), 15))
  })

  test('une reservation confirmee n expire jamais', ({ assert }) => {
    const booking = pending(at(10), at(11), NOW)
    booking.confirm()

    assert.isFalse(booking.isExpirable(new Date(NOW.getTime() + 24 * 3_600_000), 15))
  })
})
