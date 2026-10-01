import { assert } from '@japa/assert'
import { apiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import type { Config } from '@japa/runner/types'
import { pluginAdonisJS } from '@japa/plugin-adonisjs'
import testUtils from '@adonisjs/core/services/test_utils'
import { authApiClient } from '@adonisjs/auth/plugins/api_client'

/**
 * Importe par bin/test.ts.
 *
 * Les quatre suites declarees dans adonisrc.ts correspondent aux quatre niveaux
 * du POC, et elles ne demandent pas la meme chose :
 *
 *   domain      - des objets purs, rien a demarrer ;
 *   application - des use cases sur adapters en memoire, rien a demarrer ;
 *   integration - le repository Lucid sur une VRAIE base PostgreSQL ;
 *   functional  - le contrat de l'API de bout en bout, serveur HTTP compris.
 *
 * Les deux premieres tournent en quelques millisecondes parce que le domaine ne
 * depend de rien. C'est le benefice le plus concret de l'architecture, et il se
 * mesure a chaque execution.
 */
export const plugins: Config['plugins'] = [
  assert(),
  apiClient(),
  pluginAdonisJS(app),
  // Ajoute `.loginAs(user)` au client HTTP : le test obtient un vrai jeton
  // plutot que de court-circuiter l'authentification.
  authApiClient(app),
]

export const runnerHooks: Required<Pick<Config, 'setup' | 'teardown'>> = {
  setup: [],
  teardown: [],
}

export const configureSuite: Config['configureSuite'] = (suite) => {
  if (suite.name === 'integration') {
    return suite.setup(() => testUtils.db().migrate())
  }

  if (suite.name === 'functional') {
    suite.setup(() => testUtils.db().migrate())

    return suite.setup(() => testUtils.httpServer().start())
  }
}
