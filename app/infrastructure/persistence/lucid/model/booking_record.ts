import { DateTime } from 'luxon'
import { BaseModel, column } from '@adonisjs/lucid/orm'

/**
 * La ligne SQL d'une reservation - PAS l'agregat.
 *
 * On garde deux objets distincts (ce que Symfony fait aussi avec ses
 * `*Record` Doctrine) plutot que de decorer l'agregat avec les annotations de
 * l'ORM. Le cout est un mapper de quinze lignes ; le benefice est que le
 * modele metier ne se deforme pas pour plaire a une base : pas de setter
 * public parce que l'ORM en a besoin, pas de constructeur vide, pas de
 * `DateTime` Luxon qui remonte jusque dans les regles.
 */
export default class BookingRecord extends BaseModel {
  static table = 'bookings'

  /** L'identifiant vient du domaine (UUID v4), jamais d'une sequence SQL. */
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare resourceId: string

  @column()
  declare attendeeId: string

  @column.dateTime()
  declare startsAt: DateTime

  @column.dateTime()
  declare endsAt: DateTime

  @column()
  declare status: string

  @column()
  declare waitlisted: boolean

  @column.dateTime()
  declare requestedAt: DateTime
}
