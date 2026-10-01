import app from '@adonisjs/core/services/app'
import { HttpContext, ExceptionHandler } from '@adonisjs/core/http'

import { ApplicationException } from '#application/booking/exception/application_exceptions'
import { InvalidDateFormatException } from '#application/booking/support/flexible_date_time'
import { DomainException } from '#domain/shared/exception/domain_exception'
import {
  CannotCancelBookingException,
  InvalidBookingTransitionException,
  NotWaitlistedException,
  OverlappingBookingException,
} from '#domain/booking/exception/booking_exceptions'

/**
 * La traduction des erreurs METIER en reponses HTTP, en UN SEUL endroit.
 *
 * C'est l'equivalent AdonisJS du `DomainExceptionListener` de Symfony et du
 * `DomainExceptionMapper` de Quarkus. Le domaine leve des exceptions qui
 * parlent metier ; c'est ici, et nulle part ailleurs, qu'elles deviennent des
 * codes de statut. Aucun controleur n'a de try/catch, et le domaine n'a jamais
 * entendu parler de "409".
 *
 * La regle de traduction :
 *   409 Conflict           - l'etat du monde s'oppose a l'action (place prise,
 *                            transition interdite, annulation trop tardive) ;
 *   422 Unprocessable      - la demande elle-meme est invalide (creneau dans le
 *                            passe, duree hors bornes, identifiant malforme) ;
 *   404 Not Found          - l'objet demande n'existe pas (erreur APPLICATIVE,
 *                            pas metier) ;
 *   500                    - tout le reste, c'est-a-dire un bug, et on ne
 *                            renvoie alors aucun detail.
 */
const CONFLICT = [
  OverlappingBookingException,
  InvalidBookingTransitionException,
  CannotCancelBookingException,
  NotWaitlistedException,
]

export default class HttpExceptionHandler extends ExceptionHandler {
  protected debug = !app.inProduction

  async handle(error: unknown, ctx: HttpContext) {
    if (error instanceof DomainException) {
      const status = CONFLICT.some((type) => error instanceof type) ? 409 : 422

      return ctx.response.status(status).send({ error: error.code, message: error.message })
    }

    if (error instanceof ApplicationException) {
      return ctx.response.status(404).send({ error: error.code, message: error.message })
    }

    // Une date au bon format mais inexistante ("2026-02-31") echoue dans la
    // couche application, apres la validation de la requete.
    if (error instanceof InvalidDateFormatException) {
      return ctx.response
        .status(422)
        .send({ error: 'InvalidDateFormatException', message: error.message })
    }

    return super.handle(error, ctx)
  }

  async report(error: unknown, ctx: HttpContext) {
    // Une regle metier violee est un fonctionnement NORMAL de l'application :
    // la journaliser comme une erreur noierait les vrais incidents.
    if (error instanceof DomainException || error instanceof ApplicationException) {
      return
    }

    return super.report(error, ctx)
  }
}
