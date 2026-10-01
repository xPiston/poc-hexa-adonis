import { DateTime } from 'luxon'

import type { Booking } from '#domain/booking/entity/booking'
import { BookingRepository } from '#domain/booking/port/out/booking_repository'
import { BookingStatus } from '#domain/booking/value_object/booking_status'
import type { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import type { TimeSlot } from '#domain/booking/value_object/time_slot'
import { BookingMapper } from './booking_mapper.js'
import BookingRecord from './model/booking_record.js'

/**
 * Adapter SORTANT du port BookingRepository, sur Lucid.
 *
 * Tout ce que le framework apporte - requetes, ORM, Luxon - s'arrete ici. Les
 * methodes rendent des agregats, jamais des modeles Lucid : si un
 * `BookingRecord` fuyait vers un use case, le decouplage serait rompu sans
 * qu'aucun test ne s'en apercoive.
 */
export class LucidBookingRepository extends BookingRepository {
  async save(booking: Booking): Promise<void> {
    await BookingRecord.updateOrCreate(
      { id: booking.id.toString() },
      BookingMapper.toAttributes(booking)
    )
  }

  async ofId(id: BookingId): Promise<Booking | null> {
    const record = await BookingRecord.find(id.toString())

    return record ? BookingMapper.toDomain(record) : null
  }

  /**
   * Le chevauchement est calcule EN SQL avec la meme convention demi-ouverte
   * que TimeSlot.overlaps : `starts_at < :end AND ends_at > :start`. Deux
   * creneaux qui se touchent ne se chevauchent pas, ici comme dans le domaine.
   */
  async overlapping(resourceId: ResourceId, slot: TimeSlot): Promise<Booking[]> {
    const records = await BookingRecord.query()
      .where('resource_id', resourceId.toString())
      .where('starts_at', '<', DateTime.fromJSDate(slot.end).toSQL()!)
      .where('ends_at', '>', DateTime.fromJSDate(slot.start).toSQL()!)
      .orderBy('starts_at', 'asc')

    return records.map(BookingMapper.toDomain)
  }

  async confirmedForResource(resourceId: ResourceId): Promise<Booking[]> {
    const records = await BookingRecord.query()
      .where('resource_id', resourceId.toString())
      .where('status', BookingStatus.Confirmed)

    return records.map(BookingMapper.toDomain)
  }

  async waitlistedForResource(resourceId: ResourceId): Promise<Booking[]> {
    const records = await BookingRecord.query()
      .where('resource_id', resourceId.toString())
      .where('status', BookingStatus.Pending)
      .where('waitlisted', true)
      .orderBy('requested_at', 'asc')

    return records.map(BookingMapper.toDomain)
  }

  /**
   * Pre-selection seulement : la base rend les candidates, et c'est l'agregat
   * qui tranche (`Booking.isExpirable`). La regle d'expiration ne doit pas
   * finir dans une clause SQL.
   */
  async pendingRequestedBefore(threshold: Date): Promise<Booking[]> {
    const records = await BookingRecord.query()
      .where('status', BookingStatus.Pending)
      .where('requested_at', '<=', DateTime.fromJSDate(threshold).toSQL()!)

    return records.map(BookingMapper.toDomain)
  }

  async forAttendee(attendeeId: AttendeeId): Promise<Booking[]> {
    const records = await BookingRecord.query()
      .where('attendee_id', attendeeId.toString())
      .orderBy('starts_at', 'asc')

    return records.map(BookingMapper.toDomain)
  }
}
