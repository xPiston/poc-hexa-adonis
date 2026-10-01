import type {
  CancelBookingCommand,
  ConfirmBookingCommand,
  CreateBookingCommand,
  PromoteFromWaitlistCommand,
} from './commands.js'
import type {
  BookingResult,
  CancellationResult,
  ExpirationResult,
  PromotionResult,
} from './results.js'

/**
 * Ports ENTRANTS (driving ports) : un port par use case.
 *
 * Les adapters primaires - controleur HTTP, commande Ace - dependent de CES
 * classes abstraites, jamais des handlers concrets (app/application). Le
 * branchement port -> implementation se fait dans la composition root
 * (providers/domain_provider.ts). On peut donc remplacer une implementation
 * sans toucher a un seul adapter.
 *
 * Classes abstraites plutot qu'interfaces, pour la meme raison que les ports
 * sortants : il faut un objet existant a l'execution pour servir de cle au
 * conteneur IoC.
 */

export abstract class CreateBookingUseCase {
  abstract handle(command: CreateBookingCommand): Promise<BookingResult>
}

export abstract class ConfirmBookingUseCase {
  abstract handle(command: ConfirmBookingCommand): Promise<BookingResult>
}

export abstract class CancelBookingUseCase {
  abstract handle(command: CancelBookingCommand): Promise<CancellationResult>
}

/**
 * Declenche par un adapter HTTP ET par CancelBookingUseCase : les use cases se
 * composent entre eux par leurs interfaces, exactement comme les adapters.
 */
export abstract class PromoteFromWaitlistUseCase {
  abstract handle(command: PromoteFromWaitlistCommand): Promise<PromotionResult>
}

/**
 * Declenche par un adapter entrant NON-HTTP : la commande Ace
 * `booking:expire-pending`, planifiee par le conteneur scheduler. Meme use
 * case, adapter different - la demonstration "un coeur, plusieurs adapters
 * entrants".
 */
export abstract class ExpirePendingBookingsUseCase {
  abstract handle(): Promise<ExpirationResult>
}
