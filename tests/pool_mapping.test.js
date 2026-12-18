'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const pool = require('../scripts/pool_mapping.js');
const adapter = require('../scripts/pes_adapter.js');
const { PKG, POOL } = require('./fixtures/synthetic-data.js');

test('46-player pool assigns 23 home and 23 away IDs', () => {
  const map = pool.buildPoolIdMap(PKG, POOL);
  const entries = Object.values(map.players);
  assert.equal(entries.length, 46);
  assert.equal(entries.filter((p) => p.side === 'home').length, 23);
  assert.equal(entries.filter((p) => p.side === 'away').length, 23);
  assert.equal(new Set(entries.map((p) => p.pes_id)).size, 46);
  assert.equal(entries.every((p) => p.pes_id >= 50000 && p.pes_id <= 50045), true);
  assert.equal(entries.every((p) => p.reused_pool === true), true);
});

test('all 46 pool IDs are free in a synthetic base EDIT.bin', () => {
  const plain = adapter.createSyntheticEdit([]);
  const used = adapter.readPlayerIds(plain);
  for (const id of [...POOL.home, ...POOL.away]) {
    assert.equal(used.has(id), false, `pool ID ${id} is occupied`);
  }
});

test('the same pool is reusable for a different match key', () => {
  const a = pool.buildPoolIdMap(PKG, POOL);
  const other = JSON.parse(JSON.stringify(PKG));
  other.match_key = 'different-match';
  const b = pool.buildPoolIdMap(other, POOL);
  assert.deepEqual(Object.values(a.players).map((p) => p.pes_id).sort((x, y) => x - y),
    Object.values(b.players).map((p) => p.pes_id).sort((x, y) => x - y));
});

test('a matchday squad larger than 23 is rejected', () => {
  const big = JSON.parse(JSON.stringify(PKG));
  big.home.players.push({ ...big.home.players[0], fm_uid: 999999999, starter: false, bench: true });
  assert.throws(() => pool.buildPoolIdMap(big, POOL), /matchday players/);
});
