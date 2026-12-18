'use strict';
// Audit newly written PES player records against the untouched player table.
const a = require('./pes_adapter.js');
const base = a.loadEditBin('data/EDIT.base.bin').plain;
const work = a.loadEditBin('work/EDIT.working.bin').plain;
const baseIds = a.readPlayerIds(base);
const workIds = a.readPlayerIds(work);

const newPlayers = [];
for (const [id, slot] of workIds) {
  if (!baseIds.has(id)) newPlayers.push({ id, slot });
}

const existing = [];
for (const [id, slot] of baseIds) existing.push(slot);

// Per-offset statistics over existing records.
const stats = [];
for (let off = 0; off < a.PLAYER_SIZE; off++) {
  let zeros = 0, min = 255, max = 0;
  const values = new Map();
  for (const slot of existing) {
    const v = base[a.PLAYERS + slot * a.PLAYER_SIZE + off];
    if (v === 0) zeros++;
    if (v < min) min = v;
    if (v > max) max = v;
    values.set(v, (values.get(v) || 0) + 1);
  }
  stats.push({ off, zeros, min, max, distinct: values.size });
}

const out = { newPlayerCount: newPlayers.length, existingCount: existing.length, newPlayers: [], anomalies: [] };
for (const { id, slot } of newPlayers) {
  const rec = work.subarray(a.PLAYERS + slot * a.PLAYER_SIZE, a.PLAYERS + (slot + 1) * a.PLAYER_SIZE);
  const entry = { id, slot, nonZeroOffsets: [], zeroButAlwaysNonZeroInExisting: [], outsideExistingRange: [] };
  for (let off = 0; off < a.PLAYER_SIZE; off++) {
    const v = rec[off];
    if (v !== 0) entry.nonZeroOffsets.push(off);
    const s = stats[off];
    if (v === 0 && s.zeros === 0) entry.zeroButAlwaysNonZeroInExisting.push(off);
    if (v < s.min || v > s.max) entry.outsideExistingRange.push({ off, value: v, min: s.min, max: s.max });
  }
  out.newPlayers.push(entry);
}

// Aggregate anomalies over all new records.
const zeroAlways = new Map();
const outside = new Map();
for (const p of out.newPlayers) {
  for (const off of p.zeroButAlwaysNonZeroInExisting) zeroAlways.set(off, (zeroAlways.get(off) || 0) + 1);
  for (const x of p.outsideExistingRange) {
    const key = x.off + ':' + x.value;
    if (!outside.has(key)) outside.set(key, { ...x, count: 0 });
    outside.get(key).count++;
  }
}
out.zeroButAlwaysNonZeroSummary = [...zeroAlways.entries()].sort((x, y) => x[0] - y[0]).map(([off, count]) => ({ off, count, existingMin: stats[off].min, existingMax: stats[off].max }));
out.outsideExistingRangeSummary = [...outside.values()].sort((x, y) => x.off - y.off);
out.alwaysNonZeroOffsets = stats.filter(s => s.zeros === 0).map(s => s.off);
out.sampleNewPlayer = out.newPlayers[0] && (() => {
  const p = out.newPlayers[0];
  const rec = work.subarray(a.PLAYERS + p.slot * a.PLAYER_SIZE, a.PLAYERS + (p.slot + 1) * a.PLAYER_SIZE);
  return { id: p.id, slot: p.slot, bytes: Buffer.from(rec).toString('hex') };
})();

console.log(JSON.stringify(out, null, 2));
