'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadCore } = require('../sources/fm-to-pes2013/test/helpers/load.js');

const core = loadCore();
const ROOT = path.resolve(__dirname, '..');
const RAW_PATH = path.join(ROOT, 'data', 'fm_export_raw.json');
const ARTIFACTS = path.join(ROOT, 'artifacts', 'pes2013');
const PSD_DIR = path.join(ARTIFACTS, 'psd');

const ATTR_MAP = {
  Cro: 'crossing', Dri: 'dribbling', Fin: 'finishing', Fir: 'first_touch',
  Hea: 'heading', Lon: 'long_shots', Mar: 'marking', Pas: 'passing',
  Tck: 'tackling', Tec: 'technique', Agg: 'aggression', Ant: 'anticipation',
  Bra: 'bravery', Cmp: 'composure', Cnt: 'concentration', Dec: 'decisions',
  Det: 'determination', Fla: 'flair', Ldr: 'leadership', OtB: 'off_the_ball',
  Pos: 'positioning', Tea: 'teamwork', Vis: 'vision', Wor: 'work_rate',
  Acc: 'acceleration', Agi: 'agility', Bal: 'balance', Jum: 'jumping_reach',
  Nat: 'natural_fitness', Pac: 'pace', Sta: 'stamina', Str: 'strength',
  Cor: 'corners', Fre: 'free_kicks',
  Aer: 'aerial_reach', Cmd: 'command_of_area', Com: 'communication',
  Ecc: 'eccentricity', Han: 'handling', '1v1': 'one_on_ones', Ref: 'reflexes',
  Thr: 'throwing',
};

const POS_MAP = {
  gk: 'GK', sw: 'SW', dc: 'DC', dr: 'DR', dl: 'DL', wbr: 'WBR', wbl: 'WBL',
  dm: 'DM', mc: 'MC', mr: 'MR', ml: 'ML', amc: 'AMC', amr: 'AMR', aml: 'AML',
  st: 'ST',
};

const OUT_FIELDS = ['uid', 'name', 'first_name', 'last_name', 'date_of_birth', 'age',
  'nationality', 'nation_uid', 'nation_index', 'club', 'ca', 'pa', 'reputation',
  'height_cm', 'weight_kg', 'preferred_foot', 'weak_foot_rating', 'weak_foot_stars',
  'best_position', 'positions', 'attributes', 'contract', 'loan_from', 'joined_club',
  'last_transfer', 'valuation_unverified'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function currentAbility(player) {
  return player.current_ability != null ? player.current_ability : player.ca;
}
function potentialAbility(player) {
  return player.potential_ability != null ? player.potential_ability : player.pa;
}

function ageAt(dob, date) {
  if (!dob || !date) return null;
  const [by, bm, bd] = dob.split('-').map(Number);
  const [dy, dm, dd] = date.split('-').map(Number);
  if (!by || !bm || !bd || !dy || !dm || !dd) return null;
  let age = dy - by;
  if (dm < bm || (dm === bm && dd < bd)) age--;
  return age;
}

function footTitle(foot) {
  if (foot === 'left') return 'Left';
  if (foot === 'either') return 'Either';
  return 'Right';
}

function weakFootRating(player) {
  const attrs = player.attributes || {};
  const left = attrs.left_foot;
  const right = attrs.right_foot;
  if (left == null && right == null) return null;
  if (player.preferred_foot === 'left') return right == null ? null : right;
  if (player.preferred_foot === 'either') return Math.min(left == null ? 20 : left, right == null ? 20 : right);
  return left == null ? null : left;
}

function weakFootStars(player) {
  const rating = weakFootRating(player);
  if (rating == null) return null;
  return Math.max(1, Math.min(5, Math.ceil(rating / 4)));
}

function normalizePlayer(player, inGameDate) {
  const club = player.club || null;
  const attributes = player.attributes || {};
  const out = {
    uid: player.uid,
    name: player.name,
    first_name: player.first_name,
    last_name: player.last_name,
    date_of_birth: player.date_of_birth,
    age: ageAt(player.date_of_birth, inGameDate),
    nationality: player.nation_name || 'Unknown',
    nation_uid: player.nation_uid,
    nation_index: player.nation_index,
    club: club ? {
      name: club.name,
      short_name: club.short_name,
      uid: club.uid,
      club_id: player.club_id,
      team_slot: club.team_slot,
      nation_index: club.nation_index,
    } : null,
    ca: player.current_ability,
    pa: player.potential_ability,
    reputation: player.reputation,
    height_cm: player.height_cm,
    weight_kg: player.weight_kg,
    preferred_foot: player.preferred_foot,
    weak_foot_rating: weakFootRating(player),
    weak_foot_stars: weakFootStars(player),
    best_position: player.best_position,
    positions: player.positions || {},
    attributes,
    contract: player.contract,
    loan_from: player.loan_from,
    joined_club: player.joined_club,
    last_transfer: player.last_transfer,
    valuation_unverified: player.valuation_unverified,
  };
  return out;
}

function findUserClub(raw) {
  const title = raw.title || '';
  const titleClub = title.includes(' - ') ? title.split(' - ').pop().trim() : '';
  const candidates = (raw.players || []).filter((p) => {
    const c = p.club;
    return c && c.team_slot === 0 && (c.short_name === titleClub || c.name === titleClub);
  });
  const groups = new Map();
  for (const p of candidates) {
    const c = p.club;
    const key = `${c.uid}|${p.club_id}|${c.team_slot}`;
    if (!groups.has(key)) groups.set(key, { club: c, club_id: p.club_id, players: [] });
    groups.get(key).players.push(p);
  }
  let best = null;
  for (const g of groups.values()) {
    if (!best || g.players.length > best.players.length) best = g;
  }
  if (!best) throw new Error(`cannot identify user club from title: ${title}`);
  return {
    name: best.club.name,
    short_name: best.club.short_name,
    uid: best.club.uid,
    club_id: best.club_id,
    team_slot: 0,
    first_team_count: best.players.length,
    detection: 'fm-open-scout save title suffix + first-team squad (team_slot 0)',
    title,
  };
}

function buildRaw(player, inGameDate) {
  const attrs = {};
  for (const [code, fmName] of Object.entries(ATTR_MAP)) {
    attrs[code] = player.attributes && player.attributes[fmName] != null ? player.attributes[fmName] : null;
  }
  const posVals = {};
  for (const [code, fmName] of Object.entries(POS_MAP)) {
    posVals[code] = player.positions && player.positions[fmName] != null ? player.positions[fmName] : 0;
  }
  return {
    id: String(player.uid),
    club: player.club ? player.club.name : null,
    roles: [],
    name: player.name,
    nationality: player.nation_name || (player.nationality && player.nationality !== 'Unknown' ? player.nationality : 'Unknown'),
    age: ageAt(player.date_of_birth, inGameDate),
    heightCm: player.height_cm || 0,
    weightKg: player.weight_kg || 0,
    foot: footTitle(player.preferred_foot),
    weakStars: weakFootStars(player) || 1,
    attrs,
    posVals,
    moves: [],
    injuryProneness: player.attributes ? player.attributes.injury_proneness : null,
    // fm-to-pes2013 calibrates its CA->OVA line on a 1-100 CA scale; FM saves store 1-200.
    ca: currentAbility(player) == null ? null : Math.round(currentAbility(player) / 2),
    pa: potentialAbility(player) == null ? null : Math.round(potentialAbility(player) / 2),
  };
}

function convertPlayer(player, inGameDate) {
  const raw = buildRaw(player, inGameDate);
  const result = core.analyze(raw);
  let psd = result.psd;
  if (!player.nation_name) {
    psd = psd.replace(/^Nationality: .*$/m, 'Nationality: Unknown');
  }
  const abilities = {};
  for (const key of core.ABILITY_KEYS) abilities[key] = result.r.o[key];
  return {
    uid: player.uid,
    name: player.name,
    age: raw.age,
    nationality: raw.nationality,
    nation_uid: player.nation_uid,
    nation_index: player.nation_index,
    club: raw.club,
    source: {
      ca_fm: currentAbility(player),
      pa_fm: potentialAbility(player),
      ca_calibration: raw.ca,
      pa_calibration: raw.pa,
      height_cm: raw.heightCm,
      weight_kg: raw.weightKg,
      preferred_foot: raw.foot,
      weak_foot_stars: raw.weakStars,
      best_position: player.best_position,
      positions: player.positions,
      attributes: player.attributes,
    },
    pes: {
      registered_position: result.r.pos,
      secondary_positions: result.r.secondary,
      overall: result.r.ovaSame[result.r.pos],
      overall_by_position: result.r.ovaSame,
      attack_awareness: result.r.o.AttackAwareness,
      defence_awareness: result.r.o.DefenceAwareness,
      weak_foot_accuracy: result.r.o.WeakFootAccuracy,
      weak_foot_frequency: result.r.o.WeakFootFrequency,
      injury_tolerance: result.r.inj,
      form: result.r.form,
      abilities,
      cards: result.r.cards,
      dropped_cards: result.r.dropped,
      target_overall: result.target,
      adjustment: result.g,
      mode: result.mode,
      use_auto: result.useAuto,
      warnings: result.warnings,
      conversion_notes: result.r.notes,
    },
    psd,
  };
}

function csvEscape(value) {
  if (value == null) return '';
  const s = typeof value === 'string' ? value : JSON.stringify(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function slug(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'player';
}

function buildBridge(options = {}) {
  const rawPath = options.rawPath || RAW_PATH;
  const savePath = options.savePath || path.join(ROOT, 'work', 'fm24-save.fm');
  const raw = readJson(rawPath);
  const inGameDate = raw.version && raw.version.current_date ? raw.version.current_date : null;
  const userClub = findUserClub(raw);
  const normalized = raw.players.map((p) => normalizePlayer(p, inGameDate));
  const firstTeam = raw.players.filter((p) => {
    const c = p.club;
    return c && c.uid === userClub.uid && p.club_id === userClub.club_id && c.team_slot === 0;
  });
  const normalizedFirstTeam = firstTeam.map((p) => normalizePlayer(p, inGameDate));

  const converted = firstTeam.map((p) => convertPlayer(p, inGameDate));
  fs.mkdirSync(PSD_DIR, { recursive: true });
  for (const c of converted) {
    c.psd_file = path.posix.join('artifacts', 'pes2013', 'psd', `${c.uid}_${slug(c.name)}.psd.txt`);
    fs.writeFileSync(path.join(ROOT, c.psd_file), c.psd + '\r\n', 'utf8');
  }

  const saveSha256 = fs.existsSync(savePath)
    ? crypto.createHash('sha256').update(fs.readFileSync(savePath)).digest('hex').toUpperCase()
    : null;
  const exportDoc = {
    schema: 'fm24-pes-bridge/fm-export/v0.1',
    save: {
      title: raw.title,
      sha256: saveSha256,
      game_version: raw.version && raw.version.game_version,
      saved_with: raw.version && raw.version.saved_with,
      in_game_date: inGameDate,
      layout: raw.layout,
    },
    user_club: userClub,
    players: normalized,
  };
  writeJson(path.join(ROOT, 'fm_export.json'), exportDoc);
  writeJson(path.join(ROOT, 'players_normalized.json'), normalized);

  const rosterHeader = ['uid', 'name', 'date_of_birth', 'age', 'nationality', 'nation_uid',
    'nation_index', 'club', 'club_uid', 'club_id', 'team_slot', 'ca', 'pa', 'best_position',
    'height_cm', 'weight_kg', 'preferred_foot', 'weak_foot_rating', 'weak_foot_stars',
    'contract_team_id', 'contract_ends', 'loan', 'joined_club'];
  const rosterRows = [rosterHeader.join(',')];
  for (const p of normalizedFirstTeam) {
    rosterRows.push([
      p.uid, p.name, p.date_of_birth, p.age, p.nationality, p.nation_uid, p.nation_index,
      p.club && p.club.name, p.club && p.club.uid, p.club && p.club.club_id, p.club && p.club.team_slot,
      p.ca, p.pa, p.best_position, p.height_cm, p.weight_kg, p.preferred_foot,
      p.weak_foot_rating, p.weak_foot_stars,
      p.contract && p.contract.team_id, p.contract && p.contract.ends, p.contract && p.contract.loan,
      p.joined_club,
    ].map(csvEscape).join(','));
  }
  fs.writeFileSync(path.join(ROOT, 'team_roster.csv'), rosterRows.join('\r\n') + '\r\n', 'utf8');

  const convertedDoc = {
    schema: 'fm24-pes-bridge/pes2013-converted/v0.1',
    save: exportDoc.save,
    user_club: userClub,
    formula_source: 'https://github.com/codiletser/fm-to-pes2013',
    players: converted,
  };
  writeJson(path.join(ROOT, 'converted_players.json'), convertedDoc);

  const pesPlayers = converted.map((c) => ({
    uid: c.uid,
    name: c.name,
    age: c.age,
    nationality: c.nationality,
    nation_uid: c.nation_uid,
    nation_index: c.nation_index,
    club: c.club,
    registered_position: c.pes.registered_position,
    secondary_positions: c.pes.secondary_positions,
    overall: c.pes.overall,
    attack_awareness: c.pes.attack_awareness,
    defence_awareness: c.pes.defence_awareness,
    weak_foot_accuracy: c.pes.weak_foot_accuracy,
    weak_foot_frequency: c.pes.weak_foot_frequency,
    injury_tolerance: c.pes.injury_tolerance,
    form: c.pes.form,
    abilities: c.pes.abilities,
    cards: c.pes.cards,
    dropped_cards: c.pes.dropped_cards,
    warnings: c.pes.warnings,
    psd_file: c.psd_file,
  }));
  writeJson(path.join(ARTIFACTS, 'players.json'), pesPlayers);

  const indexRows = ['uid,name,registered_position,overall,psd_file'];
  for (const c of converted) {
    indexRows.push([c.uid, c.name, c.pes.registered_position, c.pes.overall, c.psd_file].map(csvEscape).join(','));
  }
  fs.writeFileSync(path.join(ARTIFACTS, 'psd_index.csv'), indexRows.join('\r\n') + '\r\n', 'utf8');

  return { raw, userClub, firstTeam, normalized, normalizedFirstTeam, converted };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--raw') options.rawPath = args[++i];
    else if (args[i] === '--save') options.savePath = args[++i];
  }
  const out = buildBridge(options);
  console.log(JSON.stringify({
    save: out.raw.title,
    user_club: out.userClub,
    first_team_count: out.firstTeam.length,
    normalized_players: out.normalized.length,
    converted_players: out.converted.length,
    roles: [...new Set(out.converted.map((c) => c.pes.registered_position))].sort(),
  }, null, 2));
}

module.exports = {
  core, ATTR_MAP, POS_MAP, ageAt, footTitle, weakFootRating, weakFootStars,
  normalizePlayer, findUserClub, buildRaw, convertPlayer, buildBridge,
};
