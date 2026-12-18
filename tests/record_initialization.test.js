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

test('buildPlayerRecord requires a valid existing template', () => {
  const p = PKG.home.players[0];
  assert.throws(() => adapter.buildPlayerRecord(p, 11000), /template/);
  assert.throws(() => adapter.buildPlayerRecord(p, 11000, Buffer.alloc(adapter.PLAYER_SIZE)), /appearance/);
  const noNation = adapter.createTemplateRecord();
  adapter.setField(noNation, 'nation', 0);
  assert.throws(() => adapter.buildPlayerRecord(p, 11000, noNation), /nationality/);
});

test('buildPlayerRecord keeps template appearance/nation/unknown fields and clears cards and position flags', () => {
  const gk = PKG.home.players.find((x) => x.name === 'Home Player 01');
  const cb = PKG.home.players.find((x) => x.name === 'Home Player 03');
  const template = adapter.createTemplateRecord();
  template[150] |= 1;            // template card S05
  template[122] |= 0x80;         // template can play GK
  adapter.setField(template, 'nation', 45);
  template[116] = 1;
  template[154] = 7;
  template[160] = 22;

  const recGk = adapter.buildPlayerRecord(gk, 11000, template);
  assert.equal(adapter.getField(recGk, 'nation'), 45);
  assert.equal(recGk.subarray(166, 216).equals(template.subarray(166, 216)), true);
  assert.equal(recGk[116], 1);
  assert.equal(recGk[154], 7);
  assert.equal(recGk[160], 22);
  assert.equal(recGk[150] & 1, 0);
  assert.equal(recGk[122] & 0x80, 0x80); // goalkeeper keeps GK position flag

  const recCb = adapter.buildPlayerRecord(cb, 11001, template);
  assert.equal(recCb[150] & 1, 0);
  assert.equal(recCb[122] & 0x80, 0);    // template's GK flag was cleared for an outfield player
  assert.equal(recCb[124] & 0x80, 0x80); // CB registered position flag
  assert.equal(recCb[126] & 0x80, 0x80); // DMF secondary position flag
});

test('applyMatchPackage creates records from templates with appearance, nationality and mandatory fields', () => {
  const plain = synthetic();
  const templateBefore = Buffer.from(plain.subarray(adapter.PLAYERS, adapter.PLAYERS + adapter.PLAYER_SIZE));
  const report = adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true });
  assert.equal(report.created, 46);
  for (const pr of report.players) {
    const rec = plain.subarray(
      adapter.PLAYERS + pr.slot * adapter.PLAYER_SIZE,
      adapter.PLAYERS + (pr.slot + 1) * adapter.PLAYER_SIZE
    );
    assert.equal(adapter.hasEmptyAppearance(rec), false, `${pr.pes_id}: empty appearance`);
    assert.notEqual(adapter.getField(rec, 'nation'), 0, `${pr.pes_id}: nation 0`);
    assert.notEqual(rec[116], 0, `${pr.pes_id}: offset 116`);
    assert.notEqual(rec[154], 0, `${pr.pes_id}: offset 154`);
    assert.notEqual(rec[160], 0, `${pr.pes_id}: offset 160`);
    assert.notEqual(rec.subarray(4, 50).toString('utf8').replace(/\0.*$/, ''), '', `${pr.pes_id}: empty Japanese name`);
    assert.ok(pr.template_id, `${pr.pes_id}: no template id`);
  }
  assert.deepEqual(plain.subarray(adapter.PLAYERS, adapter.PLAYERS + adapter.PLAYER_SIZE), templateBefore);
});

test('applyMatchPackage refuses to create records when no valid template exists', () => {
  const plain = synthetic();
  plain.fill(0, adapter.PLAYERS, adapter.PLAYERS + adapter.PLAYER_SIZE);
  const before = Buffer.from(plain);
  assert.throws(
    () => adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true }),
    /template/
  );
  assert.deepEqual(plain, before);
});

test('applied synthetic file survives encrypted round-trip and passes CRC', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pes-template-'));
  try {
    const plain = synthetic();
    adapter.applyMatchPackage(plain, PKG, IDMAP, TEAMMAP, { confirmIds: true });
    const file = path.join(dir, 'EDIT.bin');
    adapter.saveEditBin(file, plain, true);
    const loaded = adapter.loadEditBin(file);
    assert.equal(loaded.wasEncrypted, true);
    assert.equal(adapter.isPlain(loaded.plain), true);
    assert.deepEqual(loaded.plain, plain);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
