export interface GeoPoint {
  lat: number
  lon: number
  rad: number
}

export interface DecodeOptions {
  strict?: boolean
}

export function encodePoint (lat: number, lon: number, rad?: number): string | null
export function decodePoint (objectId: string, options?: DecodeOptions): GeoPoint | Record<string, never>
export function isValid (objectId: string): boolean
export function distance (objectIdA: string, objectIdB: string): number | null
export function contains (circleObjectId: string, pointObjectId: string): boolean

declare const GeObjectId: {
  encodePoint: typeof encodePoint
  decodePoint: typeof decodePoint
  isValid: typeof isValid
  distance: typeof distance
  contains: typeof contains
}

export default GeObjectId
