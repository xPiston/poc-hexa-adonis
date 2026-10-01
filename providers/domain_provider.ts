import type { ApplicationService } from '@adonisjs/core/types'

import { CancelBookingHandler } from '#application/booking/cancel_booking/cancel_booking_handler'
import { ConfirmBookingHandler } from '#application/booking/confirm_booking/confirm_booking_handler'
import { CreateBookingHandler } from '#application/booking/create_booking/create_booking_handler'
import { ExpirePendingBookingsHandler } from '#application/booking/expire_pending_bookings/expire_pending_bookings_handler'
import { PromoteFromWaitlistHandler } from '#application/booking/promote_from_waitlist/promote_from_waitlist_handler'
import {
  CancelBookingUseCase,
  ConfirmBookingUseCase,
  CreateBookingUseCase,
  ExpirePendingBookingsUseCase,
  PromoteFromWaitlistUseCase,
} from '#domain/booking/port/in/use_cases'
import { BookingRepository } from '#domain/booking/port/out/booking_repository'
import { Clock } from '#domain/booking/port/out/clock'
import { Notifier } from '#domain/booking/port/out/notifier'
import { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import { SlotAvailabilityChecker } from '#domain/booking/service/slot_availability_checker'
import { WaitlistPromotionService } from '#domain/booking/service/waitlist_promotion_service'
import { BookingConstraints } from '#domain/booking/value_object/booking_constraints'
import { CancellationPolicy } from '#domain/booking/value_object/cancellation_policy'
import { SystemClock } from '#infrastructure/clock/system_clock'
import { LogNotifier } from '#infrastructure/notification/log_notifier'
import { MailNotifier } from '#infrastructure/notification/mail_notifier'
import { LucidBookingRepository } from '#infrastructure/persistence/lucid/lucid_booking_repository'
import { LucidResourceRepository } from '#infrastructure/persistence/lucid/lucid_resource_repository'
import User from '#models/user'
import env from '#start/env'

/**
 * LA COMPOSITION ROOT.
 *
 * C'est le seul fichier de l'application qui connaisse les deux cotes de chaque
 * port : l'interface declaree par le domaine, et l'adapter qui l'implemente.
 * Changer PostgreSQL pour autre chose, ou l'e-mail pour un SMS, se fait ici et
 * nulle part ailleurs - ni le domaine ni les use cases ne bougent.
 *
 * C'est l'equivalent AdonisJS de `config/services.yaml` cote Symfony, de
 * `CompositionRoot.java` cote Quarkus et de `config/container.go` cote Go.
 *
 * Noter que les handlers applicatifs sont instancies A LA MAIN, par de simples
 * `new`. Ils n'ont aucun decorateur `@inject`, et c'est deliberate : une
 * annotation du framework dans la couche application la rendrait dependante
 * d'AdonisJS, ce que la regle d'architecture interdit (voir
 * `.dependency-cruiser.cjs`). Le conteneur IoC sert aux ADAPTERS, pas au coeur.
 */
export default class DomainProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    // --- Value objects de configuration -------------------------------------
    // Les regles sont parametrables par l'environnement, mais leurs valeurs par
    // defaut vivent dans le domaine (BookingConstraints.default), pas ici.
    const defaults = BookingConstraints.default()
    const constraints = new BookingConstraints(
      env.get('BOOKING_MIN_DURATION_MINUTES', defaults.minDurationMinutes),
      env.get('BOOKING_MAX_DURATION_MINUTES', defaults.maxDurationMinutes),
      env.get('BOOKING_MAX_DAYS_AHEAD', defaults.maxDaysAhead),
      env.get('BOOKING_PENDING_EXPIRATION_MINUTES', defaults.pendingExpirationMinutes)
    )
    const policy = CancellationPolicy.fromHours(env.get('BOOKING_PENALTY_THRESHOLD_HOURS', 24))

    // --- Ports SORTANTS -> adapters d'infrastructure ------------------------
    this.app.container.singleton(BookingRepository, async () => new LucidBookingRepository())
    this.app.container.singleton(ResourceRepository, async () => new LucidResourceRepository())
    this.app.container.singleton(Clock, async () => new SystemClock())
    this.app.container.singleton(Notifier, async () => this.#makeNotifier())

    // --- Services de domaine ------------------------------------------------
    this.app.container.singleton(SlotAvailabilityChecker, async () => new SlotAvailabilityChecker())
    this.app.container.singleton(
      WaitlistPromotionService,
      async (resolver) => new WaitlistPromotionService(await resolver.make(SlotAvailabilityChecker))
    )

    // --- Ports ENTRANTS -> handlers applicatifs -----------------------------
    this.app.container.singleton(
      CreateBookingUseCase,
      async (resolver) =>
        new CreateBookingHandler(
          await resolver.make(BookingRepository),
          await resolver.make(ResourceRepository),
          await resolver.make(SlotAvailabilityChecker),
          await resolver.make(Clock),
          constraints
        )
    )

    this.app.container.singleton(
      ConfirmBookingUseCase,
      async (resolver) =>
        new ConfirmBookingHandler(
          await resolver.make(BookingRepository),
          await resolver.make(ResourceRepository),
          await resolver.make(SlotAvailabilityChecker)
        )
    )

    this.app.container.singleton(
      PromoteFromWaitlistUseCase,
      async (resolver) =>
        new PromoteFromWaitlistHandler(
          await resolver.make(BookingRepository),
          await resolver.make(ResourceRepository),
          await resolver.make(WaitlistPromotionService),
          await resolver.make(Notifier)
        )
    )

    // CancelBooking recoit le PORT PromoteFromWaitlistUseCase, pas le handler
    // concret : les use cases se composent par leurs interfaces.
    this.app.container.singleton(
      CancelBookingUseCase,
      async (resolver) =>
        new CancelBookingHandler(
          await resolver.make(BookingRepository),
          await resolver.make(PromoteFromWaitlistUseCase),
          await resolver.make(Clock),
          policy
        )
    )

    this.app.container.singleton(
      ExpirePendingBookingsUseCase,
      async (resolver) =>
        new ExpirePendingBookingsHandler(
          await resolver.make(BookingRepository),
          await resolver.make(Clock),
          constraints
        )
    )
  }

  /**
   * Migrations + donnees de demonstration, une fois l'application prete.
   *
   * `docker compose up` doit suffire : c'est le contrat que les quatre
   * implementations du POC tiennent, chacune avec les moyens de sa pile.
   */
  async ready() {
    if (this.app.getEnvironment() === 'test' || !env.get('BOOKING_BOOTSTRAP_DB', false)) {
      return
    }

    const { DatabaseBootstrapper } = await import('#infrastructure/bootstrap/database_bootstrapper')
    const { default: db } = await import('@adonisjs/lucid/services/db')

    await new DatabaseBootstrapper(this.app, db).run()
  }

  /**
   * Le canal de notification se choisit par l'environnement. Le domaine ne voit
   * qu'un `Notifier` dans les deux cas - c'est exactement ce qu'un port doit
   * permettre.
   */
  async #makeNotifier(): Promise<Notifier> {
    const { default: logger } = await import('@adonisjs/core/services/logger')

    if (env.get('BOOKING_NOTIFIER', 'smtp') === 'log') {
      return new LogNotifier(logger)
    }

    const { default: mail } = await import('@adonisjs/mail/services/main')

    return new MailNotifier(
      mail,
      env.get('BOOKING_MAIL_FROM', 'no-reply@booking.test'),
      async (attendeeId) => {
        const user = await User.findBy('attendee_id', attendeeId)

        return user?.email ?? null
      }
    )
  }
}
