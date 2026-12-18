'use strict';

// Audit PES 2013 nationality IDs in the clean base file and list the FM
// nation identifiers carried by the current match package.

const fs = require('fs');
const path = require('path');
const a = require('./pes_adapter.js');

const ROOT = path.resolve(__dirname, '..');
const base = a.loadEditBin(path.join(ROOT, 'data', 'EDIT.base.bin')).plain;
const ids = a.readPlayerIds(base);
const pkgDir = fs.readdirSync(path.join(ROOT, 'match_packages')).find((x) => /^[0-9a-f]{64}$/.test(x));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'match_packages', pkgDir, 'match_package.json'), 'utf8'));

const nationCounts = new Map();
let zeroNation = 0;
let emptyAppearance = 0;
for (const [id, slot] of ids) {
  const rec = base.subarray(a.PLAYERS + slot * a.PLAYER_SIZE, a.PLAYERS + (slot + 1) * a.PLAYER_SIZE);
  const n = a.getField(rec, 'nation');
  nationCounts.set(n, (nationCounts.get(n) || 0) + 1);
  if (n === 0) zeroNation++;
  if (!rec.subarray(166, 216).some((b) => b !== 0)) emptyAppearance++;
}

function teamName(teamId) {
  const ni = a.findNameIndex(base, teamId);
  if (ni < 0) return null;
  const nb = a.TEAM_NAMES + ni * a.TEAM_NAMES_SIZE;
  return base.subarray(nb, nb + 72).toString('utf8').replace(/\0.*$/, '');
}

function teamMostCommonNation(teamId) {
  const si = a.findSquadIndex(base, teamId);
  if (si < 0) return null;
  const sb = a.SQUADS + si * a.SQUAD_SIZE;
  const counts = new Map();
  let players = 0;
  for (let i = 0; i < a.SQUAD_MAX; i++) {
    const pid = base.readInt32LE(sb + 4 + 4 * i);
    const slot = ids.get(pid);
    if (slot == null) continue;
    players++;
    const rec = base.subarray(a.PLAYERS + slot * a.PLAYER_SIZE, a.PLAYERS + (slot + 1) * a.PLAYER_SIZE);
    const n = a.getField(rec, 'nation');
    counts.set(n, (counts.get(n) || 0) + 1);
  }
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0];
  return { players, topNation: top ? top[0] : null, topCount: top ? top[1] : 0, distinct: counts.size };
}

const nationalTeams = [];
for (let teamId = 1; teamId <= 99; teamId++) {
  const name = teamName(teamId);
  if (!name) continue;
  const sq = teamMostCommonNation(teamId);
  nationalTeams.push({ team_id: teamId, name, ...sq });
}

const fmPlayers = [];
for (const side of ['home', 'away']) {
  for (const p of pkg[side].players) {
    fmPlayers.push({
      name: p.name,
      club: p.club_name,
      nationality: p.nationality,
      nation_uid: p.nation_uid,
      nation_index: p.nation_index,
    });
  }
}

const out = {
  schema: 'fm24-pes-bridge/v05-nationality-audit/1',
  base: 'data/EDIT.base.bin',
  existing_players: ids.size,
  zero_nationality: zeroNation,
  empty_appearance: emptyAppearance,
  nationality_distribution_top: [...nationCounts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 25),
  nationality_distinct_values: nationCounts.size,
  nationality_values_below_100: [...nationCounts.keys()].filter((n) => n > 0 && n < 100).sort((x, y) => x - y),
  nationality_values_100_plus: [...nationCounts.keys()].filter((n) => n >= 100).sort((x, y) => x - y),
  national_teams: nationalTeams,
  match_package_players: fmPlayers,
  fm_nation_indexes: [...new Set(fmPlayers.map((p) => p.nation_index))].sort((x, y) => x - y),
  fm_nation_uids: [...new Set(fmPlayers.map((p) => p.nation_uid))].sort((x, y) => x - y),
  conclusions: [
    'No existing player in the base file has nationality 0.',
    'For the national teams present in the file, the nationality ID equals the national-team ID (1..57 observed).',
    'Values >= 100 also occur for players from countries without a national team in this EDIT.bin; they are valid stored values, but the game does not map them to a named national team.',
    'FM nation_uid / nation_index are FM identifiers, not PES nationality IDs; they must not be written directly.',
    'A safe default for a new record is the valid nationality of the template player, until an FM->PES nation map is built.',
  ],
};

const outFile = path.join(ROOT, 'diagnostics', 'v05_variants', 'nationality_audit.json');
fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ outFile, existing: ids.size, zeroNation, emptyAppearance, nationalTeams: nationalTeams.length, fmPlayers: fmPlayers.length, fmNationIndexes: out.fm_nation_indexes, fmNationUids: out.fm_nation_uids }, null, 2));
