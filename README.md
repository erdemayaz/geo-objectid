# geo-objectid

Zero-dependency utility that deterministically encodes geographical coordinates (point or circle) into a 24-character hexadecimal ObjectId string and decodes it back.

## Installation

```bash
npm i --save geo-objectid
```

## Usage

### ESM

```js
import GeObjectId from 'geo-objectid'

console.log(GeObjectId.encodePoint(41.014399, 28.9855536, 21))
//=> '030ce81b9c04dda6a5e00015'

console.log(GeObjectId.decodePoint('030ce81b9c04dda6a5e00015'))
//=> { lat: 41.014399, lon: 28.9855536, rad: 21 }
```

### CommonJS

```js
const GeObjectId = require('geo-objectid')

console.log(GeObjectId.encodePoint(41.014399, 28.9855536, 21))
//=> '030ce81b9c04dda6a5e00015'
```

## API

### `encodePoint(lat: number, lon: number, rad?: number): string | null`

- `lat`: Latitude in `[-90, 90]` (encoded up to 8 decimal places).
- `lon`: Longitude in `[-180, 180]` (encoded up to 8 decimal places).
- `rad`: Optional radius clamped to `[0, 65535]` (floored integer, defaults to `0`).
- Returns a 24-character lowercase hex string, or `null` if `lat`/`lon` are invalid.

### `decodePoint(objectId: string): { lat: number; lon: number; rad: number } | {}`

- `objectId`: 24-character hexadecimal string (case-insensitive).
- Returns `{ lat, lon, rad }`, or `{}` if `objectId` is invalid.
