const DECIMAL_BASE = 10
const HEX_BASE = 16
const FRACTIONAL_LIMIT = 8

const FILL_STRING = '0'

const LAT_MARGIN = 90
const LON_MARGIN = 180

const LAT_PADDING_NUMBER = 10
const LON_PADDING_NUMBER = 10
const RAD_PADDING_NUMBER = 4

const DEFAULT_RAD = 0
const MIN_RAD = 0 // minimum hexadecimal value of radius, 0
const MAX_RAD = 65535 // maximum hexadecimal value of radius, FFFF
const DEFAULT_RAD_HEX = FILL_STRING.repeat(RAD_PADDING_NUMBER)

const MULTIPLIER = Math.pow(DECIMAL_BASE, FRACTIONAL_LIMIT)
const MAX_INTEGER_LAT = 2 * LAT_MARGIN * MULTIPLIER
const MAX_INTEGER_LON = 2 * LON_MARGIN * MULTIPLIER

const EARTH_RADIUS_METERS = 6371000
const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI
const BYTE_LENGTH = 12

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i

function validateLatLon (lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -LAT_MARGIN &&
    lat <= LAT_MARGIN &&
    lon >= -LON_MARGIN &&
    lon <= LON_MARGIN
  )
}

function validateObjectId (objectId) {
  return typeof objectId === 'string' && OBJECT_ID_REGEX.test(objectId)
}

function parseSegments (objectId) {
  return {
    unsignedIntegerLat: parseInt(objectId.slice(0, 10), HEX_BASE),
    unsignedIntegerLon: parseInt(objectId.slice(10, 20), HEX_BASE),
    signedIntegerRad: parseInt(objectId.slice(20, 24), HEX_BASE)
  }
}

function normalizeRad (rad) {
  if (!Number.isFinite(rad)) return DEFAULT_RAD
  rad = Math.floor(rad)

  if (rad < MIN_RAD) return MIN_RAD
  if (rad > MAX_RAD) return MAX_RAD

  return rad
}

function roundCoord (value) {
  return parseFloat(value.toFixed(FRACTIONAL_LIMIT))
}

function wrapLon (lon) {
  const wrapped = ((lon + 540) % 360) - 180
  return wrapped === -180 && lon > 0 ? 180 : wrapped
}

function encodePoint (lat, lon, rad) {
  if (!validateLatLon(lat, lon)) return null
  rad = normalizeRad(rad)

  const integerLat = Math.round(roundCoord(lat + LAT_MARGIN) * MULTIPLIER)
  const integerLon = Math.round(roundCoord(lon + LON_MARGIN) * MULTIPLIER)

  const latHex = integerLat.toString(HEX_BASE).padStart(LAT_PADDING_NUMBER, FILL_STRING)
  const lonHex = integerLon.toString(HEX_BASE).padStart(LON_PADDING_NUMBER, FILL_STRING)
  const radHex = rad ? rad.toString(HEX_BASE).padStart(RAD_PADDING_NUMBER, FILL_STRING) : DEFAULT_RAD_HEX

  return latHex + lonHex + radHex
}

function decodePoint (objectId, options) {
  const strict = Boolean(options && options.strict)
  if (strict ? !isValid(objectId) : !validateObjectId(objectId)) return {}

  const { unsignedIntegerLat, unsignedIntegerLon, signedIntegerRad } = parseSegments(objectId)

  return {
    lat: roundCoord((unsignedIntegerLat / MULTIPLIER) - LAT_MARGIN),
    lon: roundCoord((unsignedIntegerLon / MULTIPLIER) - LON_MARGIN),
    rad: signedIntegerRad
  }
}

function isValid (objectId) {
  if (!validateObjectId(objectId)) return false

  const { unsignedIntegerLat, unsignedIntegerLon } = parseSegments(objectId)
  return unsignedIntegerLat <= MAX_INTEGER_LAT && unsignedIntegerLon <= MAX_INTEGER_LON
}

function distance (objectIdA, objectIdB) {
  if (!isValid(objectIdA) || !isValid(objectIdB)) return null

  const pointA = decodePoint(objectIdA)
  const pointB = decodePoint(objectIdB)

  const dLat = (pointB.lat - pointA.lat) * DEG_TO_RAD
  const dLon = (pointB.lon - pointA.lon) * DEG_TO_RAD
  const lat1 = pointA.lat * DEG_TO_RAD
  const lat2 = pointB.lat * DEG_TO_RAD

  const sinDLat = Math.sin(dLat / 2)
  const sinDLon = Math.sin(dLon / 2)
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)))
}

function contains (circleObjectId, pointObjectId) {
  const dist = distance(circleObjectId, pointObjectId)
  if (dist === null) return false

  const { rad } = decodePoint(circleObjectId)
  return dist <= rad
}

function fromGeoJSON (geoJson, rad) {
  if (!geoJson || typeof geoJson !== 'object') return null

  let geometry = geoJson
  let resolvedRad = rad

  if (geoJson.type === 'Feature') {
    geometry = geoJson.geometry
    if (resolvedRad === undefined && geoJson.properties && typeof geoJson.properties.rad === 'number') {
      resolvedRad = geoJson.properties.rad
    }
  }

  if (!geometry || geometry.type !== 'Point' || !Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2) {
    return null
  }

  const [lon, lat] = geometry.coordinates
  return encodePoint(lat, lon, resolvedRad)
}

function toGeoJSON (objectId) {
  if (!isValid(objectId)) return null

  const { lat, lon, rad } = decodePoint(objectId)
  return {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [lon, lat]
    },
    properties: {
      rad
    }
  }
}

function toBytes (objectId) {
  if (!isValid(objectId)) return null

  const bytes = new Uint8Array(BYTE_LENGTH)
  for (let i = 0; i < BYTE_LENGTH; i++) {
    bytes[i] = parseInt(objectId.slice(i * 2, i * 2 + 2), HEX_BASE)
  }
  return bytes
}

function fromBytes (bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== BYTE_LENGTH) return null

  let hex = ''
  for (let i = 0; i < BYTE_LENGTH; i++) {
    hex += bytes[i].toString(HEX_BASE).padStart(2, FILL_STRING)
  }

  return isValid(hex) ? hex : null
}

function boundingBox (circleObjectId) {
  if (!isValid(circleObjectId)) return null

  const { lat, lon, rad } = decodePoint(circleObjectId)
  if (rad === 0) {
    return {
      minLat: lat,
      maxLat: lat,
      minLon: lon,
      maxLon: lon
    }
  }

  const angularRadius = rad / EARTH_RADIUS_METERS
  const dLat = angularRadius * RAD_TO_DEG
  const minLat = Math.max(-LAT_MARGIN, lat - dLat)
  const maxLat = Math.min(LAT_MARGIN, lat + dLat)

  let minLon = -LON_MARGIN
  let maxLon = LON_MARGIN

  if (minLat > -LAT_MARGIN && maxLat < LAT_MARGIN) {
    const dLonRad = Math.asin(Math.min(1, Math.sin(angularRadius) / Math.cos(lat * DEG_TO_RAD)))
    const dLon = dLonRad * RAD_TO_DEG
    minLon = wrapLon(lon - dLon)
    maxLon = wrapLon(lon + dLon)
  }

  return {
    minLat: roundCoord(minLat),
    maxLat: roundCoord(maxLat),
    minLon: roundCoord(minLon),
    maxLon: roundCoord(maxLon)
  }
}

function nearest (targetObjectId, candidateIds) {
  if (!isValid(targetObjectId) || !Array.isArray(candidateIds)) return null

  let closestId = null
  let minDistance = Infinity

  for (let i = 0; i < candidateIds.length; i++) {
    const candidateId = candidateIds[i]
    const dist = distance(targetObjectId, candidateId)
    if (dist !== null && dist < minDistance) {
      minDistance = dist
      closestId = candidateId
    }
  }

  return closestId
}

function filterWithin (circleObjectId, candidateIds) {
  if (!isValid(circleObjectId) || !Array.isArray(candidateIds)) return []
  return candidateIds.filter((candidateId) => contains(circleObjectId, candidateId))
}

function bearing (fromObjectId, toObjectId) {
  if (!isValid(fromObjectId) || !isValid(toObjectId)) return null

  const from = decodePoint(fromObjectId)
  const to = decodePoint(toObjectId)

  if (from.lat === to.lat && from.lon === to.lon) return 0

  const lat1 = from.lat * DEG_TO_RAD
  const lat2 = to.lat * DEG_TO_RAD
  const dLon = (to.lon - from.lon) * DEG_TO_RAD

  const y = Math.sin(dLon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)

  return ((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360
}

module.exports = {
  encodePoint,
  decodePoint,
  isValid,
  distance,
  contains,
  fromGeoJSON,
  toGeoJSON,
  toBytes,
  fromBytes,
  boundingBox,
  nearest,
  filterWithin,
  bearing
}
