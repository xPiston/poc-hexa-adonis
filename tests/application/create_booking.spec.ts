import { test } from '@japa/runner'

import { ResourceNotFoundException } from '#application/booking/exception/application_exceptions'
import {
  BookingInThePastException,
  InvalidBookingDurationException,
  OverlappingBookingException,
} from '#domain/booking/exception/booking_exceptions'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import { BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { BookingScenario } from '#tests/support/booking_scenario'

const NOW = new Date(Date.UTC(2026, 2, 1, 8, 0))

test.group('CreateBooking', () => {
  test('cree un hold EN_ATTENTE, pas une reservation confirmee', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    const result = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: false,
    })

    assert.equal(result.status, BookingStatus.Pending)
    assert.isFalse(result.waitlisted)
  })

  test('lit l heure via le port Clock, jamais celle du systeme', async ({ assert }) => {
    // L'horloge est figee en mars 2026 ; un creneau de fevrier 2026 est donc
    // dans le passe pour l'application, quelle que soit la date du jour ou ce
    // test s execute. Sans le port Clock, cette assertion serait intenable.
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    await assert.rejects(
      () =>
        scenario.createBooking.handle({
          resourceId: resourceId.toString(),
          attendeeId: scenario.attendee().toString(),
          startsAt: '2026-02-01T10:00:00Z',
          endsAt: '2026-02-01T11:00:00Z',
          joinWaitlistIfFull: false,
        }),
      BookingInThePastException
    )
  })

  test('applique les contraintes de duree', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    await assert.rejects(
      () =>
        scenario.createBooking.handle({
          resourceId: resourceId.toString(),
          attendeeId: scenario.attendee().toString(),
          startsAt: '2026-03-02T10:00:00Z',
          endsAt: '2026-03-02T10:05:00Z',
          joinWaitlistIfFull: false,
        }),
      InvalidBookingDurationException
    )
  })

  test('refuse un creneau deja pris', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-02T10:00:00Z',
      '2026-03-02T11:00:00Z'
    )

    await assert.rejects(
      () =>
        scenario.createBooking.handle({
          resourceId: resourceId.toString(),
          attendeeId: scenario.attendee().toString(),
          startsAt: '2026-03-02T10:30:00Z',
          endsAt: '2026-03-02T11:30:00Z',
          joinWaitlistIfFull: false,
        }),
      OverlappingBookingException
    )
  })

  test('entre en liste d attente quand le demandeur l accepte', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()
    await scenario.confirmedBooking(
      resourceId,
      scenario.attendee(),
      '2026-03-02T10:00:00Z',
      '2026-03-02T11:00:00Z'
    )

    const result = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02T10:00:00Z',
      endsAt: '2026-03-02T11:00:00Z',
      joinWaitlistIfFull: true,
    })

    assert.isTrue(result.waitlisted)
    assert.equal(result.status, BookingStatus.Pending)
  })

  test('une ressource de capacite 4 accepte quatre reservations simultanees', async ({
    assert,
  }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource('Espace Coworking', 4)

    for (let i = 0; i < 4; i++) {
      await scenario.confirmedBooking(
        resourceId,
        scenario.attendee(),
        '2026-03-02T10:00:00Z',
        '2026-03-02T11:00:00Z'
      )
    }

    await assert.rejects(
      () =>
        scenario.createBooking.handle({
          resourceId: resourceId.toString(),
          attendeeId: scenario.attendee().toString(),
          startsAt: '2026-03-02T10:00:00Z',
          endsAt: '2026-03-02T11:00:00Z',
          joinWaitlistIfFull: false,
        }),
      OverlappingBookingException
    )
  })

  test('refuse une ressource inconnue', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)

    await assert.rejects(
      () =>
        scenario.createBooking.handle({
          resourceId: ResourceId.generate().toString(),
          attendeeId: scenario.attendee().toString(),
          startsAt: '2026-03-02T10:00:00Z',
          endsAt: '2026-03-02T11:00:00Z',
          joinWaitlistIfFull: false,
        }),
      ResourceNotFoundException
    )
  })

  /**
   * Les adapters envoient ce que leur client leur donne. Une date sans fuseau
   * est lue en UTC et non dans celui du serveur, sans quoi la meme requete
   * produirait deux creneaux differents selon la machine.
   */
  test('accepte une date sans fuseau et la lit en UTC', async ({ assert }) => {
    const scenario = new BookingScenario(NOW)
    const resourceId = scenario.withResource()

    const result = await scenario.createBooking.handle({
      resourceId: resourceId.toString(),
      attendeeId: scenario.attendee().toString(),
      startsAt: '2026-03-02 10:00:00',
      endsAt: '2026-03-02T11:00',
      joinWaitlistIfFull: false,
    })

    const stored = await scenario.bookings.ofId(BookingId.fromString(result.bookingId))

    assert.equal(stored!.slot.start.toISOString(), '2026-03-02T10:00:00.000Z')
    assert.equal(stored!.slot.end.toISOString(), '2026-03-02T11:00:00.000Z')
  })
})
