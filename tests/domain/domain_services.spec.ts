import { test } from '@japa/runner'

import { Booking } from '#domain/booking/entity/booking'
import { Resource } from '#domain/booking/entity/resource'
import { SlotAvailabilityChecker } from '#domain/booking/service/slot_availability_checker'
import { WaitlistPromotionService } from '#domain/booking/service/waitlist_promotion_service'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'

const RESOURCE_ID = ResourceId.generate()
const NOW = new Date(Date.UTC(2026, 2, 1, 8, 0))
const slot = (startHour: number, endHour: number) =>
  TimeSlot.create(
    new Date(Date.UTC(2026, 2, 2, startHour)),
    new Date(Date.UTC(2026, 2, 2, endHour))
  )

function booking(
  timeSlot: TimeSlot,
  options: { confirmed?: boolean; waitlisted?: boolean; requestedAt?: Date } = {}
): Booking {
  const result = Booking.request(
    BookingId.generate(),
    RESOURCE_ID,
    AttendeeId.generate(),
    timeSlot,
    options.requestedAt ?? NOW,
    options.waitlisted ?? false
  )

  if (options.confirmed) {
    result.confirm()
  }

  return result
}

test.group('SlotAvailabilityChecker', () => {
  const checker = new SlotAvailabilityChecker()
  const meetingRoom = Resource.create(RESOURCE_ID, 'Salle Everest', 1)
  const openSpace = Resource.create(RESOURCE_ID, 'Espace Coworking', 4)

  test('un creneau libre est disponible', ({ assert }) => {
    assert.isTrue(checker.isAvailable(meetingRoom, slot(10, 11), []))
  })

  test('une reservation confirmee qui chevauche prend la place', ({ assert }) => {
    const existing = [booking(slot(10, 11), { confirmed: true })]

    assert.isFalse(checker.isAvailable(meetingRoom, slot(10, 11), existing))
  })

  /**
   * Le point le plus important de ce service : un hold EN_ATTENTE ne consomme
   * PAS la capacite. C'est ce qui permet a deux personnes de tenir le meme
   * creneau, la premiere a confirmer l'emportant.
   */
  test('une reservation seulement EN_ATTENTE ne prend pas la place', ({ assert }) => {
    const existing = [booking(slot(10, 11))]

    assert.isTrue(checker.isAvailable(meetingRoom, slot(10, 11), existing))
  })

  test('une reservation annulee libere la place', ({ assert }) => {
    const cancelled = booking(slot(10, 11), { confirmed: true })
    cancelled.complete()

    assert.notEqual(cancelled.status, BookingStatus.Confirmed)
    assert.isTrue(checker.isAvailable(meetingRoom, slot(10, 11), [cancelled]))
  })

  test('une reservation adjacente ne gene pas', ({ assert }) => {
    const existing = [booking(slot(9, 10), { confirmed: true })]

    assert.isTrue(checker.isAvailable(meetingRoom, slot(10, 11), existing))
  })

  test('au-dela de 1, la capacite se remplit par paliers', ({ assert }) => {
    const three = [
      booking(slot(10, 11), { confirmed: true }),
      booking(slot(10, 11), { confirmed: true }),
      booking(slot(10, 11), { confirmed: true }),
    ]

    assert.isTrue(checker.isAvailable(openSpace, slot(10, 11), three))

    three.push(booking(slot(10, 11), { confirmed: true }))
    assert.isFalse(checker.isAvailable(openSpace, slot(10, 11), three))
  })
})

test.group('WaitlistPromotionService', () => {
  const service = new WaitlistPromotionService(new SlotAvailabilityChecker())
  const meetingRoom = Resource.create(RESOURCE_ID, 'Salle Everest', 1)

  test('promeut la demande la plus ancienne', ({ assert }) => {
    const earlier = booking(slot(10, 11), {
      waitlisted: true,
      requestedAt: new Date(Date.UTC(2026, 1, 20)),
    })
    const later = booking(slot(10, 11), {
      waitlisted: true,
      requestedAt: new Date(Date.UTC(2026, 1, 25)),
    })

    const promoted = service.promoteNext(meetingRoom, slot(10, 11), [], [later, earlier])

    assert.strictEqual(promoted, earlier)
    assert.equal(earlier.status, BookingStatus.Confirmed)
    assert.equal(later.status, BookingStatus.Pending)
  })

  test('ignore une demande qui ne chevauche pas le creneau libere', ({ assert }) => {
    const elsewhere = booking(slot(15, 16), { waitlisted: true })

    assert.isNull(service.promoteNext(meetingRoom, slot(10, 11), [], [elsewhere]))
    assert.equal(elsewhere.status, BookingStatus.Pending)
  })

  test('ne promeut personne s il reste de quoi remplir la capacite', ({ assert }) => {
    const stillBooked = [booking(slot(10, 11), { confirmed: true })]
    const candidate = booking(slot(10, 11), { waitlisted: true })

    assert.isNull(service.promoteNext(meetingRoom, slot(10, 11), stillBooked, [candidate]))
  })

  test('ne provoque aucun effet de bord : il mute, il ne persiste ni ne notifie', ({ assert }) => {
    const candidate = booking(slot(10, 11), { waitlisted: true })

    const promoted = service.promoteNext(meetingRoom, slot(10, 11), [], [candidate])

    // Tout ce que le service a fait est visible dans l'agregat rendu. La
    // persistance et la notification appartiennent au use case.
    assert.strictEqual(promoted, candidate)
    assert.equal(candidate.status, BookingStatus.Confirmed)
  })
})
