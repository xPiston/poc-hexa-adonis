import type { HttpContext } from '@adonisjs/core/http'

import User from '#models/user'
import { loginValidator } from '../validator/booking_validator.js'

/**
 * Adapter ENTRANT d'AUTHENTIFICATION : jetons Bearer.
 *
 * Hors coeur metier, volontairement. Le domaine ne connait qu'un AttendeeId
 * opaque et n'a jamais entendu parler de mot de passe ni de jeton ; ce
 * controleur est donc le seul a toucher au modele User, et il ne figure dans
 * aucun port.
 */
export default class AuthController {
  /** POST /api/login */
  async login({ request, response }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)

    const user = await User.verifyCredentials(email, password)
    const token = await User.accessTokens.create(user)

    return response.ok({
      token: token.value!.release(),
      user: this.#present(user),
    })
  }

  /** GET /api/me */
  async me({ auth, response }: HttpContext) {
    return response.ok({ user: this.#present(auth.getUserOrFail()) })
  }

  /** POST /api/logout */
  async logout({ auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    await User.accessTokens.delete(user, user.currentAccessToken.identifier)

    return response.noContent()
  }

  #present(user: User) {
    return {
      id: String(user.id),
      name: user.fullName ?? '',
      email: user.email,
      attendee_id: user.attendeeId,
    }
  }
}
