import type { Resource } from '#domain/booking/entity/resource'
import { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import type { ResourceId } from '#domain/booking/value_object/identifiers'

/** Implementation en memoire du port ResourceRepository, pour les tests. */
export class InMemoryResourceRepository extends ResourceRepository {
  readonly #resources = new Map<string, Resource>()

  constructor(resources: readonly Resource[] = []) {
    super()
    for (const resource of resources) {
      this.#resources.set(resource.id.toString(), resource)
    }
  }

  add(resource: Resource): void {
    this.#resources.set(resource.id.toString(), resource)
  }

  async ofId(id: ResourceId): Promise<Resource | null> {
    return this.#resources.get(id.toString()) ?? null
  }

  async all(): Promise<Resource[]> {
    return [...this.#resources.values()]
  }
}
