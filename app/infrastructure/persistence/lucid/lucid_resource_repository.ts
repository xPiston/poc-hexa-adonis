import type { Resource } from '#domain/booking/entity/resource'
import { ResourceRepository } from '#domain/booking/port/out/resource_repository'
import type { ResourceId } from '#domain/booking/value_object/identifiers'
import { ResourceMapper } from './booking_mapper.js'
import ResourceRecord from './model/resource_record.js'

/** Adapter SORTANT du port ResourceRepository, sur Lucid. */
export class LucidResourceRepository extends ResourceRepository {
  async ofId(id: ResourceId): Promise<Resource | null> {
    const record = await ResourceRecord.find(id.toString())

    return record ? ResourceMapper.toDomain(record) : null
  }

  async all(): Promise<Resource[]> {
    const records = await ResourceRecord.query().orderBy('name', 'asc')

    return records.map(ResourceMapper.toDomain)
  }
}
