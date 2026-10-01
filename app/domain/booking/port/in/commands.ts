/**
 * Les messages d'entree des use cases.
 *
 * Volontairement en SCALAIRES (string, boolean) : c'est un contrat neutre que
 * n'importe quel adapter primaire - controleur HTTP, commande Ace - peut
 * construire sans connaitre les types du domaine. C'est le handler applicatif
 * qui traduit ces scalaires en objets du domaine et fait respecter les
 * invariants au passage.
 */

export type CreateBookingCommand = {
  resourceId: string
  attendeeId: string
  startsAt: string
  endsAt: string
  joinWaitlistIfFull: boolean
}

export type ConfirmBookingCommand = {
  bookingId: string
}

export type CancelBookingCommand = {
  bookingId: string
}

/**
 * Demande la promotion de la liste d'attente sur une ressource, pour un creneau
 * qui vient de se liberer.
 */
export type PromoteFromWaitlistCommand = {
  resourceId: string
  startsAt: string
  endsAt: string
}
