// The Payload instance for our own route handlers and endpoints: one call instead of repeating
// the config import everywhere. Payload caches the instance, so calling it per request is cheap.
import configPromise from '@payload-config'
import { getPayload, type Payload } from 'payload'

export function getPayloadClient(): Promise<Payload> {
  return getPayload({ config: configPromise })
}
