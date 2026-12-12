const GeObjectId = require('./index.js')

const NUMBER_OF_TEST_ITERATION = 1000 * 1000

/**
 * Encode performance
 */
console.time('[DURATION][ENCODE]')
for (let i = 0; i < NUMBER_OF_TEST_ITERATION; i++) {
  GeObjectId.encodePoint(41.014399, 28.9855536, 21)
}
console.timeEnd('[DURATION][ENCODE]')

/**
 * Decode performance
 */
console.time('[DURATION][DECODE]')
for (let i = 0; i < NUMBER_OF_TEST_ITERATION; i++) {
  GeObjectId.decodePoint('030ce81b9c04dda6a5e00015')
}
console.timeEnd('[DURATION][DECODE]')
