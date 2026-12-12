export interface GeoPoint {
  lat: number
  lon: number
  rad: number
}

export function encodePoint (lat: number, lon: number, rad?: number): string | null
export function decodePoint (objectId: string): GeoPoint | Record<string, never>

declare const GeObjectId: {
  encodePoint: typeof encodePoint
  decodePoint: typeof decodePoint
}

export default GeObjectId
