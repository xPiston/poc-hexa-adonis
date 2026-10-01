/*
|--------------------------------------------------------------------------
| Les routes de l'API
|--------------------------------------------------------------------------
|
| Le contrat expose ici est identique a celui des versions Symfony, Quarkus et
| Go - memes chemins, memes enveloppes JSON, meme snake_case - ce qui permet au
| MEME frontend React de servir les quatre implementations.
|
| L'authentification et l'autorisation sont separees : seules les routes qui
| l'exigent portent le middleware `auth`. La liste des ressources reste
| publique, comme le `public_access` du security.yaml cote Symfony.
|
*/

import router from '@adonisjs/core/services/router'
import { middleware } from './kernel.js'

const AuthController = () => import('#ui/http/controllers/auth_controller')
const BookingController = () => import('#ui/http/controllers/booking_controller')
const ResourceController = () => import('#ui/http/controllers/resource_controller')

router
  .group(() => {
    // --- Authentification ---------------------------------------------------
    router.post('/login', [AuthController, 'login'])
    router.get('/me', [AuthController, 'me']).use(middleware.auth())
    router.post('/logout', [AuthController, 'logout']).use(middleware.auth())

    // --- Ressources : la liste est publique, le planning demande un jeton ----
    router.get('/resources', [ResourceController, 'index'])
    router
      .get('/resources/:resourceId/schedule', [ResourceController, 'schedule'])
      .use(middleware.auth())

    // --- Reservations : tout demande un jeton -------------------------------
    router
      .group(() => {
        router.get('/bookings', [BookingController, 'index'])
        router.post('/bookings', [BookingController, 'store'])
        router.post('/bookings/:id/confirm', [BookingController, 'confirm'])
        router.post('/bookings/:id/cancel', [BookingController, 'cancel'])
      })
      .use(middleware.auth())
  })
  .prefix('/api')
