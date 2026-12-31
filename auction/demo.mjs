import {createGame,publicState,teamState,apply,advance,teamOf} from './core.mjs?v=9.5';
import {makeDeck} from './questions.mjs?v=9.5';
export function demo(){
 const uid='demo',nickname='나',names=['나','리오 (봇)','마리 (봇)','루카 (봇)','모찌 (봇)','감자 (봇)'];
 const room={id:'DEMO01',hostUid:uid,maxPlayers:6,status:'playing',createdAt:Date.now(),matchId:'preview',slots:{},teamMap:{}};
 for(let i=0;i<6;i++){const k='s'+i,u=i===0?uid:'bot'+i;room.slots[k]={uid:u,nickname:names[i],ready:true};room.teamMap[u]=teamOf(k);}
 const s=createGame(room,makeDeck(),Date.now()),listeners={room:new Set(),team:new Set(),chat:new Set()},chats={all:{},t0:{}};
 let seq=0,channel='all',lastBot=0;
 room.game=publicState(s);
 const notify=(k,v)=>listeners[k].forEach(cb=>cb(structuredClone(v)));
 const refresh=()=>{room.game=publicState(s);if(s.finished)room.status='finished';notify('room',room);notify('team',teamState(s,'t0'));};
 const listen=(k,cb,v)=>{listeners[k].add(cb);queueMicrotask(()=>{if(listeners[k].has(cb))cb(structuredClone(v));});return()=>listeners[k].delete(cb);};
 function cmd(who,c){apply(s,who,{...c,round:s.round,retry:s.turn.retry,id:'b'+(++seq)},Date.now());}
 setInterval(()=>{
  if(s.finished)return;const now=Date.now();let changed=advance(s,now);
  if(now-lastBot>1800){
   lastBot=now;const t=s.turn;
   if(t.phase==='bid')for(const bot of ['bot2','bot4']){
    const team=s.members[bot];if(team===s.failedTeam||Math.random()>.5)continue;
    const high=Math.max(t.startBid-10,...Object.values(s.bidbook||{}).map(b=>b.amount)),own=s.bidbook[team]?.amount||0;
    const amount=t.mode==='sealed'&&!t.retry?Math.max(t.startBid,own+10)+20:Math.max(t.startBid,high+10)+10;
    if(amount<=s.wallets[team]&&amount<t.prize*.7){cmd(bot,{kind:'bid',amount});changed=true;}
   }
   if(t.phase==='answer'&&t.endsAt-now<20000){
    const q=s.deck[s.round-1];
    for(const [who,team] of Object.entries(s.members)){if(who===uid||team!==t.winner||team==='t0'||s.answers?.[who]!==undefined)continue;
     if(s.turn.phase!=='answer')break;
     cmd(who,{kind:'answer',answer:Math.random()<.73?q.answer:(q.answer+1)%q.options.length});changed=true;
    }
   }
  }
  if(changed)refresh();
 },250);
 const looks=[{hair:'short',face:'smile',outfit:'suit'},{hair:'crop',face:'cute',outfit:'hoodie'},{hair:'bob',face:'calm',outfit:'sweater'},{hair:'wolf',face:'wink',outfit:'leather'},{hair:'pony',face:'cute',outfit:'shirt'},{hair:'curly',face:'smile',outfit:'tee'}];
 const profiles={};for(let i=0;i<6;i++)profiles[i===0?uid:'bot'+i]={avatar:looks[i]};
 try{profiles[uid].avatar={...profiles[uid].avatar,...JSON.parse(localStorage.getItem('guildAvatar')||'{}')};}catch{}
 return {uid,nickname,now:()=>Date.now(),demo:true,initialId:room.id,listenProfiles:cb=>{queueMicrotask(()=>cb(profiles));return()=>{};},

 listenRoom:(id,cb)=>listen('room',cb,room),listenRooms:cb=>{cb({});return()=>{};},listenTeam:(id,m,t,cb)=>listen('team',cb,teamState(s,t)),
 listenChat:(id,e,c,cb)=>{channel=c;return listen('chat',cb,chats[c]||{});},
 command:async(id,m,c)=>{const k='d'+(++seq);apply(s,uid,{...c,id:k},Date.now());refresh();return k;},
 sendChat:async(id,e,c,text)=>{chats[c]??={};chats[c][++seq]={uid,nickname,text,at:Date.now()};if(c===channel)notify('chat',chats[c]);},
 rematch:()=>location.reload(),leave:async()=>location.href='./',
 };
}
