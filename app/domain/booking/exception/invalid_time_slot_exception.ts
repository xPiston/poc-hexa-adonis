import { DomainException } from '../../shared/exception/domain_exception.js'

/**
 * Les bornes fournies ne forment pas un intervalle valide.
 *
 * Dans son propre fichier, et pas avec les autres exceptions du contexte, pour
 * une raison concrete : `TimeSlot` la leve, et plusieurs des autres exceptions
 * portent un `TimeSlot` pour se decrire. Les laisser ensemble ferait un cycle
 * d'imports entre les deux modules - ce que `npm run test:arch` refuse, a juste
 * titre. La separer casse le cycle sans rien deplacer dans le modele.
 *
 * Elle reste reexportee par `booking_exceptions.ts`, pour que le reste du code
 * n'ait qu'un seul endroit ou aller chercher les erreurs du contexte.
 */
export class InvalidTimeSlotException extends DomainException {
  readonly code = 'InvalidTimeSlotException'

  constructor(
    readonly start: Date,
    readonly end: Date
  ) {
    super(
      `Creneau invalide : la fin (${end.toISOString()}) doit etre strictement posterieure au debut (${start.toISOString()}).`
    )
  }
}
