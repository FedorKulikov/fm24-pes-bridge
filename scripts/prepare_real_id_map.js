const fs=require('fs');
const a=require('./pes_adapter.js');
const e=a.loadEditBin('data/EDIT.base.bin'); const p=e.plain; const used=a.readPlayerIds(p);
const old=require('../data/pes_id_map.json');
const free=a.freePesIds(p, Object.keys(old.players).length, 50000, 65534);
if(free.length<Object.keys(old.players).length) throw new Error('not enough free IDs');
const players={}; let i=0;
for(const [uid,m] of Object.entries(old.players)){
  const id=free[i++];
  if(used.has(id)) throw new Error('allocated ID collision '+id);
  players[uid]={pes_id:id,name:m.name,club_uid:m.club_uid,provisional:false,verified_against:'C655F0C41E26B1675BD814B6C96F521D1E6FEB5A444C1FD6D1D8B498CD3C00E9'};
}
const out={schema:'fm24-pes-bridge/pes-id-map/v0.1',provisional:false,pool:{start:50000,end:65534,note:'free IDs verified against data/EDIT.base.bin'},next_id:Math.max(...Object.values(players).map(x=>x.pes_id))+1,players};
fs.writeFileSync('data/pes_id_map.real.json',JSON.stringify(out,null,2)+'\n','utf8');
console.log('allocated',Object.keys(players).length,'first',free[0],'last',free[free.length-1]);
