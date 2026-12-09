const test = require('node:test');
const assert = require('node:assert');
const { frame } = require('../discord');

test('discord frames are [op][length][json], little-endian', () => {
  const f = frame(1, { a: 'é' });
  assert.strictEqual(f.readUInt32LE(0), 1);
  assert.strictEqual(f.readUInt32LE(4), f.length - 8); // byte length, not string length
  assert.deepStrictEqual(JSON.parse(f.subarray(8)), { a: 'é' });
});
