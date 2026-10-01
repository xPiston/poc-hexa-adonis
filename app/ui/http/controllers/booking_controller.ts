import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import {
  CancelBookingUseCase,
  ConfirmBookingUseCase,
  CreateBookingUseCase,
} from '#domain/booking/port/in/use_cases'
import { BookingRepository } from '#domain/booking/port/out/booking_repository'
import { AttendeeId, BookingId } from '#domain/booking/value_object/identifiers'
import { BookingPresenter } from '../booking_presenter.js'
import { createBookingValidator } from '../validator/booking_validator.js'

/**
 * Adapter ENTRANT HTTP du contexte Reservation.
 *
 * Il depend des PORTS (classes abstraites) et jamais des handlers concrets :
 * `@inject()` demande au conteneur un `CreateBookingUseCase`, c'est la
 * composition root qui decide lequel arrive. Le meme use case est aussi expose
 * en ligne de commande - un coeur, plusieurs adapters entrants.
 *
 * Les ECRITURES passent par les ports entrants ; les LECTURES interrogent
 * directement le repository (CQRS-lite), parce qu'un use case qui ne ferait que
 * relayer une requete de lecture n'apporterait rien.
 *
 * Aucun try/catch : les exceptions metier remontent et sont traduites en codes
 * HTTP en un seul endroit, dans app/exceptions/handler.ts.
 */
@inject()
export default class BookingController {
  constructor(
    private readonly createBooking: CreateBookingUseCase,
    private readonly confirmBooking: ConfirmBookingUseCase,
    private readonly cancelBooking: CancelBookingUseCase,
    private readonly bookings: BookingRepository
  ) {}

  /** GET /api/bookings - les reservations du participant authentifie. */
  async index({ auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const bookings = await this.bookings.forAttendee(AttendeeId.fromString(user.attendeeId))

    return response.ok({ data: BookingPresenter.bookings(bookings) })
  }

  /** POST /api/bookings */
  async store({ auth, request, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(createBookingValidator)

    const result = await this.createBooking.handle({
      resourceId: payload.resource_id,
      attendeeId: user.attendeeId,
      startsAt: payload.starts_at,
      endsAt: payload.ends_at,
      joinWaitlistIfFull: payload.join_waitlist ?? false,
    })

    return response.created({ data: await this.#present(result.bookingId) })
  }

  /** POST /api/bookings/:id/confirm */
  async confirm({ params, response }: HttpContext) {
    const result = await this.confirmBooking.handle({ bookingId: params.id })

    return response.ok({ data: await this.#present(result.bookingId) })
  }

  /** POST /api/bookings/:id/cancel */
  async cancel({ params, response }: HttpContext) {
    const result = await this.cancelBooking.handle({ bookingId: params.id })

    return response.ok({
      id: result.bookingId,
      status: result.status,
      penalty_applied: result.penaltyApplied,
      promoted_booking_id: result.promotedBookingId,
    })
  }

  /**
   * Le use case rend un resultat neutre (identifiant + statut) ; l'API, elle,
   * rend la reservation complete. On la relit donc apres l'ecriture plutot que
   * d'enrichir le resultat du use case, qui n'a pas a connaitre la forme du
   * JSON.
   */
  async #present(bookingId: string) {
    const booking = await this.bookings.ofId(BookingId.fromString(bookingId))

    return booking ? BookingPresenter.booking(booking) : null
  }
}
