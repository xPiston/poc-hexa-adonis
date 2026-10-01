import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

import { Booking } from '#domain/booking/entity/booking'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'
import { LucidBookingRepository } from '#infrastructure/persistence/lucid/lucid_booking_repository'

/**
 * Le contrat du port BookingRepository, verifie sur une VRAIE base PostgreSQL.
 *
 * Les tests de use cases tournent sur l'implementation en memoire ; encore
 * faut-il que les deux se comportent pareil. C'est ce que ces tests verifient,
 * et notamment le point le plus facile a rater : le chevauchement, calcule en
 * SQL ici et en JavaScript la-bas, doit donner le meme resultat - y compris
 * pour deux creneaux qui se touchent.
 */
const RESOURCE_ID = ResourceId.generate()
const slot = (startHour: number, endHour: number, day = 2) =>
  TimeSlot.create(
    new Date(Date.UTC(2026, 2, day, startHour)),
    new Date(Date.UTC(2026, 2, day, endHour))
  )

function booking(
  timeSlot: TimeSlot,
  options: {
    attendeeId?: AttendeeId
    resourceId?: ResourceId
    confirmed?: boolean
    waitlisted?: boolean
    requestedAt?: Date
  } = {}
): Booking {
  const result = Booking.request(
    BookingId.generate(),
    options.resourceId ?? RESOURCE_ID,
    options.attendeeId ?? AttendeeId.generate(),
    timeSlot,
    options.requestedAt ?? new Date(Date.UTC(2026, 2, 1, 8)),
    options.waitlisted ?? false
  )

  if (options.confirmed) {
    result.confirm()
  }

  return result
}

test.group('LucidBookingRepository', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  const repository = new LucidBookingRepository()

  test('rend un agregat identique a celui qu on a enregistre', async ({ assert }) => {
    const original = booking(slot(10, 11), { confirmed: true, waitlisted: false })

    await repository.save(original)
    const reloaded = await repository.ofId(original.id)

    assert.isNotNull(reloaded)
    assert.isTrue(reloaded!.id.equals(original.id))
    assert.isTrue(reloaded!.resourceId.equals(original.resourceId))
    assert.isTrue(reloaded!.attendeeId.equals(original.attendeeId))
    assert.isTrue(reloaded!.slot.equals(original.slot))
    assert.equal(reloaded!.status, BookingStatus.Confirmed)
    assert.equal(reloaded!.waitlisted, original.waitlisted)
    assert.equal(reloaded!.requestedAt.getTime(), original.requestedAt.getTime())
  })

  test('met a jour au lieu de dupliquer', async ({ assert }) => {
    const existing = booking(slot(10, 11))

    await repository.save(existing)
    existing.confirm()
    await repository.save(existing)

    const reloaded = await repository.ofId(existing.id)
    assert.equal(reloaded!.status, BookingStatus.Confirmed)
  })

  test('rend null pour un identifiant inconnu', async ({ assert }) => {
    assert.isNull(await repository.ofId(BookingId.generate()))
  })

  /**
   * La regle qui doit absolument coincider avec `TimeSlot.overlaps` : deux
   * creneaux qui se touchent ne se chevauchent pas. Si la clause SQL utilisait
   * `<=`, 10h-11h et 11h-12h entreraient en conflit et il deviendrait
   * impossible d'enchainer deux reunions.
   */
  test('applique en SQL la meme convention de chevauchement que le domaine', async ({ assert }) => {
    await repository.save(booking(slot(10, 11), { confirmed: true }))

    const straddling = TimeSlot.create(
      new Date(Date.UTC(2026, 2, 2, 10, 30)),
      new Date(Date.UTC(2026, 2, 2, 11, 30))
    )

    assert.lengthOf(await repository.overlapping(RESOURCE_ID, slot(10, 11)), 1)
    assert.lengthOf(await repository.overlapping(RESOURCE_ID, straddling), 1)
    assert.lengthOf(await repository.overlapping(RESOURCE_ID, slot(11, 12)), 0)
    assert.lengthOf(await repository.overlapping(RESOURCE_ID, slot(9, 10)), 0)
  })

  test('ne melange pas les ressources', async ({ assert }) => {
    const other = ResourceId.generate()
    await repository.save(booking(slot(10, 11), { confirmed: true }))
    await repository.save(booking(slot(10, 11), { resourceId: other, confirmed: true }))

    assert.lengthOf(await repository.overlapping(RESOURCE_ID, slot(10, 11)), 1)
  })

  test('distingue les confirmees des demandes en liste d attente', async ({ assert }) => {
    await repository.save(booking(slot(10, 11), { confirmed: true }))
    await repository.save(booking(slot(10, 11), { waitlisted: true }))

    assert.lengthOf(await repository.confirmedForResource(RESOURCE_ID), 1)
    assert.lengthOf(await repository.waitlistedForResource(RESOURCE_ID), 1)
  })

  test('rend la liste d attente dans l ordre des demandes', async ({ assert }) => {
    const later = booking(slot(10, 11), {
      waitlisted: true,
      requestedAt: new Date(Date.UTC(2026, 1, 25)),
    })
    const earlier = booking(slot(10, 11), {
      waitlisted: true,
      requestedAt: new Date(Date.UTC(2026, 1, 20)),
    })

    await repository.save(later)
    await repository.save(earlier)

    const waiting = await repository.waitlistedForResource(RESOURCE_ID)
    assert.isTrue(waiting[0].id.equals(earlier.id))
  })

  test('ne pre-selectionne que les holds anterieurs au seuil', async ({ assert }) => {
    const old = booking(slot(10, 11), { requestedAt: new Date(Date.UTC(2026, 2, 1, 7)) })
    const recent = booking(slot(12, 13), { requestedAt: new Date(Date.UTC(2026, 2, 1, 9)) })
    const confirmedOld = booking(slot(14, 15), {
      confirmed: true,
      requestedAt: new Date(Date.UTC(2026, 2, 1, 7)),
    })

    await repository.save(old)
    await repository.save(recent)
    await repository.save(confirmedOld)

    const candidates = await repository.pendingRequestedBefore(new Date(Date.UTC(2026, 2, 1, 8)))

    assert.lengthOf(candidates, 1)
    assert.isTrue(candidates[0].id.equals(old.id))
  })

  test('rend les reservations d un participant par ordre de creneau', async ({ assert }) => {
    const attendeeId = AttendeeId.generate()
    await repository.save(booking(slot(14, 15), { attendeeId }))
    await repository.save(booking(slot(9, 10), { attendeeId }))
    await repository.save(booking(slot(16, 17)))

    const mine = await repository.forAttendee(attendeeId)

    assert.lengthOf(mine, 2)
    assert.equal(mine[0].slot.start.getUTCHours(), 9)
    assert.equal(mine[1].slot.start.getUTCHours(), 14)
  })
})
