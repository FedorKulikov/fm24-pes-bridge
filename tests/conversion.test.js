'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const bridge = require('../scripts/build_bridge.js');
const { RAW } = require('./fixtures/synthetic-data.js');

const DATE = RAW.version.current_date;
const USER_CLUB = bridge.findUserClub(RAW);
const FIRST_TEAM = RAW.players.filter((p) => {
  const c = p.club;
  return c && c.uid === USER_CLUB.uid && p.club_id === USER_CLUB.club_id && c.team_slot === 0;
});

test('save title and first-team data identify the synthetic club', () => {
  assert.equal(USER_CLUB.name, 'FC Alpha');
  assert.equal(USER_CLUB.short_name, 'Alpha');
  assert.equal(USER_CLUB.uid, 910001);
  assert.equal(USER_CLUB.club_id, 7001);
  assert.equal(USER_CLUB.first_team_count, 5);
  assert.equal(FIRST_TEAM.length, 5);
  assert.match(USER_CLUB.title, /Alpha$/);
});

test('synthetic export contains all 5 players and 54 attributes each', () => {
  assert.equal(RAW.players.length, 5);
  for (const p of RAW.players) {
    assert.equal(Object.keys(p.attributes).length, 54);
    assert.equal(typeof p.uid, 'number');
    assert.ok(p.club && p.club.name);
  }
});

test('normalized records preserve identity, club UID, CA/PA and contract', () => {
  const p = bridge.normalizePlayer(FIRST_TEAM[0], DATE);
  assert.equal(p.uid, FIRST_TEAM[0].uid);
  assert.equal(p.club.name, 'FC Alpha');
  assert.equal(p.club.uid, 910001);
  assert.equal(p.club.club_id, 7001);
  assert.equal(p.club.team_slot, 0);
  assert.equal(p.ca, FIRST_TEAM[0].current_ability);
  assert.equal(p.pa, FIRST_TEAM[0].potential_ability);
  assert.equal(Object.keys(p.attributes).length, 54);
  assert.ok(p.contract);
  assert.ok(p.nation_uid);
});

test('all 5 first-team players convert with 23 PES abilities in 1..99', () => {
  for (const player of FIRST_TEAM) {
    const c = bridge.convertPlayer(player, DATE);
    assert.equal(c.uid, player.uid);
    assert.equal(Object.keys(c.pes.abilities).length, 23);
    for (const [key, value] of Object.entries(c.pes.abilities)) {
      assert.equal(Number.isInteger(value), true, `${player.name} ${key}`);
      assert.ok(value >= 1 && value <= 99, `${player.name} ${key}=${value}`);
    }
    assert.ok(c.pes.overall >= 1 && c.pes.overall <= 99);
    assert.ok(c.pes.weak_foot_accuracy >= 1 && c.pes.weak_foot_accuracy <= 8);
    assert.ok(c.pes.weak_foot_frequency >= 1 && c.pes.weak_foot_frequency <= 8);
    assert.ok(c.pes.injury_tolerance === 'A' || c.pes.injury_tolerance === 'B' || c.pes.injury_tolerance === 'C');
    assert.ok(c.pes.form >= 1 && c.pes.form <= 8);
    assert.ok(c.pes.registered_position);
    assert.ok(c.psd.includes('Name: ' + player.name));
    for (const label of Object.values(bridge.core.PSD_LABEL)) {
      assert.ok(c.psd.includes(label + ': '), `${player.name} missing ${label}`);
    }
  }
});

test('conversion covers goalkeeper, defender, midfielder and forward', () => {
  const converted = FIRST_TEAM.map((p) => bridge.convertPlayer(p, DATE));
  const positions = new Set(converted.map((c) => c.pes.registered_position));
  assert.ok(positions.has('GK'));
  assert.ok(positions.has('CB'));
  assert.ok(positions.has('CMF'));
  assert.ok(positions.has('CF'));
});

test('CA is scaled from FM 1..200 to the 1..100 calibration domain', () => {
  for (const player of FIRST_TEAM) {
    const c = bridge.convertPlayer(player, DATE);
    assert.equal(c.source.ca_fm, player.current_ability);
    assert.equal(c.source.ca_calibration, Math.round(player.current_ability / 2));
    assert.equal(c.pes.target_overall, bridge.core.caToPes(c.source.ca_calibration));
    assert.ok(Math.abs(c.pes.overall - c.pes.target_overall) <= 1,
      `${player.name}: ${c.pes.overall} vs ${c.pes.target_overall}`);
  }
});

test('age, weak-foot stars and missing nationality are explicit', () => {
  assert.equal(bridge.ageAt('2000-01-01', '2024-01-01'), 24);
  assert.equal(bridge.ageAt('2000-12-31', '2024-01-01'), 23);
  assert.equal(bridge.weakFootStars({ preferred_foot: 'right', attributes: { left_foot: 8, right_foot: 20 } }), 2);
  assert.equal(bridge.weakFootStars({ preferred_foot: 'left', attributes: { left_foot: 20, right_foot: 4 } }), 1);
  const p = bridge.convertPlayer(FIRST_TEAM[0], DATE);
  assert.equal(p.nationality, 'Unknown');
  assert.ok(p.nation_uid);
  assert.ok(p.psd.includes('Nationality: Unknown'));
});

test('source attributes and conversion warnings are retained for audit', () => {
  const p = bridge.convertPlayer(FIRST_TEAM[0], DATE);
  assert.equal(Object.keys(p.source.attributes).length, 54);
  assert.ok(Array.isArray(p.pes.warnings));
  assert.ok(Array.isArray(p.pes.conversion_notes));
  assert.ok(Array.isArray(p.pes.cards));
  assert.ok(Array.isArray(p.pes.dropped_cards));
});

test('duplicate names do not merge players; UID is the key', () => {
  const converted = FIRST_TEAM.map((p) => bridge.convertPlayer(p, DATE));
  const uids = new Set(converted.map((c) => c.uid));
  assert.equal(uids.size, converted.length);
});
