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
    {},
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
test('distance returns 0 for identical coordinates regardless of radius', () => {
  const a = GeObjectId.encodePoint(41.014399, 28.9855536, 10)
  const b = GeObjectId.encodePoint(41.014399, 28.9855536, 500)
  assert.strictEqual(GeObjectId.distance(a, a), 0)
  assert.strictEqual(GeObjectId.distance(a, b), 0)
})

test('distance calculates great-circle distance in meters symmetrically', () => {
  const origin = GeObjectId.encodePoint(0, 0)
  const oneDegLon = GeObjectId.encodePoint(0, 1)
  const distAB = GeObjectId.distance(origin, oneDegLon)
  const distBA = GeObjectId.distance(oneDegLon, origin)

  assert.strictEqual(distAB, distBA)
  assert(Math.abs(distAB - 111194.93) < 1)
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
})

test('contains with rad 0 matches only exact same coordinates', () => {
  const zeroRad = GeObjectId.encodePoint(41.014399, 28.9855536, 0)
  const samePoint = GeObjectId.encodePoint(41.014399, 28.9855536, 100)
  const slightlyDifferent = GeObjectId.encodePoint(41.014400, 28.9855536, 0)

  assert.strictEqual(GeObjectId.contains(zeroRad, samePoint), true)
  assert.strictEqual(GeObjectId.contains(zeroRad, slightlyDifferent), false)
})

test('contains returns false for invalid inputs', () => {
  const valid = GeObjectId.encodePoint(41.014399, 28.9855536, 500)
  assert.strictEqual(GeObjectId.contains(valid, 'invalid'), false)
  assert.strictEqual(GeObjectId.contains('invalid', valid), false)
  assert.strictEqual(GeObjectId.contains('ffffffffffffffffffffffff', valid), false)
  assert.strictEqual(GeObjectId.contains(null, null), false)
})

console.log(`Tests completed: ${passed} passed, ${skipped} skipped, ${failed} failed`)
if (failed > 0) {
  process.exitCode = 1
}
