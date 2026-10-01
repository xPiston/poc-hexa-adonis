import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

import { Resource } from '#domain/booking/entity/resource'
import { AttendeeId, ResourceId } from '#domain/booking/value_object/identifiers'
import ResourceRecord from '#infrastructure/persistence/lucid/model/resource_record'
import User from '#models/user'

/**
 * Le CONTRAT de l'API REST, de bout en bout : vrai serveur HTTP, vraie base,
 * vrais jetons.
 *
 * Ces tests ne connaissent ni les use cases ni les entites - uniquement des
 * URL, des codes de statut et du JSON. C'est voulu : ce sont exactement les
 * memes assertions que celles des versions Symfony, Quarkus et Go, parce que
 * c'est le meme contrat. Le frontend React branche sur l'une ou l'autre ne voit
 * aucune difference.
 */
async function createUser(email: string): Promise<User> {
  return User.create({
    attendeeId: AttendeeId.generate().toString(),
    fullName: 'Alice Martin',
    email,
    password: 'password',
  })
}

async function createResource(name = 'Salle Everest', capacity = 1): Promise<string> {
  const resource = Resource.create(ResourceId.generate(), name, capacity)

  await ResourceRecord.create({
    id: resource.id.toString(),
    name: resource.name,
    capacity: resource.capacity,
  })

  return resource.id.toString()
}

/** Les dates du scenario sont toujours dans le futur, sinon le domaine refuse. */
function futureSlot(dayOffset = 2, startHour = 10, endHour = 11) {
  const day = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000)

  return {
    starts_at: new Date(
      Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), startHour)
    ).toISOString(),
    ends_at: new Date(
      Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), endHour)
    ).toISOString(),
  }
}

test.group('API - authentification', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('rend un jeton et le participant', async ({ client, assert }) => {
    await createUser('alice@booking.test')

    const response = await client
      .post('/api/login')
      .json({ email: 'alice@booking.test', password: 'password' })

    response.assertStatus(200)
    assert.isString(response.body().token)
    assert.equal(response.body().user.email, 'alice@booking.test')
    assert.isString(response.body().user.attendee_id)
  })

  test('refuse un mot de passe faux', async ({ client }) => {
    await createUser('alice@booking.test')

    const response = await client
      .post('/api/login')
      .json({ email: 'alice@booking.test', password: 'mauvais' })

    response.assertStatus(400)
  })

  test('protege les routes qui l exigent, et seulement elles', async ({ client }) => {
    await createResource()

    // Publique, comme le `public_access` du security.yaml cote Symfony.
    const resources = await client.get('/api/resources')
    resources.assertStatus(200)

    const bookings = await client.get('/api/bookings')
    bookings.assertStatus(401)
  })
})

test.group('API - reservations', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('cree un hold EN_ATTENTE puis le confirme', async ({ client, assert }) => {
    const user = await createUser('alice@booking.test')
    const resourceId = await createResource()

    const created = await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: resourceId, ...futureSlot() })

    created.assertStatus(201)
    assert.equal(created.body().data.status, 'EN_ATTENTE')
    assert.isFalse(created.body().data.waitlisted)
    assert.equal(created.body().data.resource_id, resourceId)

    const confirmed = await client
      .post(`/api/bookings/${created.body().data.id}/confirm`)
      .loginAs(user)

    confirmed.assertStatus(200)
    assert.equal(confirmed.body().data.status, 'CONFIRMEE')
  })

  test('refuse un creneau deja pris avec un 409', async ({ client, assert }) => {
    const user = await createUser('alice@booking.test')
    const resourceId = await createResource()
    const slot = futureSlot()

    const first = await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: resourceId, ...slot })
    await client.post(`/api/bookings/${first.body().data.id}/confirm`).loginAs(user)

    const second = await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: resourceId, ...slot })

    second.assertStatus(409)
    assert.equal(second.body().error, 'OverlappingBookingException')
  })

  test('accepte la liste d attente quand le client la demande', async ({ client, assert }) => {
    const user = await createUser('alice@booking.test')
    const resourceId = await createResource()
    const slot = futureSlot()

    const first = await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: resourceId, ...slot })
    await client.post(`/api/bookings/${first.body().data.id}/confirm`).loginAs(user)

    const waiting = await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: resourceId, ...slot, join_waitlist: true })

    waiting.assertStatus(201)
    assert.isTrue(waiting.body().data.waitlisted)
  })

  /**
   * Le scenario complet : annuler libere la place, la liste d'attente est
   * promue automatiquement, et l'API le dit dans sa reponse. Un seul appel
   * HTTP met en jeu deux use cases et un service de domaine.
   */
  test('l annulation promeut la liste d attente et le signale', async ({ client, assert }) => {
    const holder = await createUser('alice@booking.test')
    const waiter = await createUser('bob@booking.test')
    const resourceId = await createResource()
    const slot = futureSlot(5)

    const held = await client
      .post('/api/bookings')
      .loginAs(holder)
      .json({ resource_id: resourceId, ...slot })
    await client.post(`/api/bookings/${held.body().data.id}/confirm`).loginAs(holder)

    const waiting = await client
      .post('/api/bookings')
      .loginAs(waiter)
      .json({ resource_id: resourceId, ...slot, join_waitlist: true })

    const cancelled = await client
      .post(`/api/bookings/${held.body().data.id}/cancel`)
      .loginAs(holder)

    cancelled.assertStatus(200)
    assert.equal(cancelled.body().status, 'ANNULEE')
    assert.isFalse(cancelled.body().penalty_applied)
    assert.equal(cancelled.body().promoted_booking_id, waiting.body().data.id)

    const mine = await client.get('/api/bookings').loginAs(waiter)
    assert.equal(mine.body().data[0].status, 'CONFIRMEE')
  })

  test('refuse un creneau dans le passe avec un 422', async ({ client, assert }) => {
    const user = await createUser('alice@booking.test')
    const resourceId = await createResource()

    const response = await client.post('/api/bookings').loginAs(user).json({
      resource_id: resourceId,
      starts_at: '2020-01-01T10:00:00Z',
      ends_at: '2020-01-01T11:00:00Z',
    })

    response.assertStatus(422)
    assert.equal(response.body().error, 'BookingInThePastException')
  })

  test('refuse une requete malformee avant meme d atteindre le domaine', async ({ client }) => {
    const user = await createUser('alice@booking.test')

    const response = await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: 'pas-un-uuid', starts_at: 'demain', ends_at: '' })

    response.assertStatus(422)
  })

  test('rend 404 pour une reservation inconnue', async ({ client, assert }) => {
    const user = await createUser('alice@booking.test')

    const response = await client
      .post('/api/bookings/0f3bb0e4-5d2a-4c1e-9f6a-7b2d8c4e1a90/confirm')
      .loginAs(user)

    response.assertStatus(404)
    assert.equal(response.body().error, 'BookingNotFoundException')
  })

  test('ne montre a chacun que ses propres reservations', async ({ client, assert }) => {
    const alice = await createUser('alice@booking.test')
    const bob = await createUser('bob@booking.test')
    const resourceId = await createResource('Espace Coworking', 4)

    await client
      .post('/api/bookings')
      .loginAs(alice)
      .json({ resource_id: resourceId, ...futureSlot(3) })

    const bobsBookings = await client.get('/api/bookings').loginAs(bob)

    assert.isEmpty(bobsBookings.body().data)
  })
})

test.group('API - planning', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('rend les reservations qui chevauchent la fenetre demandee', async ({ client, assert }) => {
    const user = await createUser('alice@booking.test')
    const resourceId = await createResource()
    const slot = futureSlot(2)

    await client
      .post('/api/bookings')
      .loginAs(user)
      .json({ resource_id: resourceId, ...slot })

    const day = slot.starts_at.slice(0, 10)
    const schedule = await client
      .get(`/api/resources/${resourceId}/schedule`)
      .loginAs(user)
      .qs({ from: `${day}T00:00:00Z`, to: `${day}T23:59:00Z` })

    schedule.assertStatus(200)
    assert.lengthOf(schedule.body().data, 1)
  })

  test('exige les parametres from et to', async ({ client }) => {
    const user = await createUser('alice@booking.test')
    const resourceId = await createResource()

    const response = await client.get(`/api/resources/${resourceId}/schedule`).loginAs(user)

    response.assertStatus(422)
  })
})
