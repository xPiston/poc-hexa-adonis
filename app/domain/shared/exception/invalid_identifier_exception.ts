import { DomainException } from './domain_exception.js'

/**
 * Levee quand une chaine ne peut pas devenir un identifiant du domaine.
 *
 * C'est une erreur de DOMAINE et non de validation de formulaire : le domaine
 * refuse de construire un objet invalide, point. L'adapter HTTP, lui, fait sa
 * propre validation technique en amont pour rendre un 422 avec le detail des
 * champs (voir ui/http/validator).
 */
export class InvalidIdentifierException extends DomainException {
  readonly code = 'InvalidIdentifierException'

  constructor(
    readonly type: string,
    readonly value: string
  ) {
    super(`Identifiant ${type} invalide : "${value}".`)
  }
}
