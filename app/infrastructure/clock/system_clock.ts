import { Clock } from '#domain/booking/port/out/clock'

/** L'horloge reelle. Le seul endroit de l'application ou `new Date()` est appele. */
export class SystemClock extends Clock {
  now(): Date {
    return new Date()
  }
}
