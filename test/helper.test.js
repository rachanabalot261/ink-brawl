'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { lineReader } = require('../app/helper.js');

test('the lines of the helper arrive in pieces, and only the newest complete one counts', () => {
  const got = [], read = lineReader(list => got.push(list));
  read('[[7,0,0,8'); assert.deepEqual(got, []);
  read('00,600]]\r\n[[7,5,5,800,600]]\r\n[[7,9,'); assert.deepEqual(got, [[[7, 5, 5, 800, 600]]]);
  read('9,800,600]]\r\n'); assert.deepEqual(got.at(-1), [[7, 9, 9, 800, 600]]);
  read('[]\n'); assert.deepEqual(got.at(-1), []);
});
