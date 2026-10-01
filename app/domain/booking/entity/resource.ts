import { InvalidResourceException } from '../exception/booking_exceptions.js'
import type { ResourceId } from '../value_object/identifiers.js'

/**
 * Une ressource reservable : salle, praticien, materiel... Entite de reference.
 *
 * `capacity` est le nombre de reservations confirmees pouvant coexister sur des
 * creneaux qui se chevauchent. Une salle de reunion classique a une capacite de
 * 1 ; un court de tennis partageable, une piscine, etc. peuvent avoir N. Ce
 * parametre est ce qui garde le domaine GENERIQUE - l'un des objectifs du POC.
 */
export class Resource {
  private constructor(
    readonly id: ResourceId,
    readonly name: string,
    readonly capacity: number
  ) {}

  static create(id: ResourceId, name: string, capacity: number): Resource {
    if (name.trim() === '') {
      throw InvalidResourceException.emptyName()
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw InvalidResourceException.invalidCapacity(capacity)
    }

    return new Resource(id, name, capacity)
  }
}
