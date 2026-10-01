import type { Booking } from '../entity/booking.js'
import type { Resource } from '../entity/resource.js'
import type { TimeSlot } from '../value_object/time_slot.js'
import type { SlotAvailabilityChecker } from './slot_availability_checker.js'

/**
 * Choisit et promeut la prochaine reservation en liste d'attente lorsqu'une
 * place se libere sur une ressource.
 *
 * Politique : "premier arrive, premier servi". On trie les demandes en attente
 * par date de demande et on promeut la premiere qui
 *   1. chevauche le creneau libere,
 *   2. tient dans la capacite desormais disponible.
 *
 * Le service MUTE l'agregat promu (il appelle `promoteFromWaitlist`) mais ne
 * declenche AUCUN effet de bord technique : ni notification, ni persistance.
 * Les deux sont orchestres par le use case, de sorte que le domaine reste pur.
 */
export class WaitlistPromotionService {
  constructor(private readonly availability: SlotAvailabilityChecker) {}

  /**
   * Renvoie la reservation promue (deja passee en CONFIRMEE), ou null si aucune
   * candidate ne peut l'etre.
   *
   * @param confirmedBookings reservations confirmees restantes sur la ressource
   * @param waitlistedBookings demandes EN_ATTENTE en liste d'attente
   */
  promoteNext(
    resource: Resource,
    freedSlot: TimeSlot,
    confirmedBookings: readonly Booking[],
    waitlistedBookings: readonly Booking[]
  ): Booking | null {
    const candidates = [...waitlistedBookings].sort(
      (left, right) => left.requestedAt.getTime() - right.requestedAt.getTime()
    )

    for (const candidate of candidates) {
      if (!candidate.slot.overlaps(freedSlot)) {
        continue
      }

      if (this.availability.isAvailable(resource, candidate.slot, confirmedBookings)) {
        candidate.promoteFromWaitlist()

        return candidate
      }
    }

    return null
  }
}
