/**
 * La machine a etats de la reservation.
 *
 *   EN_ATTENTE --> CONFIRMEE --> TERMINEE
 *   EN_ATTENTE --> CONFIRMEE --> ANNULEE | ANNULEE_AVEC_PENALITE
 *   EN_ATTENTE --> EXPIREE   (si non confirmee a temps)
 *
 * Les transitions AUTORISEES sont declarees une seule fois, ici. Tout le reste
 * est interdit et leve InvalidBookingTransitionException (voir Booking).
 *
 * Les valeurs sont les memes chaines que dans les versions Symfony, Quarkus et
 * Go : elles traversent l'API et le meme frontend React les affiche.
 */
export const BookingStatus = {
  Pending: 'EN_ATTENTE',
  Confirmed: 'CONFIRMEE',
  Completed: 'TERMINEE',
  Cancelled: 'ANNULEE',
  CancelledWithPenalty: 'ANNULEE_AVEC_PENALITE',
  Expired: 'EXPIREE',
} as const

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus]

const TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  [BookingStatus.Pending]: [BookingStatus.Confirmed, BookingStatus.Expired],
  [BookingStatus.Confirmed]: [
    BookingStatus.Completed,
    BookingStatus.Cancelled,
    BookingStatus.CancelledWithPenalty,
  ],
  [BookingStatus.Completed]: [],
  [BookingStatus.Cancelled]: [],
  [BookingStatus.CancelledWithPenalty]: [],
  [BookingStatus.Expired]: [],
}

export function allowedTransitionsFrom(status: BookingStatus): readonly BookingStatus[] {
  return TRANSITIONS[status]
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return TRANSITIONS[from].includes(to)
}

/** Etat terminal : plus aucune transition possible. */
export function isFinal(status: BookingStatus): boolean {
  return TRANSITIONS[status].length === 0
}

export function isCancelled(status: BookingStatus): boolean {
  return status === BookingStatus.Cancelled || status === BookingStatus.CancelledWithPenalty
}

/** Reconstruit un statut depuis le stockage, en refusant une valeur inconnue. */
export function bookingStatusFromString(value: string): BookingStatus {
  const known = Object.values(BookingStatus).find((status) => status === value)

  if (!known) {
    throw new Error(`Statut de reservation inconnu : "${value}".`)
  }

  return known
}
