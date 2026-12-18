'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const mp = require('../scripts/build_match_package.js');
const { FM, FIXTURE, HARNESS } = require('./fixtures/synthetic-data.js');

function withTemp(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fm24-pes-bridge-'));
  try {
    return fn(tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function options(tmp) {
  return {
    matchDir: path.join(tmp, 'match_packages'),
    idMapPath: path.join(tmp, 'pes_id_map.json'),
    ledgerPath: path.join(tmp, 'ledger.jsonl'),
  };
}

test('role, duty and position bit masks decode', () => {
  assert.equal(mp.decodeRole(1), 'goalkeeper');
  assert.equal(mp.decodeDuty(2097152), 'defend');
  assert.equal(mp.decodeRole(4096 + 4194304), 'sweeper_keeper');
  assert.equal(mp.decodeDuty(4096 + 4194304), 'support');
  assert.equal(mp.decodePosition(1), 'GK');
  assert.equal(mp.decodePosition(16 + 2097152), 'DCR');
  assert.equal(mp.decodePosition(128 + 1048576), 'DML');
});

test('formation is derived from eleven slot positions', () => {
  const slots = [
    { position: 'GK' }, { position: 'DR' }, { position: 'DCR' }, { position: 'DCL' }, { position: 'DL' },
    { position: 'DM' }, { position: 'MC' }, { position: 'MC' }, { position: 'AMR' }, { position: 'AML' }, { position: 'ST' },
  ];
  assert.equal(mp.formationFromSlots(slots), '4-3-3');
});

test('synthetic fixture produces 23 players and 11 starters per team', () => {
  withTemp((tmp) => {
    const result = mp.buildMatchPackage(FIXTURE, FM, options(tmp));
    const pkg = result.package;
    assert.equal(pkg.home.club.name, 'FC Alpha');
    assert.equal(pkg.away.club.name, 'FC Beta');
    assert.equal(pkg.home.players.length, 23);
    assert.equal(pkg.away.players.length, 23);
    assert.equal(pkg.home.starters.length, 11);
    assert.equal(pkg.away.starters.length, 11);
    assert.equal(pkg.home.bench.length, 12);
    assert.equal(pkg.away.bench.length, 12);
    assert.equal(pkg.stats.converted_players, 46);
  });
});

test('every player has a stable FM UID, PES ID and 23 PES abilities', () => {
  withTemp((tmp) => {
    const result = mp.buildMatchPackage(FIXTURE, FM, options(tmp));
    const all = [...result.package.home.players, ...result.package.away.players];
    const ids = new Set();
    for (const p of all) {
      assert.equal(typeof p.fm_uid, 'number');
      assert.equal(typeof p.pes_id, 'number');
      assert.equal(ids.has(p.pes_id), false, `duplicate PES id ${p.pes_id}`);
      ids.add(p.pes_id);
      assert.ok(p.pes);
      assert.equal(Object.keys(p.pes.abilities).length, 23);
      for (const value of Object.values(p.pes.abilities)) {
        assert.ok(value >= 1 && value <= 99);
      }
      assert.ok(p.pes.overall >= 1 && p.pes.overall <= 99);
    }
  });
});

test('starters have positions, roles, duties and instructions field', () => {
  withTemp((tmp) => {
    const result = mp.buildMatchPackage(FIXTURE, FM, options(tmp));
    for (const side of ['home', 'away']) {
      for (const uid of result.package[side].starters) {
        const p = result.package[side].players.find((x) => x.fm_uid === uid);
        assert.ok(p);
        assert.equal(p.starter, true);
        assert.ok(p.position);
        assert.ok(p.role);
        assert.ok(p.duty);
        assert.ok(Array.isArray(p.instructions));
      }
    }
  });
});

test('same fixture is idempotent and keeps the same match_key', () => {
  withTemp((tmp) => {
    const opts = options(tmp);
    const a = mp.buildMatchPackage(FIXTURE, FM, opts);
    const b = mp.buildMatchPackage(FIXTURE, FM, opts);
    assert.equal(a.matchKey, b.matchKey);
    assert.equal(b.existing, true);
    const ledger = fs.readFileSync(opts.ledgerPath, 'utf8').split('\n').filter(Boolean);
    assert.equal(ledger.length, 1);
  });
});

test('harness fixture adapter extracts teams, UIDs, numbers and tactic slots', () => {
  const f = mp.parseHarnessFixture(HARNESS, FM);
  assert.equal(f.source, 'synthetic harness fixture for tests');
  assert.equal(f.home.players.length, 2);
  assert.equal(f.home.players[0].fm_uid, 800101);
  assert.equal(f.home.players[0].squad_number, 1);
  assert.equal(f.home.players[0].condition, 9000);
  assert.equal(f.home.players[0].role, 'goalkeeper');
  assert.equal(f.home.players[0].duty, 'defend');
  assert.equal(f.home.players[0].position, 'GK');
  assert.equal(f.home.players[1].starter, true);
  assert.equal(f.home.players[1].bench, false);
  assert.equal(f.home.club_uid, 910001);
  assert.equal(f.away.club_uid, 910002);
  assert.equal(f.home.tactic.team_instructions[0].flags[0], 'test');
});
