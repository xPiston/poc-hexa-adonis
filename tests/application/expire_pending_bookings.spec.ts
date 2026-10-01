import { test } from '@japa/runner'

import { BookingStatus } from '#domain/booking/value_object/booking_status'
import { BookingId } from '#domain/booking/value_object/identifiers'
import { BookingScenario } from '#tests/support/booking_scenario'

const NOW = new Date(Date.UTC(2026, 2, 1, 8, 0))

test.group('ExpirePendingBookings', () => {
  test('expire un hold laisse trop longtemps sans confirmation', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    const created = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    scenario.clock.advanceByMinutes(16)
    const result = await scenario.expirePendingBookings.handle()

    assert.equal(result.expiredCount, 1)

    const expired = await scenario.bookings.ofId(BookingId.fromString(created.bookingId))
    assert.equal(expired!.status, BookingStatus.Expired)
  })

  test('laisse tranquille un hold encore dans les temps', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    scenario.clock.advanceByMinutes(14)

    assert.equal(await expiredCount(scenario), 0)
  })

  test('n expire jamais une reservation confirmee', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    const bookingId = await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-10T10:00:00Z',
      '2026-03-10T11:00:00Z'
    )

    scenario.clock.advanceByMinutes(10 * 24 * 60)

    assert.equal(await expiredCount(scenario), 0)

    const booking = await scenario.bookings.ofId(BookingId.fromString(bookingId))
    assert.equal(booking!.status, BookingStatus.Confirmed)
  })

  test('est idempotent : repasser ne compte pas deux fois', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    scenario.clock.advanceByMinutes(20)

    assert.equal(await expiredCount(scenario), 1)
    assert.equal(await expiredCount(scenario), 0)
  })

  /**
   * Le delai d'expiration est un parametre du domaine, pas une constante
   * cachee : avec une contrainte differente, le meme scenario bascule.
   */
  test('suit le delai configure', async ({ assert }) => {
    const { BookingConstraints } = await import('#domain/booking/value_object/booking_constraints')
    const scenario = new BookingScenario(NOW, new BookingConstraints(15, 480, 30, 60))
    const resourceId = scenario.withResource()

    await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    scenario.clock.advanceByMinutes(30)
    assert.equal(await expiredCount(scenario), 0)

    scenario.clock.advanceByMinutes(30)
    assert.equal(await expiredCount(scenario), 1)
  })
})

/**
 * Le compteur rendu par le use case. Passer par une fonction evite de lire une
 * propriete directement sur une expression `await`, ce que le linter refuse -
 * et ca se lit mieux dans les assertions.
 */
async function expiredCount(scenario: BookingScenario): Promise<number> {
  const { expiredCount: count } = await scenario.expirePendingBookings.handle()

  return count
}
