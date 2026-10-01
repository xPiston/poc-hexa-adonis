/**
 * Port SORTANT : la source de temps.
 *
 * On n'appelle JAMAIS `new Date()` dans le domaine ou dans les use cases. Le
 * temps est une DEPENDANCE injectee, ce qui rend toute la logique temporelle
 * - expiration d'un hold, penalite d'annulation, passe/futur - 100 %
 * deterministe et testable avec une horloge figee (voir FixedClock).
 */
export abstract class Clock {
  abstract now(): Date
}
