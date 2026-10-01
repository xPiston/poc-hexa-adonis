import { randomUUID } from 'node:crypto'

import { InvalidIdentifierException } from '../exception/invalid_identifier_exception.js'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * Base des identifiants types du domaine (BookingId, ResourceId, AttendeeId).
 *
 * POURQUOI un type dedie plutot qu'une simple string ?
 *   - Type-safety : une fonction qui attend un BookingId ne peut PAS recevoir
 *     un ResourceId, meme si les deux sont des UUID. TypeScript attrape la
 *     faute a la compilation.
 *
 *     Attention : en TypeScript le typage est STRUCTUREL. Deux classes avec
 *     les memes champs seraient interchangeables ; c'est le champ prive
 *     `#brand` de chaque sous-classe qui les rend reellement distinctes
 *     (nominal typing), sans quoi la garantie ci-dessus serait une illusion.
 *   - Validation centralisee : un identifiant invalide ne peut jamais exister
 *     en memoire (fail-fast dans `fromString`).
 *
 * La generation d'UUID v4 vient de `node:crypto` (bibliotheque standard), pas
 * d'un paquet tiers : le domaine reste litteralement SANS dependance.
 */
export abstract class Identifier {
  protected constructor(readonly value: string) {}

  toString(): string {
    return this.value
  }

  equals(other: Identifier): boolean {
    return this.constructor === other.constructor && this.value === other.value
  }

  /**
   * Valide une chaine pour le compte d'une sous-classe. `type` ne sert qu'au
   * message d'erreur : on ne lit jamais le nom de la classe, qu'un bundler
   * pourrait renommer.
   */
  protected static assertValid(type: string, value: string): string {
    const trimmed = value?.trim() ?? ''

    if (!UUID_V4.test(trimmed)) {
      throw new InvalidIdentifierException(type, value ?? '')
    }

    return trimmed.toLowerCase()
  }

  /**
   * Nomme `newUuid` et non `generate` : chaque sous-classe expose son propre
   * `generate()` qui rend un identifiant TYPE, et les deux signatures se
   * contrediraient.
   */
  protected static newUuid(): string {
    return randomUUID()
  }
}
