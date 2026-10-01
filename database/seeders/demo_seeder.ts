import { BaseSeeder } from '@adonisjs/lucid/seeders'
import app from '@adonisjs/core/services/app'

import { Booking } from '#domain/booking/entity/booking'
import { Resource } from '#domain/booking/entity/resource'
import { BookingRepository } from '#domain/booking/port/out/booking_repository'
import { AttendeeId, BookingId, ResourceId } from '#domain/booking/value_object/identifiers'
import { TimeSlot } from '#domain/booking/value_object/time_slot'
import ResourceRecord from '#infrastructure/persistence/lucid/model/resource_record'
import User from '#models/user'

/**
 * Les donnees de demonstration - l'equivalent des fixtures Doctrine cote
 * Symfony et du DemoDataSeeder cote Quarkus.
 *
 * Detail qui n'en est pas un : les RESERVATIONS sont creees via le DOMAINE
 * (l'agregat puis le repository), pas par insertion brute. Une donnee de demo
 * qui contournerait la machine a etats pourrait produire un etat que
 * l'application est incapable d'atteindre, et on passerait ensuite des heures
 * a chercher pourquoi l'API refuse ce que la demo affiche. Les ressources et
 * les comptes, eux, sont de l'infrastructure : insertion directe.
 *
 * Idempotent : ne fait rien si des ressources existent deja.
 *
 * Comptes de demonstration, mot de passe `password` :
 * alice@booking.test, bob@booking.test, carol@booking.test.
 */
export default class extends BaseSeeder {
  async run() {
    const existing = await ResourceRecord.query().count('* as total')
    if (Number(existing[0].$extras.total) > 0) {
      return
    }

    const bookings = await app.container.make(BookingRepository)

    const everest = await this.#createResource('Salle Everest', 1)
    const montBlanc = await this.#createResource('Salle Mont-Blanc', 1)
    await this.#createResource('Salle Kilimandjaro', 1)
    await this.#createResource('Espace Coworking (open space)', 4)

    const alice = await this.#createUser('Alice Martin', 'alice@booking.test')
    const bob = await this.#createUser('Bob Durand', 'bob@booking.test')
    await this.#createUser('Carol Nguyen', 'carol@booking.test')

    const today = startOfTodayUtc()
    const requestedAt = addDays(today, -2)

    // Un planning deja rempli, pour que la premiere visite ne tombe pas sur une
    // grille vide.
    for (const offset of [1, 2, 3, 5]) {
      const day = addDays(today, offset)

      await bookings.save(confirmed(everest, alice, at(day, 9, 0), at(day, 10, 30), requestedAt))
      await bookings.save(confirmed(montBlanc, bob, at(day, 14, 0), at(day, 15, 0), requestedAt))
    }

    // Le scenario de liste d'attente, visible des la connexion : Everest est
    // pris demain de 11 h a 12 h par Alice, Bob attend sur le meme creneau.
    // Annuler la reservation d'Alice promeut celle de Bob, et lui envoie un
    // e-mail (visible dans Mailpit).
    const tomorrow = addDays(today, 1)
    await bookings.save(
      confirmed(everest, alice, at(tomorrow, 11, 0), at(tomorrow, 12, 0), requestedAt)
    )
    // Demandee a l'instant : une demande ancienne serait expiree par le
    // scheduler avant meme qu'on ait ouvert la page.
    await bookings.save(
      waitlisted(everest, bob, at(tomorrow, 11, 0), at(tomorrow, 12, 0), new Date())
    )
  }

  async #createResource(name: string, capacity: number): Promise<ResourceId> {
    const resource = Resource.create(ResourceId.generate(), name, capacity)

    await ResourceRecord.create({
      id: resource.id.toString(),
      name: resource.name,
      capacity: resource.capacity,
    })

    return resource.id
  }

  async #createUser(fullName: string, email: string): Promise<AttendeeId> {
    const attendeeId = AttendeeId.generate()

    await User.create({
      attendeeId: attendeeId.toString(),
      fullName,
      email,
      password: 'password',
    })

    return attendeeId
  }
}

function confirmed(
  resourceId: ResourceId,
  attendeeId: AttendeeId,
  start: Date,
  end: Date,
  requestedAt: Date
): Booking {
  const booking = Booking.request(
    BookingId.generate(),
    resourceId,
    attendeeId,
    TimeSlot.create(start, end),
    requestedAt,
    false
  )
  booking.confirm()

  return booking
}

function waitlisted(
  resourceId: ResourceId,
  attendeeId: AttendeeId,
  start: Date,
  end: Date,
  requestedAt: Date
): Booking {
  return Booking.request(
    BookingId.generate(),
    resourceId,
    attendeeId,
    TimeSlot.create(start, end),
    requestedAt,
    true
  )
}

function startOfTodayUtc(): Date {
  const now = new Date()

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

function addDays(day: Date, days: number): Date {
  return new Date(day.getTime() + days * 24 * 60 * 60 * 1000)
}

function at(day: Date, hour: number, minute: number): Date {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute))
}
