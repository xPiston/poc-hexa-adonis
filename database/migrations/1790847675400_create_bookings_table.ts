import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Le schema du contexte Reservation.
 *
 * Les deux tables sont le reflet des agregats, pas l'inverse : les identifiants
 * sont des UUID produits par le domaine (et non des `increments` produits par
 * la base), et `status` stocke la valeur de la machine a etats telle quelle.
 * Aucune contrainte ne duplique une regle metier - la base ne sait pas qu'une
 * reservation EXPIREE ne peut plus etre confirmee, c'est l'agregat qui le sait.
 *
 * Les index, eux, servent les trois lectures que les repositories font vraiment :
 * le planning d'une ressource, la moisson des holds expirables, et "mes
 * reservations".
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('resources', (table) => {
      table.string('id', 36).notNullable().primary()
      table.string('name').notNullable()
      table.integer('capacity').notNullable()
    })

    this.schema.createTable('bookings', (table) => {
      table.string('id', 36).notNullable().primary()
      table.string('resource_id', 36).notNullable()
      table.string('attendee_id', 36).notNullable()
      table.timestamp('starts_at', { useTz: true }).notNullable()
      table.timestamp('ends_at', { useTz: true }).notNullable()
      table.string('status', 40).notNullable()
      table.boolean('waitlisted').notNullable()
      table.timestamp('requested_at', { useTz: true }).notNullable()

      table.index(['resource_id', 'starts_at', 'ends_at'], 'idx_bookings_resource_slot')
      table.index(['status', 'requested_at'], 'idx_bookings_status_requested')
      table.index(['attendee_id'], 'idx_bookings_attendee')
    })
  }

  async down() {
    this.schema.dropTable('bookings')
    this.schema.dropTable('resources')
  }
}
