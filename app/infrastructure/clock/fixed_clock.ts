import { Clock } from '#domain/booking/port/out/clock'

/**
 * Une horloge figee, pour les tests.
 *
 * C'est la contrepartie concrete du port Clock : parce que le domaine ne lit
 * jamais l'heure lui-meme, on peut lui en imposer une et rendre deterministe
 * tout ce qui depend du temps - expiration d'un hold, seuil de penalite,
 * creneau dans le passe.
 */
export class FixedClock extends Clock {
  #now: Date

  constructor(now: Date) {
    super()
    this.#now = new Date(now.getTime())
  }

  now(): Date {
    return new Date(this.#now.getTime())
  }

  /** Avance l'horloge, pour jouer un scenario en plusieurs temps. */
  advanceByMinutes(minutes: number): void {
    this.#now = new Date(this.#now.getTime() + minutes * 60_000)
  }
}
