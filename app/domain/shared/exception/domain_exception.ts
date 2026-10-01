/**
 * Racine de toutes les erreurs METIER.
 *
 * Elle existe pour que l'adapter HTTP puisse distinguer, en UN SEUL endroit
 * (app/exceptions/handler.ts), une violation de regle metier d'un bug
 * technique : la premiere se traduit par un 4xx explicite, la seconde par un
 * 500 anonyme.
 *
 * `code` est le nom stable renvoye dans le JSON (`{"error": "..."}"`) : le
 * frontend s'en sert pour reagir, il ne doit donc PAS dependre du nom de la
 * classe TypeScript (que la minification pourrait changer).
 */
export abstract class DomainException extends Error {
  abstract readonly code: string

  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}
