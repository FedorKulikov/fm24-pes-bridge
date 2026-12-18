'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bridge = require('./build_bridge.js');

const ROOT = path.resolve(__dirname, '..');
const MATCH_DIR = path.join(ROOT, 'match_packages');
const ID_MAP_PATH = path.join(ROOT, 'data', 'pes_id_map.json');
const PES_ID_START = 11000;
const PES_ID_END = 11999;

const ROLE_BITS = {
  1: 'goalkeeper', 2: 'central_defender', 4: 'full_back', 8: 'wing_back',
  16: 'defensive_midfielder', 32: 'central_midfielder', 64: 'wide_midfielder',
  128: 'winger', 512: 'attacking_midfielder', 1024: 'deep_lying_forward',
  2048: 'advanced_forward', 4096: 'sweeper_keeper', 16384: 'libero',
  32768: 'deep_lying_playmaker', 65536: 'box_to_box_midfielder',
  131072: 'advanced_playmaker', 262144: 'target_man', 524288: 'poacher',
  1048576: 'complete_forward', 16777216: 'ball_playing_defender',
  134217728: 'inside_forward', 268435456: 'ball_winning_midfielder',
  536870912: 'no_nonsense_centre_back', 1073741824: 'defensive_winger',
  2147483648: 'pressing_forward', 4294967296: 'trequartista',
  8589934592: 'anchor_man', 34359738368: 'half_back',
  68719476736: 'no_nonsense_full_back', 137438953472: 'enganche',
  274877906944: 'complete_wing_back', 549755813888: 'regista',
  1099511627776: 'false_nine', 2199023255552: 'shadow_striker',
  4398046511104: 'wide_target_man', 8796093022208: 'wide_playmaker',
  17592186044416: 'inverted_wing_back', 35184372088832: 'raumdeuter',
  70368744177664: 'roaming_playmaker', 140737488355328: 'mezzala',
  281474976710656: 'carrilero', 562949953421312: 'inverted_winger',
  1125899906842624: 'segundo_volante', 2251799813685248: 'wide_centre_back',
  4503599627370496: 'inverted_full_back',
};
const DUTY_BITS = {
  2097152: 'defend', 4194304: 'support', 8388608: 'attack', 17179869184: 'automatic',
};
const POSITION_BITS = {
  1: 'GK', 4: 'DR', 8: 'DL', 16: 'DC', 32: 'WBR', 64: 'WBL', 128: 'DM',
  256: 'MR', 512: 'ML', 1024: 'MC', 2048: 'AMR', 4096: 'AML', 8192: 'AMC', 16384: 'ST',
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value).sort()) out[k] = stable(value[k]);
    return out;
  }
  return value;
}
function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}
function decodeRole(mask) {
  let bits = Number(mask) || 0;
  for (const [bit, name] of Object.entries(ROLE_BITS)) {
    if ((bits & Number(bit)) === Number(bit)) return name;
  }
  return null;
}
function decodeDuty(mask) {
  const bits = Number(mask) || 0;
  for (const [bit, name] of Object.entries(DUTY_BITS)) {
    if ((bits & Number(bit)) === Number(bit)) return name;
  }
  return null;
}
function decodePosition(mask) {
  const bits = Number(mask) || 0;
  let pos = null;
  for (const [bit, name] of Object.entries(POSITION_BITS)) {
    if ((bits & Number(bit)) === Number(bit)) { pos = name; break; }
  }
  if (!pos) return null;
  const side = (bits & 1048576) ? 'L' : (bits & 2097152) ? 'R' : '';
  return pos + side;
}
function formationFromSlots(slots) {
  const count = { D: 0, M: 0, A: 0 };
  const defenders = new Set(['DR', 'DL', 'DC', 'DCR', 'DCL', 'WBR', 'WBL']);
  const midfielders = new Set(['DM', 'DML', 'DMR', 'MC', 'MCL', 'MCR', 'MR', 'ML']);
  const attackers = new Set(['AMR', 'AML', 'AMC', 'ST']);
  for (const slot of slots) {
    const pos = slot.position;
    if (defenders.has(pos)) count.D++;
    else if (midfielders.has(pos)) count.M++;
    else if (attackers.has(pos)) count.A++;
  }
  return `${count.D}-${count.M}-${count.A}`;
}

function parseHarnessFixture(harness, fmExport) {
  if (!harness || harness.format !== 'fm24-match-config/1') {
    throw new Error('not an fm24-match-config/1 fixture');
  }
  const fields = new Map();
  for (const f of harness.fields || []) {
    if (!f.name) continue;
    let value = null;
    for (const key of ['u8', 'u16', 'u32', 'u64', 'str', 'u8map', 'hex']) {
      if (f[key] !== undefined) { value = f[key]; break; }
    }
    fields.set(f.name, { value, flags: f.flags || [] });
  }
  const val = (name) => fields.has(name) ? fields.get(name).value : null;
  const text = (name) => {
    const v = val(name);
    return typeof v === 'string' ? v : null;
  };
  const playerClub = new Map();
  for (const p of fmExport.players || []) {
    if (p.club) playerClub.set(p.uid, p.club);
  }
  const inferClub = (prefix, count) => {
    const counts = new Map();
    for (let i = 0; i < count; i++) {
      const uid = val(`${prefix}.player[${i}].person_uid`);
      const club = playerClub.get(uid);
      if (club) {
        const key = `${club.uid}|${club.club_id}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    let best = null;
    for (const [key, n] of counts) if (!best || n > best.n) best = { key, n };
    if (!best) return null;
    const [uid, clubId] = best.key.split('|').map(Number);
    return { uid, club_id: clubId };
  };
  const side = (prefix) => {
    const count = Number(val(`${prefix}.player_count`) || 0);
    const club = inferClub(prefix, count);
    const slots = [];
    for (let i = 0; i < 11; i++) {
      const posMask = val(`${prefix}.manager.tactic.plan[0].slot[${i}].position`);
      const roleMask = val(`${prefix}.manager.tactic.plan[0].slot[${i}].role`);
      slots.push({
        position: decodePosition(posMask),
        role: decodeRole(roleMask),
        duty: decodeDuty(roleMask),
      });
    }
    const players = [];
    for (let i = 0; i < count; i++) {
      const uid = val(`${prefix}.player[${i}].person_uid`);
      if (!uid) continue;
      const name = text(`${prefix}.player[${i}]`) || null;
      const starter = i < 11;
      const slot = starter ? slots[i] : null;
      players.push({
        fm_uid: uid,
        name,
        squad_number: val(`${prefix}.player[${i}].squad_number`),
        position: slot ? slot.position : null,
        role: slot ? slot.role : null,
        duty: slot ? slot.duty : null,
        starter,
        bench: !starter,
        condition: val(`${prefix}.player[${i}].condition`),
        sharpness: val(`${prefix}.player[${i}].sharpness[0]`),
        fatigue: val(`${prefix}.player[${i}].fatigue`),
        morale: val(`${prefix}.player[${i}].morale`),
        instructions: [],
      });
    }
    for (let i = 0; i < 11; i++) {
      const regex = new RegExp(`^${prefix}\\.manager\\.tactic\\.plan\\[0\\]\\.slot\\[${i}\\]\\.player_instructions\\[([^\\]]+)\\]\\.bits\\[(\\d+)\\]$`);
      for (const [name, field] of fields) {
        const m = name.match(regex);
        if (m && players[i]) {
          players[i].instructions.push({
            role: m[1],
            bits: m[2],
            value: field.value,
            flags: field.flags,
          });
        }
      }
    }
    const teamInstructions = [0, 1, 2].map((i) => {
      const field = fields.get(`${prefix}.manager.tactic.plan[0].team_instructions[${i}]`);
      return field ? { value: field.value, flags: field.flags } : null;
    }).filter(Boolean);
    return {
      club_uid: club ? club.uid : null,
      club_id: club ? club.club_id : null,
      club_name: text(`${prefix}.team`) || null,
      formation: formationFromSlots(slots),
      tactic: {
        mentality: val(`${prefix}.manager.tactic.plan[0].mentality`),
        team_instructions: teamInstructions,
        player_instructions: Object.fromEntries(
          players.slice(0, 11).map((p, i) => [String(i), p.instructions])
        ),
      },
      players,
    };
  };
  const home = side('home');
  const away = side('away');
  return {
    schema: 'fm24-pes-bridge/fixture/v0.1',
    source: harness.source || 'FM24 Match Harness fixture',
    mock: false,
    harness: {
      format: harness.format,
      game_build: harness.game_build,
      engine_version: harness.engine_version,
    },
    match: {
      fixture_uid: text('fixture') || harness.source || null,
      competition: text('fixture') || null,
      date: null,
      stadium: text('venue.stadium.name') || null,
      match_type: text('match.type') || null,
    },
    home,
    away,
  };
}

function resolveClub(fixtureTeam, fmExport) {
  if (fixtureTeam.club_uid) {
    const p = (fmExport.players || []).find((x) => x.club && x.club.uid === fixtureTeam.club_uid);
    return p ? { uid: p.club.uid, name: p.club.name, club_id: p.club.club_id } : null;
  }
  const counts = new Map();
  for (const fp of fixtureTeam.players || []) {
    const p = (fmExport.players || []).find((x) => x.uid === fp.fm_uid);
    if (p && p.club) {
      const key = `${p.club.uid}|${p.club.club_id}`;
      if (!counts.has(key)) counts.set(key, { n: 0, club: p.club });
      counts.get(key).n++;
    }
  }
  let best = null;
  for (const v of counts.values()) if (!best || v.n > best.n) best = v;
  return best ? { uid: best.club.uid, name: best.club.name, club_id: best.club.club_id } : null;
}

function loadIdMap(idMapPath = ID_MAP_PATH) {
  if (fs.existsSync(idMapPath)) return readJson(idMapPath);
  return {
    schema: 'fm24-pes-bridge/pes-id-map/v0.1',
    provisional: true,
    pool: { start: PES_ID_START, end: PES_ID_END, note: 'reserved range; verify against EDIT.bin before use' },
    next_id: PES_ID_START,
    players: {},
  };
}

function allocateIds(players, options = {}) {
  const idMapPath = options.idMapPath || ID_MAP_PATH;
  const map = loadIdMap(idMapPath);
  let next = Number(map.next_id || PES_ID_START);
  for (const p of players.slice().sort((a, b) => a.fm_uid - b.fm_uid)) {
    const key = String(p.fm_uid);
    if (!map.players[key]) {
      if (next > PES_ID_END) throw new Error('PES ID pool exhausted');
      map.players[key] = {
        pes_id: next++,
        name: p.name,
        club_uid: p.club_uid || null,
        provisional: true,
      };
    }
  }
  map.next_id = next;
  writeJson(idMapPath, map);
  return map;
}

function fixturePlayers(fixture, fmExport) {
  const all = [];
  for (const side of ['home', 'away']) {
    const team = fixture[side];
    const club = resolveClub(team, fmExport);
    const ids = new Set((team.players || []).map((p) => p.fm_uid));
    for (const p of team.players || []) {
      all.push({ ...p, side, club_uid: club ? club.uid : null, club_name: club ? club.name : team.club_name, in_fixture: true });
    }
    for (const p of fmExport.players || []) {
      if (!club || !p.club || p.club.uid !== club.uid || p.club.team_slot !== 0) continue;
      if (ids.has(p.uid)) continue;
      all.push({
        fm_uid: p.uid, name: p.name, squad_number: null,
        position: p.best_position, role: null, duty: null,
        starter: false, bench: false, in_fixture: false,
        condition: null, sharpness: null, fatigue: null, morale: null, instructions: [],
        side, club_uid: club.uid, club_name: club.name,
      });
    }
  }
  return all;
}

function buildMatchPackage(fixture, fmExport, options = {}) {
  const inGameDate = fmExport.save && fmExport.save.in_game_date ? fmExport.save.in_game_date : null;
  const matchDir = options.matchDir || MATCH_DIR;
  const idMapPath = options.idMapPath || ID_MAP_PATH;
  const ledgerPath = options.ledgerPath || path.join(matchDir, 'ledger.jsonl');
  const all = fixturePlayers(fixture, fmExport);
  const idMap = allocateIds(all, { idMapPath });
  const byUid = new Map((fmExport.players || []).map((p) => [p.uid, p]));
  const players = all.map((p) => {
    const fm = byUid.get(p.fm_uid) || null;
    const converted = fm ? bridge.convertPlayer(fm, inGameDate) : null;
    const map = idMap.players[String(p.fm_uid)];
    return {
      fm_uid: p.fm_uid,
      pes_id: map ? map.pes_id : null,
      name: fm ? fm.name : p.name,
      age: fm ? fm.age : null,
      nationality: fm ? fm.nationality : 'Unknown',
      nation_uid: fm ? fm.nation_uid : null,
      nation_index: fm ? fm.nation_index : null,
      side: p.side,
      club_uid: p.club_uid,
      club_name: p.club_name,
      position: p.position || (fm ? fm.best_position : null),
      role: p.role,
      duty: p.duty,
      squad_number: p.squad_number,
      starter: p.starter,
      bench: p.bench,
      in_fixture: p.in_fixture,
      condition: p.condition,
      sharpness: p.sharpness,
      fatigue: p.fatigue,
      morale: p.morale,
      instructions: p.instructions || [],
      fm: fm ? {
        ca: fm.ca, pa: fm.pa, best_position: fm.best_position,
        positions: fm.positions, attributes: fm.attributes, contract: fm.contract,
        height_cm: fm.height_cm, weight_kg: fm.weight_kg,
        preferred_foot: fm.preferred_foot, weak_foot_stars: fm.weak_foot_stars,
      } : null,
      pes: converted ? converted.pes : null,
      psd: converted ? converted.psd : null,
    };
  });
  const home = fixture.home;
  const away = fixture.away;
  const homeClub = resolveClub(home, fmExport);
  const awayClub = resolveClub(away, fmExport);
  const homePlayers = players.filter((p) => p.side === 'home');
  const awayPlayers = players.filter((p) => p.side === 'away');
  const homeStarters = homePlayers.filter((p) => p.starter).map((p) => p.fm_uid);
  const awayStarters = awayPlayers.filter((p) => p.starter).map((p) => p.fm_uid);
  const matchKeyInput = {
    save_sha256: fmExport.save && fmExport.save.sha256,
    match: fixture.match,
    home_club_uid: homeClub && homeClub.uid,
    away_club_uid: awayClub && awayClub.uid,
    home_starters: homeStarters,
    away_starters: awayStarters,
    home_formation: home.formation,
    away_formation: away.formation,
  };
  const matchKey = sha256(JSON.stringify(stable(matchKeyInput)));
  const outDir = path.join(matchDir, matchKey);
  const outFile = path.join(outDir, 'match_package.json');
  if (fs.existsSync(outFile) && !options.force) {
    return { existing: true, matchKey, outDir, package: readJson(outFile) };
  }
  const unresolved = [];
  if (!players.some((p) => p.squad_number != null)) unresolved.push('squad numbers not present in fixture');
  if (players.every((p) => p.nationality === 'Unknown')) unresolved.push('nationality names unresolved');
  if (players.some((p) => p.condition == null)) unresolved.push('condition/sharpness/fatigue absent for some players');
  if (fixture.mock) unresolved.push('fixture is synthetic, not an actual upcoming FM24 fixture');
  if (players.some((p) => p.pes == null)) unresolved.push('some players have no FM save match');
  const matchPackage = {
    schema: 'fm24-pes-bridge/match-package/v0.1',
    match_key: matchKey,
    generated_at: new Date().toISOString(),
    save: fmExport.save,
    source_fixture: {
      schema: fixture.schema,
      source: fixture.source,
      mock: !!fixture.mock,
      harness: fixture.harness || null,
    },
    match: fixture.match,
    home: {
      club: homeClub || { uid: home.club_uid, name: home.club_name },
      formation: home.formation,
      tactic: home.tactic,
      starters: homeStarters,
      bench: homePlayers.filter((p) => p.bench).map((p) => p.fm_uid),
      players: homePlayers,
    },
    away: {
      club: awayClub || { uid: away.club_uid, name: away.club_name },
      formation: away.formation,
      tactic: away.tactic,
      starters: awayStarters,
      bench: awayPlayers.filter((p) => p.bench).map((p) => p.fm_uid),
      players: awayPlayers,
    },
    mapping: players.map((p) => ({
      fm_uid: p.fm_uid, pes_id: p.pes_id, name: p.name, club_uid: p.club_uid,
      provisional: true,
    })),
    stats: {
      home_players: homePlayers.length,
      away_players: awayPlayers.length,
      home_starters: homeStarters.length,
      away_starters: awayStarters.length,
      converted_players: players.filter((p) => p.pes).length,
    },
    unresolved,
  };
  writeJson(outFile, matchPackage);
  writeJson(path.join(outDir, 'pes_home.json'), {
    schema: 'fm24-pes-bridge/pes-team-package/v0.1',
    match_key: matchKey,
    club: matchPackage.home.club,
    formation: home.formation,
    tactic: home.tactic,
    players: homePlayers.map((p) => ({
      fm_uid: p.fm_uid, pes_id: p.pes_id, name: p.name,
      position: p.position, role: p.role, duty: p.duty,
      squad_number: p.squad_number, starter: p.starter, bench: p.bench,
      pes: p.pes,
    })),
  });
  writeJson(path.join(outDir, 'pes_away.json'), {
    schema: 'fm24-pes-bridge/pes-team-package/v0.1',
    match_key: matchKey,
    club: matchPackage.away.club,
    formation: away.formation,
    tactic: away.tactic,
    players: awayPlayers.map((p) => ({
      fm_uid: p.fm_uid, pes_id: p.pes_id, name: p.name,
      position: p.position, role: p.role, duty: p.duty,
      squad_number: p.squad_number, starter: p.starter, bench: p.bench,
      pes: p.pes,
    })),
  });
  fs.mkdirSync(matchDir, { recursive: true });
  fs.appendFileSync(ledgerPath, JSON.stringify({
    at: new Date().toISOString(),
    event: 'match_package_created',
    match_key: matchKey,
    home: matchPackage.home.club.name,
    away: matchPackage.away.club.name,
    players: players.length,
  }) + '\n', 'utf8');
  return { existing: false, matchKey, outDir, package: matchPackage };
}

function loadFixture(file, fmExport) {
  const fixture = readJson(file);
  if (fixture.format === 'fm24-match-config/1') return parseHarnessFixture(fixture, fmExport);
  if (fixture.schema !== 'fm24-pes-bridge/fixture/v0.1') {
    throw new Error('unknown fixture schema: ' + (fixture.schema || fixture.format));
  }
  return fixture;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const fixtureArg = args[0] || path.join(ROOT, 'fixtures', 'rostov_vs_krasnodar.mock.json');
  const fmExport = readJson(path.join(ROOT, 'fm_export.json'));
  const fixture = loadFixture(fixtureArg, fmExport);
  const result = buildMatchPackage(fixture, fmExport, { force: args.includes('--force') });
  console.log(JSON.stringify({
    match_key: result.matchKey,
    existing: result.existing,
    output: path.relative(ROOT, path.join(result.outDir, 'match_package.json')),
    home: result.package.home.club.name,
    away: result.package.away.club.name,
    home_players: result.package.home.players.length,
    away_players: result.package.away.players.length,
    home_starters: result.package.home.starters.length,
    away_starters: result.package.away.starters.length,
    unresolved: result.package.unresolved,
  }, null, 2));
}

module.exports = {
  parseHarnessFixture, loadFixture, resolveClub, loadIdMap, allocateIds,
  buildMatchPackage, decodeRole, decodeDuty, decodePosition, formationFromSlots,
};
