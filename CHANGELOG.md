# Changelog

All notable changes to `geo-objectid` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.0] - 2026-12-12

### Added
- **Strict decode mode:** Added optional `{ strict?: boolean }` parameter to `decodePoint(objectId, options)`. When `strict: true`, out-of-range 24-character hex strings (such as arbitrary MongoDB ObjectIds) return `{}` instead of out-of-bounds coordinates. Default remains `false` for full backwards compatibility.
- **GeoJSON support:** Added `fromGeoJSON(geoJson, rad?)` and `toGeoJSON(objectId)` for `Point` and `Feature<Point>` conversion.
- **12-byte binary support:** Added `toBytes(objectId)` and `fromBytes(bytes)` for compact `Uint8Array` storage and transport.
- **Bounding box:** Added `boundingBox(circleObjectId)` returning `{ minLat, maxLat, minLon, maxLon }`.
- **List helpers:** Added `nearest(targetObjectId, candidateIds)` and `filterWithin(circleObjectId, candidateIds)`.
- **Compass bearing:** Added `bearing(fromObjectId, toObjectId)` returning initial azimuth in `[0, 360)`.

### Changed
- **Package metadata:** Normalized `repository` in `package.json` to an object (`npm pkg fix`) to eliminate `npm publish` warnings.
- **CI & Docs:** Added TypeScript `.d.ts` strict type-checking in CI and documented Haversine spherical tolerance (~0.3%–0.5%) and `distance()` usage for radii beyond `65,535` meters in `README.md`.

## [1.2.0] - 2026-12-12

This minor release adds three zero-dependency helper functions without breaking any existing APIs.

### Added
- **`isValid(objectId)`:** Validates both 24-character hex format and coordinate bounds (`lat` in `[-90, 90]`, `lon` in `[-180, 180]`), distinguishing real `geo-objectid` values from arbitrary 24-hex strings.
- **`distance(objectIdA, objectIdB)`:** Computes great-circle distance in meters between two valid `geo-objectid` values using the Haversine formula (returns `null` if either input is invalid).
- **`contains(circleObjectId, pointObjectId)`:** Checks whether a point lies within the `rad` radius (in meters) of a circle `geo-objectid`.
- **TypeScript definitions:** Added signatures for `isValid`, `distance`, and `contains` in `index.d.ts`.

## [1.1.0] - 2026-12-12

This release is **fully backwards-compatible** for all existing valid inputs and output formats, while fixing coordinate boundary bugs, improving performance, and adding TypeScript support.

### Added
- **TypeScript support:** Added built-in type definitions (`index.d.ts`) and configured `"types"` in both top-level `package.json` and `"exports"` for modern `nodenext` / `node16` TypeScript resolution.
- **Scientific notation coordinate support:** Small numbers represented in scientific notation (such as `1e-7`, `1e-8`, `0.00000029`) are now encoded properly instead of returning `null`.
- **Clean npm package contents:** Added `"files"` to `package.json` so test and benchmark files are excluded from published packages.

### Fixed
- **Negative boundary coordinates (`-90`, `-180`):** `encodePoint(-90, -180, ...)` now encodes properly instead of incorrectly returning `null`.
- **Non-finite radius handling:** Passing `Infinity` or `-Infinity` as `rad` now safely defaults to `0` (`0000`), matching `NaN` and non-number behavior (previously `Infinity` was clamped to `65535`).
- **Floating-point rounding safeguard:** Added `Math.round` around scaled integer coordinate calculations to prevent rare IEEE 754 floating-point artifacts from producing malformed hex strings.

### Changed
- **Faster encoding & decoding:** Replaced regex coordinate validation and array joining in `encodePoint` with direct numeric range checks and string concatenation, and switched `decodePoint` hex parsing to `parseInt`. Output format and return values remain identical.
- **Documentation:** Expanded `README.md` with ESM, CommonJS, and TypeScript usage examples, full API parameter tables, encoding layout, and MongoDB ObjectId compatibility notes.

## [1.0.2] - 2023-11-12

- Initial maintained release with `encodePoint` and `decodePoint` for 24-character hex ObjectId coordinate encoding.
