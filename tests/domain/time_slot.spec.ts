import { test } from '@japa/runner'

import { InvalidTimeSlotException } from '#domain/booking/exception/booking_exceptions'
import { TimeSlot } from '#domain/booking/value_object/time_slot'

const at = (hour: number, minute = 0) => new Date(Date.UTC(2026, 2, 1, hour, minute))

test.group('TimeSlot', () => {
  test('refuse un intervalle qui ne va pas de l avant', ({ assert }) => {
    assert.throws(() => TimeSlot.create(at(11), at(10)), InvalidTimeSlotException)
    assert.throws(() => TimeSlot.create(at(10), at(10)), InvalidTimeSlotException)
  })

  test('calcule sa duree en minutes', ({ assert }) => {
    assert.equal(TimeSlot.create(at(10), at(11, 30)).durationInMinutes(), 90)
  })

  /**
   * La convention demi-ouverte est ce qui permet d'enchainer deux reservations
   * sans trou : 10h-11h puis 11h-12h doivent coexister.
   */
  test('deux creneaux qui se touchent ne se chevauchent pas', ({ assert }) => {
    const morning = TimeSlot.create(at(10), at(11))
    const noon = TimeSlot.create(at(11), at(12))

    assert.isFalse(morning.overlaps(noon))
    assert.isFalse(noon.overlaps(morning))
  })

  test('deux creneaux qui empietent se chevauchent, dans les deux sens', ({ assert }) => {
    const morning = TimeSlot.create(at(10), at(11))
    const straddling = TimeSlot.create(at(10, 30), at(11, 30))

    assert.isTrue(morning.overlaps(straddling))
    assert.isTrue(straddling.overlaps(morning))
  })

  test('un creneau englobe se chevauche aussi', ({ assert }) => {
    const whole = TimeSlot.create(at(9), at(18))
    const inner = TimeSlot.create(at(10), at(11))

    assert.isTrue(whole.overlaps(inner))
    assert.isTrue(inner.overlaps(whole))
  })

  test('situe le creneau par rapport a l instant courant', ({ assert }) => {
    const slot = TimeSlot.create(at(10), at(11))

    assert.isTrue(slot.isInPast(at(10, 1)))
    assert.isFalse(slot.isInPast(at(9)))
    assert.isTrue(slot.hasEndedBy(at(11)))
    assert.isFalse(slot.hasEndedBy(at(10, 59)))
    assert.equal(slot.minutesUntilStart(at(9, 30)), 30)
    assert.equal(slot.minutesUntilStart(at(10, 30)), -30)
  })

  /**
   * `Date` est muable en JavaScript : si le creneau gardait la reference qu'on
   * lui a passee, un appelant pourrait deplacer un creneau deja construit et
   * contourner l'invariant verifie a la creation.
   */
  test('ne se laisse pas muter par la date qu on lui a passee', ({ assert }) => {
    const start = at(10)
    const slot = TimeSlot.create(start, at(11))

    start.setUTCHours(23)
    slot.start.setUTCHours(4)

    assert.equal(slot.start.getTime(), at(10).getTime())
    assert.equal(slot.durationInMinutes(), 60)
  })
})
