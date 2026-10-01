import { DateTime } from 'luxon'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'

const AuthFinder = withAuthFinder(() => hash.use('scrypt'), {
  uids: ['email'],
  passwordColumnName: 'password',
})

/**
 * Le compte applicatif : authentification, hors coeur metier.
 *
 * Le domaine ne connait que `attendeeId`, un identifiant opaque. Ce modele est
 * le seul endroit qui sache qu'un participant a aussi un e-mail, un mot de
 * passe et des jetons d'API - raison pour laquelle il vit dans app/models (un
 * concern d'infrastructure impose par @adonisjs/auth) et non dans le domaine.
 */
export default class User extends compose(BaseModel, AuthFinder) {
  @column({ isPrimary: true })
  declare id: number

  /** Le pont vers le domaine : c'est ce que l'agregat Booking porte. */
  @column()
  declare attendeeId: string

  @column()
  declare fullName: string | null

  @column()
  declare email: string

  @column({ serializeAs: null })
  declare password: string

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  static accessTokens = DbAccessTokensProvider.forModel(User)
}
