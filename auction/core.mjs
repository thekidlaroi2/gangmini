export const TEAM_NAMES=['루비','사파이어','에메랄드','앰버','바이올렛','실버'];
export const TEAM_COLORS=['#f37e91','#86b0f1','#7dd2ac','#e8c174','#c3a0ed','#c5cbd9'];
export const PRIZES=[100,200,400,700,1000],STARTS=[10,30,50,100,200];
export const MODES={normal:'일반 경매',blind:'블라인드',sealed:'밀봉 경매',gold:'황금 경매',rapid:'속전속결',sprint:'번개 정답',duo:'번개 정답'};
export const slotKeys=n=>Array.from({length:n},(_,i)=>'s'+i);
export const teamOf=k=>'t'+Math.floor(Number(k.slice(1))/2);
export const slotOf=(r,uid)=>Object.keys(r?.slots||{}).find(k=>r.slots[k].uid===uid);
export const shuffle=(arr,rand=Math.random)=>{const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const keys=Object.keys;
export const copy=v=>structuredClone(v);
const bidDuration=mode=>mode==='rapid'?5000:22000;
function createRound(s,now){
 const q=s.deck[s.round-1],mode=s.modes[s.round-1];
 const prize=PRIZES[q.level-1]*(mode==='gold'?2:1);
 s.turn={round:s.round,mode,category:mode==='blind'?'비공개':q.category,level:q.level,prize,startBid:STARTS[q.level-1],phase:'bid',endsAt:now+bidDuration(mode),retry:false,bids:{},passed:{},winner:null,amount:0,question:null,submissions:{},bidLog:[],answerLog:[],notice:''};
 s.bidbook={};s.answers={};s.failedTeam=null;
}
export function createGame(room,deck,now,rand=Math.random){
 if(deck.length<10)throw Error('문제 10개가 필요합니다.');
 const members=Object.fromEntries(Object.entries(room.slots).map(([key,p])=>[p.uid,teamOf(key)]));
 const wallets={},stats={};
 for(const t of new Set(Object.values(members))){wallets[t]=1000;stats[t]={correct:0,wrong:0,wins:0,spent:0};}
 const s={round:1,deck:deck.slice(0,10),modes:shuffle(['normal','normal','normal','normal','normal','blind','sealed','gold','rapid','sprint'],rand),members,wallets,stats,acks:{},finished:false,sequence:0};
 createRound(s,now);return s;
}
const teamMembers=(s,t)=>keys(s.members).filter(u=>s.members[u]===t);
const sealed=s=>s.turn.mode==='sealed'&&!s.turn.retry;
export function publicState(s){
 const t=s.turn;
 const hidden=sealed(s)&&t.phase==='bid';
 // Firebase strips empty arrays, so use a bounded log and tolerate old rooms.
 const bidLog=Object.values(t.bidLog||{}).map(b=>hidden?{seq:b.seq,uid:b.uid,team:b.team,at:b.at,retry:b.retry}:b);
 const answerLog=Object.values(t.answerLog||{}).map(a=>t.phase==='reveal'?a:{uid:a.uid,team:a.team,at:a.at,correct:a.correct,retry:a.retry});
 return {bidLog,answerLog,round:s.round,maxRounds:10,mode:t.mode,category:t.category,level:t.level,prize:t.prize,startBid:t.startBid,phase:s.finished?'finished':t.phase,endsAt:t.endsAt,retry:t.retry,bids:sealed(s)&&t.phase==='bid'?{}:Object.fromEntries(Object.entries(s.bidbook||{}).map(([key,v])=>[key,v.amount])),submitted:Object.fromEntries(keys(s.bidbook||{}).map(k=>[k,true])),passed:t.passed||{},winner:t.winner||null,amount:t.amount||0,question:t.question||null,submissions:t.submissions||{},notice:t.notice||'',wallets:s.wallets,stats:s.stats,result:t.result||null,excluded:s.failedTeam||null,ranking:s.finished?ranking(s):null};
}
export function teamState(s,team){
 return {ownBid:s.bidbook?.[team]?.amount||0,acks:Object.fromEntries(teamMembers(s,team).filter(uid=>s.acks?.[uid]).map(uid=>[uid,s.acks[uid]])),submitted:Object.fromEntries(teamMembers(s,team).filter(uid=>s.answers?.[uid]!==undefined).map(uid=>[uid,true]))};
}
export function ranking(s){
 return keys(s.wallets).map(team=>({team,money:s.wallets[team],...s.stats[team]})).sort((a,b)=>b.money-a.money||b.correct-a.correct||a.wrong-b.wrong||a.team.localeCompare(b.team));
}
function reveal(s,now,correct,notice){
 const q=s.deck[s.round-1];
 s.turn.question={text:q.text,options:q.options};
 s.turn.result={correct:correct===true,answer:q.answer,explanation:q.explanation||'',notice};
 s.turn.phase='reveal';s.turn.endsAt=now+6500;s.turn.notice=notice;
}
function fail(s,now,notice){
 const t=s.turn,winner=t.winner;s.stats[winner].wrong++;
 // The original question is already visible; the answer stays secret until
 // the second auction resolves. Zero bids in retry reveal the answer.
 if(!t.retry&&keys(s.wallets).some(k=>k!==winner&&s.wallets[k]>=10)){
  s.failedTeam=winner;s.bidbook={};s.answers={};
  s.turn={...t,retry:true,phase:'bid',endsAt:now+15000,prize:Math.round(t.prize/2),startBid:10,bids:{},passed:{},winner:null,amount:0,submissions:{},notice:'첫 낙찰팀 오답 · 재경매! '+notice};
 }else reveal(s,now,false,notice);
}
function correct(s,now){const t=s.turn;s.wallets[t.winner]+=t.prize;s.stats[t.winner].correct++;reveal(s,now,true,'정답! '+t.prize+'만 원 획득');}
function closeBid(s,now){
 const t=s.turn;
 const ordered=Object.entries(s.bidbook||{}).filter(([team,b])=>team!==s.failedTeam&&b.amount<=s.wallets[team]).sort((a,b)=>b[1].amount-a[1].amount||a[1].seq-b[1].seq);
 if(!ordered.length){reveal(s,now,false,'유찰 · 입찰한 팀 없음');return;}
 const [winner,b]=ordered[0];s.wallets[winner]-=b.amount;s.stats[winner].wins++;s.stats[winner].spent+=b.amount;
 const q=s.deck[s.round-1];s.answers={};s.turn={...t,winner,amount:b.amount,phase:'answer',endsAt:now+(['sprint','duo'].includes(t.mode)?10000:24000),category:q.category,question:{text:q.text,options:q.options},submissions:{},notice:'낙찰 · '+b.amount+'만 원'};
}
export function advance(s,now){
 if(s.finished||now<s.turn.endsAt)return false;
 const t=s.turn;
 if(t.phase==='bid'){closeBid(s,now);return true;}
 if(t.phase==='answer'){fail(s,now,'제한시간 초과');return true;}
 if(t.phase==='reveal'){
  if(s.round===10){s.finished=true;return true;}
  s.round++;createRound(s,now);return true;
 }return false;
}
export function apply(s,uid,c,now){
 s.acks??={};s.bidbook??={};s.answers??={};s.turn.passed??={};s.turn.submissions??={};s.turn.bidLog??=[];s.turn.answerLog??=[];
 const team=s.members[uid];if(!team||!c?.id||s.acks[uid]?.id===c.id)return false;
 let msg='현재 할 수 없는 행동이야.',ok=false;const t=s.turn;
 // A stale command is never applied to a new round or a new auction.
 if(!s.finished&&now<t.endsAt&&c.round===s.round&&Boolean(c.retry)===Boolean(t.retry)){
  if(t.phase==='bid'&&team!==s.failedTeam){
   if(c.kind==='bid'){
    const amount=Number(c.amount),high=Math.max(t.startBid-10,...Object.values(s.bidbook).map(b=>b.amount)),mine=s.bidbook[team]?.amount||0,min=sealed(s)?Math.max(t.startBid,mine+10):Math.max(t.startBid,high+10);
    if(t.passed[team])msg='이미 패스를 선택했어.';
    else if(!Number.isSafeInteger(amount)||amount%10!==0||amount<min||amount>s.wallets[team])msg='최소 입찰가와 보유 자금을 확인해 줘.';
    else {const seq=++s.sequence;s.bidbook[team]={amount,seq};
      s.turn.bidLog=Object.values(s.turn.bidLog).concat({seq,uid,team,amount,at:now,retry:Boolean(t.retry)}).slice(-40);
      ok=true;msg='입찰 완료';}
   }else if(c.kind==='pass'){
    t.passed[team]=true;ok=true;msg='패스 완료 (기존 입찰은 유지)';
   }
  }else if(t.phase==='answer'&&t.winner===team&&c.kind==='answer'){
   const answer=Number(c.answer),q=s.deck[s.round-1];
   if(!Number.isInteger(answer)||answer<0||answer>=q.options.length)msg='답을 선택해 줘.';
   else if(s.answers[uid]!==undefined)msg='이미 답을 제출했어.';
   else{
    s.answers[uid]=answer;t.submissions[uid]=true;ok=true;msg='답안 제출 완료';
    // All modes use the first accepted submission. The first command changes
    // phase synchronously, so another teammate's later command cannot score.
    t.answerLog=Object.values(t.answerLog).concat({uid,team,choice:answer,at:now,correct:answer===q.answer,retry:Boolean(t.retry)});
    if(answer===q.answer)correct(s,now);else fail(s,now,'오답');
   }
  }
 }
 // Answer selections stay hidden in public state until the reveal phase.
 s.acks[uid]={id:c.id,ok,msg};return true;
}
