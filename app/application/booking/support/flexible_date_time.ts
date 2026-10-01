/**
 * Traduit une date scalaire recue d'un adapter primaire en `Date`.
 *
 * Les adapters envoient ce que leur client leur donne : "2026-03-01T10:00:00Z",
 * "2026-03-01T10:00:00", "2026-03-01 10:00:00" ou "2026-03-01T10:00". Une date
 * SANS fuseau est interpretee en UTC, et non dans le fuseau du serveur : sans
 * cette regle, la meme requete produirait deux creneaux differents selon la
 * machine qui execute l'application.
 *
 * `new Date(string)` est volontairement evite : sa tolerance aux formats
 * inconnus ("demain", "03/01/2026") depend du moteur JavaScript et donnerait un
 * resultat different d'une implementation a l'autre.
 */
// Les fractions de seconde sont acceptees : `Date.toISOString()` en produit
// toujours, et un adapter qui relaie une date lue ailleurs - CancelBooking
// passe le creneau libere a PromoteFromWaitlist - renverrait sinon une date que
// l'application vient elle-meme d'ecrire.
const WITH_OFFSET =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/
const WITHOUT_OFFSET = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,9}))?$/

export class InvalidDateFormatException extends Error {
  constructor(readonly value: string) {
    super(`Date invalide : "${value}". Format attendu : ISO 8601.`)
    this.name = 'InvalidDateFormatException'
  }
}

export function parseFlexibleDateTime(value: string): Date {
  const raw = (value ?? '').trim()

  const withOffset = WITH_OFFSET.exec(raw)
  if (withOffset) {
    return assertReal(new Date(raw.replace(' ', 'T')), raw)
  }

  const withoutOffset = WITHOUT_OFFSET.exec(raw)
  if (withoutOffset) {
    return assertReal(new Date(`${raw.replace(' ', 'T')}Z`), raw)
  }

  throw new InvalidDateFormatException(raw)
}

/**
 * Le format peut etre bon et la date ne pas exister ("2026-02-31"), auquel cas
 * JavaScript produit un `Invalid Date` silencieux au lieu de lever.
 */
function assertReal(date: Date, raw: string): Date {
  if (Number.isNaN(date.getTime())) {
    throw new InvalidDateFormatException(raw)
  }

  return date
}
