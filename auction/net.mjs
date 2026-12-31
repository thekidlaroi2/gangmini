import {db,ref,get,set,update,remove,onValue,push,query,limitToLast,runTransaction,serverTimestamp,auctionNow} from '../firebase.js?v=9.4';
import {slotKeys,slotOf,teamOf,createGame,publicState,teamState,apply,advance} from './core.mjs?v=9.5';
import {makeDeck} from './questions.mjs?v=9.5';
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('');
const newId=()=>crypto.randomUUID().replaceAll('-','');
export async function connect(){
 const api=window.guildFirebase||await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('GANGMINI 연결을 확인해 줘.')),18000);window.addEventListener('guild-firebase-ready',()=>{clearTimeout(timer);resolve(window.guildFirebase)},{once:true});});
 const uid=api.uid,nickname=String((await api.getMyProfile())?.nickname||localStorage.getItem('guildPlayer')||'입찰자').slice(0,12);
 const loc=p=>ref(db,p),read=async p=>(await get(loc(p))).val(),listen=(p,cb,e)=>onValue(loc(p),s=>cb(s.val()),e);
 const tx=async(p,fn)=>{await get(loc(p));return runTransaction(loc(p),fn,{applyLocally:false});};
 const roomPath=id=>'auctionRooms/'+id,authPath=(id,m)=>'auctionAuthority/'+id+'/'+m,teamPath=(id,m,t)=>'auctionTeams/'+id+'/'+m+'/'+t,inputPath=(id,m)=>'auctionInputs/'+id+'/'+m,chatPath=(id,epoch,channel)=>'auctionChat/'+id+'/'+epoch+'/'+channel;
 const valid=id=>{id=String(id).trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(id))throw Error('방 코드는 영문·숫자 6자리야.');return id;};
 async function create(n){
  if(![4,6,8,10,12].includes(n))throw Error('인원을 선택해 줘.');
  for(let i=0;i<8;i++){const id=code(),result=await tx(roomPath(id),r=>r?undefined:{id,hostUid:uid,maxPlayers:n,status:'waiting',createdAt:serverTimestamp(),slots:{s0:{uid,nickname,ready:false}}});if(result.committed)return id;}
  throw Error('방 생성에 실패했어.');
 }
 async function join(raw){
  const id=valid(raw),p=roomPath(id);let r=await read(p);if(slotOf(r,uid))return id;
  if(r?.status!=='waiting')throw Error('대기 중인 방이 아니야.');
  for(const k of slotKeys(r.maxPlayers)){if(r.slots?.[k])continue;try{const result=await tx(p+'/slots/'+k,v=>v?undefined:{uid,nickname,ready:false});if(result.committed)return id;}catch(e){r=await read(p);if(r?.status!=='waiting')break;}}
  throw Error('빈 자리가 없거나 방 상태가 바뀌었어.');
 }
 async function select(id,k){
  const p=roomPath(id),r=await read(p),old=slotOf(r,uid);if(!old||r.status!=='waiting'||!slotKeys(r.maxPlayers).includes(k)||r.slots?.[k])throw Error('비어 있는 자리만 선택할 수 있어.');
  await update(loc(p+'/slots'),{[old]:null,[k]:{uid,nickname,ready:false}});
 }
 async function ready(id){
  const p=roomPath(id),r=await read(p),k=slotOf(r,uid);if(!k||r.status!=='waiting')throw Error('대기방이 아니야.');
  await tx(p+'/slots/'+k,s=>s?.uid===uid?{...s,ready:!s.ready}:undefined);
 }
 async function start(id){
  const p=roomPath(id),m=newId();
  const result=await tx(p,r=>{
   if(r?.hostUid!==uid||r.status!=='waiting'||!slotKeys(r.maxPlayers).every(k=>r.slots?.[k]?.ready)||new Set(Object.values(r.slots).map(s=>s.uid)).size!==r.maxPlayers)return;
   return {...r,status:'starting',matchId:m,teamMap:Object.fromEntries(Object.entries(r.slots).map(([k,s])=>[s.uid,teamOf(k)]))};
  });
  if(!result.committed)throw Error('모든 인원이 입장하고 준비해야 해.');
  const r=result.snapshot.val(),s=createGame(r,makeDeck(),auctionNow()+1600),writes={[authPath(id,m)]:s,[p+'/game']:publicState(s),[p+'/status']:'playing'};
  for(const t of Object.keys(s.wallets))writes[teamPath(id,m,t)]=teamState(s,t);
  try{await update(loc(''),writes);}catch(e){await update(loc(p),{status:'waiting',matchId:null,teamMap:null,game:null}).catch(console.error);throw e;}
 }
 async function leave(id){
  const p=roomPath(id),r=await read(p),k=slotOf(r,uid);if(!k)return;
  if(['playing','starting'].includes(r.status))throw Error('게임 중에는 방 코드로 재접속할 수 있어.');
  if(r.hostUid===uid){await remove(loc(p));return;}
  await remove(loc(p+'/slots/'+k));
 }
 async function rematch(id){
  const p=roomPath(id),r=await read(p);if(r?.hostUid!==uid||r.status!=='finished')throw Error('방장만 재경기를 열 수 있어.');
  await update(loc(p),{status:'waiting',matchId:null,teamMap:null,game:null,slots:Object.fromEntries(Object.entries(r.slots).map(([k,s])=>[k,{...s,ready:false}]))});
 }
 async function command(id,m,c){
  const p=inputPath(id,m)+'/'+uid,cmd={...c,id:newId(),at:serverTimestamp()};
  const r=await tx(p,v=>v?undefined:cmd);if(!r.committed)throw Error('이전 요청을 처리 중이야. 잠시 기다려 줘.');return cmd.id;
 }
 let busy=false;
 async function tick(id,m){
  if(busy)return;busy=true;
  try{
   const r=await read(roomPath(id));if(r?.hostUid!==uid||r.status!=='playing'||r.matchId!==m)return;
   const s=await read(authPath(id,m));if(!s)return;
   const inputs=await read(inputPath(id,m))||{},now=auctionNow(),writes={};let changed=false;
   // Process requests stamped before the current phase deadline, allowing
   // up to 3 seconds network grace, without carrying stale requests forward.
   for(const [actor,c] of Object.entries(inputs).sort((a,b)=>(a[1].at||0)-(b[1].at||0)||a[0].localeCompare(b[0]))){
    const stamp=Math.max(now-3000,Math.min(now,Number(c.at)||now));
    changed=apply(s,actor,c,stamp)||changed;writes[inputPath(id,m)+'/'+actor]=null;
   }
   changed=advance(s,now)||changed;
   if(changed){
    writes[authPath(id,m)]=s;writes[roomPath(id)+'/game']=publicState(s);
    for(const t of Object.keys(s.wallets))writes[teamPath(id,m,t)]=teamState(s,t);
    if(s.finished)writes[roomPath(id)+'/status']='finished';
   }
   if(Object.keys(writes).length)await update(loc(''),writes);
  }finally{busy=false;}
 }
 async function sendChat(id,epoch,c,text){text=String(text).trim().slice(0,180);if(text)await set(push(loc(chatPath(id,epoch,c))),{uid,nickname,text,at:serverTimestamp()});}
 return {uid,nickname,now:auctionNow,listenProfiles:cb=>api.listenProfiles(cb),create,join,select,ready,start,leave,rematch,command,tick,sendChat,
 listenRooms:(cb,e)=>listen('auctionRooms',cb,e),listenRoom:(id,cb,e)=>listen(roomPath(id),cb,e),
 listenTeam:(id,m,t,cb,e)=>listen(teamPath(id,m,t),cb,e),
 listenChat:(id,epoch,c,cb,e)=>onValue(query(loc(chatPath(id,epoch,c)),limitToLast(80)),s=>cb(s.val()||{}),e)};
}
