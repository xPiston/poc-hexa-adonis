import { BaseModel, column } from '@adonisjs/lucid/orm'

/** La ligne SQL d'une ressource reservable. Voir BookingRecord pour le pourquoi. */
export default class ResourceRecord extends BaseModel {
  static table = 'resources'

  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare capacity: number
}
