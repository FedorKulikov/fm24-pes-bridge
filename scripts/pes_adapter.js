'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EDIT_LENGTH = 7906768;
const PLAYERS = 808;
const PLAYER_SIZE = 228;
const PLAYER_COUNT = 12000;
const TEAM_NAMES = 2736808;
const TEAM_NAMES_SIZE = 1460;
const TEAM_NAMES_COUNT = 610;
const SQUADS = 3685968;
const SQUAD_SIZE = 164;
const SQUAD_MAX = 32;
const KITS = 3764688;
const KIT_SIZE = 316;
const TACTICS = 3916368;
const TACTICS_SIZE = 2756;
const TEAM_COUNT = 480;
const CRC_DATA = 772;
const CRC_HEAD = 774;
const DATA = 776;
const MAGIC = Buffer.from([0x00, 0x00, 0x73, 0xf5]);

const POSITIONS = ['GK', 'SWP', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'LMF', 'RMF', 'AMF', 'LWF', 'RWF', 'SS', 'CF'];
const POSITION_BYTE = [122, 123, 124, 135, 136, 126, 128, 137, 138, 130, 140, 142, 132, 133];

const FIELDS = {
  attack: [122, 0, 7, 0, 1, 99], defence: [123, 0, 7, 0, 1, 99],
  balance: [124, 0, 7, 0, 1, 99], stamina: [125, 0, 7, 0, 1, 99],
  topSpeed: [126, 0, 7, 0, 1, 99], defAware: [127, 0, 2, 1, 1, 3],
  response: [128, 0, 7, 0, 1, 99], agility: [129, 0, 7, 0, 1, 99],
  dribAcc: [130, 0, 7, 0, 1, 99], dribSpeed: [131, 0, 7, 0, 1, 99],
  sPassAcc: [132, 0, 7, 0, 1, 99], sPassSpeed: [133, 0, 7, 0, 1, 99],
  lPassAcc: [134, 0, 7, 0, 1, 99], lPassSpeed: [135, 0, 7, 0, 1, 99],
  shotAcc: [136, 0, 7, 0, 1, 99], shotPower: [137, 0, 7, 0, 1, 99],
  tactAware: [138, 0, 7, 0, 0, 99], fkAcc: [139, 0, 7, 0, 1, 99],
  swerve: [140, 0, 7, 0, 1, 99], header: [141, 0, 7, 0, 1, 99],
  jump: [142, 0, 7, 0, 1, 99], teamwork: [143, 0, 7, 0, 1, 99],
  technique: [144, 0, 7, 0, 1, 99], atkAware: [145, 0, 2, 1, 1, 3],
  mentality: [146, 0, 7, 0, 1, 99], gk: [147, 0, 7, 0, 1, 99],
  foot: [120, 0, 1, 0, 0, 1], regPos: [121, 4, 4, 0, 0, 13],
  wfFreq: [148, 3, 3, 1, 1, 8], injury: [148, 6, 2, 0, 0, 2],
  form: [149, 0, 3, 1, 1, 8], wfAcc: [149, 3, 3, 1, 1, 8],
  weight: [164, 7, 7, 0, 30, 127], nation: [216, 0, 12, 0, 0, 4095],
  age: [218, 0, 5, 15, 15, 46], height: [224, 0, 8, 148, 148, 211],
};

const ABILITY_MAP = {
  Attack: 'attack', Defence: 'defence', BodyBalance: 'balance', Stamina: 'stamina',
  TopSpeed: 'topSpeed', Responsiveness: 'response', ExplosivePower: 'agility',
  DribbleAccuracy: 'dribAcc', DribbleSpeed: 'dribSpeed', ShortPassAccuracy: 'sPassAcc',
  ShortPassSpeed: 'sPassSpeed', LongPassAccuracy: 'lPassAcc', LongPassSpeed: 'lPassSpeed',
  ShotAccuracy: 'shotAcc', KickingPower: 'shotPower', PlaceKicking: 'fkAcc',
  Swerve: 'swerve', HeaderAccuracy: 'header', Jump: 'jump', BallControl: 'technique',
  Tenacity: 'mentality', Teamwork: 'teamwork', GoalKeepingSkill: 'gk',
};

// Card bits from PES Editor 2013 AIo (PlayerFields.S_BITS / P_BITS / H_BITS).
// A new record copied from a template must not inherit the template's cards.
const CARD_BITS = [
  [139, 7], [141, 7], [143, 7], [134, 7], [150, 0], [150, 1], [150, 2], [150, 3],
  [150, 4], [150, 5], [150, 6], [150, 7], [152, 7], [162, 0], [157, 3], [155, 2],
  [153, 7], [155, 7], [156, 0], [156, 1], [157, 4], [162, 4], [151, 7], [155, 1],
  [153, 6], [127, 7], [129, 7], [125, 7], [131, 7],
  [157, 7], [158, 0], [158, 1], [158, 2], [158, 3], [158, 4], [158, 5], [158, 6],
  [158, 7], [159, 0], [159, 1], [159, 2], [159, 3], [159, 4], [159, 5], [159, 6],
  [159, 7], [161, 0], [161, 1], [145, 7], [144, 7], [147, 7], [146, 7],
  [157, 5], [157, 6],
];

function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function s32(b, o) { return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24); }
function put16(b, o, v) { b[o] = v & 0xff; b[o + 1] = (v >> 8) & 0xff; }
function put32(b, o, v) { b[o] = v & 0xff; b[o + 1] = (v >> 8) & 0xff; b[o + 2] = (v >> 16) & 0xff; b[o + 3] = (v >> 24) & 0xff; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

const CRC_TABLE = new Int32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i << 8;
  for (let k = 0; k < 8; k++) c = ((c & 0x8000) ? ((c << 1) ^ 0x1021) : (c << 1)) & 0xffff;
  CRC_TABLE[i] = c;
}
function crc16(b, off, len) {
  let c = 0;
  for (let i = off; i < off + len; i++) c = ((c << 8) ^ CRC_TABLE[((c >> 8) ^ b[i]) & 0xff]) & 0xffff;
  return (~c) & 0xffff;
}
const CRC32_TABLE = new Int32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC32_TABLE[i] = c;
}
function crc32(b, off, len) {
  let c = 0xffffffff;
  for (let i = off; i < off + len; i++) c = CRC32_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function xorLcg(b, start, end, key) {
  for (let i = start; i < end; i++) {
    b[i] ^= (key >> ((key >>> 16) & 15)) & 0xff;
    key = (Math.imul(key, 1103515245) + 12345) | 0;
  }
}
function hasMagic(b) { return b.length >= 1024 && b.subarray(0, 4).equals(MAGIC); }
function isPlain(b) { return crc16(b, 0, CRC_HEAD) === u16(b, CRC_HEAD) && crc16(b, DATA, b.length - DATA) === u16(b, CRC_DATA); }
function decrypt(b) {
  const k1 = u16(b, CRC_HEAD);
  xorLcg(b, 4, CRC_HEAD, k1);
  const k2 = k1 ^ u16(b, CRC_DATA);
  xorLcg(b, DATA, b.length, k2);
}
function encrypt(plain) {
  const b = Buffer.from(plain);
  put32(b, 784, 0);
  put32(b, 784, crc32(b, DATA, b.length - DATA));
  put16(b, CRC_DATA, crc16(b, DATA, b.length - DATA));
  put16(b, CRC_HEAD, crc16(b, 0, CRC_HEAD));
  plain[784] = b[784]; plain[785] = b[785]; plain[786] = b[786]; plain[787] = b[787];
  plain[772] = b[772]; plain[773] = b[773]; plain[774] = b[774]; plain[775] = b[775];
  const k1 = u16(b, CRC_HEAD);
  const k2 = k1 ^ u16(b, CRC_DATA);
  xorLcg(b, DATA, b.length, k2);
  xorLcg(b, 4, CRC_HEAD, k1);
  return b;
}

function loadEditBin(file) {
  const b = Buffer.from(fs.readFileSync(file));
  if (!hasMagic(b)) throw new Error('not a PES 2013 save: magic 00 00 73 F5 missing');
  let wasEncrypted = false;
  if (!isPlain(b)) { decrypt(b); wasEncrypted = true; if (!isPlain(b)) throw new Error('checksum mismatch after decrypt'); }
  if (b.length !== EDIT_LENGTH) throw new Error(`not EDIT.bin: size ${b.length}, expected ${EDIT_LENGTH}`);
  return { plain: b, wasEncrypted, file };
}
function saveEditBin(file, plain, encryptFile = true) {
  const out = encryptFile ? encrypt(plain) : Buffer.from(plain);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  return out.length;
}

function getField(rec, name) {
  const [off, shift, bits, add] = FIELDS[name];
  const width = shift + bits <= 8 ? 1 : shift + bits <= 16 ? 2 : 4;
  const w = width === 1 ? rec[off] : width === 2 ? u16(rec, off) : s32(rec, off);
  const mask = bits === 32 ? -1 : ((1 << bits) - 1);
  return ((w >>> shift) & mask) + add;
}
function setField(rec, name, value) {
  const [off, shift, bits, add, min, max] = FIELDS[name];
  const width = shift + bits <= 8 ? 1 : shift + bits <= 16 ? 2 : 4;
  const mask = bits === 32 ? -1 : ((1 << bits) - 1);
  let raw = clamp(value, min, max) - add;
  raw &= mask;
  if (width === 1) { const w = rec[off]; rec[off] = (w & ~(mask << shift)) | (raw << shift); }
  else if (width === 2) { const w = u16(rec, off); put16(rec, off, (w & ~(mask << shift)) | (raw << shift)); }
  else { const w = s32(rec, off); put32(rec, off, (w & ~(mask << shift)) | (raw << shift)); }
}
function fitUtf8(value, max) {
  const b = Buffer.from(value || '', 'utf8');
  if (b.length <= max) return b;
  let n = max;
  while (n > 0 && (b[n] & 0xc0) === 0x80) n--;
  return b.subarray(0, n);
}
function putUtf8(buf, off, len, value) {
  const b = fitUtf8(value, len - 1);
  buf.fill(0, off, off + len);
  b.copy(buf, off);
}

function positionIndex(name) {
  const n = name === 'SWP' ? 'SWP' : name;
  return POSITIONS.indexOf(n);
}

/** True when bytes 166..215 (3D appearance) are all zero, as in a record built from nothing. */
function hasEmptyAppearance(rec) {
  if (!rec || rec.length < PLAYER_SIZE) return true;
  for (let i = 166; i < 216; i++) if (rec[i] !== 0) return false;
  return true;
}

/** A record is a safe template when it has 3D appearance and a non-zero PES nationality. */
function isValidTemplateRecord(rec) {
  return !!rec && rec.length === PLAYER_SIZE && !hasEmptyAppearance(rec) && getField(rec, 'nation') !== 0;
}

function clearCardBits(rec) {
  for (const [byte, bit] of CARD_BITS) rec[byte] &= ~(1 << bit);
}

function clearPositionFlags(rec) {
  for (const off of POSITION_BYTE) rec[off] &= 0x7f;
}

/** A small self-contained valid player record used by the synthetic tests. */
function createTemplateRecord(id = 9000) {
  const rec = Buffer.alloc(PLAYER_SIZE);
  put32(rec, 0, id);
  put32(rec, 112, id);
  putUtf8(rec, 4, 46, 'Template Player');
  putUtf8(rec, 50, 46, 'Template Player');
  putUtf8(rec, 96, 16, 'TEMPLATE');
  rec[116] = 1;
  rec[154] = 1;
  rec[160] = 20;
  // Non-empty 3D appearance: faceId=1, hairId=1 plus a few other appearance bytes.
  rec[166] = 1;
  rec[167] = 8;
  rec[168] = 1;
  rec[170] = 1;
  rec[187] = 1;
  put16(rec, 216, 31);
  setField(rec, 'age', 25);
  setField(rec, 'height', 181);
  setField(rec, 'weight', 75);
  for (const key of Object.keys(ABILITY_MAP)) setField(rec, ABILITY_MAP[key], 60);
  setField(rec, 'tactAware', 50);
  setField(rec, 'atkAware', 2);
  setField(rec, 'defAware', 2);
  setField(rec, 'wfAcc', 4);
  setField(rec, 'wfFreq', 4);
  setField(rec, 'injury', 1);
  setField(rec, 'form', 4);
  return rec;
}

function buildPlayerRecord(player, id, templateRecord) {
  if (!player.pes) throw new Error(`no PES conversion for ${player.name}`);
  if (!templateRecord || templateRecord.length !== PLAYER_SIZE) {
    throw new Error('buildPlayerRecord requires an existing 228-byte player record as template');
  }
  if (hasEmptyAppearance(templateRecord)) {
    throw new Error('template player record has empty 3D appearance (bytes 166..215 all zero)');
  }
  if (getField(templateRecord, 'nation') === 0) {
    throw new Error('template player record has nationality 0');
  }
  // Start from a complete existing record. This keeps valid 3D appearance,
  // stdFace/stdHair, nationality and the unknown mandatory fields (116, 154,
  // 160, ...) that a zero-filled record left uninitialised.
  const rec = Buffer.from(templateRecord);
  clearCardBits(rec);
  clearPositionFlags(rec);
  put32(rec, 0, id);
  put32(rec, 112, id);
  putUtf8(rec, 4, 46, player.name);
  putUtf8(rec, 50, 46, player.name);
  putUtf8(rec, 96, 16, player.shirt_name || player.name);
  const abilities = player.pes.abilities;
  for (const [key, recordKey] of Object.entries(ABILITY_MAP)) {
    setField(rec, recordKey, Math.round(abilities[key]));
  }
  setField(rec, 'tactAware', 50);
  setField(rec, 'atkAware', player.pes.attack_awareness);
  setField(rec, 'defAware', player.pes.defence_awareness);
  setField(rec, 'wfAcc', player.pes.weak_foot_accuracy);
  setField(rec, 'wfFreq', player.pes.weak_foot_frequency);
  setField(rec, 'injury', { A: 0, B: 1, C: 2 }[player.pes.injury_tolerance] ?? 1);
  setField(rec, 'form', player.pes.form);
  const foot = player.fm && player.fm.preferred_foot;
  setField(rec, 'foot', foot === 'left' ? 1 : 0);
  const reg = positionIndex(player.pes.registered_position);
  if (reg >= 0) setField(rec, 'regPos', reg);
  for (const pos of [player.pes.registered_position, ...(player.pes.secondary_positions || [])]) {
    const idx = positionIndex(pos);
    if (idx >= 0) rec[POSITION_BYTE[idx]] |= 0x80;
  }
  setField(rec, 'age', player.age || 25);
  setField(rec, 'height', (player.fm && player.fm.height_cm) || 181);
  setField(rec, 'weight', (player.fm && player.fm.weight_kg) || 75);
  // Nationality stays the template's valid value unless an explicit PES
  // nationality id is supplied. FM nation_uid/nation_index are not PES ids.
  if (Number.isInteger(player.pes_nation_id) && player.pes_nation_id > 0) {
    setField(rec, 'nation', player.pes_nation_id);
  }
  if (hasEmptyAppearance(rec)) throw new Error('generated player record has empty 3D appearance');
  if (getField(rec, 'nation') === 0) throw new Error('generated player record has nationality 0');
  return rec;
}

function findSquadIndex(plain, teamId) {
  for (let i = 0; i < TEAM_COUNT; i++) {
    if (s32(plain, SQUADS + i * SQUAD_SIZE) === teamId) return i;
  }
  return -1;
}
function findNameIndex(plain, teamId) {
  for (let i = 0; i < TEAM_NAMES_COUNT; i++) {
    if (u16(plain, TEAM_NAMES + i * TEAM_NAMES_SIZE + 1444) === teamId) return i;
  }
  return -1;
}
function findTeamIdByName(plain, name) {
  const wanted = String(name || '').toLowerCase();
  for (let i = 0; i < TEAM_NAMES_COUNT; i++) {
    const base = TEAM_NAMES + i * TEAM_NAMES_SIZE;
    const id = u16(plain, base + 1444);
    if (!id) continue;
    const full = plain.subarray(base, base + 72).toString('utf8').replace(/\0.*$/, '');
    const short = plain.subarray(base + 1440, base + 1444).toString('utf8').replace(/\0.*$/, '');
    if (full.toLowerCase() === wanted || short.toLowerCase() === wanted) return id;
  }
  return null;
}
function readPlayerIds(plain) {
  const ids = new Map();
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const id = s32(plain, PLAYERS + i * PLAYER_SIZE);
    if (id > 0) ids.set(id, i);
  }
  return ids;
}
function freePesIds(plain, limit = 100, start = 50000, end = 65534) {
  const used = readPlayerIds(plain);
  const out = [];
  for (let id = start; id <= end && out.length < limit; id++) {
    if (!used.has(id)) out.push(id);
  }
  return out;
}
function freePlayerSlot(plain, usedSlots) {
  for (let i = 0; i < PLAYER_COUNT; i++) {
    if (!usedSlots.has(i) && s32(plain, PLAYERS + i * PLAYER_SIZE) <= 0) return i;
  }
  return -1;
}

function validateIds(plain, players, options = {}) {
  if (!options.confirmIds) throw new Error('PES IDs are provisional; verify against EDIT.bin and pass confirmIds');
  const existing = readPlayerIds(plain);
  const seen = new Set();
  for (const p of players) {
    if (!Number.isInteger(p.pes_id) || p.pes_id <= 0 || p.pes_id > 0x7fffffff) throw new Error(`invalid PES id ${p.pes_id}`);
    if (seen.has(p.pes_id)) throw new Error(`duplicate PES id ${p.pes_id}`);
    seen.add(p.pes_id);
    if (existing.has(p.pes_id)) {
      if (!options.allowReuse) {
        throw new Error(`PES ID collision ${p.pes_id} (${p.name}); use allowReuse only for records already owned by this bridge`);
      }
      p.reused = true;
    }
  }
  return { existing, seen };
}

function writeTeamName(plain, teamId, name, shortName) {
  const idx = findNameIndex(plain, teamId);
  if (idx < 0) throw new Error(`team name record ${teamId} not found`);
  const base = TEAM_NAMES + idx * TEAM_NAMES_SIZE;
  for (let lang = 0; lang < 20; lang++) putUtf8(plain, base + lang * 72, 72, name);
  putUtf8(plain, base + 1440, 4, shortName || name.slice(0, 3).toUpperCase());
}

function nextNumber(used) {
  for (let n = 1; n <= 99; n++) if (!used.has(n)) return n;
  return 99;
}

function writeTeamSquad(plain, teamId, players) {
  const idx = findSquadIndex(plain, teamId);
  if (idx < 0) throw new Error(`team squad record ${teamId} not found`);
  const base = SQUADS + idx * SQUAD_SIZE;
  for (let i = 0; i < SQUAD_MAX; i++) {
    put32(plain, base + 4 + 4 * i, 0);
    plain[base + 132 + i] = 0;
  }
  const usedNumbers = new Set();
  const report = [];
  for (let i = 0; i < Math.min(players.length, SQUAD_MAX); i++) {
    const p = players[i];
    let number = p.squad_number;
    if (number == null || number < 1 || number > 99 || usedNumbers.has(number)) number = nextNumber(usedNumbers);
    usedNumbers.add(number);
    put32(plain, base + 4 + 4 * i, p.pes_id);
    plain[base + 132 + i] = number;
    report.push({ fm_uid: p.fm_uid, pes_id: p.pes_id, slot: i, number });
  }
  return report;
}

function squadPlayerIds(plain, teamId) {
  const idx = findSquadIndex(plain, teamId);
  if (idx < 0) return [];
  const base = SQUADS + idx * SQUAD_SIZE;
  const out = [];
  for (let i = 0; i < SQUAD_MAX; i++) {
    const id = s32(plain, base + 4 + 4 * i);
    if (id > 0) out.push(id);
  }
  return out;
}

function recordName(rec) {
  return rec.subarray(50, 96).toString('utf8').replace(/\0.*$/, '');
}

function templateFromSlot(plain, slot) {
  const rec = plain.subarray(PLAYERS + slot * PLAYER_SIZE, PLAYERS + (slot + 1) * PLAYER_SIZE);
  return { record: Buffer.from(rec), name: recordName(rec) };
}

function collectTeamTemplates(plain, existing, teamId) {
  const out = [];
  const seen = new Set();
  for (const pid of squadPlayerIds(plain, teamId)) {
    if (seen.has(pid)) continue;
    seen.add(pid);
    const slot = existing.get(pid);
    if (slot == null) continue;
    const rec = plain.subarray(PLAYERS + slot * PLAYER_SIZE, PLAYERS + (slot + 1) * PLAYER_SIZE);
    if (isValidTemplateRecord(rec)) out.push({ id: pid, ...templateFromSlot(plain, slot) });
  }
  return out;
}

function collectGlobalTemplates(plain, existing, limit = 64) {
  const out = [];
  for (const [pid, slot] of existing) {
    if (out.length >= limit) break;
    const rec = plain.subarray(PLAYERS + slot * PLAYER_SIZE, PLAYERS + (slot + 1) * PLAYER_SIZE);
    if (isValidTemplateRecord(rec)) out.push({ id: pid, ...templateFromSlot(plain, slot) });
  }
  return out;
}

function applyMatchPackage(plain, matchPackage, idMap, teamMap, options = {}) {
  if (!matchPackage || !matchPackage.home || !matchPackage.away) throw new Error('invalid match package');
  const all = [...matchPackage.home.players, ...matchPackage.away.players];
  for (const p of all) {
    const m = idMap.players && idMap.players[String(p.fm_uid)];
    if (!m) throw new Error(`no PES ID mapping for FM UID ${p.fm_uid}`);
    p.pes_id = m.pes_id;
  }
  const { existing, seen } = validateIds(plain, all, options);
  const usedSlots = new Set([...existing.values()]);
  const report = { players: [], teams: [], created: 0, updated: 0, warnings: [] };

  // Resolve the team slots and snapshot valid template records before writing
  // anything, so every new player starts from a complete existing record.
  const teamIdBySide = {};
  for (const side of ['home', 'away']) {
    const team = matchPackage[side];
    const teamId = teamMap[String(team.club.uid)] ?? teamMap[team.club.name] ?? findTeamIdByName(plain, team.club.name);
    if (!teamId) throw new Error(`PES team ID not found for ${team.club.name}`);
    teamIdBySide[side] = teamId;
  }
  const globalTemplates = collectGlobalTemplates(plain, existing);
  const teamTemplates = {};
  for (const side of ['home', 'away']) {
    const teamId = teamIdBySide[side];
    if (!teamTemplates[teamId]) teamTemplates[teamId] = collectTeamTemplates(plain, existing, teamId);
  }

  for (const side of ['home', 'away']) {
    const team = matchPackage[side];
    const teamId = teamIdBySide[side];
    const templates = teamTemplates[teamId].length ? teamTemplates[teamId] : globalTemplates;
    if (!templates.length) {
      throw new Error('no valid existing player record available as template (need non-empty appearance and non-zero nationality)');
    }
    let templateIndex = 0;
    for (const p of team.players) {
      const existingSlot = existing.get(p.pes_id);
      let template = null;
      let templateId = null;
      let templateName = null;
      if (existingSlot != null) {
        const current = plain.subarray(PLAYERS + existingSlot * PLAYER_SIZE, PLAYERS + (existingSlot + 1) * PLAYER_SIZE);
        if (isValidTemplateRecord(current)) {
          template = Buffer.from(current);
          templateId = p.pes_id;
          templateName = recordName(current);
        }
      }
      if (!template) {
        const t = templates[templateIndex % templates.length];
        templateIndex++;
        template = t.record;
        templateId = t.id;
        templateName = t.name;
      }
      const rec = buildPlayerRecord(p, p.pes_id, template);
      let slot = existingSlot;
      if (slot == null) {
        slot = freePlayerSlot(plain, usedSlots);
        if (slot < 0) throw new Error('all 12,000 player slots are full');
        usedSlots.add(slot);
        report.created++;
      } else {
        report.updated++;
      }
      rec.copy(plain, PLAYERS + slot * PLAYER_SIZE);
      report.players.push({
        fm_uid: p.fm_uid, pes_id: p.pes_id, slot, created: existingSlot == null,
        template_id: templateId, template_name: templateName,
      });
    }
    report.teams.push({
      side, team_id: teamId, club: team.club.name,
      players: writeTeamSquad(plain, teamId, team.players),
    });
    writeTeamName(plain, teamId, team.club.name, team.club.name.replace(/^FC\s+/i, '').slice(0, 4).toUpperCase());
  }
  report.warnings.push('tactics are not written by this adapter version');
  report.warnings.push('new player records are copied from a valid existing template: 3D appearance, stdFace/stdHair, nationality and unknown mandatory fields are kept');
  report.warnings.push('nationality is inherited from the template player; FM -> PES nation mapping is still unresolved');
  report.warnings.push('tactAware is written as 50 (not present in MatchPackage)');
  return report;
}

function loadJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function createSyntheticEdit(teamDefs = []) {
  const plain = Buffer.alloc(EDIT_LENGTH);
  MAGIC.copy(plain, 0);
  // One valid existing player record so synthetic tests can exercise
  // template-based record creation (slot 0, ID 9000, nationality 31).
  createTemplateRecord().copy(plain, PLAYERS);
  teamDefs.forEach((t, idx) => {
    const squadBase = SQUADS + idx * SQUAD_SIZE;
    put32(plain, squadBase, t.id);
    const nameBase = TEAM_NAMES + idx * TEAM_NAMES_SIZE;
    put16(plain, nameBase + 1444, t.id);
    putUtf8(plain, nameBase, 72, t.name);
    putUtf8(plain, nameBase + 1440, 4, t.short || t.name.slice(0, 3).toUpperCase());
    // Keep a recognizable untouched region for tests.
    plain[KITS + idx * 316] = (idx + 1) & 0xff;
  });
  return plain;
}

function parseArgs(argv) {
  const out = { flags: new Set(), values: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) out.values[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--')) out.values[k] = argv[++i];
      else out.flags.add(k);
    }
  }
  return out;
}

function main(argv) {
  const a = parseArgs(argv);
  if (!a.values.edit || !a.values.package || !a.values['team-map'] || !a.values.out) {
    console.error('usage: node scripts/pes_adapter.js --edit <EDIT.bin> --package <match_package.json> --team-map <team_map.json> --out <EDIT.working.bin> [--id-map <map.json>] [--confirm-ids] [--allow-reuse]');
    return 2;
  }
  const editPath = path.resolve(a.values.edit);
  const outPath = path.resolve(a.values.out);
  if (editPath === outPath) throw new Error('output must be a separate working copy, not the source EDIT.bin');
  const loaded = loadEditBin(editPath);
  const pkg = loadJson(a.values.package);
  const idMap = loadJson(a.values['id-map'] || path.join(ROOT, 'data', 'pes_id_map.json'));
  const teamDoc = loadJson(a.values['team-map']);
  const teamMap = {};
  for (const [uid, entry] of Object.entries(teamDoc.teams || teamDoc)) {
    if (entry && entry.pes_team_id) teamMap[uid] = entry.pes_team_id;
  }
  const report = applyMatchPackage(loaded.plain, pkg, idMap, teamMap, {
    confirmIds: a.flags.has('confirm-ids'),
    allowReuse: a.flags.has('allow-reuse'),
  });
  saveEditBin(outPath, loaded.plain, true);
  const reportPath = outPath + '.report.json';
  writeJson(reportPath, report);
  console.log(JSON.stringify({
    output: outPath, report: reportPath, created: report.created, updated: report.updated,
    teams: report.teams.map((t) => ({ side: t.side, team_id: t.team_id, players: t.players.length })),
    warnings: report.warnings,
  }, null, 2));
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}

module.exports = {
  EDIT_LENGTH, PLAYERS, PLAYER_SIZE, PLAYER_COUNT, TEAM_NAMES, TEAM_NAMES_SIZE,
  TEAM_NAMES_COUNT, SQUADS, SQUAD_SIZE, SQUAD_MAX, KITS, KIT_SIZE, TACTICS, TACTICS_SIZE, TEAM_COUNT,
  POSITION_BYTE, CARD_BITS,
  loadEditBin, saveEditBin, encrypt, decrypt, isPlain, hasMagic,
  getField, setField, buildPlayerRecord, findSquadIndex, findNameIndex, findTeamIdByName,
  readPlayerIds, freePesIds, validateIds, writeTeamName, writeTeamSquad, applyMatchPackage,
  createSyntheticEdit, loadJson, hasEmptyAppearance, isValidTemplateRecord,
  clearCardBits, clearPositionFlags, createTemplateRecord, collectTeamTemplates,
  collectGlobalTemplates, squadPlayerIds,
};
