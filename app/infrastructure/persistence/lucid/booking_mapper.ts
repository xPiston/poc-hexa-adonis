import { DateTime } from 'luxon'

import { Booking } from '#domain/booking/entity/booking'
import { Resource } from '#domain/booking/entity/resource'
import { bookingStatusFromString } from '#domain/booking/value_object/booking_status'
import { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'
import type BookingRecord from './model/booking_record.js'
import type ResourceRecord from './model/resource_record.js'

/**
 * La traduction entre les lignes SQL et les objets du domaine.
 *
 * C'est le seul endroit ou les deux vocabulaires se rencontrent, et c'est ce
 * qui permet aux deux d'evoluer separement : renommer une colonne ne touche que
 * ce fichier.
 *
 * Dans le sens base -> domaine on appelle `reconstitute` et non `request` :
 * rejouer les regles de creation sur une donnee deja validee ferait echouer le
 * chargement d'une reservation parfaitement legitime - typiquement une
 * reservation passee, que `assertBookable` refuserait aujourd'hui.
 */
export class BookingMapper {
  static toDomain(record: BookingRecord): Booking {
    return Booking.reconstitute(
      BookingId.fromString(record.id),
      ResourceId.fromString(record.resourceId),
      AttendeeId.fromString(record.attendeeId),
      TimeSlot.create(record.startsAt.toJSDate(), record.endsAt.toJSDate()),
      bookingStatusFromString(record.status),
      record.waitlisted,
      record.requestedAt.toJSDate()
    )
  }

  /** Les attributs a ecrire, sans l'identifiant qui sert de cle de recherche. */
  static toAttributes(booking: Booking): Record<string, unknown> {
    return {
      resourceId: booking.resourceId.toString(),
      attendeeId: booking.attendeeId.toString(),
      startsAt: DateTime.fromJSDate(booking.slot.start),
      endsAt: DateTime.fromJSDate(booking.slot.end),
      status: booking.status,
      waitlisted: booking.waitlisted,
      requestedAt: DateTime.fromJSDate(booking.requestedAt),
    }
  }
}

export class ResourceMapper {
  static toDomain(record: ResourceRecord): Resource {
    return Resource.create(ResourceId.fromString(record.id), record.name, record.capacity)
  }
}
