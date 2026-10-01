import type { Booking } from '#domain/booking/entity/booking'
import type { Resource } from '#domain/booking/entity/resource'

/**
 * Transforme les objets du domaine en JSON d'API.
 *
 * Le snake_case n'est pas un detail : les versions Symfony, Quarkus et Go
 * exposent le meme contrat, et c'est ce qui permet au MEME frontend React de
 * parler aux quatre implementations sans une ligne de difference.
 *
 * La presentation ne fait que LIRE le domaine. Elle n'appelle aucune methode
 * qui mute, et c'est pour ca qu'elle peut vivre dans la couche UI sans danger.
 */
export class BookingPresenter {
  static booking(booking: Booking) {
    return {
      id: booking.id.toString(),
      resource_id: booking.resourceId.toString(),
      attendee_id: booking.attendeeId.toString(),
      status: booking.status,
      waitlisted: booking.waitlisted,
      starts_at: booking.slot.start.toISOString(),
      ends_at: booking.slot.end.toISOString(),
      requested_at: booking.requestedAt.toISOString(),
    }
  }

  static bookings(bookings: readonly Booking[]) {
    return bookings.map((booking) => BookingPresenter.booking(booking))
  }

  static resource(resource: Resource) {
    return {
      id: resource.id.toString(),
      name: resource.name,
      capacity: resource.capacity,
    }
  }

  static resources(resources: readonly Resource[]) {
    return resources.map((resource) => BookingPresenter.resource(resource))
  }
}
