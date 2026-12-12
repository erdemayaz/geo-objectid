# geo-objectid

Zero-dependency, fast, and reversible utility that deterministically encodes geographical coordinates (a point or a circle with radius) into a 24-character hexadecimal MongoDB ObjectId string and decodes it back.

## Features

- **Zero dependencies:** Lightweight with no runtime dependencies.
- **Deterministic & reversible:** Identical inputs always produce the exact same 24-character hex string and decode back to the same values.
- **High precision:** Preserves up to 8 decimal places (~1.11 mm precision at the equator).
- **BSON ObjectId compatible:** Produces a valid 24-character lowercase hexadecimal string (12 bytes).
- **TypeScript ready:** Includes built-in `.d.ts` type definitions for both CommonJS and modern ESM/NodeNext projects.

## Installation

```bash
npm install geo-objectid
```

## Usage

### ESM

```js
import GeObjectId from 'geo-objectid'

const id = GeObjectId.encodePoint(41.014399, 28.9855536, 21)
console.log(id)
//=> '030ce81b9c04dda6a5e00015'

const point = GeObjectId.decodePoint(id)
console.log(point)
//=> { lat: 41.014399, lon: 28.9855536, rad: 21 }
```

### CommonJS

```js
const GeObjectId = require('geo-objectid')

const id = GeObjectId.encodePoint(41.014399, 28.9855536, 21)
console.log(id)
//=> '030ce81b9c04dda6a5e00015'

const point = GeObjectId.decodePoint(id)
console.log(point)
//=> { lat: 41.014399, lon: 28.9855536, rad: 21 }
```

### TypeScript

```ts
import GeObjectId, { type GeoPoint } from 'geo-objectid'

const id: string | null = GeObjectId.encodePoint(41.014399, 28.9855536, 21)
if (id) {
  const point = GeObjectId.decodePoint(id) as GeoPoint
  console.log(point.lat, point.lon, point.rad)
}
```

## API

### `encodePoint(lat, lon, rad?)`

Encodes geographical coordinates and an optional radius into a 24-character lowercase hex string.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `lat` | `number` | Yes | Finite latitude in `[-90, 90]`. Rounded to 8 decimal places. |
| `lon` | `number` | Yes | Finite longitude in `[-180, 180]`. Rounded to 8 decimal places. |
| `rad` | `number` | No | Optional radius. Floored to an integer and clamped to `[0, 65535]`. Defaults to `0` if omitted, non-number, `NaN`, or `±Infinity`. |

- **Returns:** `string | null` — A 24-character lowercase hexadecimal string, or `null` if `lat` or `lon` is not a finite number within range.

```js
GeObjectId.encodePoint(41.014399, 28.9855536)       //=> '030ce81b9c04dda6a5e00000' (rad defaults to 0)
GeObjectId.encodePoint(-90, -180, 0)               //=> '000000000000000000000000'
GeObjectId.encodePoint(90, 180, 65535)             //=> '0430e234000861c46800ffff'
GeObjectId.encodePoint(91, 0)                      //=> null (out of range)
```

### `decodePoint(objectId, options?)`

Decodes a 24-character hexadecimal ObjectId string back into coordinates and radius.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `objectId` | `string` | Yes | 24-character hexadecimal string (case-insensitive). |
| `options.strict` | `boolean` | No | When `true`, validates coordinate bounds via `isValid` and returns `{}` for out-of-range 24-hex strings. Defaults to `false`. |

- **Returns:** `{ lat: number, lon: number, rad: number } | {}` — The decoded point object, or `{}` if `objectId` is invalid.

```js
GeObjectId.decodePoint('030ce81b9c04dda6a5e00015')                 //=> { lat: 41.014399, lon: 28.9855536, rad: 21 }
GeObjectId.decodePoint('030CE81B9C04DDA6A5E00015')                 //=> { lat: 41.014399, lon: 28.9855536, rad: 21 }
GeObjectId.decodePoint('ffffffffffffffffffffffff', { strict: true }) //=> {}
GeObjectId.decodePoint('invalid')                                  //=> {}
```

### `isValid(objectId)`

Checks whether a string is a valid `geo-objectid` (24-character hex format **and** decoded coordinates within `lat` `[-90, 90]`, `lon` `[-180, 180]`).

- **Returns:** `boolean`

```js
GeObjectId.isValid('030ce81b9c04dda6a5e00015') //=> true
GeObjectId.isValid('ffffffffffffffffffffffff') //=> false (out-of-range coordinates)
GeObjectId.isValid('invalid')                  //=> false
```

### `distance(objectIdA, objectIdB)`

Calculates the great-circle distance in **meters** between two valid `geo-objectid` points using the Haversine formula (`R = 6371000 m`). Because it uses a spherical Earth model rather than WGS84 ellipsoid, distances may differ by ~0.3%–0.5% over long spans.

- **Returns:** `number | null` — Distance in meters, or `null` if either `objectId` is invalid.

```js
const a = GeObjectId.encodePoint(41.014399, 28.9855536)
const b = GeObjectId.encodePoint(41.015399, 28.9855536)
GeObjectId.distance(a, b) //=> ~111.19 (meters)

// For radii larger than 65,535 meters (16-bit rad limit):
const within150km = GeObjectId.distance(a, b) <= 150000
```

### `contains(circleObjectId, pointObjectId)`

Checks whether `pointObjectId` lies within the radius (`rad`, in meters) of `circleObjectId`.

- **Returns:** `boolean` — `true` if `distance(circleObjectId, pointObjectId) <= rad`, or `false` if outside or if either `objectId` is invalid.

```js
const circle = GeObjectId.encodePoint(41.014399, 28.9855536, 500) // 500m radius
const nearby = GeObjectId.encodePoint(41.015399, 28.9855536)      // ~111m away
const far = GeObjectId.encodePoint(41.030000, 28.9855536)         // ~1.73km away

GeObjectId.contains(circle, nearby) //=> true
GeObjectId.contains(circle, far)    //=> false
```

### `fromGeoJSON(geoJson, rad?)`

Encodes a GeoJSON `Point` or `Feature<Point>` (`coordinates: [lon, lat]`) into a `geo-objectid`. If `rad` is omitted on a `Feature`, `properties.rad` is used when present.

- **Returns:** `string | null`

```js
GeObjectId.fromGeoJSON({ type: 'Point', coordinates: [28.9855536, 41.014399] }, 21)
//=> '030ce81b9c04dda6a5e00015'
```

### `toGeoJSON(objectId)`

Decodes a valid `geo-objectid` into a GeoJSON `Feature<Point>` with `properties: { rad }`.

- **Returns:** `{ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { rad } } | null`

```js
GeObjectId.toGeoJSON('030ce81b9c04dda6a5e00015')
//=> { type: 'Feature', geometry: { type: 'Point', coordinates: [28.9855536, 41.014399] }, properties: { rad: 21 } }
```

### `toBytes(objectId)` / `fromBytes(bytes)`

Converts between a valid `geo-objectid` string and a 12-byte `Uint8Array` (50% smaller binary representation).

- **Returns:** `Uint8Array | null` (`toBytes`), `string | null` (`fromBytes`)

```js
const bytes = GeObjectId.toBytes('030ce81b9c04dda6a5e00015') //=> Uint8Array(12)
GeObjectId.fromBytes(bytes) //=> '030ce81b9c04dda6a5e00015'
```

### `boundingBox(circleObjectId)`

Computes the bounding box `{ minLat, maxLat, minLon, maxLon }` around `circleObjectId` using its `rad` (in meters).

- **Returns:** `{ minLat: number, maxLat: number, minLon: number, maxLon: number } | null`

```js
const circle = GeObjectId.encodePoint(41.014399, 28.9855536, 1000)
GeObjectId.boundingBox(circle)
```

### `nearest(targetObjectId, candidateIds)` / `filterWithin(circleObjectId, candidateIds)`

- `nearest`: Returns the closest valid candidate ID to `targetObjectId` (or `null` if none are valid).
- `filterWithin`: Returns all candidate IDs inside `circleObjectId`'s radius.

```js
const closest = GeObjectId.nearest(targetId, [id1, id2, id3])
const inside = GeObjectId.filterWithin(circleId, [id1, id2, id3])
```

### `bearing(fromObjectId, toObjectId)`

Calculates the initial compass bearing in degrees (`0`–`360`, where `0` is North and `90` is East) from `fromObjectId` to `toObjectId`.

- **Returns:** `number | null`

```js
GeObjectId.bearing(fromId, toId) //=> 0..360
```

## Encoding Format

The 24-character (12-byte) hexadecimal string is partitioned into three fixed-width segments:

| Segment | Length | Range | Encoding |
| --- | --- | --- | --- |
| Latitude | 10 hex chars | `[-90, 90]` | `Math.round((lat + 90) * 10^8)` as zero-padded hex |
| Longitude | 10 hex chars | `[-180, 180]` | `Math.round((lon + 180) * 10^8)` as zero-padded hex |
| Radius | 4 hex chars | `[0, 65535]` | `rad` as zero-padded hex |

## Notes & Limitations

- **Not unique:** Because encoding is deterministic, identical `(lat, lon, rad)` values always yield the same ObjectId. Avoid using it directly as a unique primary key (`_id`) if multiple records can share the exact same coordinates and radius.
- **No creation timestamp:** While the output is a valid 12-byte BSON ObjectId string, the leading bytes store latitude data rather than a Unix timestamp, so `ObjectId.getTimestamp()` will not reflect creation time.
- **Precision limit:** Coordinates with more than 8 decimal places are rounded to 8 decimal places.

## License

[MIT](LICENSE)
