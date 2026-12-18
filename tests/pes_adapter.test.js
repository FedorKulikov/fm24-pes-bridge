'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const adapter = require('../scripts/pes_adapter.js');
const { PKG, IDMAP, TEAMMAP } = require('./fixtures/synthetic-data.js');

function synthetic() {
  return adapter.createSyntheticEdit([
    { id: 100, name: 'FC Test Home', short: 'HOM' },
    { id: 101, name: 'FC Test Away', short: 'AWY' },
    { id: 102, name: 'Unchanged Team', short: 'UNC' },
  ]);
}

test('PES 2013 save encryption and decryption round-trip', () => {
  const plain = synthetic();
  const encrypted = adapter.encrypt(plain);
  assert.equal(adapter.hasMagic(encrypted), true);
  assert.equal(adapter.isPlain(encrypted), false);
  const decrypted = Buffer.from(encrypted);
  adapter.decrypt(decrypted);
  assert.equal(adapter.isPlain(decrypted), true);
  assert.deepEqual(decrypted, plain);
});

test('loadEditBin reads an encrypted EDIT.bin and saveEditBin writes one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pes-adapter-'));
  try {
    const plain = synthetic();
    const file = path.join(dir, 'EDIT.bin');
    adapter.saveEditBin(file, plain, true);
    const loaded = adapter.loadEditBin(file);
    assert.equal(loaded.wasEncrypted, true);
    assert.deepEqual(loaded.plain, plain);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('adapter refuses provisional IDs without explicit confirmation and does not mutate the buffer', () => {
  const plain = synthetic();
  const before = Buffer.from(plain);
  assert.throws(
    () => adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, {}),
    /confirmIds/
  );
  assert.deepEqual(plain, before);
});

test('adapter refuses an existing PES ID collision unless reuse is explicitly allowed', () => {
  const plain = synthetic();
  const slot = 0;
  adapter.setField(plain.subarray(adapter.PLAYERS + slot * adapter.PLAYER_SIZE), 'age', 25);
  // The real ID lives at offset 0 of the 228-byte record.
  const rec = plain.subarray(adapter.PLAYERS + slot * adapter.PLAYER_SIZE, adapter.PLAYERS + (slot + 1) * adapter.PLAYER_SIZE);
  rec.writeInt32LE(11000, 0);
  assert.throws(
    () => adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true }),
    /collision/
  );
});

test('applyMatchPackage writes 46 players, both squads, numbers and team names', () => {
  const plain = synthetic();
  const report = adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true });
  assert.equal(report.created, 46);
  assert.equal(report.updated, 0);
  assert.equal(report.teams.length, 2);
  for (const team of report.teams) {
    assert.equal(team.players.length, 23);
    const idx = adapter.findSquadIndex(plain, team.team_id);
    assert.ok(idx >= 0);
    const base = adapter.SQUADS + idx * adapter.SQUAD_SIZE;
    const ids = [];
    const numbers = [];
    for (let i = 0; i < 23; i++) {
      ids.push(plain.readInt32LE(base + 4 + 4 * i));
      numbers.push(plain[base + 132 + i]);
    }
    assert.equal(new Set(ids).size, 23);
    assert.equal(numbers.every((n) => n >= 1 && n <= 99), true);
    assert.equal(new Set(numbers).size, 23);
  }
  const homeName = adapter.findNameIndex(plain, 100);
  assert.ok(homeName >= 0);
  const base = adapter.TEAM_NAMES + homeName * adapter.TEAM_NAMES_SIZE;
  assert.equal(plain.subarray(base, base + 72).toString('utf8').replace(/\0.*$/, ''), 'FC Alpha');
});

test('player record round-trips through buildPlayerRecord and getField', () => {
  const p = PKG.home.players.find((x) => x.name === 'Home Player 01');
  const id = IDMAP.players[String(p.fm_uid)].pes_id;
  const plain = synthetic();
  const template = plain.subarray(adapter.PLAYERS, adapter.PLAYERS + adapter.PLAYER_SIZE);
  const rec = adapter.buildPlayerRecord(p, id, template);
  assert.equal(rec.readInt32LE(0), id);
  assert.equal(rec.readInt32LE(112), id);
  assert.equal(rec.subarray(50, 96).toString('utf8').replace(/\0.*$/, ''), p.name);
  assert.equal(rec.subarray(4, 50).toString('utf8').replace(/\0.*$/, ''), p.name);
  assert.equal(adapter.getField(rec, 'attack'), p.pes.abilities.Attack);
  assert.equal(adapter.getField(rec, 'gk'), p.pes.abilities.GoalKeepingSkill);
  assert.equal(adapter.getField(rec, 'age'), p.age);
  assert.equal(adapter.getField(rec, 'height'), p.fm.height_cm);
  assert.equal(adapter.getField(rec, 'weight'), p.fm.weight_kg);
  assert.equal(adapter.getField(rec, 'regPos'), 0);
  assert.equal(adapter.hasEmptyAppearance(rec), false);
  assert.equal(rec.subarray(166, 216).equals(template.subarray(166, 216)), true);
  assert.equal(adapter.getField(rec, 'nation'), adapter.getField(template, 'nation'));
  assert.equal(rec[116], template[116]);
  assert.equal(rec[154], template[154]);
  assert.equal(rec[160], template[160]);
});

test('unrelated team and unrelated player records are not changed', () => {
  const plain = synthetic();
  const unrelatedTeam = 102;
  const squadIdx = adapter.findSquadIndex(plain, unrelatedTeam);
  const nameIdx = adapter.findNameIndex(plain, unrelatedTeam);
  const squadBefore = Buffer.from(plain.subarray(
    adapter.SQUADS + squadIdx * adapter.SQUAD_SIZE,
    adapter.SQUADS + (squadIdx + 1) * adapter.SQUAD_SIZE
  ));
  const nameBefore = Buffer.from(plain.subarray(
    adapter.TEAM_NAMES + nameIdx * adapter.TEAM_NAMES_SIZE,
    adapter.TEAM_NAMES + (nameIdx + 1) * adapter.TEAM_NAMES_SIZE
  ));
  const untouchedPlayerBefore = Buffer.from(plain.subarray(
    adapter.PLAYERS + 100 * adapter.PLAYER_SIZE,
    adapter.PLAYERS + 101 * adapter.PLAYER_SIZE
  ));
  adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true });
  assert.deepEqual(plain.subarray(
    adapter.SQUADS + squadIdx * adapter.SQUAD_SIZE,
    adapter.SQUADS + (squadIdx + 1) * adapter.SQUAD_SIZE
  ), squadBefore);
  assert.deepEqual(plain.subarray(
    adapter.TEAM_NAMES + nameIdx * adapter.TEAM_NAMES_SIZE,
    adapter.TEAM_NAMES + (nameIdx + 1) * adapter.TEAM_NAMES_SIZE
  ), nameBefore);
  assert.deepEqual(plain.subarray(
    adapter.PLAYERS + 100 * adapter.PLAYER_SIZE,
    adapter.PLAYERS + 101 * adapter.PLAYER_SIZE
  ), untouchedPlayerBefore);
});

test('applying the same MatchPackage twice is byte-identical', () => {
  const plain = synthetic();
  adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true });
  const first = Buffer.from(plain);
  adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true, allowReuse: true });
  assert.deepEqual(plain, first);
});

test('mapping IDs are unique and inside the provisional range', () => {
  const ids = Object.values(IDMAP.players).map((p) => p.pes_id);
  assert.equal(ids.length, 46);
  assert.equal(new Set(ids).size, 46);
  assert.equal(ids.every((id) => id >= 11000 && id <= 11045), true);
});

test('adapter reports unsupported tactics and unresolved nationality', () => {
  const plain = synthetic();
  const report = adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true });
  assert.ok(report.warnings.some((w) => /tactics/.test(w)));
  assert.ok(report.warnings.some((w) => /nationality/.test(w)));
});
