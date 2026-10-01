import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Les comptes applicatifs.
 *
 * `attendee_id` est le pont entre l'authentification (un concern
 * d'infrastructure : e-mail, mot de passe, jetons) et le domaine, qui ne
 * connait qu'un AttendeeId opaque. Le domaine n'a aucune idee qu'il existe une
 * table `users`, et c'est exactement ce qu'on veut.
 */
export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('attendee_id', 36).notNullable().unique()
      table.string('full_name').nullable()
      table.string('email', 254).notNullable().unique()
      table.string('password').notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
