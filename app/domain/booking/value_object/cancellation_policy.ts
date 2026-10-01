import type { TimeSlot } from './time_slot.js'

/**
 * Au-dela du seuil, annulation libre ; en-deca, annulation AVEC PENALITE.
 *
 * On encapsule la regle "24 h" dans un type configurable plutot que de la coder
 * en dur, pour deux raisons :
 *   - Reutilisabilite : un cabinet medical voudra 48 h, un pret de materiel 2 h.
 *   - Testabilite : on injecte une politique deterministe dans les tests.
 */
export class CancellationPolicy {
  constructor(readonly penaltyThresholdMinutes: number) {}

  static fromHours(thresholdHours: number): CancellationPolicy {
    return new CancellationPolicy(thresholdHours * 60)
  }

  /** Par defaut : penalite si l'annulation intervient a moins de 24 h. */
  static default(): CancellationPolicy {
    return CancellationPolicy.fromHours(24)
  }

  /** Une penalite s'applique si le creneau debute dans MOINS que le seuil. */
  appliesPenalty(slot: TimeSlot, now: Date): boolean {
    return slot.minutesUntilStart(now) < this.penaltyThresholdMinutes
  }
}
