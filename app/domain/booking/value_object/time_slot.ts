import { InvalidTimeSlotException } from '../exception/invalid_time_slot_exception.js'

const MINUTE_IN_MS = 60_000

/**
 * Un creneau horaire : l'intervalle immuable [start, end[.
 *
 * POURQUOI un type dedie et pas deux Date baladees ?
 *   - L'invariant "end > start" est garanti a la construction : un TimeSlot
 *     invalide ne peut jamais exister.
 *   - La logique de chevauchement (`overlaps`) vit AVEC la donnee, au lieu
 *     d'etre eparpillee dans des services. C'est le principe "Tell, don't ask".
 *
 * Convention d'intervalle : demi-ouvert [start, end[. Deux creneaux qui se
 * touchent (10h-11h et 11h-12h) NE se chevauchent PAS.
 *
 * `Date` etant muable en JavaScript, le constructeur en prend une COPIE et les
 * accesseurs en rendent une autre : sans ca, un appelant pourrait muter la date
 * d'un creneau deja construit et contourner l'invariant.
 */
export class TimeSlot {
  readonly #start: Date
  readonly #end: Date

  private constructor(start: Date, end: Date) {
    this.#start = new Date(start.getTime())
    this.#end = new Date(end.getTime())
  }

  static create(start: Date, end: Date): TimeSlot {
    if (!(end.getTime() > start.getTime())) {
      throw new InvalidTimeSlotException(start, end)
    }

    return new TimeSlot(start, end)
  }

  get start(): Date {
    return new Date(this.#start.getTime())
  }

  get end(): Date {
    return new Date(this.#end.getTime())
  }

  durationInMinutes(): number {
    return (this.#end.getTime() - this.#start.getTime()) / MINUTE_IN_MS
  }

  /**
   * Chevauchement demi-ouvert :
   * [10,11[ et [11,12[ -> false. [10,11[ et [10:30,11:30[ -> true.
   */
  overlaps(other: TimeSlot): boolean {
    return (
      this.#start.getTime() < other.end.getTime() && other.start.getTime() < this.#end.getTime()
    )
  }

  isInPast(now: Date): boolean {
    return this.#start.getTime() < now.getTime()
  }

  hasEndedBy(now: Date): boolean {
    return this.#end.getTime() <= now.getTime()
  }

  /** Minutes entre `now` et le debut du creneau (negatif s'il a deja commence). */
  minutesUntilStart(now: Date): number {
    return (this.#start.getTime() - now.getTime()) / MINUTE_IN_MS
  }

  equals(other: TimeSlot): boolean {
    return (
      this.#start.getTime() === other.start.getTime() && this.#end.getTime() === other.end.getTime()
    )
  }
}
