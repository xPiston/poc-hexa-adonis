import type { Resource } from '../../entity/resource.js'
import type { ResourceId } from '../../value_object/identifiers.js'

/** Port SORTANT : l'acces aux ressources reservables. */
export abstract class ResourceRepository {
  /** null si la ressource n'existe pas. */
  abstract ofId(id: ResourceId): Promise<Resource | null>

  abstract all(): Promise<Resource[]>
}
