'use strict';
// Board values: colour 0..5 with optional multiples of ten for powers.
// Negative values denote gaps, a cutout, a crate, a rock or a pearl.
const Tide=(()=>{
const ids=Array.from({length:49},(_,i)=>i),x=i=>i%7,y=i=>Math.floor(i/7);
const adj=(i,j)=>i>=0&&j>=0&&i<49&&j<49&&Math.abs(x(i)-x(j))+Math.abs(y(i)-y(j))===1;
const near=ids.map(i=>[i-7,i+7,i+1,i-1].filter(j=>adj(i,j)));
const cols=ids.slice(0,7).map(c=>ids.filter(i=>x(i)===c));
function rand(s,n){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return Math.floor(s.seed*n/4294967296)}
function swap(s,i,j){const v=s.a[i];s.a[i]=s.a[j];s.a[j]=v}
function colour(a,i){return a[i]>=0?a[i]%10:-1}
function runs(a){
 const all=[];
 for(const d of [1,7])for(let i=0;i<49;i++){
  const t=colour(a,i);
  if(t<0||(d===1?x(i)>4:i>34)||colour(a,i+d)!==t||colour(a,i+d*2)!==t)continue;
  if((d===1?x(i)>0:i>=7)&&colour(a,i-d)===t)continue;
  const line=[i,i+d,i+2*d];
  for(let j=i+3*d;j<49&&(d===7||x(j)!==0)&&colour(a,j)===t;j+=d)line.push(j);
  all.push(line)
 }
 return all
}
function matchAt(a,i){
 const t=colour(a,i);if(t<0)return false;
 for(const d of [1,7]){
  let count=1;
  for(let sign of [-1,1]){
   let k=i;while(adj(k,k+sign*d)&&colour(a,k+sign*d)===t){count++;k+=sign*d}
  }
  if(count>=3)return true
 }
 return false
}
function usable(s,i,j){
 const a=s.a;if(!adj(i,j)||a[i]<0||a[j]<0||s.floor[i]===4||s.floor[j]===4)return false;
 if(a[i]>=10||a[j]>=10)return true;
 if(a[i]===a[j])return false;
 swap(s,i,j);const ok=matchAt(a,i)||matchAt(a,j);swap(s,i,j);return ok
}
function choices(s,one=false){
 let list=[];
 for(let i=0;i<49;i++)for(let j of [i+1,i+7])if(usable(s,i,j)){list.push([i,j]);if(one)return list}
 return list
}
function mix(s){
 const a=s.a;
 for(let tries=0;tries<120;tries++){
  for(let i=0;i<49;i++)if(a[i]>=0){
   const b=Math.floor(a[i]/10)*10;let t;
   do{t=rand(s,s.colors)}while((x(i)>1&&colour(a,i-1)===t&&colour(a,i-2)===t)||(i>=14&&colour(a,i-7)===t&&colour(a,i-14)===t));
   a[i]=t+b
  }
  if(choices(s,true).length)return
 }
 throw Error('Nessuna mossa')
}
function create(l,seed,turns){
 const tier=(l+1)%10===0?3:(l+1)%5===0?2:(l%4===2?1:0);
 const s={l,tier,seed,turns,colors:l<3||l%6===3?5:6,a:ids.map(()=>0),floor:ids.map(()=>0),goal:ids.slice(0,6).map(()=>0)};
 const pattern=l%8;
 const holes=[[],[0,6,42,48],[0,1,6,5],[0,6,7,13,42,48],[0,6,1,5,7,13,42,48],[0,1,5,6,42,48],[0,42,6,48,35,41],[0,6,7,13,42,48,43,47]][pattern];
 for(const i of holes)s.a[i]=-2;
 const free=ids.filter(i=>s.a[i]===0);
 function pick(predicate=()=>true){
  const pool=free.filter(predicate);if(!pool.length)throw Error('Schema');
  let i=pool[rand(s,pool.length)];free.splice(free.indexOf(i),1);return i
 }
 const hard=Math.min(3,Math.floor(l/12))+tier;
 s.goal[l%s.colors]=11+hard+rand(s,4);s.goal[(l+3)%s.colors]=10+hard+rand(s,3);
 if([2,4,6,7].includes(pattern)){
  const c=1+rand(s,5);s.a[pick(i=>i===7+c||i===14+c)]=-5;
  if(hard>=3){const col=c<4?5:1;s.a[pick(i=>i===7+col||i===14+col)]=-5}
 }
 if(l>0)for(let k=0;k<2+(pattern%3)+Math.floor(hard/2);k++)s.a[pick(i=>i>14&&i<42)]=(l>=3&&k%3===0)?-4:-3;
 for(let k=0;k<6+hard+(l%3);k++)s.floor[pick()]=k<Math.min(3,Math.floor(l/2))&&pattern!==6?4:(pattern%3===1?3:(k<3+hard&&l>=2?2:1));
 mix(s);if(l<3){const i=pick(i=>i>=8&&i<41);s.a[i]+=l===0?10:30}
 return s
}
const clone=s=>({...s,a:s.a.slice(),floor:s.floor.slice(),goal:s.goal.slice()});
const won=s=>!s.goal.some(Boolean)&&!s.floor.some(Boolean)&&s.a.every(v=>v>=-2);
function fall(s){
 const shift=Array(49).fill(0);
 for(const col of cols){
  const idx=col.filter(i=>s.a[i]!==-2);
  let group=[];
  function settle(bottom){
   const old=group.filter(i=>s.a[i]!==-1).map(i=>[i,s.a[i]]);
   if(bottom)while(old.length&&old[old.length-1][1]===-5)old.pop();
   const n=group.length-old.length;
   group.forEach((v,j)=>{s.a[v]=j<n?rand(s,s.colors):old[j-n][1];shift[v]=j<n?n:y(v)-y(old[j-n][0])});
   group=[]
  }
  for(const i of idx){
   if(s.a[i]===-3||s.a[i]===-4||s.floor[i]===4)settle(false);
   else group.push(i)
  }
  settle(true)
 }
 return shift
}
const area=i=>ids.filter(q=>Math.abs(x(q)-x(i))<=1&&Math.abs(y(q)-y(i))<=1);
function shuffle(s){
 const movable=ids.filter(i=>s.a[i]>=0&&s.floor[i]!==4);
 const old=s.a.slice(),seed=s.seed;
 for(let t=0;t<400;t++){
  for(let n=movable.length-1;n>0;n--)swap(s,movable[n],movable[rand(s,n+1)]);
  if(!runs(s.a).length&&choices(s,true).length&&movable.some(i=>s.a[i]!==old[i]))return true
 }
 s.a=old;s.seed=seed;return false
}
function move(s,i,j,record=false){
 const a=s.a,bomb=j===-2,hammer=j===-1||bomb;
 if(!Number.isInteger(i)||i<0||i>48)return null;
 if(hammer?(a[i]===-2||(!bomb&&a[i]===-5)):!usable(s,i,j))return null;
 const frames=[],effects=[];let combo=0,boosts=0;
 if(!hammer){swap(s,i,j);s.turns--}
 let special=hammer||a[i]>=10||a[j]>=10;
 while(combo<100){
  const lines=runs(a);if(!lines.length&&!special)break;
  const hits=new Set(),keep=new Map(),plain=new Set(),wave=[];
  const both=special&&!hammer&&a[i]>=10&&a[j]>=10;
  if(special&&bomb){for(const v of area(i))hits.add(v);wave.push('Bomba')}
  else if(special){hits.add(i);if(!hammer)hits.add(j)}
  const cross=new Set();
  for(const line of lines)for(const v of line){if(plain.has(v))cross.add(v);plain.add(v);hits.add(v)}
  for(const line of lines){
   const inter=line.find(k=>cross.has(k));
   if(line.length<4&&inter===undefined)continue;
   const dest=inter??(!combo&&line.includes(j)?j:!combo&&line.includes(i)?i:line[Math.floor(line.length/2)]);
   const val=line.length>=5?40:inter!==undefined?30:line[1]-line[0]===1?10:20;
   if(a[dest]<10)keep.set(dest,Math.max(keep.get(dest)||0,val))
  }
  if(both){
   const big=a[i]>=40||a[j]>=40;
   for(const v of ids)if(big||Math.abs(x(v)-x(j))<=1||Math.abs(y(v)-y(j))<=1)hits.add(v);
   wave.push('Doppia esplosione')
  }
  for(const v of hits){
   if(a[v]<10)continue;
   const k=Math.floor(a[v]/10),target=special&&!hammer&&(i===v||j===v)?a[v===i?j:i]%10:a[v]%10;
   wave.push(['','Razzo','Razzo','Bomba','Prisma'][k]);
   for(const q of ids){
    const dx=Math.abs(x(v)-x(q)),dy=Math.abs(y(v)-y(q));
    if(k===1&&!dy||k===2&&!dx||k===3&&dx+dy<=3&&Math.max(dx,dy)<=2||k===4&&colour(a,q)===target)hits.add(q)
   }
  }
  const touched=new Set();
  for(const v of hits){
   if(a[v]===-2||a[v]===-5)continue;
   touched.add(v);
   if(a[v]>=0&&(!bomb||combo>0))for(const k of near[v])if(a[k]===-3||a[k]===-4)touched.add(k)
  }
  for(const v of touched){
   if(a[v]<0){a[v]=a[v]===-4?-3:-1;continue}
   const c=colour(a,v);if(s.goal[c])s.goal[c]--;
   if(s.floor[v])s.floor[v]=s.floor[v]===2?1:0;
   if(keep.has(v)){a[v]=c+keep.get(v);boosts++}else a[v]=-1
  }
  const shift=fall(s);combo++;special=false;
  if(record)frames.push({hits:[...touched],wave,shift,state:clone(s),newPower:[...keep.values()]});
  effects.push(...wave)
 }
 const blocked=!won(s)&&!choices(s,true).length;
 return {combo,boosts,effects,frames,blocked}
}
return {create,adj,choices,usable,clone,move,won,runs,area,shuffle}
})();

const boards=[[66167,14],[81322,14],[63476,18],[63483,17],[65113,20],[62956,22],[62963,16],[63511,17],[62977,14],[80296,14],[63532,17],[62998,21],[64628,13],[63553,17],[65183,15],[64649,14],[63033,14],[63040,21],[64670,19],[64136,22],[63061,15],[68478,15],[63075,20],[64164,19],[63089,18],[65801,19],[63103,20],[64733,24],[64199,25],[63124,19],[63131,25],[64761,15],[63145,18],[66939,16],[63700,19],[63707,24],[64255,26],[63180,24],[63187,20],[65899,18],[64283,19],[63208,17],[64297,20],[64304,18],[64311,20],[66482,17],[63243,17],[63250,23],[63798,19],[63264,22],[63271,22],[71393,20],[63826,21],[63833,20],[63840,24],[63306,23],[63854,19],[88747,18],[63327,22],[63875,26],[63341,27],[63348,20],[63355,25],[66608,18],[66615,22],[63917,18],[63383,24],[63931,20],[64479,23],[72601,20],[63411,20],[64500,27],[63425,19],[64514,24],[63439,22],[63987,19],[63453,17],[68870,23],[64008,22],[63474,26],[63481,18],[63488,21],[63495,23],[63502,23],[64591,18],[64057,19],[64064,22],[67858,22],[64078,22],[63544,24],[64092,21],[66804,21],[63565,20],[66818,21],[64120,21],[64127,24],[64134,19],[63600,20],[63607,24],[74975,18],[63621,23],[64169,20],[63635,23],[65265,26],[65813,23],[67984,19],[63663,23],[64752,21],[63677,26],[63684,20],[64773,18],[64239,19],[63705,18],[64253,18],[63719,24],[64267,26],[64274,18],[78347,18],[64288,20],[63754,27],[63761,18],[64850,23],[63775,27],[71356,24],[63789,20],[65419,22],[64344,20],[64351,22],[64899,27],[66529,16],[64913,19],[63838,21],[63845,20],[63852,19],[67646,18],[69817,24],[64955,20],[63880,18],[72002,24],[63894,20],[63901,19],[79597,18],[64456,21],[63922,25],[66093,25],[63936,20],[65566,21],[64491,18],[64498,19],[63964,21],[63971,22],[63978,18],[64526,22],[104567,18],[63999,19],[65629,18],[64013,24],[64020,18],[64568,19],[65116,22],[65123,19],[64589,24],[64055,24],[65144,18],[64069,27],[80847,22],[65706,23],[64090,21],[65179,24],[65727,18],[64652,27],[73315,20],[64125,19],[64132,17],[64680,19],[64146,18],[64694,18],[81472,18],[64167,21],[64174,27],[64181,22],[66352,18],[64195,20],[67989,24],[65291,20],[64216,18],[64223,23],[64230,19],[64778,18],[98868,18],[64251,20],[65881,27],[66970,20],[65895,21],[64279,19],[101615,16],[66457,21],[64300,18],[64848,23],[64855,23],[64321,19],[89755,22],[64876,20],[65965,19],[64349,23],[68143,23],[65445,17],[69780,18],[64918,21],[66007,18],[66014,25],[65480,24],[66569,27],[84429,17],[64419,19],[66049,27],[65515,24],[64981,21],[64988,24],[73651,21],[64461,21],[64468,25],[66639,26],[65564,22],[66653,18],[67742,17],[66667,26],[64510,20],[65599,24],[65065,20],[65613,19],[75358,20],[64545,20],[68880,22],[65100,18],[66730,20],[65114,18],[64580,17],[65669,22],[64594,23],[65142,19],[64608,19],[65697,19],[76524,18],[64629,20],[64636,19],[65184,25],[64650,26],[66821,20],[71156,17],[65212,21],[64678,20],[64685,20],[64692,21],[65240,25],[65247,17],[64713,24],[65802,20],[64727,17],[64734,27],[66905,18],[76109,20],[64755,25],[64762,26],[65310,20],[67481,20],[67488,25],[86430,18],[64797,17],[64804,19],[64811,22],[65359,23],[64825,26],[96751,17],[64839,23],[65387,19],[64853,23],[68106,20],[65949,24],[70825,23],[65422,25],[64888,18],[65436,26],[68689,24],[64909,18],[66539,18],[64923,18],[66553,21],[64937,20],[64944,20],[64951,21],[70909,18],[64965,26],[64972,19],[68225,21],[64986,19],[64993,19],[76902,18],[65007,17],[65014,20],[65021,22],[65028,21],[65035,24],[66124,20],[66672,21],[65056,18],[65063,19],[67234,19],[65077,20],[69953,19],[66714,24],[65098,23],[66728,19],[65112,20],[65119,24],[100291,19],[66215,27],[65140,24],[65147,23],[65154,17]];
