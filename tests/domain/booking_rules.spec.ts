import { test } from '@japa/runner'

import { Resource } from '#domain/booking/entity/resource'
import {
  BookingInThePastException,
  BookingTooFarInAdvanceException,
  InvalidBookingDurationException,
  InvalidResourceException,
} from '#domain/booking/exception/booking_exceptions'
import { InvalidIdentifierException } from '#domain/shared/exception/invalid_identifier_exception'
import {
  BookingStatus,
  allowedTransitionsFrom,
  canTransition,
  isCancelled,
  isFinal,
} from '#domain/booking/value_object/booking_status'
import { BookingConstraints } from '#domain/booking/value_object/booking_constraints'
import { CancellationPolicy } from '#domain/booking/value_object/cancellation_policy'
import { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'

const NOW = new Date(Date.UTC(2026, 2, 1, 8, 0))
const slotAt = (startHour: number, endHour: number, day = 1) =>
  TimeSlot.create(
    new Date(Date.UTC(2026, 2, day, startHour)),
    new Date(Date.UTC(2026, 2, day, endHour))
  )

test.group('BookingStatus', () => {
  test('n autorise que les transitions declarees', ({ assert }) => {
    assert.deepEqual(allowedTransitionsFrom(BookingStatus.Pending), [
      BookingStatus.Confirmed,
      BookingStatus.Expired,
    ])
    assert.isTrue(canTransition(BookingStatus.Confirmed, BookingStatus.Cancelled))
    assert.isFalse(canTransition(BookingStatus.Expired, BookingStatus.Confirmed))
    assert.isFalse(canTransition(BookingStatus.Pending, BookingStatus.Completed))
  })

  test('reconnait les etats terminaux et les annulations', ({ assert }) => {
    assert.isTrue(isFinal(BookingStatus.Completed))
    assert.isFalse(isFinal(BookingStatus.Pending))
    assert.isTrue(isCancelled(BookingStatus.CancelledWithPenalty))
    assert.isFalse(isCancelled(BookingStatus.Expired))
  })
})

test.group('BookingConstraints', () => {
  const constraints = BookingConstraints.default()

  test('refuse un creneau dans le passe', ({ assert }) => {
    assert.throws(() => constraints.assertBookable(slotAt(6, 7), NOW), BookingInThePastException)
  })

  test('refuse au-dela de l horizon de reservation', ({ assert }) => {
    assert.throws(
      () => constraints.assertBookable(slotAt(10, 11, 40), NOW),
      BookingTooFarInAdvanceException
    )
  })

  test('refuse une duree hors bornes', ({ assert }) => {
    const tooShort = TimeSlot.create(
      new Date(Date.UTC(2026, 2, 1, 10, 0)),
      new Date(Date.UTC(2026, 2, 1, 10, 10))
    )

    assert.throws(() => constraints.assertBookable(tooShort, NOW), InvalidBookingDurationException)
    assert.throws(
      () => constraints.assertBookable(slotAt(9, 20), NOW),
      InvalidBookingDurationException
    )
  })

  test('accepte un creneau conforme', ({ assert }) => {
    assert.doesNotThrow(() => constraints.assertBookable(slotAt(10, 11), NOW))
  })
})

test.group('CancellationPolicy', () => {
  test('applique la penalite en-deca du seuil seulement', ({ assert }) => {
    const policy = CancellationPolicy.fromHours(24)

    assert.isTrue(policy.appliesPenalty(slotAt(10, 11), NOW))
    assert.isFalse(policy.appliesPenalty(slotAt(10, 11, 5), NOW))
  })

  test('est bien parametrable, ce qui est tout son interet', ({ assert }) => {
    assert.isFalse(CancellationPolicy.fromHours(1).appliesPenalty(slotAt(10, 11), NOW))
    assert.isTrue(CancellationPolicy.fromHours(48).appliesPenalty(slotAt(10, 11, 2), NOW))
  })
})

test.group('Resource', () => {
  test('refuse un nom vide ou une capacite absurde', ({ assert }) => {
    assert.throws(() => Resource.create(ResourceId.generate(), '  ', 1), InvalidResourceException)
    assert.throws(
      () => Resource.create(ResourceId.generate(), 'Salle Everest', 0),
      InvalidResourceException
    )
  })
})

test.group('Identifiants', () => {
  test('refusent ce qui n est pas un UUID v4', ({ assert }) => {
    assert.throws(() => BookingId.fromString('pas-un-uuid'), InvalidIdentifierException)
    assert.throws(() => BookingId.fromString(''), InvalidIdentifierException)
  })

  test('acceptent un UUID v4 et le normalisent', ({ assert }) => {
    const generated = BookingId.generate()
    const reparsed = BookingId.fromString(generated.toString().toUpperCase())

    assert.isTrue(reparsed.equals(generated))
  })

  /**
   * La garantie annoncee dans Identifier : deux identifiants de types
   * differents ne sont jamais egaux, meme a valeur identique. Sans le marqueur
   * nominal, TypeScript les tiendrait pour interchangeables.
   */
  test('ne se confondent pas entre eux', ({ assert }) => {
    const value = BookingId.generate().toString()

    assert.isFalse(BookingId.fromString(value).equals(ResourceId.fromString(value)))
    assert.isFalse(AttendeeId.fromString(value).equals(ResourceId.fromString(value)))
  })
})
