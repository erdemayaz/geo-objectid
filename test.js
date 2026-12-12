const assert = require('node:assert')
const GeObjectId = require('./index.js')

const HEX_24_REGEX = /^[0-9a-f]{24}$/

let passed = 0
let failed = 0
let skipped = 0

function test (name, fn) {
  try {
    fn()
    passed++
  } catch (err) {
    failed++
    console.error(`FAIL: ${name}\n  ${err.message}`)
  }
}

test.skip = function (name) {
  skipped++
  console.log(`SKIP: ${name}`)
}

function assertValidObjectId (objectId) {
  assert.strictEqual(typeof objectId, 'string')
  assert.strictEqual(objectId.length, 24)
  assert.match(objectId, HEX_24_REGEX)
}

function assertRoundTrip (lat, lon, rad, expectedRad = rad) {
  const objectId = GeObjectId.encodePoint(lat, lon, rad)
  assertValidObjectId(objectId)
  const decoded = GeObjectId.decodePoint(objectId)
  assert.deepStrictEqual(decoded, {
    lat,
    lon,
    rad: expectedRad
  })
  return objectId
}

// 1. Happy path & golden snapshot tests
test('encodes and decodes known Istanbul coordinates (golden)', () => {
  const objectId = assertRoundTrip(41.014399, 28.9855536, 21)
  assert.strictEqual(objectId, '030ce81b9c04dda6a5e00015')
})

test('encodes and decodes origin (0, 0, 0) deterministically (golden)', () => {
  const objectId = assertRoundTrip(0, 0, 0)
  assert.strictEqual(objectId, '0218711a000430e234000000')
})

test('encodes and decodes negative lat and negative lon', () => {
  assertRoundTrip(-33.8688, -151.2093, 100)
})

test('encodes and decodes mixed-sign coordinates', () => {
  assertRoundTrip(37.7749, -122.4194, 50)
  assertRoundTrip(-23.5505, 46.6333, 75)
})

test('encodePoint is deterministic for identical inputs', () => {
  const first = GeObjectId.encodePoint(41.014399, 28.9855536, 21)
  const second = GeObjectId.encodePoint(41.014399, 28.9855536, 21)
  assert.strictEqual(first, second)
})

// 2. Precision & decimal scenarios
test('preserves 8 decimal places lossless round-trip', () => {
  assertRoundTrip(41.12345678, 28.87654321, 12)
  assertRoundTrip(-12.34567891, -98.76543219, 34)
})

test('truncates/rounds coordinates with more than 8 decimal places cleanly', () => {
  const objectId = GeObjectId.encodePoint(41.123456789123, 28.876543219876, 5)
  assertValidObjectId(objectId)
  assert.deepStrictEqual(GeObjectId.decodePoint(objectId), {
    lat: 41.12345679,
    lon: 28.87654322,
    rad: 5
  })
})

test('handles very small coordinates without scientific notation', () => {
  assertRoundTrip(0.000001, -0.000001, 1)
})

test('handles float multiplication precision edge values cleanly', () => {
  const edgeValues = [
    [0.00000029, 0.00000029],
    [41.00000001, 28.00000001],
    [12.3456789, -45.67891234]
  ]
  for (const [lat, lon] of edgeValues) {
    const objectId = GeObjectId.encodePoint(lat, lon, 7)
    assertValidObjectId(objectId)
  }
})

test('handles scientific notation numbers (1e-7, 1e-8)', () => {
  assertRoundTrip(1e-7, -1e-7, 0)
  assertRoundTrip(1e-8, -1e-8, 0)
})

// 3. Coordinate boundary values
test('encodes and decodes max positive boundaries (90, 180)', () => {
  assertRoundTrip(90, 180, 0)
  assertRoundTrip(90.0, 180.0, 65535)
})

test('encodes and decodes max negative boundaries (-90, -180)', () => {
  assertRoundTrip(-90, -180, 0)
  assertRoundTrip(-90.0, -180.0, 65535)
})

test('encodes and decodes near-boundary coordinates', () => {
  assertRoundTrip(89.99999999, 179.99999999, 1)
  assertRoundTrip(-89.99999999, -179.99999999, 1)
})

test('returns null for out-of-range coordinates', () => {
  const outOfRange = [
    [90.00000001, 0],
    [-90.00000001, 0],
    [91, 0],
    [-91, 0],
    [0, 180.00000001],
    [0, -180.00000001],
    [0, 181],
    [0, -181]
  ]
  for (const [lat, lon] of outOfRange) {
    assert.strictEqual(GeObjectId.encodePoint(lat, lon, 0), null)
  }
})

// 4. Radius (rad) scenarios
test('defaults rad to 0 when omitted or invalid type', () => {
  const expected = GeObjectId.encodePoint(41.014399, 28.9855536, 0)
  assert.strictEqual(GeObjectId.encodePoint(41.014399, 28.9855536), expected)
  assert.strictEqual(GeObjectId.encodePoint(41.014399, 28.9855536, null), expected)
  assert.strictEqual(GeObjectId.encodePoint(41.014399, 28.9855536, '21'), expected)
  assert.strictEqual(GeObjectId.encodePoint(41.014399, 28.9855536, {}), expected)
  assert.strictEqual(GeObjectId.encodePoint(41.014399, 28.9855536, true), expected)
})

test('handles rad min (0) and max (65535) boundaries', () => {
  const minId = assertRoundTrip(10, 20, 0)
  assert.strictEqual(minId.slice(20), '0000')

  const maxId = assertRoundTrip(10, 20, 65535)
  assert.strictEqual(maxId.slice(20), 'ffff')
})

test('clamps rad below 0 to 0 and above 65535 to 65535', () => {
  assertRoundTrip(10, 20, -1, 0)
  assertRoundTrip(10, 20, -500, 0)
  assertRoundTrip(10, 20, 65536, 65535)
  assertRoundTrip(10, 20, 999999, 65535)
})

test('floors fractional rad values', () => {
  assertRoundTrip(10, 20, 21.9, 21)
  assertRoundTrip(10, 20, 21.1, 21)
})

test('handles NaN and Infinity rad safely as 0', () => {
  const expected = GeObjectId.encodePoint(10, 20, 0)
  assert.strictEqual(GeObjectId.encodePoint(10, 20, NaN), expected)
  assert.strictEqual(GeObjectId.encodePoint(10, 20, Infinity), expected)
  assert.strictEqual(GeObjectId.encodePoint(10, 20, -Infinity), expected)
})

// 5. encodePoint invalid input types
test('returns null for invalid lat/lon types or missing arguments', () => {
  assert.strictEqual(GeObjectId.encodePoint(), null)
  assert.strictEqual(GeObjectId.encodePoint(41.01), null)
  assert.strictEqual(GeObjectId.encodePoint('41.01', '28.98', 10), null)
  assert.strictEqual(GeObjectId.encodePoint(null, 28.98, 10), null)
  assert.strictEqual(GeObjectId.encodePoint(41.01, null, 10), null)
  assert.strictEqual(GeObjectId.encodePoint(true, false, 10), null)
  assert.strictEqual(GeObjectId.encodePoint({}, [], 10), null)
  assert.strictEqual(GeObjectId.encodePoint(NaN, 28.98, 10), null)
  assert.strictEqual(GeObjectId.encodePoint(41.01, Infinity, 10), null)
  assert.strictEqual(GeObjectId.encodePoint(-Infinity, 28.98, 10), null)
})

// 6. decodePoint scenarios
test('decodes uppercase and mixed-case hex strings identically', () => {
  assert.deepStrictEqual(GeObjectId.decodePoint('030CE81B9C04DDA6A5E00015'), {
    lat: 41.014399,
    lon: 28.9855536,
    rad: 21
  })
  assert.deepStrictEqual(GeObjectId.decodePoint('030ce81B9c04DDA6a5e00015'), {
    lat: 41.014399,
    lon: 28.9855536,
    rad: 21
  })
})

test('returns empty object for invalid objectId strings', () => {
  const invalidIds = [
    '',
    '030ce81b9c04dda6a5e0001',
    '030ce81b9c04dda6a5e000150',
    '030ce81b9c04dda6a5e0001g',
    '030ce81b9c04dda6a5e000-5',
    '030ce81b9c04dda6a5e0 015'
  ]
  for (const id of invalidIds) {
    assert.deepStrictEqual(GeObjectId.decodePoint(id), {})
  }
})

test('returns empty object for non-string decodePoint inputs', () => {
  assert.deepStrictEqual(GeObjectId.decodePoint(), {})
  assert.deepStrictEqual(GeObjectId.decodePoint(null), {})
  assert.deepStrictEqual(GeObjectId.decodePoint(12345), {})
  assert.deepStrictEqual(GeObjectId.decodePoint({}), {})
  assert.deepStrictEqual(GeObjectId.decodePoint([]), {})
  assert.deepStrictEqual(GeObjectId.decodePoint({ toString: () => '030ce81b9c04dda6a5e00015' }), {})
})

// 7. Corner segment isolation (golden snapshots)
test('isolates lat, lon, and rad hex segments at all 4 corners', () => {
  assert.strictEqual(GeObjectId.encodePoint(-90, -180, 0), '000000000000000000000000')
  assert.strictEqual(GeObjectId.encodePoint(90, 180, 65535), '0430e234000861c46800ffff')
  assert.strictEqual(GeObjectId.encodePoint(-90, 180, 65535), '00000000000861c46800ffff')
  assert.strictEqual(GeObjectId.encodePoint(90, -180, 0), '0430e2340000000000000000')
})

// 8. Special JavaScript numeric edge cases
test('normalizes -0 inputs to +0 on encode and decode', () => {
  const originId = GeObjectId.encodePoint(0, 0, 0)
  const negZeroId = GeObjectId.encodePoint(-0, -0, -0)
  assert.strictEqual(negZeroId, originId)

  const decoded = GeObjectId.decodePoint(negZeroId)
  assert.strictEqual(Object.is(decoded.lat, 0), true)
  assert.strictEqual(Object.is(decoded.lon, 0), true)
  assert.strictEqual(Object.is(decoded.rad, 0), true)
})

test('handles Number.MIN_VALUE and Number.EPSILON cleanly', () => {
  const originId = GeObjectId.encodePoint(0, 0, 0)
  assert.strictEqual(GeObjectId.encodePoint(Number.MIN_VALUE, Number.MIN_VALUE, 0), originId)
  assert.strictEqual(GeObjectId.encodePoint(Number.EPSILON, -Number.EPSILON, 0), originId)
})

test('handles negative fractional and MAX_SAFE_INTEGER rad values', () => {
  assertRoundTrip(10, 20, -0.5, 0)
  assertRoundTrip(10, 20, 65535.9, 65535)
  assertRoundTrip(10, 20, Number.MAX_SAFE_INTEGER, 65535)
})

// 9. Additional decodePoint format and boundary checks
test('rejects 24-char hex strings with surrounding whitespace or newlines', () => {
  assert.deepStrictEqual(GeObjectId.decodePoint(' 030ce81b9c04dda6a5e00015'), {})
  assert.deepStrictEqual(GeObjectId.decodePoint('030ce81b9c04dda6a5e00015 '), {})
  assert.deepStrictEqual(GeObjectId.decodePoint('030ce81b9c04dda6a5e00015\n'), {})
})

test('decodes extreme 24-char hex strings deterministically without throwing', () => {
  assert.deepStrictEqual(GeObjectId.decodePoint('000000000000000000000000'), {
    lat: -90,
    lon: -180,
    rad: 0
  })

  const maxHexDecoded = GeObjectId.decodePoint('ffffffffffffffffffffffff')
  assert.strictEqual(typeof maxHexDecoded.lat, 'number')
  assert.strictEqual(typeof maxHexDecoded.lon, 'number')
  assert.strictEqual(maxHexDecoded.rad, 65535)
})

// 10. Deterministic seeded property-based round-trip test
test('survives 1000 deterministic pseudo-random round-trips within 1e-8 precision', () => {
  let seed = 123456789
  function nextRandom () {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 0x100000000
  }

  for (let i = 0; i < 1000; i++) {
    const lat = (nextRandom() * 180) - 90
    const lon = (nextRandom() * 360) - 180
    const rad = Math.floor(nextRandom() * 70000) - 2000
    const expectedRad = Math.min(65535, Math.max(0, rad))

    const objectId = GeObjectId.encodePoint(lat, lon, rad)
    assertValidObjectId(objectId)

    const decoded = GeObjectId.decodePoint(objectId)
    assert(Math.abs(decoded.lat - lat) <= 1e-8, `lat mismatch at ${i}: ${decoded.lat} vs ${lat}`)
    assert(Math.abs(decoded.lon - lon) <= 1e-8, `lon mismatch at ${i}: ${decoded.lon} vs ${lon}`)
    assert.strictEqual(decoded.rad, expectedRad)
  }
})

// 11. isValid tests
test('isValid accepts valid geo-objectids including corners and uppercase', () => {
  assert.strictEqual(GeObjectId.isValid('030ce81b9c04dda6a5e00015'), true)
  assert.strictEqual(GeObjectId.isValid('030CE81B9C04DDA6A5E00015'), true)
  assert.strictEqual(GeObjectId.isValid('000000000000000000000000'), true)
  assert.strictEqual(GeObjectId.isValid('0430e234000861c46800ffff'), true)
  assert.strictEqual(GeObjectId.isValid('00000000000861c468000000'), true)
  assert.strictEqual(GeObjectId.isValid('0430e234000000000000ffff'), true)
})

test('isValid rejects malformed strings, non-strings, and out-of-bounds 24-hex ids', () => {
  const invalid = [
    '',
    'invalid',
    '030ce81b9c04dda6a5e0001',
    '030ce81b9c04dda6a5e00015 ',
    null,
    undefined,
    12345,
    true,
    false,
    {},
    [],
    Symbol('id'),
    () => {},
    { toString: () => '030ce81b9c04dda6a5e00015' },
    'ffffffffffffffffffffffff',
    '65512345abcdef1234567890',
    '0430e2340100000000000000',
    '00000000000861c468010000'
  ]
  for (const value of invalid) {
    assert.strictEqual(GeObjectId.isValid(value), false)
  }
})

// 12. distance tests
test('distance returns 0 for identical coordinates regardless of radius or hex case', () => {
  const a = GeObjectId.encodePoint(41.014399, 28.9855536, 10)
  const b = GeObjectId.encodePoint(41.014399, 28.9855536, 500)
  assert.strictEqual(GeObjectId.distance(a, a), 0)
  assert.strictEqual(GeObjectId.distance(a, b), 0)
  assert.strictEqual(GeObjectId.distance(a, a.toUpperCase()), 0)
})

test('distance calculates great-circle distance in meters symmetrically', () => {
  const origin = GeObjectId.encodePoint(0, 0)
  const oneDegLon = GeObjectId.encodePoint(0, 1)
  const oneDegLat = GeObjectId.encodePoint(1, 0)
  const distLon = GeObjectId.distance(origin, oneDegLon)
  const distLonRev = GeObjectId.distance(oneDegLon, origin)
  const distLat = GeObjectId.distance(origin, oneDegLat)

  assert.strictEqual(distLon, distLonRev)
  assert(Math.abs(distLon - 111194.93) < 1)
  assert(Math.abs(distLat - 111194.93) < 1)
})

test('distance accounts for latitude cosine shrinkage at 60 degrees', () => {
  const a = GeObjectId.encodePoint(60, 0)
  const b = GeObjectId.encodePoint(60, 1)
  const dist = GeObjectId.distance(a, b)
  assert(Math.abs(dist - 55597.46) < 1)
})

test('distance satisfies triangle inequality and matches real-world city distance', () => {
  const istanbul = GeObjectId.encodePoint(41.0082, 28.9784)
  const eskisehir = GeObjectId.encodePoint(39.7767, 30.5206)
  const ankara = GeObjectId.encodePoint(39.9334, 32.8597)

  const distIstAnk = GeObjectId.distance(istanbul, ankara)
  const distIstEsk = GeObjectId.distance(istanbul, eskisehir)
  const distEskAnk = GeObjectId.distance(eskisehir, ankara)

  assert(distIstAnk > 345000 && distIstAnk < 355000)
  assert(distIstAnk <= distIstEsk + distEskAnk + 1e-6)
})

test('distance handles poles and antimeridian (+180 / -180) wraparound', () => {
  const northPoleA = GeObjectId.encodePoint(90, 0)
  const northPoleB = GeObjectId.encodePoint(90, 180)
  assert(GeObjectId.distance(northPoleA, northPoleB) < 1e-6)

  const westSide = GeObjectId.encodePoint(0, 179.999)
  const eastSide = GeObjectId.encodePoint(0, -179.999)
  const wrapDist = GeObjectId.distance(westSide, eastSide)
  assert(wrapDist > 220 && wrapDist < 225)
})

test('distance handles antipodal points without returning NaN', () => {
  const a = GeObjectId.encodePoint(0, 0)
  const b = GeObjectId.encodePoint(0, 180)
  const dist = GeObjectId.distance(a, b)
  assert(Number.isFinite(dist))
  assert(Math.abs(dist - Math.PI * 6371000) < 1)
})

test('distance returns null when either input is invalid', () => {
  const valid = GeObjectId.encodePoint(41.014399, 28.9855536)
  assert.strictEqual(GeObjectId.distance(valid), null)
  assert.strictEqual(GeObjectId.distance(valid, 'invalid'), null)
  assert.strictEqual(GeObjectId.distance('invalid', valid), null)
  assert.strictEqual(GeObjectId.distance(valid, 'ffffffffffffffffffffffff'), null)
  assert.strictEqual(GeObjectId.distance(null, undefined), null)
})

// 13. contains tests
test('contains checks whether a point lies within the circle radius', () => {
  const center = GeObjectId.encodePoint(41.014399, 28.9855536, 500)
  const nearby = GeObjectId.encodePoint(41.015399, 28.9855536) // ~111m
  const far = GeObjectId.encodePoint(41.030000, 28.9855536) // ~1.73km

  assert.strictEqual(GeObjectId.contains(center, center), true)
  assert.strictEqual(GeObjectId.contains(center, nearby), true)
  assert.strictEqual(GeObjectId.contains(center, far), false)
  assert.strictEqual(GeObjectId.contains(center.toUpperCase(), nearby.toUpperCase()), true)
})

test('contains handles exact radius boundary and asymmetry', () => {
  const target = GeObjectId.encodePoint(0, 0.01) // ~1111.95m from (0, 0)
  const justInside = GeObjectId.encodePoint(0, 0, 1112)
  const justOutside = GeObjectId.encodePoint(0, 0, 1111)

  assert.strictEqual(GeObjectId.contains(justInside, target), true)
  assert.strictEqual(GeObjectId.contains(justOutside, target), false)

  // Asymmetry: larger circle contains smaller circle center, but not vice versa
  const smallCircle = GeObjectId.encodePoint(0, 0.001, 10) // ~111m from (0, 0)
  assert.strictEqual(GeObjectId.contains(justInside, smallCircle), true)
  assert.strictEqual(GeObjectId.contains(smallCircle, justInside), false)
})

test('contains works across antimeridian, poles, and clamped max radius', () => {
  const antimeridianCircle = GeObjectId.encodePoint(0, 179.999, 500)
  const antimeridianPoint = GeObjectId.encodePoint(0, -179.999)
  assert.strictEqual(GeObjectId.contains(antimeridianCircle, antimeridianPoint), true)

  const poleCircle = GeObjectId.encodePoint(90, 0, 1)
  const polePoint = GeObjectId.encodePoint(90, 180)
  assert.strictEqual(GeObjectId.contains(poleCircle, polePoint), true)

  const maxClampedCircle = GeObjectId.encodePoint(0, 0, 100000) // clamped to 65535m
  const withinMax = GeObjectId.encodePoint(0, 0.5) // ~55.6km
  const beyondMax = GeObjectId.encodePoint(0, 0.7) // ~77.8km
  assert.strictEqual(GeObjectId.contains(maxClampedCircle, withinMax), true)
  assert.strictEqual(GeObjectId.contains(maxClampedCircle, beyondMax), false)
})

test('contains with rad 0 matches only exact same coordinates', () => {
  const zeroRad = GeObjectId.encodePoint(41.014399, 28.9855536, 0)
  const samePoint = GeObjectId.encodePoint(41.014399, 28.9855536, 100)
  const slightlyDifferent = GeObjectId.encodePoint(41.014400, 28.9855536, 0)

  assert.strictEqual(GeObjectId.contains(zeroRad, samePoint), true)
  assert.strictEqual(GeObjectId.contains(zeroRad, slightlyDifferent), false)
})

test('contains returns false for invalid or missing inputs', () => {
  const valid = GeObjectId.encodePoint(41.014399, 28.9855536, 500)
  assert.strictEqual(GeObjectId.contains(valid), false)
  assert.strictEqual(GeObjectId.contains(valid, 'invalid'), false)
  assert.strictEqual(GeObjectId.contains('invalid', valid), false)
  assert.strictEqual(GeObjectId.contains('ffffffffffffffffffffffff', valid), false)
  assert.strictEqual(GeObjectId.contains('0430e2340100000000000000', valid), false)
  assert.strictEqual(GeObjectId.contains(null, null), false)
})

// 14. decodePoint strict option tests
test('decodePoint with strict: true rejects out-of-range 24-hex strings while preserving valid ones', () => {
  assert.deepStrictEqual(GeObjectId.decodePoint('030ce81b9c04dda6a5e00015', { strict: true }), {
    lat: 41.014399,
    lon: 28.9855536,
    rad: 21
  })
  assert.deepStrictEqual(GeObjectId.decodePoint('000000000000000000000000', { strict: true }), {
    lat: -90,
    lon: -180,
    rad: 0
  })
  assert.deepStrictEqual(GeObjectId.decodePoint('0430e234000861c46800ffff', { strict: true }), {
    lat: 90,
    lon: 180,
    rad: 65535
  })

  assert.deepStrictEqual(GeObjectId.decodePoint('ffffffffffffffffffffffff', { strict: true }), {})
  assert.deepStrictEqual(GeObjectId.decodePoint('65512345abcdef1234567890', { strict: true }), {})
  assert.deepStrictEqual(GeObjectId.decodePoint('0430e2340100000000000000', { strict: true }), {})
  assert.deepStrictEqual(GeObjectId.decodePoint('invalid', { strict: true }), {})
})

test('decodePoint with strict: false or empty options keeps backwards-compatible behavior', () => {
  const nonStrict = GeObjectId.decodePoint('ffffffffffffffffffffffff', { strict: false })
  const emptyOpts = GeObjectId.decodePoint('ffffffffffffffffffffffff', {})
  assert.strictEqual(nonStrict.rad, 65535)
  assert.strictEqual(emptyOpts.rad, 65535)
})

// 15. GeoJSON tests
test('fromGeoJSON and toGeoJSON convert Point and Feature losslessly', () => {
  const point = { type: 'Point', coordinates: [28.9855536, 41.014399] }
  const id = GeObjectId.fromGeoJSON(point, 21)
  assert.strictEqual(id, '030ce81b9c04dda6a5e00015')

  const feature = GeObjectId.toGeoJSON(id)
  assert.deepStrictEqual(feature, {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [28.9855536, 41.014399]
    },
    properties: {
      rad: 21
    }
  })

  assert.strictEqual(GeObjectId.fromGeoJSON(feature), id)
  assert.strictEqual(GeObjectId.fromGeoJSON(feature, 50), GeObjectId.encodePoint(41.014399, 28.9855536, 50))
})

test('fromGeoJSON and toGeoJSON return null for invalid inputs', () => {
  assert.strictEqual(GeObjectId.fromGeoJSON(null), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Polygon', coordinates: [] }), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Point', coordinates: [28.98] }), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Point', coordinates: [200, 41] }), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Point', coordinates: [NaN, 41] }), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Point', coordinates: ['28.98', '41.01'] }), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Feature', geometry: null }), null)
  assert.strictEqual(GeObjectId.fromGeoJSON({ type: 'Feature', geometry: { type: 'LineString', coordinates: [] } }), null)
  assert.strictEqual(GeObjectId.toGeoJSON('invalid'), null)
  assert.strictEqual(GeObjectId.toGeoJSON('ffffffffffffffffffffffff'), null)
})

test('fromGeoJSON handles 3D coordinates and Feature property edge cases', () => {
  const point3d = { type: 'Point', coordinates: [28.9855536, 41.014399, 150] }
  assert.strictEqual(GeObjectId.fromGeoJSON(point3d, 21), '030ce81b9c04dda6a5e00015')

  const nullPropsFeature = {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [28.9855536, 41.014399] },
    properties: null
  }
  assert.strictEqual(GeObjectId.fromGeoJSON(nullPropsFeature), GeObjectId.encodePoint(41.014399, 28.9855536, 0))

  const stringRadFeature = {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [28.9855536, 41.014399] },
    properties: { rad: '21' }
  }
  assert.strictEqual(GeObjectId.fromGeoJSON(stringRadFeature), GeObjectId.encodePoint(41.014399, 28.9855536, 0))
})

// 16. Binary Uint8Array (toBytes / fromBytes) tests
test('toBytes and fromBytes perform lossless 12-byte round-trip', () => {
  const id = '030ce81b9c04dda6a5e00015'
  const bytes = GeObjectId.toBytes(id)

  assert(bytes instanceof Uint8Array)
  assert.strictEqual(bytes.length, 12)
  assert.strictEqual(GeObjectId.fromBytes(bytes), id)
  assert.strictEqual(GeObjectId.fromBytes(Buffer.from(bytes)), id)
  assert.strictEqual(GeObjectId.fromBytes(GeObjectId.toBytes(id.toUpperCase())), id)
})

test('toBytes and fromBytes handle corner bytes and 100 round-trips', () => {
  const minBytes = GeObjectId.toBytes('000000000000000000000000')
  assert.deepStrictEqual(Array.from(minBytes), new Array(12).fill(0))
  assert.strictEqual(GeObjectId.fromBytes(minBytes), '000000000000000000000000')

  const maxBytes = GeObjectId.toBytes('0430e234000861c46800ffff')
  assert.strictEqual(maxBytes[10], 0xff)
  assert.strictEqual(maxBytes[11], 0xff)
  assert.strictEqual(GeObjectId.fromBytes(maxBytes), '0430e234000861c46800ffff')

  for (let i = -50; i < 50; i++) {
    const id = GeObjectId.encodePoint(i * 1.5, i * 3.1, Math.abs(i) * 100)
    assert.strictEqual(GeObjectId.fromBytes(GeObjectId.toBytes(id)), id)
  }
})

test('toBytes and fromBytes return null for invalid inputs', () => {
  assert.strictEqual(GeObjectId.toBytes('invalid'), null)
  assert.strictEqual(GeObjectId.toBytes('ffffffffffffffffffffffff'), null)
  assert.strictEqual(GeObjectId.fromBytes(null), null)
  assert.strictEqual(GeObjectId.fromBytes(new Array(12).fill(0)), null)
  assert.strictEqual(GeObjectId.fromBytes(new Uint8Array(11)), null)
  assert.strictEqual(GeObjectId.fromBytes(new Uint8Array(13)), null)
  assert.strictEqual(GeObjectId.fromBytes(new Uint8Array(12).fill(0xff)), null)
  assert.strictEqual(GeObjectId.fromBytes(new Uint8Array([0x04, 0x30, 0xe2, 0x34, 0x01, 0, 0, 0, 0, 0, 0, 0])), null)
})

// 17. boundingBox tests
test('boundingBox computes enclosing coordinates around circle', () => {
  const center = GeObjectId.encodePoint(41.014399, 28.9855536, 1000)
  const box = GeObjectId.boundingBox(center)

  assert(box.minLat < 41.014399 && box.maxLat > 41.014399)
  assert(box.minLon < 28.9855536 && box.maxLon > 28.9855536)
  assert.deepStrictEqual(GeObjectId.boundingBox(center.toUpperCase()), box)

  const southCenter = GeObjectId.encodePoint(-33.8688, -151.2093, 5000)
  const southBox = GeObjectId.boundingBox(southCenter)
  assert(southBox.minLat < -33.8688 && southBox.maxLat > -33.8688)
  assert(southBox.minLon < -151.2093 && southBox.maxLon > -151.2093)

  const zeroBox = GeObjectId.boundingBox(GeObjectId.encodePoint(41.014399, 28.9855536, 0))
  assert.deepStrictEqual(zeroBox, {
    minLat: 41.014399,
    maxLat: 41.014399,
    minLon: 28.9855536,
    maxLon: 28.9855536
  })
})

test('boundingBox handles poles, near-pole overflow, antimeridian, and invalid inputs', () => {
  const northPoleBox = GeObjectId.boundingBox(GeObjectId.encodePoint(90, 0, 500))
  assert.strictEqual(northPoleBox.minLon, -180)
  assert.strictEqual(northPoleBox.maxLon, 180)

  const southPoleBox = GeObjectId.boundingBox(GeObjectId.encodePoint(-90, 0, 500))
  assert.strictEqual(southPoleBox.minLat, -90)
  assert.strictEqual(southPoleBox.minLon, -180)
  assert.strictEqual(southPoleBox.maxLon, 180)

  const nearPoleBox = GeObjectId.boundingBox(GeObjectId.encodePoint(89.999, 0, 5000))
  assert.strictEqual(nearPoleBox.maxLat, 90)
  assert.strictEqual(nearPoleBox.minLon, -180)
  assert.strictEqual(nearPoleBox.maxLon, 180)

  const wrapBox = GeObjectId.boundingBox(GeObjectId.encodePoint(0, 179.999, 500))
  assert(wrapBox.minLon > 179 && wrapBox.maxLon < -179)

  assert.strictEqual(GeObjectId.boundingBox('invalid'), null)
  assert.strictEqual(GeObjectId.boundingBox('ffffffffffffffffffffffff'), null)
})

// 18. nearest & filterWithin tests
test('nearest and filterWithin select closest and enclosed candidate ids', () => {
  const target = GeObjectId.encodePoint(41.014399, 28.9855536, 500)
  const close = GeObjectId.encodePoint(41.015000, 28.9855536) // ~67m
  const medium = GeObjectId.encodePoint(41.017000, 28.9855536) // ~289m
  const far = GeObjectId.encodePoint(41.050000, 28.9855536) // ~3.96km

  assert.strictEqual(GeObjectId.nearest(target, ['invalid', far, medium, close]), close)
  assert.strictEqual(GeObjectId.nearest(target, [far, target, close]), target)
  assert.strictEqual(GeObjectId.nearest(target, []), null)
  assert.strictEqual(GeObjectId.nearest(target, ['invalid', 'ffffffffffffffffffffffff']), null)
  assert.strictEqual(GeObjectId.nearest('invalid', [close]), null)
  assert.strictEqual(GeObjectId.nearest(target, null), null)

  // Tie-breaking: keeps first candidate when distances are equal
  const eastTie = GeObjectId.encodePoint(0, 0.01)
  const westTie = GeObjectId.encodePoint(0, -0.01)
  const origin = GeObjectId.encodePoint(0, 0)
  assert.strictEqual(GeObjectId.nearest(origin, [eastTie, westTie]), eastTie)

  assert.deepStrictEqual(
    GeObjectId.filterWithin(target, [null, undefined, 123, 'invalid', far, medium, 'ffffffffffffffffffffffff', close]),
    [medium, close]
  )
  assert.deepStrictEqual(GeObjectId.filterWithin(target, []), [])
  assert.deepStrictEqual(GeObjectId.filterWithin('invalid', [close]), [])
  assert.deepStrictEqual(GeObjectId.filterWithin(target, null), [])
})

// 19. bearing tests
test('bearing computes cardinal and intercardinal compass angles accurately', () => {
  const origin = GeObjectId.encodePoint(0, 0)
  const north = GeObjectId.encodePoint(1, 0)
  const east = GeObjectId.encodePoint(0, 1)
  const south = GeObjectId.encodePoint(-1, 0)
  const west = GeObjectId.encodePoint(0, -1)

  assert.strictEqual(GeObjectId.bearing(origin, origin), 0)
  assert(Math.abs(GeObjectId.bearing(origin, north) - 0) < 1e-6)
  assert(Math.abs(GeObjectId.bearing(origin, east) - 90) < 1e-6)
  assert(Math.abs(GeObjectId.bearing(origin, south) - 180) < 1e-6)
  assert(Math.abs(GeObjectId.bearing(origin, west) - 270) < 1e-6)

  const ne = GeObjectId.encodePoint(1, 1)
  const se = GeObjectId.encodePoint(-1, 1)
  const sw = GeObjectId.encodePoint(-1, -1)
  const nw = GeObjectId.encodePoint(1, -1)

  assert(Math.abs(GeObjectId.bearing(origin, ne) - 45) < 0.01)
  assert(Math.abs(GeObjectId.bearing(origin, se) - 135) < 0.01)
  assert(Math.abs(GeObjectId.bearing(origin, sw) - 225) < 0.01)
  assert(Math.abs(GeObjectId.bearing(origin, nw) - 315) < 0.01)
})

test('bearing handles antimeridian wraparound and stays in [0, 360)', () => {
  const westOfLine = GeObjectId.encodePoint(0, 179.99)
  const eastOfLine = GeObjectId.encodePoint(0, -179.99)

  const eastHeading = GeObjectId.bearing(westOfLine, eastOfLine)
  const westHeading = GeObjectId.bearing(eastOfLine, westOfLine)

  assert(Math.abs(eastHeading - 90) < 1e-6)
  assert(Math.abs(westHeading - 270) < 1e-6)
  assert(eastHeading >= 0 && eastHeading < 360)
  assert(westHeading >= 0 && westHeading < 360)
})

test('bearing returns null for invalid inputs', () => {
  const valid = GeObjectId.encodePoint(0, 0)
  assert.strictEqual(GeObjectId.bearing(valid, 'invalid'), null)
  assert.strictEqual(GeObjectId.bearing('invalid', valid), null)
  assert.strictEqual(GeObjectId.bearing(valid, 'ffffffffffffffffffffffff'), null)
})

console.log(`Tests completed: ${passed} passed, ${skipped} skipped, ${failed} failed`)
if (failed > 0) {
  process.exitCode = 1
}
