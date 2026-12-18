'use strict';

// Synthetic, fictional data for the automated tests.
// No real FM24 save, player, club or UID is used here.

const ATTRIBUTE_KEYS = [
  'crossing', 'dribbling', 'finishing', 'heading', 'long_shots', 'marking',
  'off_the_ball', 'passing', 'penalty_taking', 'tackling', 'vision', 'handling',
  'aerial_reach', 'command_of_area', 'communication', 'kicking', 'throwing',
  'anticipation', 'decisions', 'one_on_ones', 'positioning', 'reflexes',
  'first_touch', 'technique', 'left_foot', 'right_foot', 'flair', 'corners',
  'teamwork', 'work_rate', 'long_throws', 'eccentricity', 'rushing_out',
  'tendency_to_punch', 'acceleration', 'free_kicks', 'strength', 'stamina',
  'pace', 'jumping_reach', 'leadership', 'dirtiness', 'balance', 'bravery',
  'consistency', 'aggression', 'agility', 'important_matches', 'injury_proneness',
  'versatility', 'natural_fitness', 'determination', 'composure', 'concentration',
];

const POSITION_KEYS = [
  'GK', 'SW', 'DL', 'DC', 'DR', 'DM', 'ML', 'MC', 'MR', 'AML', 'AMC', 'AMR',
  'ST', 'WBL', 'WBR',
];

const ABILITY_KEYS = [
  'Attack', 'Defence', 'BodyBalance', 'Stamina', 'TopSpeed', 'Responsiveness',
  'ExplosivePower', 'DribbleAccuracy', 'DribbleSpeed', 'ShortPassAccuracy',
  'ShortPassSpeed', 'LongPassAccuracy', 'LongPassSpeed', 'ShotAccuracy',
  'KickingPower', 'PlaceKicking', 'Swerve', 'HeaderAccuracy', 'Jump',
  'BallControl', 'Tenacity', 'Teamwork', 'GoalKeepingSkill',
];

const POSITION_TO_PES = {
  GK: 'GK', DR: 'RB', DC: 'CB', DL: 'LB', DM: 'DMF', MC: 'CMF',
  AMR: 'RMF', AML: 'LMF', ST: 'CF',
};

const ROLE = {
  GK: ['goalkeeper', 'defend'],
  DC: ['central_defender', 'defend'],
  DL: ['full_back', 'support'],
  DR: ['full_back', 'support'],
  DM: ['defensive_midfielder', 'defend'],
  MC: ['central_midfielder', 'support'],
  AML: ['winger', 'attack'],
  AMR: ['winger', 'attack'],
  ST: ['advanced_forward', 'attack'],
};

const MATCH_POSITIONS = [
  'GK', 'DR', 'DC', 'DC', 'DL', 'DM', 'MC', 'MC', 'AMR', 'AML', 'ST',
  'GK', 'DC', 'DR', 'DL', 'DM', 'MC', 'MC', 'AMR', 'AML', 'ST', 'MC', 'DC',
];

const CLUBS = {
  home: { uid: 910001, name: 'FC Alpha', short_name: 'Alpha', club_id: 7001 },
  away: { uid: 910002, name: 'FC Beta', short_name: 'Beta', club_id: 7002 },
};

function makeAttributes(base = 10, overrides = {}) {
  const out = {};
  for (const key of ATTRIBUTE_KEYS) out[key] = base;
  out.left_foot = 8;
  out.right_foot = 20;
  out.injury_proneness = 10;
  return { ...out, ...overrides };
}

function makePositions(primary = 'DC', value = 20) {
  const out = {};
  for (const key of POSITION_KEYS) out[key] = 0;
  out[primary] = value;
  return out;
}

function makeRawPlayer({
  uid, name, club = CLUBS.home, position = 'DC', dob = '2000-01-01',
  ca = 120, pa = 140, height = 180, weight = 75, foot = 'right',
  weakLeft = 8, weakRight = 20, attrBase = 15, attrOverrides = {},
}) {
  return {
    uid,
    name,
    first_name: name.split(' ')[0],
    last_name: name.split(' ').slice(1).join(' ') || 'Player',
    date_of_birth: dob,
    nation_index: 1,
    nation_uid: 9001,
    current_ability: ca,
    potential_ability: pa,
    reputation: 5000,
    club_id: club.club_id,
    club: {
      uid: club.uid,
      name: club.name,
      short_name: club.short_name,
      nation_index: 1,
      team_slot: 0,
    },
    international_team_id: null,
    international_team_name: null,
    joined_club: '2020-01-01',
    second_date: null,
    contract: {
      team_id: club.club_id,
      weekly_wage: 1000,
      kind: 0,
      starts: '2020-01-01',
      ends: '2026-06-30',
      clauses: 0,
      loan: false,
    },
    loan_from: null,
    last_transfer: null,
    valuation_unverified: null,
    height_cm: height,
    weight_kg: weight,
    preferred_foot: foot,
    best_position: position,
    positions: makePositions(position),
    attributes: makeAttributes(attrBase, { ...attrOverrides, left_foot: weakLeft, right_foot: weakRight }),
    attributes_raw: {},
    personality: {},
  };
}

function makeRawExport() {
  return {
    title: 'Synthetic Manager - Alpha',
    version: { current_date: '2024-01-01', game_version: 'synthetic', saved_with: 'synthetic' },
    players: [
      makeRawPlayer({ uid: 800001, name: 'Synthetic Keeper', position: 'GK', dob: '1990-01-01', ca: 120, pa: 130, height: 190, weight: 82 }),
      makeRawPlayer({ uid: 800002, name: 'Synthetic Defender', position: 'DC', dob: '1995-05-05', ca: 130, pa: 145, height: 185, weight: 78 }),
      makeRawPlayer({ uid: 800003, name: 'Synthetic Midfielder', position: 'MC', dob: '2000-02-02', ca: 110, pa: 150, height: 178, weight: 72 }),
      makeRawPlayer({ uid: 800004, name: 'Synthetic Forward', position: 'ST', dob: '1998-08-08', ca: 150, pa: 160, height: 182, weight: 76 }),
      makeRawPlayer({ uid: 800005, name: 'Synthetic Forward', position: 'ST', dob: '1999-09-09', ca: 100, pa: 120, height: 180, weight: 74 }),
    ],
  };
}

function makeMatchSpecs() {
  const specs = [];
  let global = 0;
  for (const side of ['home', 'away']) {
    const club = CLUBS[side];
    for (let i = 0; i < 23; i++) {
      const position = MATCH_POSITIONS[i];
      const starter = i < 11;
      const role = starter ? (ROLE[position] || ['central_midfielder', 'support']) : null;
      specs.push({
        global: global++,
        side,
        index: i,
        fm_uid: (side === 'home' ? 800101 : 800201) + i,
        name: `${side === 'home' ? 'Home' : 'Away'} Player ${String(i + 1).padStart(2, '0')}`,
        position,
        role: role ? role[0] : null,
        duty: role ? role[1] : null,
        starter,
        bench: !starter,
        squad_number: i + 1,
        club,
        ca: 100 + (i % 5) * 10,
        pa: 130 + (i % 4) * 10,
        dob: `2000-01-${String((i % 28) + 1).padStart(2, '0')}`,
        height: 175 + (i % 10),
        weight: 70 + (i % 10),
        foot: i % 5 === 0 ? 'left' : 'right',
      });
    }
  }
  return specs;
}

function makeNormalizedPlayer(spec) {
  return {
    uid: spec.fm_uid,
    name: spec.name,
    first_name: spec.name.split(' ')[0],
    last_name: spec.name.split(' ').slice(1).join(' ') || 'Player',
    date_of_birth: spec.dob,
    age: 24,
    nationality: 'Unknown',
    nation_uid: 9001,
    nation_index: 1,
    club: {
      name: spec.club.name,
      short_name: spec.club.short_name,
      uid: spec.club.uid,
      club_id: spec.club.club_id,
      team_slot: 0,
      nation_index: 1,
    },
    ca: spec.ca,
    pa: spec.pa,
    reputation: 5000,
    height_cm: spec.height,
    weight_kg: spec.weight,
    preferred_foot: spec.foot,
    weak_foot_rating: spec.foot === 'left' ? 20 : 8,
    weak_foot_stars: 2,
    best_position: spec.position,
    positions: makePositions(spec.position),
    attributes: makeAttributes(15),
    contract: {
      team_id: spec.club.club_id,
      weekly_wage: 1000,
      kind: 0,
      starts: '2020-01-01',
      ends: '2026-06-30',
      clauses: 0,
      loan: false,
    },
    loan_from: null,
    joined_club: '2020-01-01',
    last_transfer: null,
    valuation_unverified: null,
  };
}

function makeMatchExport() {
  return {
    save: { in_game_date: '2024-01-01', sha256: 'synthetic-save-sha256' },
    players: makeMatchSpecs().map(makeNormalizedPlayer),
  };
}

function makeFixture() {
  const specs = makeMatchSpecs();
  const side = (name) => {
    const club = CLUBS[name];
    const players = specs.filter((s) => s.side === name).map((s) => ({
      fm_uid: s.fm_uid,
      name: s.name,
      squad_number: s.squad_number,
      position: s.position,
      role: s.role,
      duty: s.duty,
      starter: s.starter,
      bench: s.bench,
      condition: 9000,
      sharpness: 5000,
      fatigue: 0,
      morale: 10,
      instructions: [],
    }));
    return {
      club_uid: club.uid,
      club_name: club.name,
      formation: '4-3-3',
      tactic: { mentality: 5, team_instructions: [], player_instructions: {} },
      players,
    };
  };
  return {
    schema: 'fm24-pes-bridge/fixture/v0.1',
    source: 'synthetic fixture for automated tests',
    mock: true,
    match: {
      fixture_uid: 'SYNTHETIC-ALPHA-BETA-20240101',
      competition: 'Synthetic League',
      date: '2024-01-01',
      stadium: 'Synthetic Stadium',
      match_type: 'League',
      note: 'Fictional fixture for tests only.',
    },
    home: side('home'),
    away: side('away'),
  };
}

function makePes(position) {
  const abilities = {};
  for (const key of ABILITY_KEYS) abilities[key] = 50;
  const secondary = position === 'DC' ? ['DMF'] : position === 'MC' ? ['AMF'] : [];
  return {
    registered_position: POSITION_TO_PES[position] || 'CMF',
    secondary_positions: secondary,
    overall: 70,
    overall_by_position: {},
    attack_awareness: 2,
    defence_awareness: 2,
    weak_foot_accuracy: 3,
    weak_foot_frequency: 3,
    injury_tolerance: 'B',
    form: 4,
    abilities,
    cards: [],
    dropped_cards: [],
    target_overall: 70,
    adjustment: 0,
    mode: 'synthetic',
    use_auto: true,
    warnings: [],
    conversion_notes: [],
  };
}

function makeMatchPackage() {
  const specs = makeMatchSpecs();
  const player = (s) => ({
    fm_uid: s.fm_uid,
    pes_id: 11000 + s.global,
    name: s.name,
    age: 24,
    nationality: 'Unknown',
    nation_uid: 9001,
    nation_index: 1,
    side: s.side,
    club_uid: s.club.uid,
    club_name: s.club.name,
    position: s.position,
    role: s.role,
    duty: s.duty,
    squad_number: s.squad_number,
    starter: s.starter,
    bench: s.bench,
    in_fixture: true,
    condition: 9000,
    sharpness: 5000,
    fatigue: 0,
    morale: 10,
    instructions: [],
    fm: {
      ca: s.ca,
      pa: s.pa,
      best_position: s.position,
      positions: makePositions(s.position),
      attributes: makeAttributes(15),
      contract: { team_id: s.club.club_id, ends: '2026-06-30', loan: false },
      height_cm: s.height,
      weight_kg: s.weight,
      preferred_foot: s.foot,
      weak_foot_stars: 2,
    },
    pes: makePes(s.position),
    psd: '',
  });
  const homePlayers = specs.filter((s) => s.side === 'home').map(player);
  const awayPlayers = specs.filter((s) => s.side === 'away').map(player);
  return {
    schema: 'fm24-pes-bridge/match-package/v0.1',
    match_key: 'synthetic-match-key',
    match: { fixture_uid: 'SYNTHETIC-ALPHA-BETA-20240101' },
    home: {
      club: { uid: CLUBS.home.uid, name: CLUBS.home.name, club_id: CLUBS.home.club_id },
      formation: '4-3-3',
      tactic: { mentality: 5, team_instructions: [], player_instructions: {} },
      starters: homePlayers.filter((p) => p.starter).map((p) => p.fm_uid),
      bench: homePlayers.filter((p) => p.bench).map((p) => p.fm_uid),
      players: homePlayers,
    },
    away: {
      club: { uid: CLUBS.away.uid, name: CLUBS.away.name, club_id: CLUBS.away.club_id },
      formation: '4-3-3',
      tactic: { mentality: 5, team_instructions: [], player_instructions: {} },
      starters: awayPlayers.filter((p) => p.starter).map((p) => p.fm_uid),
      bench: awayPlayers.filter((p) => p.bench).map((p) => p.fm_uid),
      players: awayPlayers,
    },
    mapping: specs.map((s) => ({ fm_uid: s.fm_uid, pes_id: 11000 + s.global, name: s.name, club_uid: s.club.uid, provisional: true })),
    stats: { home_players: 23, away_players: 23, home_starters: 11, away_starters: 11, converted_players: 46 },
    unresolved: [],
  };
}

function makeIdMap() {
  const players = {};
  for (const s of makeMatchSpecs()) {
    players[String(s.fm_uid)] = {
      pes_id: 11000 + s.global,
      name: s.name,
      club_uid: s.club.uid,
      provisional: true,
    };
  }
  return {
    schema: 'fm24-pes-bridge/pes-id-map/v0.1',
    provisional: true,
    pool: { start: 11000, end: 11999, note: 'synthetic test range' },
    next_id: 11046,
    players,
  };
}

function makePool() {
  return {
    schema: 'fm24-pes-bridge/pes-pool/v0.1',
    note: 'synthetic test pool',
    home: Array.from({ length: 23 }, (_, i) => 50000 + i),
    away: Array.from({ length: 23 }, (_, i) => 50023 + i),
  };
}

function makeHarnessFixture(fmExport) {
  const home = fmExport.players.filter((p) => p.club.uid === CLUBS.home.uid).slice(0, 2);
  const away = fmExport.players.filter((p) => p.club.uid === CLUBS.away.uid).slice(0, 1);
  const fields = [
    { name: 'home.team', str: CLUBS.home.name },
    { name: 'away.team', str: CLUBS.away.name },
    { name: 'home.player_count', u8: home.length },
    { name: 'away.player_count', u8: away.length },
  ];
  home.forEach((p, i) => {
    fields.push(
      { name: `home.player[${i}]`, str: p.name },
      { name: `home.player[${i}].person_uid`, u32: p.uid },
      { name: `home.player[${i}].squad_number`, u8: i + 1 },
      { name: `home.player[${i}].condition`, u16: 9000 },
      { name: `home.player[${i}].sharpness[0]`, u16: 5000 },
      { name: `home.player[${i}].fatigue`, u16: 0 }
    );
  });
  away.forEach((p, i) => {
    fields.push(
      { name: `away.player[${i}]`, str: p.name },
      { name: `away.player[${i}].person_uid`, u32: p.uid },
      { name: `away.player[${i}].squad_number`, u8: i + 1 }
    );
  });
  fields.push(
    { name: 'home.manager.tactic.plan[0].mentality', u8: 5 },
    { name: 'home.manager.tactic.plan[0].team_instructions[0]', u32: 123, flags: ['test'] },
    { name: 'home.manager.tactic.plan[0].slot[0].position', u32: 1 },
    { name: 'home.manager.tactic.plan[0].slot[0].role', u64: 2097153 },
    { name: 'away.manager.tactic.plan[0].slot[0].position', u32: 1 },
    { name: 'away.manager.tactic.plan[0].slot[0].role', u64: 2097153 }
  );
  return {
    format: 'fm24-match-config/1',
    game_build: 0,
    engine_version: 'synthetic',
    source: 'synthetic harness fixture for tests',
    fields,
  };
}

const RAW = makeRawExport();
const FM = makeMatchExport();
const FIXTURE = makeFixture();
const PKG = makeMatchPackage();
const IDMAP = makeIdMap();
const POOL = makePool();
const HARNESS = makeHarnessFixture(FM);
const TEAMMAP = { [CLUBS.home.uid]: 100, [CLUBS.away.uid]: 101 };

module.exports = {
  ATTRIBUTE_KEYS, POSITION_KEYS, ABILITY_KEYS, CLUBS, TEAMMAP,
  makeAttributes, makePositions, makeRawPlayer, makeRawExport, makeMatchExport,
  makeFixture, makeMatchPackage, makeIdMap, makePool, makeHarnessFixture,
  RAW, FM, FIXTURE, PKG, IDMAP, POOL, HARNESS,
};
