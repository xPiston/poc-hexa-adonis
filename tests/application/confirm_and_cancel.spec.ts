import { test } from '@japa/runner'

import { BookingNotFoundException } from '#application/booking/exception/application_exceptions'
import {
  CannotCancelBookingException,
  InvalidBookingTransitionException,
  OverlappingBookingException,
} from '#domain/booking/exception/booking_exceptions'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import { BookingId } from '#domain/booking/value_object/identifiers'
import { BookingScenario } from '#tests/support/booking_scenario'

const NOW = new Date(Date.UTC(2026, 2, 1, 8, 0))

test.group('ConfirmBooking', () => {
  test('confirme un hold', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    const created = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    const confirmed = await scenario.confirmBooking.handle({ bookingId: created.bookingId })

    assert.equal(confirmed.status, BookingStatus.Confirmed)
  })

  /**
   * Le modele optimiste : deux personnes peuvent tenir le meme creneau tant
   * qu'aucune n'a confirme. La premiere a confirmer gagne, la seconde recoit un
   * conflit. Cette regle n'existe nulle part ailleurs que dans ce use case.
   */
  test('la deuxieme confirmation sur le meme creneau perd', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    const first = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })
    const second = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    await scenario.confirmBooking.handle({ bookingId: first.bookingId })

    await assert.rejects(
      () => scenario.confirmBooking.handle({ bookingId: second.bookingId }),
      OverlappingBookingException
    )
  })

  test('refuse une reservation inconnue', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)

    await assert.rejects(
      () => scenario.confirmBooking.handle({ bookingId: BookingId.generate().toString() }),
      BookingNotFoundException
    )
  })
})

test.group('CancelBooking', () => {
  test('annule sans penalite loin du creneau', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const bookingId = await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-10T10:00:00Z',
      '2026-03-10T11:00:00Z'
    )

    const result = await scenario.cancelBooking.handle({ bookingId })

    assert.equal(result.status, BookingStatus.Cancelled)
    assert.isFalse(result.penaltyApplied)
  })

  test('annule AVEC penalite a moins de 24 h', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const bookingId = await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-01T18:00:00Z',
      '2026-03-01T19:00:00Z'
    )

    const result = await scenario.cancelBooking.handle({ bookingId })

    assert.equal(result.status, BookingStatus.CancelledWithPenalty)
    assert.isTrue(result.penaltyApplied)
  })

  test('refuse d annuler une reservation jamais confirmee', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const created = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-10T10:00:00Z',
      endsAt: '2026-03-10T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    await assert.rejects(
      () => scenario.cancelBooking.handle({ bookingId: created.bookingId }),
      InvalidBookingTransitionException
    )
  })

  test('refuse d annuler un creneau deja termine', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const bookingId = await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-02T10:00:00Z',
      '2026-03-02T11:00:00Z'
    )

    // L'horloge avance de deux jours : le creneau est passe.
    scenario.clock.advanceByMinutes(2 * 24 * 60)

    await assert.rejects(
      () => scenario.cancelBooking.handle({ bookingId }),
      CannotCancelBookingException
    )
  })

  /**
   * La composition de use cases : annuler declenche la promotion de la liste
   * d'attente via le PORT, et la personne promue est notifiee. Un seul appel
   * met en jeu deux use cases, un service de domaine et deux adapters sortants.
   */
  test('promeut et notifie la liste d attente', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const holder = scenario.attendee()
    const waiter = scenario.attendee()

    const bookingId = await scenario.confirmedBooking(
      resourceId,
      holder,
      '2026-03-10T10:00:00Z',
      '2026-03-10T11:00:00Z'
    )
    const waiting = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: waiter.toString(),
      startsAt: '2026-03-10T10:00:00Z',
      endsAt: '2026-03-10T11:00:00Z',
      joinWaitlistIfFull: true,
    })

    const result = await scenario.cancelBooking.handle({ bookingId })

    assert.equal(result.promotedBookingId, waiting.bookingId)

    const promoted = await scenario.bookings.ofId(BookingId.fromString(waiting.bookingId))
    assert.equal(promoted!.status, BookingStatus.Confirmed)

    assert.lengthOf(scenario.notifier.promotions, 1)
    assert.equal(scenario.notifier.promotions[0].id.toString(), waiting.bookingId)
  })

  test('ne promeut personne quand la liste d attente est vide', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const bookingId = await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-10T10:00:00Z',
      '2026-03-10T11:00:00Z'
    )

    const result = await scenario.cancelBooking.handle({ bookingId })

    assert.isNull(result.promotedBookingId)
    assert.isEmpty(scenario.notifier.promotions)
  })
})
