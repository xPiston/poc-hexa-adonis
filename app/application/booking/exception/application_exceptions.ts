import type { BookingId, ResourceId } from '#domain/booking/value_object/identifiers'

/**
 * Erreurs APPLICATIVES, et non de domaine.
 *
 * L'absence d'un agregat en base n'est pas une violation de regle metier :
 * c'est un probleme d'orchestration, "l'objet demande n'existe pas". Ces
 * erreurs vivent donc dans la couche application et pas dans le domaine, qui ne
 * sait meme pas qu'il existe un stockage.
 *
 * Elles n'heritent volontairement pas de DomainException : c'est ce qui permet
 * a l'adapter HTTP de leur donner un 404 la ou une regle metier violee donne un
 * 409 ou un 422.
 */
export abstract class ApplicationException extends Error {
  abstract readonly code: string

  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

export class BookingNotFoundException extends ApplicationException {
  readonly code = 'BookingNotFoundException'

  constructor(readonly bookingId: BookingId) {
    super(`Reservation introuvable : ${bookingId.toString()}.`)
  }
}

export class ResourceNotFoundException extends ApplicationException {
  readonly code = 'ResourceNotFoundException'

  constructor(readonly resourceId: ResourceId) {
    super(`Ressource introuvable : ${resourceId.toString()}.`)
  }
}
