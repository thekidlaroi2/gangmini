import {TEAM_NAMES,TEAM_COLORS,MODES,slotKeys,slotOf,teamOf} from './core.mjs?v=9.5';
import {paintStage,paintTheatre} from './art.mjs?v=9.5';
import {createSfx} from './sfx.mjs?v=9.5';
import {makeSpectacle} from './spectacle.mjs?v=9.5';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=n=>Number(n||0).toLocaleString('ko-KR');
const teamIndex=t=>Number(String(t||'t0').slice(1));
const teamName=t=>TEAM_NAMES[teamIndex(t)]||'팀';
const money=(id,n)=>{$(id).innerHTML=fmt(n)+'<span>만</span>';};
const section=id=>{for(const k of ['lobby','waiting','game','result'])$(k).hidden=k!==id;};
const status=(id,msg)=>{$(id).textContent=msg||'';};
const handleError=e=>{const msg=String(e?.message||e);return /permission.denied/i.test(msg)?'Firebase 경매 규칙이 아직 적용되지 않았어. 방장에게 알려 줘.':msg;};
let api,id,room,team,priv,offRoom,offTeam,offChat,offRooms,hostLoop,chatKey,matchKey,selected=null,phaseKey='',pending='',localBusy=false,lastAck='',channel='team',lastGame='',lastTeam='';
let profiles={},offProfiles,lastTick='',resultSoundKey='';
const sfx=createSfx($('soundToggle')),spectacle=makeSpectacle(sfx);
paintStage($('heroArt'));paintTheatre($('stageArt'));
function report(e){status($('game').hidden?$('waiting').hidden?'lobbyStatus':'waitStatus':'actionStatus',handleError(e));}
async function run(fn){if(localBusy)return;localBusy=true;try{await fn();}catch(e){report(e);}finally{localBusy=false;}}
function roomHref(code){const u=new URL(location.href);u.searchParams.set('room',code);history.replaceState(null,'',u);}
function mount(code){
 offRoom?.();offTeam?.();offChat?.();clearInterval(hostLoop);spectacle.reset();lastTick=resultSoundKey='';matchKey=chatKey='';priv=null;pending='';id=code;roomHref(code);
 offRoom=api.listenRoom(id,updateRoom,e=>report(e));
}
function updateRoom(r){
 if(!r){if(id){status('lobbyStatus','방이 종료되었어.');clearRoom();}return;}
 room=r;const key=slotOf(r,api.uid);if(!key){clearRoom();status('lobbyStatus','방에서 나왔어.');return;}
 team=r.teamMap?.[api.uid]||teamOf(key);
 if(r.status==='waiting'||r.status==='starting'){
  if(matchKey){offTeam?.();offTeam=null;matchKey='';priv=null;clearInterval(hostLoop);}
  section('waiting');renderWaiting();mountChat('all',true);return;
 }
 if(r.status==='finished'){section('result');renderResult();if(resultSoundKey!==r.matchId){resultSoundKey=r.matchId;sfx.play('win');}clearInterval(hostLoop);return;}
 if(r.status!=='playing'||!r.game)return;
 section('game');const next=id+'/'+r.matchId+'/'+team;
 if(matchKey!==next){
  offTeam?.();matchKey=next;spectacle.reset();lastTick='';priv=null;lastAck='';lastTeam='';lastGame='';phaseKey='';selected=null;pending='';
  offTeam=api.listenTeam(id,r.matchId,team,p=>{priv=p||{};const ack=priv.acks?.[api.uid];if(ack&&ack.id!==lastAck){lastAck=ack.id;pending='';status('actionStatus',ack.msg);}renderGame();},report);
  clearInterval(hostLoop);
  if(r.hostUid===api.uid&&!api.demo)hostLoop=setInterval(()=>api.tick(id,r.matchId).catch(report),500);
 }
 mountChat(channel==='team'?team:'all',false);renderGame();
}
function clearRoom(){
 offRoom?.();offTeam?.();offChat?.();clearInterval(hostLoop);spectacle.reset();offRoom=offTeam=offChat=null;id=null;room=null;priv=null;matchKey=chatKey='';const u=new URL(location.href);u.searchParams.delete('room');history.replaceState(null,'',u);section('lobby');
}
function renderWaiting(){
 $('roomCode').textContent=room.id;$('waitCount').textContent=Object.keys(room.slots||{}).length+' / '+room.maxPlayers+'명';
 $('slots').innerHTML=Array.from({length:room.maxPlayers/2},(_,i)=>'<div class="team-seat"><b style="color:'+TEAM_COLORS[i]+'">'+TEAM_NAMES[i]+' 팀</b>'+[0,1].map(j=>{const k='s'+(i*2+j),p=room.slots?.[k];return '<button class="seat '+(p?.uid===api.uid?'own':'')+'" data-seat="'+k+'" '+(p?'disabled':'')+'>'+(p?esc(p.nickname)+(p.uid===room.hostUid?' ♛':'')+(p.ready?' ✓':' · 대기'):'＋ 빈 자리')+'</button>';}).join('')+'</div>').join('');
 const me=room.slots[slotOf(room,api.uid)];$('ready').textContent=me.ready?'준비 취소':'준비하기';$('ready').disabled=room.status!=='waiting';
 $('start').hidden=room.hostUid!==api.uid;$('start').disabled=room.status!=='waiting'||!slotKeys(room.maxPlayers).every(k=>room.slots?.[k]?.ready);
 if(room.status==='starting')status('waitStatus','문제와 경매 순서를 준비 중…');
}
function mountChat(c,waiting){
 const k=id+'/'+room.createdAt+'/'+c+'/'+waiting;if(chatKey===k)return;chatKey=k;offChat?.();
 offChat=api.listenChat(id,String(room.createdAt),c,items=>{const el=$(waiting?'waitMessages':'gameMessages');el.innerHTML=Object.values(items||{}).sort((a,b)=>(a.at||0)-(b.at||0)).map(m=>'<div class="message"><b>'+esc(m.nickname)+'</b>'+esc(m.text)+'</div>').join('')||'<p class="muted">아직 메시지가 없어요.</p>';el.scrollTop=el.scrollHeight;},report);
}
function renderGame(){
 if(!room?.game||room.status!=='playing')return;
 const g=room.game,t=team,me=priv||{},key=g.round+'|'+g.phase+'|'+g.retry,changed=key!==phaseKey;
 spectacle.render(room,profiles,t);
 if(changed){selected=null;phaseKey=key;pending='';status('actionStatus','');}
 $('gameRoom').textContent=(api.demo?'봇 체험 · ':'방 '+room.id+' · ')+teamName(t)+' 팀';$('roundLabel').textContent=g.round+' / 10 라운드';
 $('phaseLabel').textContent=g.phase==='bid'?'입찰 중':g.phase==='answer'?'문제 풀이':'결과 공개';
 $('modeLabel').textContent=MODES[g.mode]||'일반 경매';$('difficulty').textContent='★'.repeat(g.level||1);$('retryBadge').hidden=!g.retry;
 $('category').textContent=g.category;$('notice').textContent=g.notice||'분야와 상금만 보고 입찰하세요.';
 money('prize',g.prize);money('wallet',g.wallets?.[t]);let sealed=g.mode==='sealed'&&!g.retry&&g.phase==='bid';
 const high=Math.max(g.startBid-10,...Object.values(g.bids||{}));$('bidLabel').textContent=sealed?'우리 팀 입찰가':'현재 최고 입찰가';money('highest',sealed?(me.ownBid||0):Math.max(0,high===g.startBid-10?0:high));
 const min=sealed?Math.max(g.startBid,(me.ownBid||0)+10):Math.max(g.startBid,high+10),wallet=g.wallets?.[t]||0;
 $('bidArea').hidden=g.phase!=='bid';$('questionArea').hidden=!g.question;
 if(g.phase==='bid'){
  const blocked=g.excluded===t||g.passed?.[t]||wallet<min||Boolean(pending);
  if(changed||!$('bidInput').value||Number($('bidInput').value)<min)$('bidInput').value=min;
  $('bidInput').min=min;$('bidInput').max=wallet;$('bidInput').disabled=blocked;$('bidSubmit').disabled=blocked;
  $('pass').disabled=Boolean(g.passed?.[t]||g.excluded===t||pending);
  document.querySelectorAll('[data-add]').forEach(b=>b.disabled=blocked);
  $('bidHint').textContent=g.excluded===t?'첫 낙찰팀은 재경매에 참여할 수 없어.':g.passed?.[t]?'패스 완료 · 기존 입찰은 유지돼.':wallet<min?'입찰 가능한 자금이 부족해.':(sealed?'밀봉 입찰 · 금액은 우리 팀만 볼 수 있어. ':'최소 입찰 '+fmt(min)+'만원 · ')+'현재 잔액 '+fmt(wallet)+'만원';
 }
 if(g.question){
  $('questionText').textContent=g.question.text;
  const can=g.phase==='answer'&&g.winner===t&&!Object.keys(g.submissions||{}).length&&!pending;
  $('options').innerHTML=(g.question.options||[]).map((o,i)=>'<button class="option '+(selected===i?'selected ':'')+(g.result?.answer===i?'correct':'')+'" data-answer="'+i+'" '+(!can?'disabled':'')+'>'+(i+1)+'. '+esc(o)+(g.result?.answer===i?' ✓':'')+'</button>').join('');
  $('submitAnswer').hidden=!can;$('submitAnswer').disabled=selected===null||Boolean(pending);
  $('answerStatus').textContent=g.phase==='bid'?'정답은 아직 비공개 · 재경매 낙찰팀만 답할 수 있어.':g.phase==='reveal'?(g.result?.notice||'')+(g.result?.explanation?' · '+g.result.explanation:''):g.winner!==t?teamName(g.winner)+' 팀이 문제를 풀고 있어.':Object.keys(g.submissions||{}).length?'팀 답안 제출 완료 · 결과 대기':'두 명 중 먼저 제출한 사람의 답으로 즉시 확정돼.';
 }
 const board=JSON.stringify([g.wallets,g.bids,g.submitted,g.passed,g.winner,g.amount,g.excluded,g.phase,sealed,t]);
 if(board!==lastGame){lastGame=board;$('teamBoard').innerHTML=Object.entries(g.wallets||{}).map(([k,v])=>'<div class="board-row '+(k===t?'isMine':'')+'"><b style="color:'+TEAM_COLORS[teamIndex(k)]+'">'+teamName(k)+' '+(k===t?'(우리)':'')+'</b><span class="team-status">'+(k===g.excluded?'재경매 제외':g.winner===k?'낙찰 '+fmt(g.amount)+'만':g.passed?.[k]?'패스':sealed&&g.submitted?.[k]?'입찰 완료':g.bids?.[k]?fmt(g.bids[k])+'만 입찰':'대기')+'</span><strong>'+fmt(v)+'만</strong></div>').join('');}
 const memberKey=JSON.stringify([room.slots,t,g.submissions,Object.entries(room.slots).filter(([k])=>teamOf(k)===t).map(([k,p])=>profiles[p.uid]?.avatar||null)]);if(memberKey!==lastTeam){lastTeam=memberKey;$('myTeamName').textContent=teamName(t);$('myTeamName').style.color=TEAM_COLORS[teamIndex(t)];$('members').innerHTML=Object.entries(room.slots).filter(([k])=>teamOf(k)===t).map(([k,p])=>'<div class="person"><span class="avatar avatar-real">'+spectacle.avatar(p,k,profiles)+'</span><b>'+esc(p.nickname)+(p.uid===api.uid?' (나)':'')+'</b><small>'+(g.submissions?.[p.uid]?'제출 완료':'')+'</small></div>').join('');}
}
function renderResult(){
 const g=room.game,ranking=g?.ranking||[];if(!ranking.length)return;
 const top=ranking[0];$('winnerName').textContent=teamName(top.team)+' 팀 우승!';$('winnerName').style.color=TEAM_COLORS[teamIndex(top.team)];$('winnerMoney').textContent='최종 자금 '+fmt(top.money)+'만 원';
 $('ranking').innerHTML=ranking.map((r,i)=>'<div class="rank"><b>'+(i+1)+'위</b><b style="color:'+TEAM_COLORS[teamIndex(r.team)]+'">'+teamName(r.team)+' 팀</b><small>정답 '+r.correct+' · 오답 '+r.wrong+'</small><strong>'+fmt(r.money)+'만 원</strong></div>').join('');
 $('rematch').hidden=room.hostUid!==api.uid;
}
async function command(c){
 if(pending||!room?.game)return;pending='sending';renderGame();const g=room.game;
 try{const rid=await api.command(id,room.matchId,{...c,round:g.round,retry:g.retry});if(lastAck!==rid)pending=rid;else pending='';renderGame();}
 catch(e){pending='';renderGame();report(e);}
}
$('create').onclick=()=>run(async()=>mount(await api.create(Number($('count').value))));
$('join').onsubmit=e=>{e.preventDefault();run(async()=>mount(await api.join($('code').value)));};
$('rooms').onclick=e=>{const b=e.target.closest('[data-room]');if(b)run(async()=>mount(await api.join(b.dataset.room)));};
$('slots').onclick=e=>{const b=e.target.closest('[data-seat]');if(b)run(()=>api.select(id,b.dataset.seat));};
$('ready').onclick=()=>run(()=>api.ready(id));$('start').onclick=()=>run(()=>api.start(id));
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(id);status('waitStatus','방 코드 복사 완료');}catch{status('waitStatus','방 코드: '+id);}};
$('leave').onclick=()=>run(async()=>{await api.leave(id);clearRoom();});
$('exit').onclick=()=>{if(confirm('게임은 계속 진행돼. 방장이라면 경매 진행을 위해 이 화면을 유지해 줘. 로비로 돌아갈까?'))location.href='../index.html';};
$('resultExit').onclick=()=>run(async()=>{await api.leave(id);clearRoom();});$('rematch').onclick=()=>run(()=>api.rematch(id));
$('bidSubmit').onclick=()=>command({kind:'bid',amount:Number($('bidInput').value)});
$('pass').onclick=()=>command({kind:'pass'});
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const g=room.game,sealed=g.mode==='sealed'&&!g.retry,min=sealed?Math.max(g.startBid,(priv?.ownBid||0)+10):Math.max(g.startBid,Math.max(g.startBid-10,...Object.values(g.bids||{}))+10);$('bidInput').value=Math.min(g.wallets[team],b.dataset.add==='0'?min:Math.max(min,Number($('bidInput').value)+Number(b.dataset.add)));});
$('options').onclick=e=>{const b=e.target.closest('[data-answer]');if(b&&!b.disabled){selected=Number(b.dataset.answer);renderGame();}};
$('submitAnswer').onclick=()=>{if(selected!==null)command({kind:'answer',answer:selected});};
for(const form of [$('waitChat'),$('gameChat')])form.onsubmit=e=>{e.preventDefault();const inp=form.querySelector('input'),text=inp.value.trim();if(!text)return;run(async()=>{await api.sendChat(id,String(room.createdAt),form.id==='waitChat'||channel==='all'?'all':team,text);inp.value='';});};
document.querySelectorAll('[data-channel]').forEach(b=>b.onclick=()=>{channel=b.dataset.channel;document.querySelectorAll('[data-channel]').forEach(n=>n.classList.toggle('active',n===b));$('gameChat').querySelector('input').placeholder=channel==='team'?'팀 채팅':'전체 채팅';mountChat(channel==='team'?team:'all',false);});
setInterval(()=>{if(room?.status!=='playing'||!api)return;const remaining=Math.max(0,Math.ceil((room.game.endsAt-api.now())/1000));$('timer').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');$('timer').parentElement.classList.toggle('danger',remaining<=5);const tick=phaseKey+'|'+remaining;if(remaining>=1&&remaining<=3&&room.game.phase!=='reveal'&&tick!==lastTick){lastTick=tick;sfx.play('tick');}},150);
(async()=>{
 try{
  const demoMode=new URLSearchParams(location.search).get('demo')==='1';
  api=demoMode?(await import('./demo.mjs?v=9.5')).demo():await (await import('./net.mjs?v=9.5')).connect();
  offProfiles=api.listenProfiles?.(p=>{profiles=p||{};if(room?.status==='playing')renderGame();else if(room?.status==='waiting')renderWaiting();});
  $('connection').textContent=api.nickname+(api.demo?' · 체험 모드':' · 연결됨');$('create').disabled=$('joinBtn').disabled=false;
  if(api.demo){mount(api.initialId);return;}
  status('lobbyStatus','방을 만들거나 참가해 줘.');
  offRooms=api.listenRooms(items=>{const rs=Object.values(items||{}).filter(r=>r.status==='waiting'&&Date.now()-(r.createdAt||0)<6*3600000);$('roomCount').textContent=rs.length+'개';$('rooms').innerHTML=rs.map(r=>'<div class="room-entry"><span><b>'+esc(r.id)+'</b><small>'+esc(r.slots?.s0?.nickname||'경매장')+' · '+Object.keys(r.slots||{}).length+'/'+r.maxPlayers+'명</small></span><button data-room="'+esc(r.id)+'">입장</button></div>').join('')||'<p class="muted">대기 중인 방이 없어요.</p>';},report);
  const remembered=new URLSearchParams(location.search).get('room');if(remembered)try{mount(await api.join(remembered));}catch(e){report(e);}
 }catch(e){$('connection').textContent='오프라인';status('lobbyStatus',handleError(e)+' · 봇 경기로 먼저 체험할 수 있어.');}
})();
