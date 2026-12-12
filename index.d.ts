export interface GeoPoint {
  lat: number
  lon: number
  rad: number
}

export interface DecodeOptions {
  strict?: boolean
}

export interface GeoJSONPoint {
  type: 'Point'
  coordinates: [number, number] | number[]
}

export interface GeoJSONFeature {
  type: 'Feature'
  geometry: GeoJSONPoint
  properties?: {
    rad?: number
    [key: string]: unknown
  } | null
}

export interface BoundingBox {
  minLat: number
  maxLat: number
  minLon: number
  maxLon: number
}

export function encodePoint (lat: number, lon: number, rad?: number): string | null
export function decodePoint (objectId: string, options?: DecodeOptions): GeoPoint | Record<string, never>
export function isValid (objectId: string): boolean
export function distance (objectIdA: string, objectIdB: string): number | null
export function contains (circleObjectId: string, pointObjectId: string): boolean
export function fromGeoJSON (geoJson: GeoJSONPoint | GeoJSONFeature, rad?: number): string | null
export function toGeoJSON (objectId: string): {
  type: 'Feature'
  geometry: { type: 'Point', coordinates: [number, number] }
  properties: { rad: number }
} | null
export function toBytes (objectId: string): Uint8Array | null
export function fromBytes (bytes: Uint8Array): string | null
export function boundingBox (circleObjectId: string): BoundingBox | null
export function nearest (targetObjectId: string, candidateIds: string[]): string | null
export function filterWithin (circleObjectId: string, candidateIds: string[]): string[]
export function bearing (fromObjectId: string, toObjectId: string): number | null

declare const GeObjectId: {
  encodePoint: typeof encodePoint
  decodePoint: typeof decodePoint
  isValid: typeof isValid
  distance: typeof distance
  contains: typeof contains
  fromGeoJSON: typeof fromGeoJSON
  toGeoJSON: typeof toGeoJSON
  toBytes: typeof toBytes
  fromBytes: typeof fromBytes
  boundingBox: typeof boundingBox
  nearest: typeof nearest
  filterWithin: typeof filterWithin
  bearing: typeof bearing
}

export default GeObjectId
