/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.string(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']),

  /*
  |----------------------------------------------------------
  | Variables for configuring database connection
  |----------------------------------------------------------
  */
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string.optional(),
  DB_DATABASE: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Variables for configuring the mail package
  |----------------------------------------------------------
  */
  SMTP_HOST: Env.schema.string(),
  SMTP_PORT: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Les regles metier parametrables
  |----------------------------------------------------------
  |
  | Toutes optionnelles : leurs valeurs par defaut appartiennent au domaine
  | (BookingConstraints.default, CancellationPolicy.default) et non a la
  | configuration. L'environnement ne fait que les surcharger, et une
  | installation qui n'en definit aucune se comporte exactement comme les
  | versions Symfony, Quarkus et Go.
  */
  BOOKING_MIN_DURATION_MINUTES: Env.schema.number.optional(),
  BOOKING_MAX_DURATION_MINUTES: Env.schema.number.optional(),
  BOOKING_MAX_DAYS_AHEAD: Env.schema.number.optional(),
  BOOKING_PENDING_EXPIRATION_MINUTES: Env.schema.number.optional(),
  BOOKING_PENALTY_THRESHOLD_HOURS: Env.schema.number.optional(),

  /*
  |----------------------------------------------------------
  | Le canal de notification et le seed de demonstration
  |----------------------------------------------------------
  */
  BOOKING_NOTIFIER: Env.schema.enum.optional(['smtp', 'log'] as const),
  BOOKING_MAIL_FROM: Env.schema.string.optional(),
  BOOKING_BOOTSTRAP_DB: Env.schema.boolean.optional(),
})
