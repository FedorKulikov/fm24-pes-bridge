'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const POOL_PATH = path.join(ROOT, 'data', 'pes_pool.json');

function loadPool() {
  return JSON.parse(fs.readFileSync(POOL_PATH, 'utf8'));
}

function matchday(team) {
  return (team.players || []).filter((p) => p.starter || p.bench);
}

function buildPoolIdMap(matchPackage, pool = loadPool()) {
  const players = {};
  const used = new Set();
  for (const side of ['home', 'away']) {
    const ids = pool[side] || [];
    const squad = matchday(matchPackage[side]);
    if (squad.length > ids.length) {
      throw new Error(`${side} has ${squad.length} matchday players, pool has ${ids.length}`);
    }
    squad.forEach((p, index) => {
      const pesId = ids[index];
      if (used.has(pesId)) throw new Error(`pool collision ${pesId}`);
      used.add(pesId);
      players[String(p.fm_uid)] = {
        pes_id: pesId,
        side,
        slot: index,
        name: p.name,
        provisional: false,
        reused_pool: true,
      };
    });
  }
  return {
    schema: 'fm24-pes-bridge/pes-id-map/v0.1',
    provisional: false,
    pool: { home: pool.home, away: pool.away, reusable: true },
    match_key: matchPackage.match_key,
    players,
  };
}

module.exports = { POOL_PATH, loadPool, matchday, buildPoolIdMap };
