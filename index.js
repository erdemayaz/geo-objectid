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

function normalizeRad (rad) {
  if (!Number.isFinite(rad)) return DEFAULT_RAD
  rad = Math.floor(rad)

  if (rad < MIN_RAD) return MIN_RAD
  if (rad > MAX_RAD) return MAX_RAD

  return rad
}

function encodePoint (lat, lon, rad) {
  if (!validateLatLon(lat, lon)) return null
  rad = normalizeRad(rad)

  const integerLat = Math.round(parseFloat((lat + LAT_MARGIN).toFixed(FRACTIONAL_LIMIT)) * MULTIPLIER)
  const integerLon = Math.round(parseFloat((lon + LON_MARGIN).toFixed(FRACTIONAL_LIMIT)) * MULTIPLIER)

  const latHex = integerLat.toString(HEX_BASE).padStart(LAT_PADDING_NUMBER, FILL_STRING)
  const lonHex = integerLon.toString(HEX_BASE).padStart(LON_PADDING_NUMBER, FILL_STRING)
  const radHex = rad ? rad.toString(HEX_BASE).padStart(RAD_PADDING_NUMBER, FILL_STRING) : DEFAULT_RAD_HEX

  return latHex + lonHex + radHex
}

function decodePoint (objectId) {
  if (!validateObjectId(objectId)) return {}

  const unsignedIntegerLat = parseInt(objectId.slice(0, 10), HEX_BASE)
  const unsignedIntegerLon = parseInt(objectId.slice(10, 20), HEX_BASE)
  const signedIntegerRad = parseInt(objectId.slice(20, 24), HEX_BASE)

  return {
    lat: parseFloat(((unsignedIntegerLat / MULTIPLIER) - LAT_MARGIN).toFixed(FRACTIONAL_LIMIT)),
    lon: parseFloat(((unsignedIntegerLon / MULTIPLIER) - LON_MARGIN).toFixed(FRACTIONAL_LIMIT)),
    rad: signedIntegerRad
  }
}

module.exports = {
  encodePoint,
  decodePoint
}
