import vine from '@vinejs/vine'

/**
 * Validation TECHNIQUE de la requete, et elle seule : presence des champs,
 * format des dates, forme de l'UUID.
 *
 * Les regles METIER - creneau dans le passe, duree hors bornes, ressource
 * complete - ne sont PAS ici. Elles vivent dans le domaine, ou elles valent
 * pour tous les adapters : la commande Ace `booking:create` n'execute pas ce
 * validateur et doit pourtant respecter exactement les memes regles.
 *
 * La frontiere est simple : ici on refuse ce qui n'est pas une requete
 * exploitable (422 avec le detail des champs), la-bas on refuse ce que le
 * metier interdit.
 */

/** ISO 8601, avec ou sans fuseau : la meme famille que parseFlexibleDateTime. */
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})?$/

export const createBookingValidator = vine.compile(
  vine.object({
    resource_id: vine.string().uuid({ version: [4] }),
    starts_at: vine.string().regex(ISO_DATE_TIME),
    ends_at: vine.string().regex(ISO_DATE_TIME),
    join_waitlist: vine.boolean().optional(),
  })
)

export const scheduleQueryValidator = vine.compile(
  vine.object({
    from: vine.string().regex(ISO_DATE_TIME),
    to: vine.string().regex(ISO_DATE_TIME),
  })
)

export const loginValidator = vine.compile(
  vine.object({
    email: vine.string().email(),
    password: vine.string().minLength(1),
  })
)
