import { Identifier } from '../../shared/value_object/identifier.js'

/**
 * Identifiants du contexte Reservation.
 *
 * `__brand` n'est jamais lu : declare (et non assigne), il n'existe qu'a la
 * compilation. Etant PRIVE, il suffit a rendre les trois classes nominalement
 * distinctes pour TypeScript, qui refusera un BookingId la ou un ResourceId
 * est attendu. Sans lui, le typage structurel les rendrait interchangeables et
 * la "type-safety" annoncee dans Identifier serait fausse.
 */

export class BookingId extends Identifier {
  declare private readonly __brand: 'BookingId'

  static generate(): BookingId {
    return new BookingId(Identifier.newUuid())
  }

  static fromString(value: string): BookingId {
    return new BookingId(Identifier.assertValid('BookingId', value))
  }
}

export class ResourceId extends Identifier {
  declare private readonly __brand: 'ResourceId'

  static generate(): ResourceId {
    return new ResourceId(Identifier.newUuid())
  }

  static fromString(value: string): ResourceId {
    return new ResourceId(Identifier.assertValid('ResourceId', value))
  }
}

/**
 * Identifie la personne qui reserve.
 *
 * Le domaine ne connait PAS la notion de "compte utilisateur" : il ne
 * manipule qu'un identifiant opaque. Le rattachement a un compte applicatif
 * est un detail d'infrastructure (voir le modele User cote Lucid).
 */
export class AttendeeId extends Identifier {
  declare private readonly __brand: 'AttendeeId'

  static generate(): AttendeeId {
    return new AttendeeId(Identifier.newUuid())
  }

  static fromString(value: string): AttendeeId {
    return new AttendeeId(Identifier.assertValid('AttendeeId', value))
  }
}
