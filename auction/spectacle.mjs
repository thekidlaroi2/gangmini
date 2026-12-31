import {TEAM_NAMES,TEAM_COLORS,teamOf} from './core.mjs?v=9.5';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=n=>Number(n||0).toLocaleString('ko-KR');
const teamIndex=t=>Number(String(t||'t0').slice(1));
const name=t=>TEAM_NAMES[teamIndex(t)]||'팀';
const color=t=>TEAM_COLORS[teamIndex(t)]||'#d9b985';
const $=id=>document.getElementById(id);
const hair=['short','crop','bob','wolf','pony','curly','pomade','buns','straight','twin','afro','braids'];
const outfit=['hoodie','shirt','sweater','tee','suit','leather','school','robe','trench','zip','sailor','overalls'];
const palettes=['#e16c83','#4c9ed0','#62bd91','#cfac59','#9b7cff','#eae9ef'];
export function makeSpectacle(sfx){
 let stageKey='',audienceKey='',feedKey='',answerKey='',lastBid=0,lastAnswer='',lastWinner='',latestRound='',initial=true,effectTimer;
 const nickname=(slots,uid)=>Object.values(slots||{}).find(s=>s.uid===uid)?.nickname||'참가자';
 function avatar(p,slot,profiles){
  const i=Number(slot.slice(1)),t=teamOf(slot);
  const look={hair:hair[i%hair.length],outfit:outfit[i%outfit.length],face:i%2?'cute':'smile',outfitColor:palettes[teamIndex(t)],...profiles?.[p.uid]?.avatar};
  return window.GangminiCharacter?.render(look,'auction-avatar')||'<span class="avatar-fallback" style="--team-color:'+color(t)+'" aria-hidden="true">◆</span>';
 }
 function player([slot,p],profiles,large=false){
  return '<div class="stage-player '+(large?'star-player':'')+'" data-player="'+esc(p.uid)+'"><div class="char-art">'+avatar(p,slot,profiles)+'</div><span class="char-name">'+esc(p.nickname)+'</span><span class="player-mark" hidden></span></div>';
 }
 function members(room,t){return Object.entries(room.slots||{}).filter(([k])=>teamOf(k)===t).sort(([a],[b])=>Number(a.slice(1))-Number(b.slice(1)));}
 function lightFx(kind,text){
  const el=$('stageEffect'),theatre=$('theatre');clearTimeout(effectTimer);el.className='stage-effect '+kind;el.textContent=text;theatre.classList.remove('fx-sold','fx-correct','fx-wrong','fx-bid');
  // Restart just the effect layer, without recreating character artwork.
  void theatre.offsetWidth;theatre.classList.add('fx-'+kind);
  effectTimer=setTimeout(()=>{el.className='stage-effect';el.textContent='';theatre.classList.remove('fx-'+kind);},kind==='correct'?1900:1400);
 }
 function render(room,profiles,myTeam){
  const g=room.game;if(!g)return;
  const roster=Object.entries(room.slots||{}).map(([k,p])=>[k,p.uid,p.nickname,profiles?.[p.uid]?.avatar||null]);
  const winner=g.winner||null,focus=winner&&g.phase!=='bid'?winner:null;
  const layout=JSON.stringify([roster,focus,myTeam]);
  const actor=Object.values(g.answerLog||{}).at(-1);
  if(stageKey!==layout){
   stageKey=layout;
   $('theatre').classList.toggle('has-winner',Boolean(focus));
   $('stageCenter').innerHTML=focus?'<div class="spotlight-title" style="--team-color:'+color(focus)+'"><b>'+name(focus)+' 팀 낙찰</b><span id="spotAmount"></span></div><div class="star-pair" style="--team-color:'+color(focus)+'">'+members(room,focus).map(p=>player(p,profiles,true)).join('')+'</div>':'<div class="host-podium"><span>LIVE AUCTION</span><b>입찰 대기 중</b><small>팀별 입찰 경쟁</small></div>';
   $('audience').innerHTML=Object.keys(g.wallets||{}).map(t=>'<div class="audience-team '+(t===focus?'onstage':'')+' '+(t===myTeam?'own-team':'')+'" data-audience-team="'+t+'" style="--team-color:'+color(t)+'"><div class="audience-label"><span>'+name(t)+(t===myTeam?' · 우리':'')+'</span><b class="audience-bid"></b></div><div class="audience-pair">'+(t===focus?'<div class="onstage-text">중앙 무대</div>':members(room,t).map(p=>player(p,profiles)).join(''))+'</div></div>').join('');
  }
  if(focus&&$('spotAmount'))$('spotAmount').textContent=fmt(g.amount)+'만 원';
  const sealed=g.mode==='sealed'&&!g.retry&&g.phase==='bid';
  const bids=g.bids||{};
  const high=Math.max(0,...Object.values(bids));
  document.querySelectorAll('[data-audience-team]').forEach(el=>{
   const t=el.dataset.audienceTeam;
   el.classList.toggle('leading',!sealed&&high>0&&bids[t]===high&&g.phase==='bid');
   el.querySelector('.audience-bid').textContent=t===focus?'ON STAGE':g.excluded===t?'재경매 제외':sealed&&g.submitted?.[t]?'입찰 완료':bids[t]?fmt(bids[t])+'만':g.passed?.[t]?'패스':focus?'관전 중':'대기';
  });
  document.querySelectorAll('.stage-player').forEach(el=>{
   const marked=actor&&actor.uid===el.dataset.player&&g.phase!=='bid';
   el.classList.toggle('answered',Boolean(marked));const mark=el.querySelector('.player-mark');
   mark.hidden=!marked;if(marked){mark.textContent=actor.correct?'정답!':'오답';mark.className='player-mark '+(actor.correct?'is-correct':'is-wrong');}
  });
  const log=Object.values(g.bidLog||{}).sort((a,b)=>b.seq-a.seq);
  const nextFeed=JSON.stringify([g.round,log,sealed]);
  if(nextFeed!==feedKey){
   feedKey=nextFeed;$('bidFeed').innerHTML=log.length?log.slice(0,15).map((b,i)=>'<div class="bid-line '+(i===0?'latest':'')+'" style="--team-color:'+color(b.team)+'"><span class="bid-dot"></span><b>'+name(b.team)+'</b><span class="bid-user">'+esc(nickname(room.slots,b.uid))+(b.retry?' · 재경매':'')+'</span><strong>'+(b.amount===undefined?'금액 비공개':fmt(b.amount)+'만 원')+'</strong></div>').join(''):'<p class="muted">아직 입찰한 팀이 없어요.</p>';
  }
  const akey=JSON.stringify([g.round,g.phase,actor,g.result]);
  if(akey!==answerKey){
   answerKey=akey;const event=$('answerEvent');
   event.hidden=!actor;
   if(actor){
    const selected=g.phase==='reveal'&&Number.isInteger(actor.choice)?g.question?.options?.[actor.choice]:null;
    event.className='answer-event '+(actor.correct?'is-correct':'is-wrong');
    event.innerHTML='<b>'+esc(nickname(room.slots,actor.uid))+' · '+name(actor.team)+' 팀</b><span>'+ (actor.correct?'정답을 맞혔어요!':'답안을 제출했지만 오답이에요.') + (selected!==null&&selected!==undefined?' · '+esc(selected):'')+'</span>';
   }
  }
  const newest=log[0],roundKey=g.round+'|'+g.retry;
  const winnerKey=focus?roundKey+'|'+focus:'';
  const actorKey=actor?g.round+'|'+actor.at+'|'+actor.uid+'|'+actor.retry:'';
  if(!initial){
   if(actorKey&&actorKey!==lastAnswer){sfx.play(actor.correct?'correct':'wrong');lightFx(actor.correct?'correct':'wrong',actor.correct?nickname(room.slots,actor.uid)+' 정답!':nickname(room.slots,actor.uid)+' 오답');}
   else if(winnerKey&&winnerKey!==lastWinner){sfx.play('sold');lightFx('sold',name(focus)+' 팀 낙찰!');}
   else if(newest&&newest.seq>lastBid&&g.phase==='bid'){sfx.play('bid');lightFx('bid',name(newest.team)+(newest.amount===undefined?' 입찰!':' '+fmt(newest.amount)+'만 원!'));}
   else if(roundKey!==latestRound&&g.phase==='bid')sfx.play('round');
  }
  if(newest)lastBid=Math.max(lastBid,newest.seq);
  lastWinner=winnerKey;lastAnswer=actorKey;latestRound=roundKey;initial=false;
 }
 function reset(){stageKey=audienceKey=feedKey=answerKey=lastAnswer=lastWinner=latestRound='';lastBid=0;initial=true;clearTimeout(effectTimer);}
 return {render,reset,avatar};
}
