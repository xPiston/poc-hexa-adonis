import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { parseFlexibleDateTime } from '#application/booking/support/flexible_date_time'
import { BookingRepository } from '#domain/booking/port/out/booking_repository'
import { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import { ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'
import { BookingPresenter } from '../booking_presenter.js'
import { scheduleQueryValidator } from '../validator/booking_validator.js'

/**
 * Adapter ENTRANT HTTP pour la lecture des ressources et de leur planning.
 *
 * Que du CQRS-lite : ces deux routes ne modifient rien, elles interrogent donc
 * les ports de repository sans passer par un use case.
 */
@inject()
export default class ResourceController {
  constructor(
    private readonly resources: ResourceRepository,
    private readonly bookings: BookingRepository
  ) {}

  /** GET /api/resources */
  async index({ response }: HttpContext) {
    const resources = await this.resources.all()

    return response.ok({ data: BookingPresenter.resources(resources) })
  }

  /**
   * GET /api/resources/:id/schedule?from=...&to=...
   *
   * La fenetre demandee est un TimeSlot comme un autre : construite par le
   * domaine, elle refuse d'elle-meme un intervalle a l'envers.
   */
  async schedule({ params, request, response }: HttpContext) {
    const { from, to } = await request.validateUsing(scheduleQueryValidator, {
      data: request.qs(),
    })

    // Meme lecture des dates que les use cases : une date sans fuseau est
    // interpretee en UTC, pas dans celui du serveur.
    const window = TimeSlot.create(parseFlexibleDateTime(from), parseFlexibleDateTime(to))
    const bookings = await this.bookings.overlapping(
      ResourceId.fromString(params.resourceId),
      window
    )

    return response.ok({ data: BookingPresenter.bookings(bookings) })
  }
}
