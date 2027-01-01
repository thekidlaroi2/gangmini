/* GANGMINI · 실시간 마피아 V5.4 — 5~12인 실시간 마피아 */
import { getApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getDatabase, ref as rawRef, refFromURL, get, set, update, push, onValue, query, limitToLast, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

(function(){
"use strict";
  const ref=(database,path)=>path?.startsWith(".info/")?refFromURL(database,"https://gangmini-53dfd-default-rtdb.asia-southeast1.firebasedatabase.app/"+path):rawRef(database,path);
  const MIN_PLAYERS = 5, MAX_PLAYERS = 12;
  // Non-mafia special roles are unique because the existing engine resolves one action per role.
  const ROLE_COUNTS = Object.freeze({
    5: [1,0,1,1],  // mafia, spy, special citizens, ordinary citizens (plus police & doctor)
    6: [1,1,2,0],
    7: [2,0,3,0],
    8: [2,1,3,0],
    9: [2,1,4,0],
    10:[2,1,4,1],
    11:[3,1,4,1],
    12:[3,1,4,2]
  });
  const validPlayerCount = n => Number.isInteger(n) && n >= MIN_PLAYERS && n <= MAX_PLAYERS;
  const allReady = people => validPlayerCount(people.length) && people.every(p=>p.ready === true);
  const isTargetId = t => typeof t === "string" && /^(?:[0-9]|1[01])$/.test(t);
  function startLabel(people, prefix="게임 시작"){
    const n=people.length, ready=people.filter(p=>p.ready).length;
    if(n<MIN_PLAYERS)return "최소 5명 필요 ("+n+"/5)";
    if(n>MAX_PLAYERS)return "최대 12명까지 참가 가능";
    return allReady(people)?n+"인 "+prefix:"전원 준비 후 시작 ("+ready+"/"+n+")";
  }
  const ROLES = {
    mafia: {name:"마피아", icon:"🔪", team:"mafia", action:"공격", help:"매일 밤 한 명을 공격해. 접선한 스파이는 공격할 수 없어."},
    police: {name:"경찰", icon:"🔎", team:"citizen", action:"조사", help:"밤에 한 명을 조사해 마피아 팀인지 알아내."},
    doctor: {name:"의사", icon:"🩺", team:"citizen", action:"치료", help:"밤에 한 명을 보호해. 자신도 치료할 수 있어."},
    spy: {name:"스파이", icon:"🕶️", team:"mafia", action:"탐색", help:"밤에 한 명의 직업을 확인해. 마피아를 발견하면 서로의 정체를 알게 돼."},
    soldier: {name:"군인", icon:"🛡️", team:"citizen", action:null, help:"첫 마피아 공격을 자동으로 버텨. 한 판에 한 번만 발동해."},
    politician: {name:"정치인", icon:"⚖️", team:"citizen", action:null, help:"낮 투표에서 한 표가 두 표로 계산돼."},
    reporter: {name:"기자", icon:"📰", team:"citizen", action:"취재", help:"한 판에 한 번, 밤에 취재한 플레이어의 직업을 다음 날 모두에게 공개해."},
    medium: {name:"영매", icon:"🔮", team:"citizen", action:"교신", help:"밤에 탈락한 플레이어 한 명의 직업을 확인해."},
    civilian: {name:"일반 시민", icon:"🙂", team:"citizen", action:null, help:"밤에는 별도 능력이 없어. 낮에 대화하고 투표해 마피아 팀을 찾아내."}
  };
  const roleIds = Object.keys(ROLES);
  const names = ["루나","하루","노아","유나","시온","모카","레오"];
  const skins = [
    {hair:"crop",hairColor:"#302c35",face:"smile",outfit:"tee"},
    {hair:"bob",hairColor:"#b56a82",face:"cute",outfit:"school"},
    {hair:"wolf",hairColor:"#d9a45b",face:"calm",outfit:"leather"},
    {hair:"buns",hairColor:"#49305f",face:"smile",outfit:"dress"},
    {hair:"pomade",hairColor:"#302c35",face:"calm",outfit:"suit"},
    {hair:"twin",hairColor:"#e8d5b4",face:"cute",outfit:"zip"},
    {hair:"short",hairColor:"#49305f",face:"smile",outfit:"track"}
  ];
  const pick = (arr,rng) => arr.length ? arr[Math.min(arr.length-1,Math.floor(rng()*arr.length))] : null;
  function shuffle(arr,rng) {
    const copy = [...arr];
    for (let i=copy.length-1;i>0;i--) { const j=Math.floor(rng()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; }
    return copy;
  }
  const player = (s,id) => s.players.find(p=>p.id===id);
  const living = s => s.players.filter(p=>p.alive);
  const own = s => player(s,0);
  const say = (s,text,event="notice") => s.publicLog.push({day:s.day,text,event});
  const deadCount = s => s.players.filter(p=>!p.alive).length;
  const deadSay = (s,text) => s.deadLog.push({day:s.day,text,event:"ghost"});
  function chatSay(s,p,text,channel) {
    const row={day:s.day,from:p.id,name:p.name,text};
    (channel==="dead"?s.deadLog:s.publicLog).push(row);
  }
  function canChat(s,p,channel) {
    if(!s||!p)return false;
    if(channel==="dead")return !p.alive;
    return channel==="public"&&p.alive&&(["day","vote","ended"].includes(s.phase)||(s.phase==="defense"&&p.id===s.nomineeId));
  }
  function deadNPCReply(s) {
    const ghost=pick(s.players.filter(p=>!p.alive&&p.id!==0),s.rng);
    if(!ghost)return;
    const text=pick(["여기는 탈락자만 볼 수 있는 채팅이야.","나도 같이 관전하고 있어. 마지막까지 지켜보자.","이번 투표 결과가 궁금하네.","아쉽다! 다음 판에는 살아남자."],s.rng);
    chatSay(s,ghost,text,"dead");
  }
  function sendChat(s,id,channel,message) {
    const p=player(s,id),text=String(message??"").trim().slice(0,300);
    if(!text||!canChat(s,p,channel))return false;
    chatSay(s,p,text,channel);
    if(id===0&&channel==="dead")deadNPCReply(s);
    else if(id===0&&channel==="public"&&["day","vote"].includes(s.phase)) {
      const npc=pick(living(s).filter(x=>x.id!==0),s.rng);
      if(npc)chatSay(s,npc,pick(["그 의견도 참고할게.","조금 더 추리해 보자.","아직 확신은 없어."],s.rng),"public");
    }
    return true;
  }
  const dbg = (s,text) => s.debugLog.push({day:s.day,text});
  const secret = (s,p,text) => { (p.privateLog ||= []).push({day:s.day,text}); };
  function makeRoleDeck(count,rng=Math.random) {
    if(!validPlayerCount(count))throw Error("5~12명이 참가해야 해.");
    const [mafia,spy,special,civilian]=ROLE_COUNTS[count];
    return shuffle([
      ...Array(mafia).fill("mafia"),
      ...Array(spy).fill("spy"),
      "police","doctor",
      ...shuffle(["medium","politician","reporter","soldier"],rng).slice(0,special),
      ...Array(civilian).fill("civilian")
    ],rng);
  }
  function createGame(selected="random",nickname="플레이어",avatar={},rng=Math.random,count=8) {
    const deck=makeRoleDeck(count,rng);
    const first=deck[0];
    const s = {day:1,phase:"night",winner:null,spyContact:false,publicLog:[],deadLog:[],privateLog:[],debugLog:[],ballots:[],lastVote:null,players:deck.map((role,i)=>({
      id:i,name:i===0?String(nickname).slice(0,12)||"플레이어":(names[i-1]||"플레이어 "+(i+1)),
      role,alive:true,shieldUsed:false,reportUsed:false,known:{},avatar:i===0?{...avatar}:{...skins[(i-1)%skins.length]}
    })),rng};
    say(s,"첫 번째 밤이 시작됐어. 각 직업이 능력을 사용할 차례야.","night");
    secret(s,own(s),"내 직업: "+ROLES[first].name+" · "+ROLES[first].help);
    return s;
  }
  function targets(s,p) {
    if (!p || !p.alive || s.phase==="ended") return [];
    if (s.phase==="vote") return living(s).filter(t=>t.id!==p.id);
    if (s.phase!=="night") return [];
    if (p.role==="medium") return s.players.filter(t=>!t.alive);
    if (!ROLES[p.role].action || (p.role==="reporter" && p.reportUsed)) return [];
    return living(s).filter(t=>(p.role==="doctor" || t.id!==p.id) &&
      !(p.role==="mafia" && (t.role==="mafia" || (s.spyContact && t.role==="spy"))));
  }
  function checkWin(s) {
    const alive=living(s), evil=alive.filter(p=>ROLES[p.role].team==="mafia").length, good=alive.length-evil;
    if (!evil) s.winner="citizen";
    else if (evil>=good) s.winner="mafia";
    if (s.winner) {
      s.phase="ended";
      say(s,s.winner==="mafia"?"마피아 팀 승리!":"시민 팀 승리!","result");
      return true;
    }
    return false;
  }
  function chooseNPC(s,p) {
    const options=targets(s,p);
    if (!options.length) return null;
    if (s.phase==="vote") {
      const bad=p.role==="mafia"||p.role==="spy";
      const known=options.filter(t=> {
        const k=p.known[t.id];
        if(bad)return k==="citizen"||(k && ROLES[k]?.team==="citizen");
        return k==="mafia-team"||(k && ROLES[k]?.team==="mafia");
      });
      if (known.length) return pick(known,s.rng).id;
      if (bad && s.spyContact) {
        const others=options.filter(t=>!(p.role==="mafia"&&t.role==="spy")&&!(p.role==="spy"&&t.role==="mafia"));
        if (others.length) return pick(others,s.rng).id;
      }
    }
    if (s.phase==="night" && ["police","spy","medium"].includes(p.role)) {
      const fresh=options.filter(t=>!p.known[t.id]);
      if (fresh.length) return pick(fresh,s.rng).id;
    }
    if (p.role==="reporter" && s.day===1 && s.rng()<.45) return null;
    return pick(options,s.rng).id;
  }
  function legal(s,p,id) {
    return Number.isInteger(id) && targets(s,p).some(t=>t.id===id);
  }
  function eliminate(s,p,reason) {
    if(!p||!p.alive)return;
    p.alive=false;
    say(s,p.name+" · "+reason+" 탈락했어.","death");
    dbg(s,p.name+" ("+ROLES[p.role].name+") 탈락");
    deadSay(s,p.name+"이(가) 사망자 채팅에 입장했어.");

  }
  function resolveNight(s,humanTarget=null,overrides={}) {
    if(s.phase!=="night")return false;
    const actions=new Map();
    for(const p of living(s)) {
      const target=Object.prototype.hasOwnProperty.call(overrides,p.id)?overrides[p.id]:p.id===0?humanTarget:chooseNPC(s,p);
      if(legal(s,p,target)) {
        if(p.role!=="mafia" || !actions.has("mafia")) actions.set(p.role,{actor:p,target:player(s,target)});
        dbg(s,p.name+" · "+ROLES[p.role].name+": "+ROLES[p.role].action+" → "+player(s,target).name);
      }
    }
    const find=id=>actions.get(id);
    const police=find("police"),spy=find("spy"),medium=find("medium"),reporter=find("reporter"),doctor=find("doctor"),mafia=find("mafia");
    if(police) {
      const evil=ROLES[police.target.role].team==="mafia";
      police.actor.known[police.target.id]=evil?"mafia-team":"citizen";
      secret(s,police.actor,"조사 결과: "+police.target.name+"은(는) "+(evil?"마피아 팀":"시민 팀")+"이야.");
    }
    if(spy) {
      spy.actor.known[spy.target.id]=spy.target.role;
      secret(s,spy.actor,"탐색 결과: "+spy.target.name+"의 직업은 "+ROLES[spy.target.role].name+".");
      if(spy.target.role==="mafia") {
        s.spyContact=true; for(const ally of s.players.filter(p=>p.role==="mafia")){ally.known[spy.actor.id]="spy";spy.actor.known[ally.id]="mafia";}
        secret(s,spy.actor,"마피아와 접선했어! "+spy.target.name+"이(가) 아군이야.");
        secret(s,spy.target,"스파이 "+spy.actor.name+"과(와) 접선했어!");
      }
    }
    if(medium) {
      medium.actor.known[medium.target.id]=medium.target.role;
      secret(s,medium.actor,"교신 결과: 탈락한 "+medium.target.name+"의 직업은 "+ROLES[medium.target.role].name+".");
    }
    if(doctor) secret(s,doctor.actor,doctor.target.name+"을(를) 치료 대상으로 정했어.");
    if(mafia) {
      const t=mafia.target;
      if(doctor?.target.id===t.id) {
        say(s,"의사의 보호로 밤 공격이 실패했어.","guard");
        secret(s,doctor.actor,t.name+"을(를) 구했어!");
      } else if(t.role==="soldier" && !t.shieldUsed) {
        t.shieldUsed=true;
        say(s,"누군가 밤 공격을 버텼어.","guard");
        secret(s,t,"군인의 방어 능력이 발동했어. 다음 공격에는 버틸 수 없어.");
      } else eliminate(s,t,"밤 공격으로");
    } else say(s,"이번 밤에는 공격이 없었어.","night");
    if(reporter) {
      reporter.actor.reportUsed=true;
      for(const p of s.players)p.known[reporter.target.id]=reporter.target.role;
      say(s,"기자의 보도: "+reporter.target.name+"의 직업은 "+ROLES[reporter.target.role].name+"!","report");
    }
    if(!checkWin(s)) {
      s.phase="day"; say(s,"낮이 밝았어. 토론할 시간이야.","day");

    }
    return true;
  }
  function npcTalk(s) {
    for(const p of shuffle(living(s).filter(x=>x.id!==0),s.rng).slice(0,3)) {
      const suspects=living(s).filter(t=>t.id!==p.id);
      if(!suspects.length)continue;
      const clue=suspects.find(t=>p.known[t.id]==="mafia-team"||ROLES[p.known[t.id]]?.team==="mafia");
      const target=clue&&ROLES[p.role].team==="citizen"?clue:pick(suspects,s.rng);
      const lines=["아직 확실하지 않지만 "+target.name+"이(가) 수상해.","오늘은 "+target.name+"의 의견도 들어보고 싶어.","투표 전에 조금 더 생각해 보자."];
      chatSay(s,p,pick(lines,s.rng),"public");
    }
  }
  function startVote(s) {
    if(!["day","extend"].includes(s.phase))return false;
    s.phase="vote"; say(s,"투표를 시작해. 단독 최다 득표자는 최후의 반론을 하고, 동점이면 밤으로 넘어가.","vote"); return true;
  }
  function resolveVote(s,humanTarget=null,overrides={}) {
    if(s.phase!=="vote")return false;
    const counts={},ballots=[];
    for(const p of living(s)) {
      const target=Object.prototype.hasOwnProperty.call(overrides,p.id)?overrides[p.id]:p.id===0?humanTarget:chooseNPC(s,p);
      if(!legal(s,p,target)) {ballots.push({from:p.id,to:null,weight:0});continue;}
      const weight=p.role==="politician"?2:1;
      counts[target]=(counts[target]||0)+weight;
      ballots.push({from:p.id,to:target,weight});
      dbg(s,p.name+" → "+player(s,target).name+" ("+weight+"표)");
    }
    const max=Math.max(0,...Object.values(counts));
    const top=Object.keys(counts).map(Number).filter(id=>counts[id]===max);
    s.ballots=ballots; s.lastVote={day:s.day,counts,nominee:top.length===1?top[0]:null,eliminated:null};
    const tally=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>player(s,Number(id)).name+" "+n+"표").join(" · ");
    say(s,"투표 결과: "+(tally||"모두 기권"),"vote");
    if(top.length===1){
      s.nomineeId=top[0];s.phase="defense";
      say(s,player(s,s.nomineeId).name+"의 최후의 반론이 시작됐어. 지목된 사람만 발언할 수 있어.","defense");
      return true;
    }
    say(s,"동점 또는 기권으로 탈락자가 없어.","vote");
    return finishDay(s);
  }
  function canVerdict(s,p){return s.phase==="verdict"&&p?.alive&&p.id!==s.nomineeId;}
  function startVerdict(s){
    if(s.phase!=="defense")return false;
    s.phase="verdict";say(s,player(s,s.nomineeId).name+"의 최후의 반론이 종료됐어. 처형 찬성 또는 반대를 선택해.","verdict");return true;
  }
  function resolveVerdict(s,humanVote=null,overrides={}){
    if(s.phase!=="verdict")return false;
    const voters=living(s).filter(p=>canVerdict(s,p));
    let yes=0,no=0;
    for(const p of voters){
      const choice=Object.prototype.hasOwnProperty.call(overrides,p.id)?overrides[p.id]:null;
      if(choice==="yes")yes++;else if(choice==="no")no++;
    }
    const accepted=yes>voters.length/2;
    const nominee=player(s,s.nomineeId);
    s.lastVerdict={day:s.day,nominee:s.nomineeId,yes,no,abstain:voters.length-yes-no,accepted};
    say(s,"최종 투표 결과: 찬성 "+yes+" · 반대 "+no+" · 기권 "+(voters.length-yes-no)+(accepted?" · 처형 가결":" · 처형 부결"),"verdict");
    if(accepted){if(s.lastVote)s.lastVote.eliminated=nominee.id;eliminate(s,nominee,"최종 투표로");}
    else say(s,nominee.name+"이(가) 생존했어.","guard");
    return finishDay(s);
  }
  function finishDay(s){
    s.nomineeId=null;
    if(checkWin(s))return true;
    if(s.day>=12){s.winner="draw";s.phase="ended";say(s,"12일 차 종료: 무승부.","result");return true;}
    s.day++;s.phase="night";say(s,"밤이 시작됐어.","night");return true;
  }
  // Only the host sees the authoritative state. Every other member gets a projection.
  const toArray = value => Array.isArray(value)?value:Object.keys(value||{}).sort((a,b)=>Number(a)-Number(b)).map(k=>value[k]);
  const clone = value => JSON.parse(JSON.stringify(value));
  const secs={night:30,day:60,extend:7,vote:30,defense:10,verdict:7};
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
  const normalizeAvatar = value => ({...{hair:"short",hairColor:"#49305f",face:"smile",outfit:"hoodie",outfitColor:"#9b7cff",hat:"none",glasses:"none"}, ...(value || {})});
  function normalizeState(s){
    s.players=toArray(s.players);s.publicLog=toArray(s.publicLog);s.deadLog=toArray(s.deadLog);s.debugLog=toArray(s.debugLog);s.ballots=toArray(s.ballots);
    for(const p of s.players){p.avatar=normalizeAvatar(p.avatar);p.known=p.known||{};p.privateLog=toArray(p.privateLog);}
    return s;
  }
  function newMatch(room,profiles,now,rng=random){
    const members=Object.values(room.players||{}).sort((a,b)=>a.uid===room.hostUid?-1:b.uid===room.hostUid?1:(a.joinedAt||0)-(b.joinedAt||0)||a.uid.localeCompare(b.uid));
    if(!allReady(members)||!members.some(p=>p.uid===room.hostUid))throw Error("5~12명 전원이 준비해야 해.");
    const s=createGame("random","",{},rng,members.length);
    delete s.rng;delete s.privateLog;
    s.players.forEach((p,i)=>{
      const m=members[i];p.uid=m.uid;p.name=String(m.nickname||"플레이어").slice(0,12);
      p.avatar=normalizeAvatar(profiles[m.uid]?.avatar||m.avatar);p.privateLog=[];
      secret(s,p,"내 직업: "+ROLES[p.role].name+" · "+ROLES[p.role].help);
    });
    s.publicLog.forEach((e,i)=>{e.at=now;e.idx=i;});
    const meta={hostUid:room.hostUid,members:Object.fromEntries(members.map(m=>[m.uid,true])),createdAt:now};
    return buildMatch(meta,s,0,now);
  }
  function buildMatch(meta,s,revision,now){
    const players=Object.fromEntries(s.players.map(p=>[p.uid,{id:p.id,name:p.name,avatar:normalizeAvatar(p.avatar),alive:p.alive,...(s.phase==="ended"?{role:p.role}:{})}]));
    const pub={createdAt:meta.createdAt,nomineeUid:player(s,s.nomineeId)?.uid||"",nomineeId:Number.isInteger(s.nomineeId)?s.nomineeId:-1,revision,revKey:"r"+revision,day:s.day,phase:s.phase,introUntil:revision===0?now+5000:0,deadline:s.phase==="ended"?0:now+(s.phase==="day"&&s.extendedDay===s.day?30:secs[s.phase])*1000+(revision===0?5000:0),hostUid:meta.hostUid,players,publicLog:s.publicLog,winner:s.winner||"",lastVote:s.lastVote?{day:s.lastVote.day,counts:s.lastVote.counts||{}}:null};
    for(const p of s.players.filter(p=>p.role==="mafia"))for(const ally of s.players.filter(q=>q.role==="mafia"&&q.id!==p.id))p.known[ally.id]="mafia";
    const views=Object.fromEntries(s.players.map(p=>[p.uid,{revision,mafiaChat:p.alive&&(p.role==="mafia"||(p.role==="spy"&&s.spyContact)),role:p.role,privateLog:p.privateLog,known:p.known,eligible:(canVerdict(s,p)||(s.phase==="extend"&&p.alive))?{yes:true,no:true}:Object.fromEntries(targets(s,p).map(t=>[String(t.id),true]))}]));
    return {meta,public:pub,views,engine:s,inputs:{}};
  }
  function advanceMatch(current,now){
    if(!current?.engine||current.public.phase==="ended")return;
    const s=normalizeState(clone(current.engine)), prev=s.publicLog.length;
    const incoming=current.inputs?.[current.public.revKey]||{};
    const actions=Object.fromEntries(s.players.map(p=>{const t=incoming[p.uid]?.target;return [p.id,["verdict","extend"].includes(s.phase)?(["yes","no"].includes(t)?t:null):isTargetId(t)&&Number(t)<s.players.length?Number(t):null];}));
    if(s.phase==="night"){
      const mafia=living(s).filter(p=>p.role==="mafia");
      const latest=mafia.filter(p=>legal(s,p,actions[p.id])).sort((a,b)=>(Number(incoming[b.uid]?.at)||0)-(Number(incoming[a.uid]?.at)||0)||b.id-a.id)[0];
      for(const p of mafia)if(p!==latest)actions[p.id]=null;
      resolveNight(s,null,actions);
    }
    else if(s.phase==="day"){
      if(s.extensionAskedDay===s.day||s.extendedDay===s.day)startVote(s);
      else {s.extensionAskedDay=s.day;s.phase="extend";say(s,"낮 시간 연장 투표를 시작합니다.","notice");}
    }else if(s.phase==="extend"){
      s.extensionAskedDay=s.day;
      const voters=living(s),yes=voters.filter(p=>actions[p.id]==="yes").length;
      if(yes>voters.length/2){s.extendedDay=s.day;s.phase="day";say(s,"연장 가결: 낮 시간이 30초 연장됩니다.","notice");}
      else {say(s,"연장 부결: 지목 투표를 시작합니다.","notice");startVote(s);}
    }
    else if(s.phase==="vote")resolveVote(s,null,actions);
    else if(s.phase==="defense")startVerdict(s);
    else if(s.phase==="verdict")resolveVerdict(s,null,actions);
    for(let i=prev;i<s.publicLog.length;i++){s.publicLog[i].at=now;s.publicLog[i].idx=i;}
    return buildMatch(current.meta,s,current.public.revision+1,now);
  }
  const style=`
    #gm-online-dialog .gmp-verdict-overlay{position:absolute;inset:0;z-index:100;display:grid;place-items:center;background:#09060dcc;padding:16px}
    #gm-online-dialog .gmp-verdict-card{width:min(420px,100%);max-height:100%;overflow:auto;background:#21192a;border:1px solid #a77ac9;border-radius:20px;padding:22px;display:grid;gap:14px;text-align:center;box-shadow:0 20px 70px #000b}
    #gm-online-dialog .gmp-verdict-card .gmp-avatar{width:100px;height:100px;margin:auto;overflow:hidden}
    #gm-online-dialog .gmp-verdict-card .gmp-avatar>*{max-width:100%;max-height:100%}
    #gm-online-dialog .gmp-verdict-clock{font-size:38px;font-weight:900;color:#ffbd76}
    #gm-online-dialog .gmp-verdict-buttons{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    #gm-online-dialog .gmp-verdict-buttons button{min-height:65px;font-size:18px;color:white}
    #gm-online-dialog .gmp-verdict-buttons .gmp-verdict-yes{background:#a72b43;border-color:#e87588}
    #gm-online-dialog .gmp-verdict-buttons .gmp-verdict-no{background:#205747;border-color:#73c6a8}

    #gm-online-launch{border:1px solid #66527b;border-radius:15px;padding:15px;margin:14px 0;background:#21192c;text-align:left;color:#f6edf6}
    #gm-online-launch h3{margin:0 0 6px;color:#dec3ff;font-size:17px}
    #gm-online-launch p{margin:0 0 12px;color:#beafce;font-size:13px;line-height:1.6}
    #gm-online-launch button{width:100%;background:#7950ac;border:1px solid #a27bce;color:white;border-radius:10px;padding:10px;cursor:pointer;font:inherit;font-weight:800}
    #gm-online-dialog{font-family:inherit;box-sizing:border-box;width:min(1180px,calc(100% - 20px));max-height:calc(100dvh - 20px);border:1px solid #5c476e;border-radius:20px;background:#18121f;color:#f5edf8;padding:0;overflow:auto;box-shadow:0 20px 80px #000b}
    #gm-online-dialog::backdrop{background:#07050bd9}
    #gm-online-dialog *{box-sizing:border-box}
    #gm-online-dialog .gmp-wrap{padding:20px;display:grid;gap:15px}
    #gm-online-dialog header.gmp-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
    #gm-online-dialog h2,#gm-online-dialog h3,#gm-online-dialog p{margin:0}
    #gm-online-dialog h2{font-size:23px;line-height:1.3}
    #gm-online-dialog h3{font-size:15px}
    #gm-online-dialog p,#gm-online-dialog small{color:#b6a6c2;line-height:1.5}
    #gm-online-dialog .gmp-label{color:#c7a1ed;font-size:11px;font-weight:850;letter-spacing:.06em}
    #gm-online-dialog button,#gm-online-dialog select,#gm-online-dialog input{font:inherit;border:1px solid #59446a;color:#f5edf8;background:#2b2337;border-radius:10px;padding:9px 12px;min-height:41px}
    #gm-online-dialog button{cursor:pointer;font-weight:750}
    #gm-online-dialog button:hover:not(:disabled){border-color:#c2a0ed;background:#423252}
    #gm-online-dialog button:focus-visible,#gm-online-dialog select:focus-visible,#gm-online-dialog input:focus-visible{outline:2px solid #d4afff;outline-offset:2px}
    #gm-online-dialog button:disabled{opacity:.5;cursor:default}
    #gm-online-dialog button.gmp-primary{background:#8053bc;border-color:#b78de9;color:white}
    #gm-online-dialog .gmp-close{font-size:22px;padding:5px 12px;flex:none}
    #gm-online-dialog .gmp-box{background:#21192a;border:1px solid #493650;border-radius:13px;padding:14px;display:grid;gap:10px}
    #gm-online-dialog .gmp-roles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    #gm-online-dialog .gmp-role-option{text-align:left;display:grid;gap:4px;align-content:start}
    #gm-online-dialog button[aria-pressed="true"]{border-color:#d9b8ff;background:#4d3468;box-shadow:inset 0 0 0 1px #a884df}
    #gm-online-dialog .gmp-role-option small{font-size:11px;font-weight:400}
    #gm-online-dialog .gmp-status{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:12px;border-radius:12px;background:#332544;border:1px solid #735991}
    #gm-online-dialog .gmp-status.day,#gm-online-dialog .gmp-status.vote{background:#382c24;border-color:#937646}
    #gm-online-dialog .gmp-clock{font-weight:900;color:#f5d6a5;white-space:nowrap}
    #gm-online-dialog .gmp-players{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    #gm-online-dialog .gmp-person{width:100%;min-width:0;padding:8px 4px;display:grid;justify-items:center;align-content:start;gap:3px;background:#272034;position:relative;text-align:center}
    #gm-online-dialog .gmp-person.dead{background:#1b1820;color:#b8aabc;opacity:.85}
    #gm-online-dialog .gmp-person:disabled{opacity:1}
    #gm-online-dialog .gmp-person.dead:disabled{opacity:.88}
    #gm-online-dialog .gmp-person.dead .gmp-avatar{filter:saturate(.66);opacity:.82}
    #gm-online-dialog .gmp-avatar{width:min(100%,164px);aspect-ratio:1;display:grid;place-items:center;overflow:hidden}
    #gm-online-dialog .gmp-avatar svg{width:100%;height:100%;max-width:none;max-height:none;display:block}
    #gm-online-dialog .gmp-person{padding:8px 5px 10px;min-height:0}
    #gm-online-dialog .gmp-person b{font-size:14px}
    #gm-online-dialog .gmp-person small{font-size:12px}
    #gm-online-dialog .gmp-person .gmp-person-state{color:#a8d6bd}
    #gm-online-dialog .gmp-person.dead .gmp-person-state{color:#ffa8ad}
    #gm-online-dialog .gmp-workspace{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(300px,1fr);gap:14px;align-items:start}
    #gm-online-dialog .gmp-board{min-width:0;display:grid;gap:10px}
    #gm-online-dialog .gmp-chat-panel{position:sticky;top:10px;min-width:0;display:grid;gap:10px;background:#201929;border:1px solid #544263;border-radius:14px;padding:12px}
    #gm-online-dialog .gmp-chat-panel h3{font-size:17px}
    #gm-online-dialog .gmp-chat-tabs,#gm-online-dialog .gmp-mobile-tabs{display:flex;gap:6px}
    #gm-online-dialog .gmp-chat-tabs button,#gm-online-dialog .gmp-mobile-tabs button{flex:1;min-width:0;padding:8px 5px}
    #gm-online-dialog .gmp-mobile-tabs{display:none}
    #gm-online-dialog .gmp-chat-log{height:clamp(250px,49dvh,490px);overflow-y:auto;overscroll-behavior:contain;background:#15101d;border:1px solid #3c3046;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:9px;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-chat-log .gmp-chat-system{font-size:12px;text-align:center;color:#b7a7c3;margin:2px 0;padding:4px}
    #gm-online-dialog .gmp-bubble{display:grid;gap:3px;align-self:flex-start;max-width:94%}
    #gm-online-dialog .gmp-bubble.self{align-self:flex-end;text-align:right}
    #gm-online-dialog .gmp-bubble b{font-size:11px;color:#c8b7dc}
    #gm-online-dialog .gmp-bubble p{white-space:pre-wrap;text-align:left;background:#342740;color:#f8effc;border-radius:4px 12px 12px 12px;padding:8px 10px}
    #gm-online-dialog .gmp-bubble.self p{background:#6c4898;border-radius:12px 4px 12px 12px}
    #gm-online-dialog .gmp-chat-panel[data-channel="dead"]{border-color:#88617e}
    #gm-online-dialog .gmp-chat-panel[data-channel="dead"] .gmp-bubble p{background:#433247}
    #gm-online-dialog .gmp-chat-panel[data-channel="dead"] .gmp-bubble.self p{background:#79466c}
    #gm-online-dialog .gmp-chat-hint{font-size:12px;min-height:18px}
    #gm-online-dialog .gmp-discuss textarea{flex:1;min-width:0;width:100%;resize:vertical;font:inherit;font-size:16px;line-height:1.4;padding:10px;border:1px solid #695477;border-radius:10px;color:#f6edf8;background:#15101d;min-height:48px;max-height:120px}
    #gm-online-dialog .gmp-discuss textarea:focus{outline:2px solid #c29bea;outline-offset:1px}
    #gm-online-dialog .gmp-discuss button{flex:none;min-width:60px;align-self:stretch;background:#8053bc;border-color:#b78de9}
    #gm-online-dialog .gmp-controls{display:grid;gap:6px}
    #gm-online-dialog .gmp-actionbar{display:grid;gap:7px;padding:10px 12px;background:#21192a;border:1px solid #493650;border-radius:12px}
    #gm-online-dialog .gmp-actionbar .gmp-actions{align-items:center}
    #gm-online-dialog .gmp-actionbar p{font-size:13px}
    #gm-online-dialog .gmp-person b{font-size:14px;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-person small{font-size:12px;min-height:15px}
    #gm-online-dialog .gmp-role-evil{color:#ff98a6}
    #gm-online-dialog .gmp-role-good{color:#8cdcb6}
    #gm-online-dialog .gmp-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    #gm-online-dialog .gmp-actions{display:flex;flex-wrap:wrap;gap:8px}
    #gm-online-dialog .gmp-actions .gmp-primary{flex:1;min-width:150px}
    #gm-online-dialog .gmp-log{max-height:165px;overflow-y:auto;display:grid;gap:6px;align-content:start;font-size:13px;line-height:1.55;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-log p{color:#e1d5e8}
    #gm-online-dialog .gmp-private{border-color:#6e557f}
    #gm-online-dialog .gmp-discuss{display:flex;gap:8px}
    #gm-online-dialog .gmp-discuss input{flex:1;min-width:0}
    #gm-online-dialog .gmp-dead{color:#ffafaa;font-size:13px}
    #gm-online-dialog .gmp-end{padding:18px;border-radius:12px;background:#39264b;text-align:center;border:1px solid #986ecd}
    #gm-online-dialog .gmp-end h3{font-size:23px;color:#f9e4b8}
    #gm-online-dialog .gmp-votes{font-size:12px;color:#d5c4de;line-height:1.7;overflow-wrap:anywhere}
    @media(max-width:800px){
      #gm-online-dialog{width:calc(100% - 12px);max-height:calc(100dvh - 12px);border-radius:13px}
      #gm-online-dialog .gmp-wrap{padding:12px;gap:9px}
      #gm-online-dialog .gmp-workspace{grid-template-columns:minmax(0,1fr);gap:8px}
      #gm-online-dialog .gmp-controls{position:sticky;top:0;z-index:3;background:#18121f;padding:4px 0}
      #gm-online-dialog .gmp-mobile-tabs{display:flex;background:#18121f;padding:2px 0}
      #gm-online-dialog .gmp-workspace[data-view="board"] .gmp-chat-panel{display:none}
      #gm-online-dialog .gmp-workspace[data-view="chat"] .gmp-board{display:none}
      #gm-online-dialog .gmp-chat-panel{position:static}
      #gm-online-dialog .gmp-chat-log{height:clamp(165px,42dvh,440px)}
      #gm-online-dialog .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      #gm-online-dialog .gmp-avatar{width:min(100%,150px)}
      #gm-online-dialog .gmp-person b{font-size:13px}
      #gm-online-dialog .gmp-person small{font-size:11px}
      #gm-online-dialog .gmp-box{padding:10px}
      #gm-online-dialog h2{font-size:19px}
      #gm-online-dialog .gmp-actionbar .gmp-actions button{min-height:44px}
    }
    @media(min-width:801px) and (max-width:1000px){#gm-online-dialog .gmp-players{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:340px){#gm-online-dialog .gmp-roles{grid-template-columns:1fr}}
    /* Full-window GANGMINI arena: large player cards above a permanently docked chat. */
    #gm-online-dialog[data-mode="live"]{margin:auto;width:calc(100% - 16px);max-width:none;height:calc(var(--gmp-viewport,100dvh) - 16px);max-height:none;overflow:hidden;border-radius:14px;background:#120f19}
    #gm-online-dialog .gmp-live{height:100%;min-height:0;display:flex;flex-direction:column;gap:8px;padding:12px}
    #gm-online-dialog .gmp-live .gmp-head{flex:none;padding:2px 4px}
    #gm-online-dialog .gmp-live .gmp-label{letter-spacing:.05em}
    #gm-online-dialog .gmp-live h2{font-size:20px}
    #gm-online-dialog .gmp-live .gmp-status{flex:none;padding:8px 12px;gap:8px;flex-wrap:nowrap;background:#261e36}
    #gm-online-dialog .gmp-live .gmp-status.day,#gm-online-dialog .gmp-live .gmp-status.vote{background:#392e27}
    #gm-online-dialog .gmp-live .gmp-status h3{font-size:15px}
    #gm-online-dialog .gmp-status-left{display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap}
    #gm-online-dialog .gmp-role-note{border-left:1px solid #755e86;padding-left:10px;font-size:12px;color:#d7cbdc}
    #gm-online-dialog .gmp-live .gmp-controls{flex:none;position:static;background:transparent;padding:0;gap:5px}
    #gm-online-dialog .gmp-live .gmp-actionbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px}
    #gm-online-dialog .gmp-live .gmp-actionbar p{flex:1;min-width:0}
    #gm-online-dialog .gmp-live .gmp-actions{flex:none}
    #gm-online-dialog .gmp-live .gmp-actions strong{font-size:12px}
    #gm-online-dialog .gmp-live .gmp-actions button{min-height:38px;padding:7px 12px}
    #gm-online-dialog .gmp-live .gmp-workspace{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) clamp(240px,32dvh,350px);gap:8px;min-height:0;flex:1;align-items:stretch}
    #gm-online-dialog .gmp-live .gmp-workspace[data-expanded="true"]{grid-template-rows:minmax(0,1fr) clamp(285px,45dvh,490px)}
    #gm-online-dialog .gmp-live .gmp-board{overflow:auto;overscroll-behavior:contain;background:#1c1724;border:1px solid #463650;border-radius:12px;padding:10px;min-height:0;display:block}
    #gm-online-dialog .gmp-boardhead{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 8px;padding:0 2px}
    #gm-online-dialog .gmp-boardhead h3{font-size:15px}
    #gm-online-dialog .gmp-live .gmp-players{grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
    #gm-online-dialog .gmp-live .gmp-person{position:relative;min-height:clamp(196px,24dvh,260px);padding:7px 8px;display:flex;align-items:center;justify-content:flex-start;gap:5px;text-align:left;background:linear-gradient(145deg,#30263c,#261f30);border:1px solid #665073;border-radius:12px;overflow:hidden}
    #gm-online-dialog .gmp-live .gmp-person[aria-pressed="true"]{background:#493363;border:2px solid #d6a6ff}
    #gm-online-dialog .gmp-live .gmp-person.dead{background:#231e29;border-color:#554149}
    #gm-online-dialog .gmp-live .gmp-avatar{flex:0 0 66%;width:66%;height:clamp(186px,23dvh,245px);aspect-ratio:auto;min-width:0;overflow:visible}
    #gm-online-dialog .gmp-live .gmp-avatar svg{width:100%;height:100%;max-width:none;max-height:none}
    #gm-online-dialog .gmp-live .gmp-personinfo{display:flex;flex:1;min-width:0;flex-direction:column;justify-content:center;align-items:flex-start;gap:5px;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-live .gmp-person b{font-size:clamp(13px,1.12vw,17px);line-height:1.35;text-align:left;word-break:keep-all;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-live .gmp-person small{font-size:12px;min-height:0;line-height:1.4;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-live .gmp-person .gmp-slotnum{font-size:10px;font-weight:850;color:#c9a9e1}
    #gm-online-dialog .gmp-live .gmp-person-state{font-size:11px;border-radius:6px;background:#1a2325;padding:3px 6px;white-space:nowrap}
    #gm-online-dialog .gmp-live .gmp-person.dead .gmp-person-state{background:#38212c}
    #gm-online-dialog .gmp-live .gmp-bottom{min-width:0;min-height:0;display:grid;grid-template-columns:minmax(210px,25%) minmax(0,1fr);gap:8px;align-items:stretch}
    #gm-online-dialog .gmp-live .gmp-info{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;background:#211a2a;border:1px solid #544263;border-radius:12px;padding:11px}
    #gm-online-dialog .gmp-live .gmp-info h3{font-size:14px;color:#dec6ef}
    #gm-online-dialog .gmp-live .gmp-info p{font-size:12px}
    #gm-online-dialog .gmp-info-top{display:flex;gap:8px;align-items:center;border-bottom:1px solid #42334c;padding-bottom:8px}
    #gm-online-dialog .gmp-info-top .gmp-avatar{flex:0 0 76px;width:76px;height:90px}
    #gm-online-dialog .gmp-info-copy{min-width:0;display:grid;gap:3px;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-info-copy strong{font-size:15px;color:#f6eaf9}
    #gm-online-dialog .gmp-live .gmp-info .gmp-box{padding:8px;border-radius:8px;gap:4px}
    #gm-online-dialog .gmp-live .gmp-info details summary{cursor:pointer;color:#dec6ef;font-size:12px;font-weight:750;padding:5px}
    #gm-online-dialog .gmp-live .gmp-info .gmp-log{max-height:140px}
    #gm-online-dialog .gmp-live .gmp-chat-panel{position:static;display:flex;flex-direction:column;gap:6px;padding:9px 11px;border-radius:12px;min-height:0;height:100%}
    #gm-online-dialog .gmp-chat-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex:none}
    #gm-online-dialog .gmp-chat-head h3{font-size:15px;white-space:nowrap}
    #gm-online-dialog .gmp-chat-head .gmp-chat-tools{display:flex;gap:6px;align-items:center}
    #gm-online-dialog .gmp-chat-head .gmp-expand{font-size:12px;min-height:32px;padding:4px 8px}
    #gm-online-dialog .gmp-live .gmp-chat-tabs{flex:0 0 auto}
    #gm-online-dialog .gmp-live .gmp-chat-tabs button{min-height:32px;padding:4px 12px;font-size:12px}
    #gm-online-dialog .gmp-live .gmp-chat-hint{font-size:11px;min-height:0}
    #gm-online-dialog .gmp-live .gmp-chat-log{flex:1;height:auto;min-height:0;gap:5px;padding:7px 10px}
    #gm-online-dialog .gmp-live .gmp-bubble{gap:2px;max-width:92%}
    #gm-online-dialog .gmp-live .gmp-bubble p{padding:5px 9px}
    #gm-online-dialog .gmp-live .gmp-chat-system{margin:0;padding:2px;font-size:12px;text-align:left}
    #gm-online-dialog .gmp-live .gmp-discuss{flex:none}
    #gm-online-dialog .gmp-live .gmp-discuss textarea{min-height:42px;height:44px;max-height:80px;resize:vertical;padding:8px}
    #gm-online-dialog .gmp-live .gmp-discuss button{min-width:72px}
    #gm-online-dialog .gmp-live .gmp-chat-keyhint{font-size:10px;line-height:1}
    #gm-online-dialog .gmp-live .gmp-toolrow{flex:none;display:flex;gap:6px;align-items:center;justify-content:flex-end}
    #gm-online-dialog .gmp-live .gmp-toolrow button{min-height:32px;font-size:12px;padding:5px 10px}
    #gm-online-dialog .gmp-live .gmp-end{flex:none;padding:8px;display:flex;align-items:center;justify-content:center;gap:12px}
    #gm-online-dialog .gmp-live .gmp-end h3{font-size:18px}
    @media(min-width:801px) and (max-width:1150px){
      #gm-online-dialog .gmp-live .gmp-players{grid-template-columns:repeat(3,minmax(0,1fr))}
    }
    @media(max-width:800px){
      #gm-online-dialog[data-mode="live"]{width:100%;height:var(--gmp-viewport,100dvh);max-height:none;margin:0;border:0;border-radius:0}
      #gm-online-dialog .gmp-live{padding:8px;gap:6px}
      #gm-online-dialog .gmp-live h2{font-size:17px}
      #gm-online-dialog .gmp-live .gmp-status{padding:6px 8px}
      #gm-online-dialog .gmp-live .gmp-status h3{font-size:13px}
      #gm-online-dialog .gmp-live .gmp-role-note{font-size:11px}
      #gm-online-dialog .gmp-live .gmp-actionbar{padding:6px;align-items:stretch;flex-direction:column;gap:4px}
      #gm-online-dialog .gmp-live .gmp-actionbar p{font-size:11px}
      #gm-online-dialog .gmp-live .gmp-actions button{min-height:38px;min-width:0}
      #gm-online-dialog .gmp-live .gmp-mobile-tabs{display:flex;padding:0}
      #gm-online-dialog .gmp-live .gmp-mobile-tabs button{min-height:38px;font-size:13px}
      #gm-online-dialog .gmp-live .gmp-workspace{display:flex;flex-direction:column;gap:0}
      #gm-online-dialog .gmp-live .gmp-board{flex:1;min-height:0;padding:8px}
      #gm-online-dialog .gmp-live .gmp-bottom{flex:1;min-height:0;display:flex;flex-direction:column}
      #gm-online-dialog .gmp-live .gmp-workspace[data-view="board"] .gmp-bottom{display:none}
      #gm-online-dialog .gmp-live .gmp-workspace[data-view="chat"] .gmp-board,
      #gm-online-dialog .gmp-live .gmp-workspace[data-view="info"] .gmp-board{display:none}
      #gm-online-dialog .gmp-live .gmp-workspace[data-view="chat"] .gmp-info,
      #gm-online-dialog .gmp-live .gmp-workspace[data-view="info"] .gmp-chat-panel{display:none}
      #gm-online-dialog .gmp-live .gmp-workspace[data-view="info"] .gmp-info{flex:1}
      #gm-online-dialog .gmp-live .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      #gm-online-dialog .gmp-live .gmp-person{flex-direction:column;justify-content:center;min-height:0;padding:6px;gap:3px;text-align:center}
      #gm-online-dialog .gmp-live .gmp-avatar{flex:none;width:100%;height:auto;aspect-ratio:1;max-width:210px}
      #gm-online-dialog .gmp-live .gmp-personinfo{align-items:center;gap:3px;width:100%}
      #gm-online-dialog .gmp-live .gmp-person b{font-size:13px;text-align:center}
      #gm-online-dialog .gmp-live .gmp-person small{font-size:11px}
      #gm-online-dialog .gmp-live .gmp-person .gmp-slotnum{position:absolute;left:8px;top:6px}
      #gm-online-dialog .gmp-live .gmp-info-top .gmp-avatar{flex:0 0 92px;width:92px;height:100px}
      #gm-online-dialog .gmp-live .gmp-chat-panel{flex:1;min-height:0;padding:8px}
      #gm-online-dialog .gmp-chat-head .gmp-expand{display:none}
      #gm-online-dialog .gmp-live .gmp-chat-log{font-size:14px}
      #gm-online-dialog .gmp-live .gmp-discuss textarea{font-size:16px;min-height:46px}
      #gm-online-dialog .gmp-live .gmp-toolrow{justify-content:space-between}
      #gm-online-dialog .gmp-live .gmp-toolrow button{font-size:11px;padding:5px 7px;min-height:34px}
    }
    #gm-online-dialog[data-compact="true"] .gmp-live .gmp-role-note,
    #gm-online-dialog[data-compact="true"] .gmp-live .gmp-actionbar p,
    #gm-online-dialog[data-compact="true"] .gmp-live .gmp-chat-keyhint,
    #gm-online-dialog[data-compact="true"] .gmp-live .gmp-toolrow{display:none}
    #gm-online-dialog[data-compact="true"] .gmp-live{gap:4px;padding:5px}
    /* Expand the existing multiplayer waiting room as well; no game/chat logic changes. */
    #modal:has(.mafia-waiting-room) .modal{width:min(1480px,calc(100vw - 20px))!important;max-width:none!important;max-height:calc(100dvh - 20px)!important;overflow-y:auto!important}
    #modal .mafia-waiting-room .mafia-player-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:12px!important}
    #modal .mafia-waiting-room .mafia-player-slot{min-height:230px!important;padding:14px!important;min-width:0;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:6px}
    #modal .mafia-waiting-room .mafia-player-avatar{width:min(100%,190px)!important;height:190px!important;max-width:none!important;overflow:visible!important}
    #modal .mafia-waiting-room .mafia-player-avatar .pixel-character{display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important}
    @media(max-width:800px){#modal .mafia-waiting-room .mafia-player-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}#modal .mafia-waiting-room .mafia-player-slot{min-height:178px!important;padding:8px!important}#modal .mafia-waiting-room .mafia-player-avatar{width:min(100%,150px)!important;height:150px!important}}
    /* v5: chat and game notice readability, independent of the site's pixel font */
    #gm-online-dialog .gmp-chat-panel,#gm-online-dialog .gmp-info,#gm-online-dialog .gmp-actionbar{font-family:system-ui,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif}
    #gm-online-dialog .gmp-live .gmp-chat-panel{gap:8px;padding:10px 12px;background:#211a2a}
    #gm-online-dialog .gmp-live .gmp-chat-head h3{font:750 17px/1.4 system-ui,"Noto Sans KR",sans-serif;color:#ffffff}
    #gm-online-dialog .gmp-live .gmp-chat-hint{color:#e6d8ef;font-size:13px;line-height:1.45}
    #gm-online-dialog .gmp-live .gmp-chat-log{background:#15101c;color:#fff;gap:10px;padding:10px;font-family:system-ui,"Noto Sans KR","Malgun Gothic",sans-serif;font-size:16px;line-height:1.55;scrollbar-color:#79678b #211a2a}
    #gm-online-dialog .gmp-live .gmp-chat-event{flex:none;display:grid;gap:5px;align-self:stretch;min-width:0;padding:9px 12px;border:1px solid #4d405e;border-left:4px solid #bca5e2;background:#2b2337;border-radius:8px;text-align:left;color:#fff}
    #gm-online-dialog .gmp-live .gmp-event-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;line-height:1.3}
    #gm-online-dialog .gmp-live .gmp-event-meta b{font-size:13px;font-weight:850;color:#ede0ff}
    #gm-online-dialog .gmp-live .gmp-event-meta span{color:#ded2e8;font-size:12px;font-weight:650}
    #gm-online-dialog .gmp-live .gmp-chat-event p{margin:0;color:#fff;font-size:16px;font-weight:750;line-height:1.5;overflow-wrap:anywhere}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-night{background:#28304b;border-color:#617ab8;border-left-color:#8aafff}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-night .gmp-event-meta b{color:#c6d8ff}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-day{background:#423521;border-color:#9c7b42;border-left-color:#ffce7b}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-day .gmp-event-meta b{color:#ffe3ac}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-death{background:#44232f;border-color:#a45b70;border-left-color:#ff8ca3}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-death .gmp-event-meta b{color:#ffc0ca}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-report{background:#443526;border-color:#a18247;border-left-color:#ffd47e}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-report .gmp-event-meta b{color:#ffe2a2}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-guard{background:#203c35;border-color:#568f7e;border-left-color:#8fe4b9}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-guard .gmp-event-meta b{color:#b8f5ce}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-vote,#gm-online-dialog .gmp-live .gmp-chat-event.event-result{background:#38284e;border-color:#9472c8;border-left-color:#d0a7ff}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-vote .gmp-event-meta b,#gm-online-dialog .gmp-live .gmp-chat-event.event-result .gmp-event-meta b{color:#e8ceff}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-ghost{background:#3a283c;border-color:#93668d;border-left-color:#e2a1d5}
    #gm-online-dialog .gmp-live .gmp-bubble{flex:none;gap:4px;max-width:94%}
    #gm-online-dialog .gmp-live .gmp-bubble b{font-size:14px;font-weight:750;color:#f4eafd;line-height:1.35}
    #gm-online-dialog .gmp-live .gmp-bubble p{font-size:16px;font-weight:500;color:#fff;line-height:1.55;padding:8px 12px;background:#3b2e49}
    #gm-online-dialog .gmp-live .gmp-bubble.self p{background:#674092;color:#fff}
    #gm-online-dialog .gmp-live .gmp-chat-panel[data-channel="dead"] .gmp-bubble p{background:#47354a;color:#fff}
    #gm-online-dialog .gmp-live .gmp-chat-panel[data-channel="dead"] .gmp-bubble.self p{background:#724369;color:#fff}
    #gm-online-dialog .gmp-live .gmp-chat-empty{color:#eee3f5;font-size:15px;padding:12px;text-align:center}
    #gm-online-dialog .gmp-live .gmp-chat-tabs button,#gm-online-dialog .gmp-live .gmp-chat-head .gmp-expand{color:#fff;font-size:13px;font-weight:750}
    #gm-online-dialog .gmp-live .gmp-discuss textarea{font-family:inherit;font-size:16px;line-height:1.5;color:#fff;background:#15101c}
    #gm-online-dialog .gmp-live .gmp-discuss textarea::placeholder{color:#bdaec9;opacity:1}
    #gm-online-dialog .gmp-live .gmp-discuss button{font-family:inherit;font-size:15px;font-weight:800;color:#fff;background:#7549a5}
    #gm-online-dialog .gmp-live .gmp-chat-keyhint{font-size:12px;color:#d7c8e7}
    #gm-online-dialog .gmp-live .gmp-info .gmp-log p,#gm-online-dialog .gmp-live .gmp-info .gmp-votes,#gm-online-dialog .gmp-live .gmp-info p{color:#f1e6fa;font-size:14px;line-height:1.55}
    #gm-online-dialog .gmp-live .gmp-info .gmp-log small{color:#e1cfed;font-size:12px}
    #gm-online-dialog .gmp-live .gmp-actionbar p{color:#f2e7fb;font-size:14px;line-height:1.5}
    @media(max-width:800px){
      #gm-online-dialog .gmp-live .gmp-chat-panel{padding:8px;gap:7px}
      #gm-online-dialog .gmp-live .gmp-chat-log{gap:9px;padding:8px}
      #gm-online-dialog .gmp-live .gmp-chat-event{padding:8px 10px}
      #gm-online-dialog .gmp-live .gmp-actionbar p{font-size:12px}
    }

    /* Fit the board independent of chat height. */
    #gm-online-dialog .gmp-live .gmp-workspace{min-width:0;min-height:0;overflow:hidden}
    #gm-online-dialog .gmp-live .gmp-board{display:grid;grid-template-rows:auto minmax(0,1fr);gap:5px;padding:7px;min-width:0;min-height:0;overflow:hidden;overscroll-behavior:none}
    #gm-online-dialog .gmp-live .gmp-boardhead{margin:0;min-height:0;padding:0 3px}
    #gm-online-dialog .gmp-live .gmp-boardhead h3{font-size:14px;line-height:1.25}
    #gm-online-dialog .gmp-live .gmp-boardhead small{font-size:12px;color:#e4d7f0}
    #gm-online-dialog .gmp-live .gmp-players{width:100%;height:100%;min-width:0;min-height:0;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:7px;align-items:stretch;align-content:stretch}
    #gm-online-dialog .gmp-live .gmp-person{display:flex;min-height:0!important;height:100%;max-height:100%;min-width:0;padding:4px 6px;align-items:center;justify-content:flex-start;flex-direction:row;gap:5px;text-align:left;overflow:hidden}
    #gm-online-dialog .gmp-live .gmp-person .gmp-avatar{flex:0 0 58%;width:58%;height:100%;max-width:none;max-height:100%;min-width:0;min-height:0;aspect-ratio:auto;overflow:hidden;display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1fr);place-items:center}
    #gm-online-dialog .gmp-live .gmp-person .gmp-avatar svg,#gm-online-dialog .gmp-live .gmp-person .gmp-avatar>.pixel-character,#gm-online-dialog .gmp-live .gmp-person .gmp-avatar>.gangmini-sprite{display:block;width:100%!important;height:100%!important;min-width:0;min-height:0;max-width:100%!important;max-height:100%!important;object-fit:contain;aspect-ratio:auto;image-rendering:pixelated}
    #gm-online-dialog .gmp-live .gmp-personinfo{align-items:flex-start;width:auto;min-width:0;min-height:0;gap:3px}
    #gm-online-dialog .gmp-live .gmp-person b{font-size:clamp(13px,1.13vw,18px);line-height:1.25;text-align:left}
    #gm-online-dialog .gmp-live .gmp-person small{font-size:12px;min-height:0;line-height:1.2}
    #gm-online-dialog .gmp-live .gmp-person .gmp-slotnum{position:static;font-size:10px;line-height:1.1}
    /* Important notices remain visibly distinct from player speech (also style legacy notices). */
    #gm-online-dialog .gmp-live .gmp-chat-event p,#gm-online-dialog .gmp-live .gmp-chat-log .gmp-chat-system{font-family:system-ui,"Noto Sans KR","Malgun Gothic",sans-serif!important;color:#fff!important;font-size:17px!important;font-weight:700!important;line-height:1.5!important;text-align:left!important}
    #gm-online-dialog .gmp-live .gmp-chat-log .gmp-chat-system{flex:none;display:block;padding:8px 12px;background:#423521;border-left:4px solid #ffce7b;border-radius:7px}
    #gm-online-dialog .gmp-live .gmp-event-meta b{color:#fff;font-size:14px;font-weight:800}
    #gm-online-dialog .gmp-live .gmp-event-meta span{font-size:13px;color:#f4eafa}
    #gm-online-dialog .gmp-live .gmp-chat-log{min-height:0;overflow-y:auto;overflow-x:hidden}
    #gm-online-dialog .gmp-live .gmp-discuss textarea{resize:none}
    @media(max-width:800px){
      #gm-online-dialog .gmp-live .gmp-board{padding:5px;gap:4px}
      #gm-online-dialog .gmp-live .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:5px}
      #gm-online-dialog .gmp-live .gmp-person{padding:3px 4px;gap:3px}
      #gm-online-dialog .gmp-live .gmp-person .gmp-avatar{flex-basis:50%;width:50%;height:100%}
      #gm-online-dialog .gmp-live .gmp-personinfo{gap:2px}
      #gm-online-dialog .gmp-live .gmp-person b{font-size:13px}
      #gm-online-dialog .gmp-live .gmp-person small{font-size:10px}
      #gm-online-dialog .gmp-live .gmp-person-state{padding:2px 4px}
      #gm-online-dialog .gmp-live .gmp-chat-event p{font-size:16px!important}
    }

    /* Two equal-height panels; two columns on the left. */
    #gm-online-dialog .gmp-live .gmp-private-preview{display:flex;align-items:baseline;gap:8px;flex:none;padding:6px 10px;border:1px solid #66517c;border-radius:8px;background:#292136;color:#fff;font:500 14px/1.45 system-ui,"Noto Sans KR","Malgun Gothic",sans-serif}
    #gm-online-dialog .gmp-live .gmp-private-preview strong{flex:none;color:#e4cbff;font-size:13px}
    #gm-online-dialog .gmp-live .gmp-private-preview span{min-width:0;overflow-wrap:anywhere}
    @media(min-width:801px){
      #gm-online-dialog .gmp-live .gmp-workspace,
      #gm-online-dialog .gmp-live .gmp-workspace[data-info-open="true"]{display:grid;grid-template-columns:minmax(0,38fr) minmax(0,62fr);grid-template-rows:minmax(0,1fr);gap:12px;align-items:stretch;min-height:0;min-width:0}
      #gm-online-dialog .gmp-live .gmp-board{height:100%;min-height:0;gap:8px;padding:10px;border-radius:12px}
      #gm-online-dialog .gmp-live .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:8px;min-height:0;height:100%}
      #gm-online-dialog .gmp-live .gmp-person{padding:5px 8px;gap:8px;min-height:0}
      #gm-online-dialog .gmp-live .gmp-person .gmp-avatar{flex:0 0 55%;width:55%;height:100%;min-height:0}
      #gm-online-dialog .gmp-live .gmp-person b{font-size:clamp(13px,1.08vw,17px)}
      #gm-online-dialog .gmp-live .gmp-bottom{height:100%;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:8px}
      #gm-online-dialog .gmp-live .gmp-info{display:none}
      #gm-online-dialog .gmp-live .gmp-workspace[data-info-open="true"] .gmp-bottom{grid-template-rows:minmax(0,30%) minmax(0,1fr)}
      #gm-online-dialog .gmp-live .gmp-workspace[data-info-open="true"] .gmp-info{display:flex}
      #gm-online-dialog .gmp-live .gmp-chat-panel{height:100%;min-height:0;min-width:0;padding:12px;gap:9px;overflow:hidden}
      #gm-online-dialog .gmp-live .gmp-chat-log{flex:1;min-height:0;overflow:auto}
      #gm-online-dialog .gmp-live .gmp-discuss textarea{min-height:48px;height:48px}
      #gm-online-dialog .gmp-live .gmp-chat-keyhint{flex:none}
    }
    @media(min-width:801px) and (max-width:1150px){
      #gm-online-dialog .gmp-live .gmp-board{padding:6px;gap:5px}
      #gm-online-dialog .gmp-live .gmp-players{gap:6px}
      #gm-online-dialog .gmp-live .gmp-person{padding:3px 4px;gap:3px}
      #gm-online-dialog .gmp-live .gmp-person .gmp-avatar{flex-basis:48%;width:48%}
      #gm-online-dialog .gmp-live .gmp-person b{font-size:13px}
      #gm-online-dialog .gmp-live .gmp-person small{font-size:10px}
      #gm-online-dialog .gmp-live .gmp-personinfo{gap:2px}
    }
    @media(min-width:801px) and (max-height:700px){
      #gm-online-dialog .gmp-live{padding:7px;gap:5px}
      #gm-online-dialog .gmp-live .gmp-board{padding:6px;gap:5px}
      #gm-online-dialog .gmp-live .gmp-players{gap:5px}
      #gm-online-dialog .gmp-live .gmp-person{padding:3px 5px;gap:4px}
      #gm-online-dialog .gmp-live .gmp-personinfo{gap:2px}
      #gm-online-dialog .gmp-live .gmp-person .gmp-slotnum{font-size:9px}
      #gm-online-dialog .gmp-live .gmp-person small{font-size:10px}
      #gm-online-dialog .gmp-live .gmp-chat-panel{padding:8px;gap:6px}
    }
    @media(max-width:800px){
      #gm-online-dialog .gmp-live .gmp-private-preview{font-size:13px;display:block}
      #gm-online-dialog .gmp-live .gmp-private-preview strong{margin-right:6px}
    }
    #gm-online-dialog[data-compact="true"] .gmp-live .gmp-private-preview{display:none}

    #gm-online-dialog .gmp-live .gmp-status.defense,#gm-online-dialog .gmp-live .gmp-status.verdict{background:#453126;border-color:#d6a05f}
    #gm-online-dialog .gmp-live .gmp-person.nominee,#gm-online-dialog .gmp-live .gmp-person.nominee:disabled{border:2px solid #ffbd76;background:#473142;opacity:1}
    #gm-online-dialog .gmp-live .gmp-person.nominee .gmp-person-state{color:#ffe1ae;background:#60391e;font-weight:800}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-defense{background:#493225;border-color:#ac784e;border-left-color:#ffbd76}
    #gm-online-dialog .gmp-live .gmp-chat-event.event-verdict{background:#38284e;border-color:#9472c8;border-left-color:#d0a7ff}
    #gm-online-dialog .gmp-live button.gmp-verdict-yes{background:#7d263b;border-color:#c66c83;color:#fff}
    #gm-online-dialog .gmp-live button.gmp-verdict-no{background:#235646;border-color:#669d89;color:#fff}
    #gm-online-dialog .gmp-live button.gmp-verdict-yes[aria-pressed="true"],#gm-online-dialog .gmp-live button.gmp-verdict-no[aria-pressed="true"]{outline:2px solid #fff;outline-offset:-3px}

    /* V5.4: variable seat count; allow board-only scrolling when space is limited. */
    #gm-online-dialog .gmp-live .gmp-board .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(var(--gm-player-rows,4),minmax(74px,1fr));overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;align-content:stretch;scrollbar-width:thin}
    #gm-online-dialog .gmp-live .gmp-board.gm-has-team-picks{grid-template-rows:auto auto minmax(0,1fr)}
    #gm-online-dialog .gm-team-picks{padding:5px 7px;font-size:12px;line-height:1.4;max-height:75px;overflow:auto;overflow-wrap:anywhere}
    @media(min-width:801px){#gm-online-dialog .gmp-live .gmp-board .gmp-players{grid-template-rows:repeat(var(--gm-player-rows,4),minmax(86px,1fr))}}
  `;  const D=document,root=window;

  // Local procedural audio: no downloads or external audio assets.
  const audio=(()=>{
    let ctx,bgm,fx,mode='',step=0,timer,lastTick='',enabled=true;
    const defaults={bgm:40,sfx:70,chat:true};let settings={...defaults};
    try{settings={...defaults,...JSON.parse(localStorage.getItem('gmAudioSettings')||'{}')};}catch{}
    function levels(){if(ctx){bgm.gain.value=enabled?settings.bgm/100*.22:0;fx.gain.value=enabled?settings.sfx/100*.35:0;}}
    function unlock(){try{if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();bgm=ctx.createGain();fx=ctx.createGain();bgm.connect(ctx.destination);fx.connect(ctx.destination);levels();timer=setInterval(beat,300);}if(ctx.state==='suspended')ctx.resume().catch(()=>{});}catch{}}
    function tone(hz,dur=.18,vol=.12,type='sine',delay=0,bus=fx){if(!ctx||ctx.state!=='running'||!enabled)return;const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.03);}
    function play(kind){const notes={click:[440,660],ready:[523,659,784],intro:[110,165,220],day:[330,440,660],night:[196,130,98],vote:[220,220,294],defense:[165,147],verdict:[110,110,165],tick:[880],death:[82,55],win:[392,523,659,784],lose:[330,262,196],chat:[660],join:[523,784],quizStart:[440,554,659],quizCorrect:[659,880,1175],quizPenalty:[185,139],quizWin:[523,659,784,1047],quizLose:[392,330],quizMatch:[784,988]};(notes[kind]||notes.click).forEach((n,i)=>tone(n,kind==='tick'?.09:.32,.19,'triangle',i*.12));}
    function beat(){if(!ctx||D.hidden)return;const i=step++;if(mode==='lobby'){const a=[262,330,392,523,392,330,294,392];if(i%2===0)tone(a[Math.floor(i/2)%a.length],.55,.16,'triangle',0,bgm);if(i%8===0)tone(131,.9,.15,'sine',0,bgm);}else if(['night','day','vote','defense','verdict','intro'].includes(mode)){const fast=mode==='verdict'||mode==='vote';if(i%(fast?2:4)===0){tone(mode==='day'?110:55,.48,.22,'sine',0,bgm);tone(mode==='day'?110:55,.23,.13,'sine',.17,bgm);}if(i%8===0)tone(mode==='day'?165:82.4,1.8,.09,'triangle',0,bgm);}}
    function phase(m){if(mode===m)return;mode=m;step=0;lastTick='';if(m!=='lobby'&&m!=='ended')play(m);}
    function tick(rev,n){const k=rev+':'+n;if(n>0&&n<=5&&k!==lastTick){lastTick=k;play('tick');}}
    D.addEventListener('pointerdown',unlock,{capture:true});D.addEventListener('keydown',unlock,{capture:true});
    D.addEventListener('click',e=>{if(e.target.closest('#soundBtn')){enabled=!enabled;levels();}else if(e.target.closest('button:not(:disabled)'))play('click');});
    D.addEventListener('visibilitychange',()=>{if(D.hidden&&ctx)ctx.suspend().catch(()=>{});else if(ctx)ctx.resume().catch(()=>{});});
    function panel(){if(D.getElementById('gm-audio-settings'))return;const b=D.createElement('button');b.id='gm-audio-settings';b.type='button';b.textContent='사운드 설정';b.style.cssText='position:fixed;bottom:12px;right:12px;z-index:1000';D.body.append(b);b.onclick=()=>{unlock();const d=D.createElement('dialog');d.style.cssText='background:#211824;color:#fff;border:1px solid #67546c;border-radius:16px;padding:24px;min-width:260px';d.innerHTML='<h3>사운드 설정</h3><p>배경음악 <input type="range" min="0" max="100" data-key="bgm"></p><p>효과음 <input type="range" min="0" max="100" data-key="sfx"></p><p><label><input type="checkbox" data-key="chat"> 채팅 알림음</label></p><button type="button" class="gm-audio-confirm">확인</button>';D.body.append(d);for(const el of d.querySelectorAll('input')){const k=el.dataset.key;if(k==='chat')el.checked=settings[k];else el.value=settings[k];el.oninput=()=>{settings[k]=k==='chat'?el.checked:Number(el.value);levels();try{localStorage.setItem('gmAudioSettings',JSON.stringify(settings));}catch{}};}d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();};}
    return {phase,tick,play,panel,chat:()=>{if(settings.chat)play('chat');}};
  })();
  root.GangminiQuizSound={play:kind=>audio.play(kind)};
  const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const phaseNames={night:"밤 · 능력 사용",day:"낮 · 토론",extend:"낮 시간 연장 투표",vote:"낮 · 투표",defense:"최후의 반론",verdict:"찬반 투표",ended:"게임 종료"};
  const eventLabels={night:"밤",day:"낮",death:"탈락",report:"기자 보도",guard:"방어",vote:"투표",defense:"최후의 반론",verdict:"찬반 투표",result:"게임 결과",notice:"알림"};
  let db,uid,dialog,active=null,offset=0,connected=false,interval=null;
  let waitId=null,waitUnsub=null,waitRoom=null,starting=false,scheduled=false;
  const now=()=>Date.now()+offset;
  const code=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
  const path=id=>"mafiaMatches/"+id;
  const chatPath=(id,ch)=>"mafiaMatchChat/"+id+"/"+ch;
  const savedKey=()=> "guildMafiaOnlineRoom:"+uid;
  const saved=()=>{try{return code(localStorage.getItem(savedKey()));}catch{return "";}};
  const remember=id=>{try{localStorage.setItem(savedKey(),id);}catch{}};
  const forget=id=>{try{if(saved()===id)localStorage.removeItem(savedKey());}catch{}};
  let startupRestored=false;
  const safeAvatar=a=>{try{return root.GangminiCharacter?.render(a||{})||"👤";}catch{return "👤";}};
  // Public progression is separate from the private coin wallet.
  const XP_REWARD={win:120,draw:90,loss:60};
  const rankModes={rp:"포인트",xp:"레벨",wins:"승리",rate:"승률"};
  const RANK_PAGE_SIZE=10;
  let rankStats=null,rankProfiles={},rankError="",rankMode="rp",rankPage=0,rankRev=0,rankPanel=null;
  const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  function levelInfo(value){
    const xp=count(value);
    const level=Math.max(1,Math.floor((1+Math.sqrt(1+xp/12.5))/2));
    const floor=50*(level-1)*level, need=100*level;
    const current=Math.max(0,xp-floor);
    return {level,xp,current,need,remaining:Math.max(0,need-current),percent:Math.min(100,Math.max(0,100*current/need))};
  }
  const guildGames={all:"통합",mafia:"마피아",quiz:"스피드퀴즈",liar:"이미지 라이어"};
  let gameFilter="all",extraStats={quiz:{},liar:{}},scoreWarning="",scoreSerial=0;
  async function refreshScores(){
    if(D.hidden)return;
    const serial=++scoreSerial;
    try{
      const res=await fetch("https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/scores",{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(12000)});
      if(!res.ok)throw Error();
      const data=await res.json(),next={quiz:Object.create(null),liar:Object.create(null)};
      if(serial!==scoreSerial)return;
      for(const row of data)if(row.game==="quiz"||row.game==="liar")next[row.game][row.uid]=row;
      extraStats=next;scoreWarning="";
    }catch{if(serial!==scoreSerial)return;scoreWarning=" · 추가 전적 연결 지연"}
    rankRev++;schedule();
  }
  function progressOf(key,game="mafia"){
    const s=rankStats?.[key]||{},include=game==="all"||game==="mafia";
    let wins=include?count(s.wins):0,losses=include?count(s.losses):0,draws=include?count(s.draws):0,xp=include?count(s.xp):0;
    for(const kind of ["quiz","liar"]){
      if(game!=="all"&&game!==kind)continue;
      const row=extraStats[kind][key];
      if(!row)continue;
      wins+=count(row.wins);losses+=count(row.losses);
      xp+=120*count(row.wins)+60*count(row.losses);
    }
    const games=wins+losses+draws;
    return {...levelInfo(xp),rp:wins*30+losses*5+draws*15,wins,losses,draws,games,rate:games?wins/games*100:0};
  }
  const formatNum=n=>count(n).toLocaleString("ko-KR");
  const rateText=p=>p.games?p.rate.toFixed(1)+"%":"—";
  root.miniStats=key=>progressOf(key,"all");
  const levelText=key=>rankStats===null?"":"Lv. "+progressOf(key).level;
  function rankedPlayers(mode=rankMode){
    const rows=Object.keys({...rankStats,...extraStats.quiz,...extraStats.liar}).map(key=>({key,...progressOf(key,gameFilter)})).filter(p=>p.games>=(mode==="rate"?5:1));
    // Stable ordering: primary metric, XP, wins, then UID (not changeable nickname).
    rows.sort((a,b)=>(mode==="rp"?b.rp-a.rp:mode==="wins"?b.wins-a.wins:mode==="rate"?b.rate-a.rate:b.xp-a.xp)||b.xp-a.xp||b.wins-a.wins||a.key.localeCompare(b.key));
    return rows;
  }
  function progressResult(pub,key){
    const p=pub?.players?.[key];
    if(pub?.phase!=="ended"||!p||!ROLES[p.role]||!["mafia","citizen","draw"].includes(pub.winner))throw Error("완료된 게임 결과를 확인하지 못했어.");
    const outcome=pub.winner==="draw"?"draw":ROLES[p.role].team===pub.winner?"win":"loss";
    return {outcome,xp:XP_REWARD[outcome]};
  }
  function nextProgress(state,pub,roomId,key){
    const result=progressResult(pub,key);
    const previous=state||{};
    if(count(previous.lastMatchAt)>=pub.createdAt)return;
    return {
      xp:count(previous.xp)+result.xp,
      wins:count(previous.wins)+(result.outcome==="win"?1:0),
      losses:count(previous.losses)+(result.outcome==="loss"?1:0),
      draws:count(previous.draws)+(result.outcome==="draw"?1:0),
      lastMatchAt:pub.createdAt,lastRoom:roomId
    };
  }
  // A participant or the original host may submit this exact completed-game result.
  // Simultaneous submissions are idempotent at the UID transaction.
  async function creditProgress(key,pub,roomId){
    const earned=progressResult(pub,key);
    const loc=ref(db,"mafiaStats/"+key);
    await get(loc);
    const tx=await runTransaction(loc,state=>nextProgress(state,pub,roomId,key),{applyLocally:false});
    const value=tx.snapshot.val();
    if(count(value?.lastMatchAt)>pub.createdAt)return {older:true};
    if(!value||value.lastMatchAt!==pub.createdAt||value.lastRoom!==roomId)throw Error("경험치 저장을 확인하지 못했어.");
    const after=levelInfo(value.xp),before=levelInfo(Math.max(0,value.xp-earned.xp));
    return {xp:earned.xp,after,before,older:false};
  }
  function installProgressStyle(){
    if(D.getElementById("gm-progress-style"))return;
    const s=D.createElement("style");s.id="gm-progress-style";s.textContent=`
      #gm-level-profile{min-width:0;width:min(240px,100%);margin-top:8px;color:#e6d7ef;font-size:11px}
      #gm-level-profile .gm-lv-line{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;flex-wrap:wrap}
      #gm-level-profile .gm-lv-label,.gm-level-mini{font-weight:900;letter-spacing:.03em;color:#dfc0ff;background:#4b325e;border:1px solid #795293;border-radius:6px;padding:2px 7px;white-space:nowrap;line-height:1.45}
      #gm-level-profile .gm-lv-label{font-size:13px}
      #gm-level-profile .gm-xp-track{height:7px;border-radius:8px;background:#37283e;overflow:hidden}
      #gm-level-profile .gm-xp-fill{height:100%;background:linear-gradient(90deg,#8a59d0,#dfb4ff);border-radius:8px;transition:width .3s}
      #gm-level-profile .gm-lv-foot{margin-top:5px;color:#b8a8bf;line-height:1.5;overflow-wrap:anywhere}
      .gm-level-mini{display:inline-block;font-size:10px;margin:3px 0;vertical-align:middle}
      #gm-guild-ranking{box-sizing:border-box;margin:24px 0;padding:22px;color:#f6edf5;background:#1b1422;border:1px solid #523950;border-radius:20px;box-shadow:0 14px 40px #09060b35;min-width:0}
      #gm-guild-ranking *{box-sizing:border-box}
      #gm-guild-ranking .gm-rank-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
      #gm-guild-ranking h2{font-size:25px;color:#f8ecfa;margin:0;line-height:1.25;font-weight:850}
      #gm-guild-ranking .gm-rank-sub{font-size:12px;color:#bdacbc;margin:5px 0 0}
      #gm-guild-ranking .gm-rank-tabs{display:flex;gap:6px;flex-wrap:wrap}
      #gm-guild-ranking button{font:inherit;font-size:13px;cursor:pointer;border:1px solid #563c60;border-radius:9px;color:#f8effa!important;background:#32243c;padding:8px 13px;min-height:34px;font-weight:700}
      #gm-guild-ranking button[aria-pressed="true"]{background:#754ca8;border-color:#b58bea}
      #gm-guild-ranking button:disabled{opacity:.4;cursor:default}
      #gm-guild-ranking .gm-rank-me{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:#30213c;border:1px solid #624873;border-radius:12px;padding:12px;margin-bottom:12px}
      #gm-guild-ranking .gm-rank-me b{font-size:17px;color:#e7c5ff}
      #gm-guild-ranking .gm-rank-me-stats{font-size:12px;color:#c9b8d1;line-height:1.5}
      #gm-guild-ranking .gm-rank-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px}
      #gm-guild-ranking th{font-size:11px;color:#b8a8bf;text-align:right;padding:9px 5px;font-weight:700;border-bottom:1px solid #4a354e}
      #gm-guild-ranking td{border-bottom:1px solid #382a40;text-align:right;padding:8px 5px;color:#e2d3e9;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
      #gm-guild-ranking th:nth-child(1),#gm-guild-ranking td:nth-child(1){width:42px;text-align:center}
      #gm-guild-ranking th:nth-child(2),#gm-guild-ranking td:nth-child(2){text-align:left;width:38%}
      #gm-guild-ranking .gm-rank-name{display:flex;align-items:center;gap:8px;min-width:0;text-align:left}
      #gm-guild-ranking .gm-rank-avatar{flex:none;width:40px;height:43px;background:#241a2d;border-radius:7px;display:grid;place-items:center;overflow:hidden}
      #gm-guild-ranking .gm-rank-name b{color:#f8edf7;min-width:0;overflow-wrap:anywhere}
      #gm-guild-ranking .gm-rank-name small{display:block;color:#b9a3c7;font-size:10px}
      #gm-guild-ranking .gm-rank-place{font-weight:900;color:#d9c4e2}
      #gm-guild-ranking .gm-rank-place.first{color:#ffcf75}
      #gm-guild-ranking .gm-rank-place.second{color:#d6dce9}
      #gm-guild-ranking .gm-rank-place.third{color:#e4a77b}
      #gm-guild-ranking tr.gm-rank-self{background:#382641}
      #gm-guild-ranking .gm-rank-empty{padding:25px 8px;color:#c0afc8;text-align:center;font-size:13px;line-height:1.7}
      #gm-guild-ranking .gm-rank-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;color:#bcabc3;font-size:12px}
      #gm-guild-ranking .gm-rank-footer button{min-width:66px}
      @media(max-width:600px){
        #gm-guild-ranking{padding:14px;margin:18px 0}
        #gm-guild-ranking h2{font-size:21px}
        #gm-guild-ranking .gm-rank-table{font-size:12px}
        #gm-guild-ranking th,#gm-guild-ranking td{padding:6px 3px}
        #gm-guild-ranking th:nth-child(1),#gm-guild-ranking td:nth-child(1){width:32px}
        #gm-guild-ranking th:nth-child(2),#gm-guild-ranking td:nth-child(2){width:43%}
        #gm-guild-ranking .gm-rank-xp{display:none}
        #gm-guild-ranking .gm-rank-avatar{width:32px;height:36px}
        #gm-guild-ranking .gm-rank-name{gap:4px}
        #gm-guild-ranking .gm-rank-me{padding:10px;gap:6px}
      }
    `;D.head.append(s);
  }
  function paintLevelProfile(){
    const target=D.querySelector(".guild-profile-card .profile-info");
    if(!target)return;
    let el=target.querySelector("#gm-level-profile");
    if(!el){el=D.createElement("div");el.id="gm-level-profile";target.append(el);}
    const p=progressOf(uid);
    const markup=rankStats===null?`<span class="gm-lv-label">Lv. —</span><div class="gm-lv-foot">${rankError?"레벨 정보를 불러오지 못했어.":"레벨 정보 연결 중…"}</div>`:
      `<div class="gm-lv-line"><span class="gm-lv-label">Lv. ${p.level}</span><span>${formatNum(p.current)} / ${formatNum(p.need)} XP</span></div><div class="gm-xp-track" role="progressbar" aria-label="다음 레벨까지 경험치" aria-valuemin="0" aria-valuemax="${p.need}" aria-valuenow="${p.current}"><div class="gm-xp-fill" style="width:${p.percent.toFixed(2)}%"></div></div><div class="gm-lv-foot">다음 레벨까지 ${formatNum(p.remaining)} XP · ${formatNum(p.games)}전 ${formatNum(p.wins)}승</div>`;
    if(el.dataset.markup!==markup){el.dataset.markup=markup;el.innerHTML=markup;}
  }
  function paintMemberLevels(){
    if(rankStats===null)return;
    D.querySelectorAll(".chat-member [data-gm-title-uid], .mafia-player-slot [data-gm-title-uid]").forEach(title=>{
      const key=title.dataset.gmTitleUid;
      const text=levelText(key);
      let el=title.nextElementSibling;
      if(!el?.classList.contains("gm-level-mini")){el=D.createElement("span");el.className="gm-level-mini";title.after(el);}
      if(el.textContent!==text)el.textContent=text;
    });
  }
  function renderRanking(force=false){
    if(!rankPanel)return;
    const rows=rankedPlayers(),pages=Math.max(1,Math.ceil(rows.length/RANK_PAGE_SIZE));
    rankPage=Math.max(0,Math.min(rankPage,pages-1));
    const signature=rankRev+":"+rankMode+":"+rankPage;
    if(!force&&rankPanel.dataset.rendered===signature)return;
    rankPanel.dataset.rendered=signature;
    const mine=progressOf(uid,gameFilter),myRank=rows.findIndex(p=>p.key===uid)+1;
    let content;
    if(rankStats===null)content=`<p class="gm-rank-empty">${rankError?esc(rankError):"랭킹을 불러오는 중…"}</p>`;
    else if(!rows.length)content=`<p class="gm-rank-empty">${rankMode==="rate"?"5판 이상 완료한 플레이어부터 승률 순위에 표시돼.":"아직 집계된 경기가 없어."}</p>`;
    else content=`<table class="gm-rank-table"><thead><tr><th scope="col">순위</th><th scope="col">플레이어</th><th scope="col">RP</th><th scope="col" class="gm-rank-xp">누적 XP</th><th scope="col">승리</th><th scope="col">승률</th></tr></thead><tbody>${rows.slice(rankPage*RANK_PAGE_SIZE,(rankPage+1)*RANK_PAGE_SIZE).map((row,i)=>{
      const n=rankPage*RANK_PAGE_SIZE+i+1,profile=rankProfiles[row.key]||{},name=profile.nickname||"플레이어";
      return `<tr class="${row.key===uid?"gm-rank-self":""}"><td class="gm-rank-place ${n===1?"first":n===2?"second":n===3?"third":""}">${n}</td><td><div class="gm-rank-name"><div class="gm-rank-avatar">${safeAvatar(profile.avatar)}</div><div><b>${esc(name)}${row.key===uid?" (나)":""}</b><small>${formatNum(row.games)}전 ${formatNum(row.wins)}승 ${formatNum(row.losses)}패${row.draws?" "+formatNum(row.draws)+"무":""}</small></div></div></td><td>${formatNum(row.rp)}</td><td class="gm-rank-xp">Lv.${row.level} · ${formatNum(row.xp)}</td><td>${formatNum(row.wins)}</td><td>${rateText(row)}</td></tr>`;
    }).join("")}</tbody></table>`;
    rankPanel.innerHTML=`<header class="gm-rank-head"><div><h2>길드 랭킹</h2><p class="gm-rank-sub">${rankMode==="rate"?"5판 이상 · 승리 ÷ 전체 경기":"승리 30 · 무승부 15 · 패배 5 RP"}${scoreWarning}</p></div><nav class="gm-rank-tabs" aria-label="랭킹 기준">${Object.entries(rankModes).map(([k,label])=>`<button type="button" data-rank-mode="${k}" aria-pressed="${rankMode===k}">${label}</button>`).join("")}</nav></header>
      <nav class="gm-categories" aria-label="게임별 랭킹">${Object.entries(guildGames).map(([k,name])=>`<button type="button" data-rank-game="${k}" aria-pressed="${k===gameFilter}">${name}</button>`).join("")}</nav>
      ${rankStats!==null?`<div class="gm-rank-me"><b>${myRank?"내 순위 "+myRank+"위":"내 순위 미집계"} · ${formatNum(mine.rp)} RP · Lv. ${mine.level}</b><span class="gm-rank-me-stats">${formatNum(mine.xp)} XP · ${formatNum(mine.games)}전 ${formatNum(mine.wins)}승 ${formatNum(mine.losses)}패 ${formatNum(mine.draws)}무 · 승률 ${rateText(mine)}</span></div>`:""}
      ${content}
      ${rows.length>RANK_PAGE_SIZE?`<nav class="gm-rank-footer" aria-label="랭킹 페이지"><button type="button" data-rank-page="-1" ${rankPage===0?"disabled":""}>‹ 이전</button><span>${rankPage+1} / ${pages} 페이지</span><button type="button" data-rank-page="1" ${rankPage+1>=pages?"disabled":""}>다음 ›</button></nav>`:""}`;
  }
  function mountProgress(){
    installProgressStyle();
    paintLevelProfile();paintMemberLevels();
    if(!rankPanel){
      const anchor=D.querySelector(".guild-chat-section");
      const main=D.querySelector("main");
      if(!anchor&&!main)return;
      rankPanel=D.createElement("section");rankPanel.id="gm-guild-ranking";rankPanel.setAttribute("aria-label","길드 랭킹");
      rankPanel.addEventListener("click",event=>{
        const b=event.target.closest("button");if(!b||b.disabled)return;
        if(Object.hasOwn(guildGames,b.dataset.rankGame)){gameFilter=b.dataset.rankGame;rankPage=0;renderRanking(true);return}
        const mode=b.dataset.rankMode,step=b.dataset.rankPage;
        if(mode&&Object.prototype.hasOwnProperty.call(rankModes,mode)){
          rankMode=mode;rankPage=0;renderRanking(true);rankPanel.querySelector(`[data-rank-mode="${mode}"]`)?.focus({preventScroll:true});
        }else if(step==="1"||step==="-1"){rankPage+=Number(step);renderRanking(true);rankPanel.querySelector(`[data-rank-page="${step}"]:not(:disabled)`)?.focus({preventScroll:true});}
      });
      if(anchor)anchor.after(rankPanel);else main.append(rankPanel);
    }
    if(!rankPanel.isConnected){const anchor=D.querySelector(".guild-chat-section");if(anchor)anchor.after(rankPanel);else D.querySelector("main")?.append(rankPanel);}
    renderRanking();
  }
  function connectProgress(){
    refreshScores();setInterval(refreshScores,45000);
    window.addEventListener("guild-score",refreshScores);
    D.addEventListener("visibilitychange",refreshScores);
    onValue(ref(db,"mafiaStats"),snap=>{rankStats=snap.val()||{};rankError="";rankRev++;schedule();},err=>{rankError="랭킹 연결 오류 · Firebase 규칙을 확인해 줘.";rankRev++;schedule();console.error(err);});
    onValue(ref(db,"profiles"),snap=>{rankProfiles=snap.val()||{};rankRev++;schedule();},console.error);
    schedule();
  }
  const me=()=>active?.pub?.players?.[uid];
  const eligible=t=>Boolean(active?.view?.eligible?.[String(t)]);
  const isHost=()=>active?.pub?.hostUid===uid;
  function report(err){console.error("GANGMINI online",err);alert(err?.message||"연결 오류가 발생했어.");}
  // Waiting-room chat is separate from all in-game channels.
  // The creation timestamp isolates rooms even if a six-character code is reused.
  let waitingChat=null;
  const waitingChannels={room:"방 채팅",lobby:"길드 라운지",whisper:"귓속말"};
  const whisperChannel=target=>"whisper:"+target;
  const whisperTarget=channel=>channel.startsWith("whisper:")?channel.slice(8):"";
  const isWaitingWhisper=channel=>channel==="whisper"||!!whisperTarget(channel);
  const waitingWhisperPath=(room,target)=>{
    if(!room?.players?.[target]||target===uid||!waitingRoomPath(room))return "";
    return "mafiaRoomWhispers/"+code(room.roomId)+"/"+waitingRoomEpoch(room)+"/"+[uid,target].sort().join("/");
  };
  const waitingRoomEpoch=room=>{
    const n=room?.createdAt;
    return Number.isSafeInteger(n)&&n>0?String(n):"";
  };
  function waitingRoomPath(room){
    const id=code(room?.roomId),epoch=waitingRoomEpoch(room);
    return id.length===6&&epoch?"mafiaRoomChat/"+id+"/"+epoch:"";
  }
  function canUseWaitingChat(room){
    return Boolean(room&&room.status==="waiting"&&room.players?.[uid]&&waitingRoomPath(room));
  }
  function installWaitingChatStyle(){
    if(D.getElementById("gm-wait-chat-style"))return;
    const s=D.createElement("style");s.id="gm-wait-chat-style";s.textContent=`
      #modal.open .modal:has(.gm-waiting-chat-enabled){width:min(1120px,100%);max-height:94dvh}
      #modal .mafia-waiting-room.gm-waiting-chat-enabled{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(300px,.9fr);column-gap:16px;align-items:start}
      #modal .gm-waiting-chat-enabled>:not(.gm-wait-chat){grid-column:1;min-width:0}
      #modal .gm-waiting-chat-enabled>.gm-wait-chat{grid-column:2;grid-row:1 / span 7;align-self:stretch;min-height:340px;max-height:620px;height:100%}
      #modal .gm-waiting-chat-enabled .mafia-player-grid{gap:6px}
      #modal .gm-waiting-chat-enabled .mafia-player-slot{min-height:128px;padding:6px 3px}
      #modal .gm-waiting-chat-enabled .mafia-player-avatar{width:58px;height:65px;min-height:0}
      #modal .gm-waiting-chat-enabled .mafia-player-avatar svg{width:100%!important;height:100%!important}
      #modal .gm-waiting-chat-enabled .mafia-room-code{gap:8px}
      #modal .gm-waiting-chat-enabled .mafia-room-code strong{font-size:20px;letter-spacing:2px}
      #modal .gm-waiting-chat-enabled .mafia-waiting-actions{flex-wrap:wrap;gap:6px}
      #modal .gm-waiting-chat-enabled .mafia-waiting-actions button{min-width:92px;font-size:12px;padding:9px 7px}
      #gm-online-dialog[data-mode="waiting"]{width:min(1120px,calc(100% - 20px));max-height:calc(100dvh - 20px);height:auto;overflow:auto;margin:auto;padding:0;border-radius:18px}
      #gm-online-dialog .gm-replay-waiting{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(300px,.9fr);grid-template-rows:auto auto auto auto;gap:10px;align-items:start;height:auto;min-height:0;padding:16px}
      #gm-online-dialog .gm-replay-waiting>.gmp-head,#gm-online-dialog .gm-replay-waiting>.gmp-status{grid-column:1 / -1}
      #gm-online-dialog .gm-replay-waiting>.gmp-players{grid-column:1;grid-row:3;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
      #gm-online-dialog .gm-replay-waiting>.gmp-actions{grid-column:1;grid-row:4;flex-wrap:wrap}
      #gm-online-dialog .gm-replay-waiting>.gm-wait-chat{grid-column:2;grid-row:3 / span 2;align-self:stretch;min-height:300px;max-height:480px;height:100%}
      #gm-online-dialog .gm-replay-waiting .gmp-person{min-height:123px;padding:7px 4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
      #gm-online-dialog .gm-replay-waiting .gmp-avatar{flex:none;aspect-ratio:auto;width:72px;height:78px;max-width:100%;overflow:hidden}
      #gm-online-dialog .gm-replay-waiting .gmp-avatar svg{height:100%!important;width:100%!important}
      #gm-online-dialog .gm-replay-waiting .gmp-personinfo{width:100%;min-width:0;align-items:center;text-align:center;gap:2px}
      #gm-online-dialog .gm-replay-waiting .gmp-person b{font-size:12px;overflow-wrap:anywhere;text-align:center;line-height:1.25}
      #gm-online-dialog .gm-replay-waiting .gmp-person small{font-size:10px;text-align:center}
      .gm-wait-chat{box-sizing:border-box;min-width:0;display:flex;flex-direction:column;gap:9px;padding:12px;background:#201722;border:1px solid #624459;border-radius:15px;color:#f7edf5;text-align:left}
      .gm-wait-chat *{box-sizing:border-box}
      .gm-wait-chat .gm-wc-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
      #modal .gm-wait-chat button,#gm-online-dialog .gm-wait-chat button{font:inherit;font-size:12px;padding:8px 9px;min-height:36px;border:1px solid #66495f;border-radius:8px;background:#342539;color:#f5eaf4!important;-webkit-text-fill-color:#f5eaf4!important;cursor:pointer;font-weight:750;line-height:1.4;white-space:nowrap}
      #modal .gm-wait-chat button[aria-pressed="true"],#gm-online-dialog .gm-wait-chat button[aria-pressed="true"]{background:#794b9e;border-color:#b58cce;box-shadow:none}
      #modal .gm-wait-chat button:disabled,#gm-online-dialog .gm-wait-chat button:disabled{opacity:.5;cursor:default}
      .gm-wait-chat .gm-wc-unread{display:inline-block;min-width:17px;border-radius:9px;margin-left:4px;padding:1px 4px;background:#ba4f7b;font-size:10px;text-align:center}
      .gm-wait-chat .gm-wc-unread[hidden]{display:none}
      #modal .gm-wait-chat .gm-wc-description,#gm-online-dialog .gm-wait-chat .gm-wc-description{margin:0;color:#bba7ba;font-size:11px;line-height:1.4;text-align:left}
      .gm-wait-chat .gm-wc-log{flex:1;min-height:145px;height:260px;max-height:470px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;background:#130e18;border:1px solid #463047;border-radius:10px;padding:9px;display:flex;flex-direction:column;gap:8px}
      .gm-wait-chat .gm-wc-message{flex:none;max-width:95%;align-self:flex-start;min-width:0;background:#2b1e2f;border:1px solid #49354d;border-radius:10px;padding:7px 9px;text-align:left;overflow-wrap:anywhere}
      .gm-wait-chat .gm-wc-message.self{align-self:flex-end;background:#49305c;border-color:#694b88}
      .gm-wait-chat .gm-wc-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px;min-width:0}
      .gm-wait-chat .gm-wc-meta b{font-size:11px;color:#edd5f6;overflow-wrap:anywhere}
      .gm-wait-chat .gm-wc-time{font-size:10px;color:#bbaabc;white-space:nowrap}
      #modal .gm-wait-chat .gm-wc-message p,#gm-online-dialog .gm-wait-chat .gm-wc-message p{font-size:13px;line-height:1.5;white-space:pre-wrap;color:#f8eef7;margin:0;text-align:left;overflow-wrap:anywhere}
      .gm-wait-chat .gm-wc-empty{display:grid;place-items:center;min-height:100%;color:#b3a1b8;font-size:12px;text-align:center;padding:12px}
      .gm-wait-chat .gm-wc-form{display:flex;gap:6px;min-width:0;margin:0;align-items:stretch}
      #modal .gm-wait-chat input,#gm-online-dialog .gm-wait-chat input{flex:1;min-width:0;max-width:100%;font:inherit;font-size:13px;color:#fff;background:#110e17;border:1px solid #60465e;border-radius:8px;padding:8px 9px;min-height:36px;margin:0}
      #modal .gm-wait-chat .gm-wc-send,#gm-online-dialog .gm-wait-chat .gm-wc-send{flex:none;min-width:57px;background:#8155b0;border-color:#ab84c8}
      #modal .gm-wait-chat .gm-wc-status,#gm-online-dialog .gm-wait-chat .gm-wc-status{font-size:11px;color:#ffb3cb;margin:0;text-align:left;min-height:0;overflow-wrap:anywhere}
      .gm-wait-chat .gm-wc-status:empty{display:none}
      .gm-wait-chat .gm-wc-recipient{display:flex;align-items:center;gap:7px;font-size:12px;color:#dccce4}
      .gm-wait-chat .gm-wc-recipient[hidden]{display:none}
      .gm-wait-chat .gm-wc-recipient select{min-width:0;flex:1;font:inherit;color:#fff;background:#2c2034;border:1px solid #674c6c;border-radius:7px;padding:7px}
      #modal .gm-wait-chat .gm-wc-tabs button,#gm-online-dialog .gm-wait-chat .gm-wc-tabs button{padding:7px 4px;font-size:11px;white-space:normal}
      #gm-online-dialog .gm-replay-waiting .gm-room-danger{font-size:10px;min-height:23px;padding:3px 5px}
      #gm-online-dialog .gm-role-result{position:fixed;inset:0;z-index:10000;background:#0c0814de;display:grid;place-items:center;padding:12px;overflow:auto}
      #gm-online-dialog .gm-result-card{width:min(740px,100%);max-height:calc(100dvh - 24px);overflow:auto;background:#251b2d;border:1px solid #91659e;border-radius:18px;padding:18px;display:grid;gap:12px;text-align:center}
      #gm-online-dialog .gm-result-card h2{color:#fff;font-size:24px;margin:0}
      #gm-online-dialog .gm-result-card p{font-size:13px;color:#d2bfd7;margin:0}
      #gm-online-dialog .gm-result-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
      #gm-online-dialog .gm-result-player{border:1px solid #65506c;border-radius:10px;background:#382941;display:grid;justify-items:center;gap:3px;padding:8px 4px;min-width:0}
      #gm-online-dialog .gm-result-player.evil{background:#462332;border-color:#ae526e}
      #gm-online-dialog .gm-result-player.good{background:#223c36;border-color:#528975}
      #gm-online-dialog .gm-result-player.dead .gmp-avatar{filter:grayscale(.7);opacity:.7}
      #gm-online-dialog .gm-result-player .gmp-avatar{width:67px;height:70px;overflow:hidden}
      #gm-online-dialog .gm-result-player strong,#gm-online-dialog .gm-result-player small{max-width:100%;overflow-wrap:anywhere;white-space:normal;font-size:12px}
      #gm-online-dialog .gm-result-player .gm-result-role{font-size:14px;font-weight:850}
      #gm-online-dialog .gm-result-player.evil .gm-result-role{color:#ffadbd}
      #gm-online-dialog .gm-result-player.good .gm-result-role{color:#a8efcf}
      #gm-online-dialog .gm-result-card button{min-height:38px;background:#79509e;color:#fff;border:1px solid #b998d5;border-radius:9px;font-weight:800;cursor:pointer}
      @media(max-width:480px){#gm-online-dialog .gm-result-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#gm-online-dialog .gm-result-player .gmp-avatar{height:45px;width:45px}#gm-online-dialog .gm-result-card{padding:12px;gap:8px}}
      @media(max-width:849px){
        #modal .mafia-waiting-room.gm-waiting-chat-enabled,#gm-online-dialog .gm-replay-waiting{grid-template-columns:minmax(0,1fr);grid-template-rows:none;gap:8px}
        #modal .gm-waiting-chat-enabled>.gm-wait-chat,#gm-online-dialog .gm-replay-waiting>.gm-wait-chat,#gm-online-dialog .gm-replay-waiting>.gmp-players,#gm-online-dialog .gm-replay-waiting>.gmp-actions{grid-column:1;grid-row:auto}
        #modal .gm-waiting-chat-enabled>.gm-wait-chat,#gm-online-dialog .gm-replay-waiting>.gm-wait-chat{min-height:250px;height:auto;max-height:none}
        #modal .gm-waiting-chat-enabled .mafia-player-slot{min-height:96px}
        #modal .gm-waiting-chat-enabled .mafia-player-avatar{width:42px;height:48px}
        #gm-online-dialog .gm-replay-waiting .gmp-person{min-height:94px}
        #gm-online-dialog .gm-replay-waiting .gmp-avatar{width:47px;height:52px}
        .gm-wait-chat .gm-wc-log{height:clamp(150px,25dvh,225px);flex:none}
      }
      @media(max-width:480px){
        #modal.open:has(.gm-waiting-chat-enabled){padding:6px}
        #modal .modal:has(.gm-waiting-chat-enabled){padding:12px;max-height:calc(100dvh - 12px);border-radius:13px}
        #modal .gm-waiting-chat-enabled .mafia-room-code{padding:7px;margin:7px 0}
        #modal .gm-waiting-chat-enabled .mafia-player-count{margin:5px 0}
        #modal .gm-waiting-chat-enabled .mafia-waiting-actions{margin-top:6px}
        #modal .gm-waiting-chat-enabled .mafia-waiting-message{margin-top:4px;padding:7px}
        #gm-online-dialog[data-mode="waiting"]{width:calc(100% - 10px);max-height:calc(100dvh - 10px)}
        #gm-online-dialog .gm-replay-waiting{padding:10px}
        .gm-wait-chat{padding:9px}
      }
    `;D.head.append(s);
  }
  function waitingMessageTime(value){
    const t=Number(value);
    return Number.isFinite(t)&&t>0?new Date(t).toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit",hour12:false}):"";
  }
  function paintWaitingLog(s,force=false){
    if(waitingChat!==s)return;
    const channel=s.channel,log=s.el.querySelector(".gm-wc-log");
    if(!log)return;
    const atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<45;
    const messages=Object.entries(s.messages[channel]||{}).filter(([,m])=>m&&typeof m.text==="string"&&!/^\[GM-STICKER:\d+\]$/.test(m.text))
      .sort(([a,x],[b,y])=>(Number(x.createdAt)||0)-(Number(y.createdAt)||0)||a.localeCompare(b));
    let markup;
    if(channel==="whisper")markup='<div class="gm-wc-empty">귓속말을 보낼 다른 참가자가 없어.</div>';
    else if(s.errors[channel])markup='<div class="gm-wc-empty">'+esc(s.errors[channel])+'</div>';
    else if(!s.loaded[channel])markup='<div class="gm-wc-empty">채팅 연결 중…</div>';
    else if(!messages.length)markup='<div class="gm-wc-empty">아직 메시지가 없어.</div>';
    else markup=messages.map(([,m])=>{
      const who=m.nickname||rankProfiles?.[m.uid]?.nickname||s.room.players?.[m.uid]?.nickname||"플레이어";
      const ts=waitingMessageTime(m.createdAt);
      return `<article class="gm-wc-message ${m.uid===uid?"self":""}"><div class="gm-wc-meta"><b>${esc(who)}${m.uid===uid?" · 나":""}</b><span class="gm-wc-time">${esc(ts)}</span></div><p>${esc(m.text)}</p></article>`;
    }).join("");
    if(s.lastLogMarkup!==markup){s.lastLogMarkup=markup;log.innerHTML=markup;}
    if(force||atBottom)log.scrollTop=log.scrollHeight;
  }
  function paintWaitingControls(s){
    if(waitingChat!==s)return;
    const channel=s.channel,privateChat=isWaitingWhisper(channel),recipient=whisperTarget(channel);
    for(const b of s.el.querySelectorAll("button[data-wait-channel]")){
      const k=b.dataset.waitChannel,pressed=k==="whisper"?privateChat:k===channel;
      b.setAttribute("aria-pressed",String(pressed));
      const badge=b.querySelector(".gm-wc-unread");
      const n=k==="whisper"?Object.entries(s.unread).filter(([c])=>whisperTarget(c)).reduce((sum,[,v])=>sum+v,0):s.unread[k]||0;
      const label=n>99?"99+":String(n);if(badge.hidden!==!n)badge.hidden=!n;if(badge.textContent!==label)badge.textContent=label;
    }
    const selector=s.el.querySelector(".gm-wc-recipient"),select=selector.querySelector("select");
    if(selector.hidden===privateChat)selector.hidden=!privateChat;
    const options=Object.entries(s.room.players||{}).filter(([k])=>k!==uid).map(([k,p])=>`<option value="${esc(k)}">${esc(p.nickname||"플레이어")}${s.unread[whisperChannel(k)]?" ("+s.unread[whisperChannel(k)]+")":""}</option>`).join("");
    const markup=options||'<option value="">다른 참가자 없음</option>';
    if(s.optionsMarkup!==markup){s.optionsMarkup=markup;select.innerHTML=markup;}
    if(recipient&&select.value!==recipient)select.value=recipient;
    select.disabled=!options;
    const description=privateChat?"선택한 참가자만 볼 수 있는 1:1 귓속말":channel==="room"?"이 방 참가자만 볼 수 있는 채팅":"홈페이지 길드 라운지 전체 채팅과 실시간 연동";
    const p=s.el.querySelector(".gm-wc-description");if(p.textContent!==description)p.textContent=description;
    const input=s.el.querySelector(".gm-wc-input");
    input.placeholder=privateChat?(recipient?"귓속말 보내기…":"상대를 선택해 줘"):channel==="room"?"방 참가자에게 메시지 보내기…":"길드원에게 메시지 보내기…";
    const notAvailable=!connected||!canUseWaitingChat(s.room)||(privateChat&&!s.room.players?.[recipient]);
    const disabled=notAvailable||s.sending[channel]||!s.loaded[channel]||!!s.errors[channel];
    input.disabled=notAvailable;
    s.el.querySelector(".gm-wc-send").disabled=disabled;
    const status=s.el.querySelector(".gm-wc-status");
    const msg=!connected?"연결이 끊겼어. 재연결을 기다려 줘.":s.status[channel]||"";
    if(status.textContent!==msg)status.textContent=msg;
  }
  function receiveWaitingMessages(s,channel,next){
    if(waitingChat!==s)return;
    const previous=s.messages[channel]||{};
    const fresh=s.loaded[channel]?Object.entries(next).filter(([k,m])=>!previous[k]&&m?.uid!==uid).length:0;
    if(channel==="room") for(const [key,m] of Object.entries(next)) if(!previous[key]&&m?.text?.startsWith("[GM-STICKER:")&&now()-Number(m.createdAt)<3500) showSticker(s,m);
    s.messages[channel]=next;s.loaded[channel]=true;s.errors[channel]="";
    if(channel===s.channel){paintWaitingLog(s);if(fresh)audio.chat();}
    else if(fresh)s.unread[channel]+=fresh;
    paintWaitingControls(s);
  }
  function selectWaitingChannel(s,channel){
    if(waitingChat!==s)return;
    if(channel==="whisper"){
      const target=s.room.players?.[s.lastWhisper]&&s.lastWhisper!==uid?s.lastWhisper:Object.keys(s.room.players||{}).find(k=>k!==uid);
      if(target)channel=whisperChannel(target);
    }
    const target=whisperTarget(channel);
    if(target&&(!s.room.players?.[target]||target===uid))return;
    if(!target&&!Object.prototype.hasOwnProperty.call(waitingChannels,channel)||channel===s.channel)return;
    if(target)s.lastWhisper=target;
    const input=s.el.querySelector(".gm-wc-input");
    s.drafts[s.channel]=input.value;s.channel=channel;s.unread[channel]=0;
    s.followBottom=true;s.scrollTop=0;
    input.value=s.drafts[channel]||"";
    paintWaitingControls(s);paintWaitingLog(s,true);
  }
  async function sendWaitingMessage(s){
    if(waitingChat!==s||!s.el.isConnected||!canUseWaitingChat(s.room)||!connected)return;
    const channel=s.channel,input=s.el.querySelector(".gm-wc-input"),raw=input.value,text=raw.trim().slice(0,300);
    if(!text||s.sending[channel]||!s.loaded[channel]||s.errors[channel])return;
    input.value="";input.focus();s.drafts[channel]="";s.sending[channel]=true;s.status[channel]="";paintWaitingControls(s);
    try{
      if(channel==="room"||isWaitingWhisper(channel)){
        const target=whisperTarget(channel),loc=channel==="room"?s.roomPath:waitingWhisperPath(s.room,target);
        if(!loc)throw Error("귓속말 상대가 방을 나갔어.");
        const nickname=String(s.room.players[uid]?.nickname||"플레이어");
        await set(push(ref(db,loc)),{uid,nickname,text,createdAt:serverTimestamp()});
      }else{
        // Exactly the same Firebase path and sender used by the homepage lounge.
        await root.guildFirebase.sendLobbyMessage(text);
      }
      if(waitingChat!==s)return;

      paintWaitingLog(s,true);
    }catch(err){if(waitingChat===s){if(s.channel===channel&&!input.value)input.value=raw;s.status[channel]="메시지를 보내지 못했어. 방 상태와 연결을 확인해 줘.";console.error("대기방 채팅",err);}}
    finally{if(waitingChat===s){s.sending[channel]=false;paintWaitingControls(s);}}
  }
  function disposeWaitingChat(){
    const s=waitingChat;if(!s)return;
    waitingChat=null;
    for(const off of Object.values(s.offs))if(typeof off==="function")off();
    s.mount?.classList.remove("gm-waiting-chat-enabled");
    s.el.remove();
  }
  function createWaitingChat(room){
    const el=D.createElement("section");el.className="gm-wait-chat";el.setAttribute("aria-label","대기방 채팅");
    el.innerHTML=`
      <div class="gm-wc-tabs" role="group" aria-label="채팅 채널">
        <button type="button" data-wait-channel="room" aria-pressed="true">방 채팅<span class="gm-wc-unread" hidden></span></button>
        <button type="button" data-wait-channel="lobby" aria-pressed="false">길드 라운지<span class="gm-wc-unread" hidden></span></button>
        <button type="button" data-wait-channel="whisper" aria-pressed="false">귓속말<span class="gm-wc-unread" hidden></span></button>
      </div>
      <label class="gm-wc-recipient" hidden>받는 사람 <select aria-label="귓속말 상대"></select></label>
      <p class="gm-wc-description"></p>
      <div class="gm-wc-log" role="log" aria-label="채팅 메시지" aria-live="polite" aria-relevant="additions"></div>
      <form class="gm-wc-form"><input class="gm-wc-input" aria-label="채팅 메시지 입력" maxlength="300" autocomplete="off"><button class="gm-wc-send" type="submit">전송</button></form>
      <p class="gm-wc-status" role="status" aria-live="polite"></p>`;
    const s=waitingChat={el,room,roomPath:waitingRoomPath(room),mount:null,channel:"room",messages:{room:{},lobby:{}},loaded:{room:false,lobby:false},errors:{room:"",lobby:""},drafts:{room:"",lobby:""},unread:{room:0,lobby:0},sending:{room:false,lobby:false},status:{room:"",lobby:""},offs:{},lastWhisper:"",optionsMarkup:null,wantFocus:false,selection:[0,0],scrollTop:0,followBottom:true,lastLogMarkup:null};
    el.addEventListener("click",e=>{const b=e.target.closest("[data-wait-channel]");if(b)selectWaitingChannel(s,b.dataset.waitChannel);});
    el.querySelector(".gm-wc-recipient select").addEventListener("change",e=>selectWaitingChannel(s,e.target.value?whisperChannel(e.target.value):"whisper"));
    const input=el.querySelector(".gm-wc-input"),log=el.querySelector(".gm-wc-log");
    const rememberSelection=()=>{s.selection=[input.selectionStart||0,input.selectionEnd||0];};
    input.addEventListener("input",e=>{s.drafts[s.channel]=e.target.value;rememberSelection();});
    for(const event of ["select","keyup","click"])input.addEventListener(event,rememberSelection);
    input.addEventListener("focus",()=>{s.wantFocus=true;rememberSelection();});
    input.addEventListener("blur",e=>{if(e.relatedTarget&&e.relatedTarget!==D.body)s.wantFocus=false;rememberSelection();});
    log.addEventListener("scroll",()=>{if(log.isConnected){s.scrollTop=log.scrollTop;s.followBottom=log.scrollHeight-log.scrollTop-log.clientHeight<45;}});
    el.querySelector(".gm-wc-form").addEventListener("submit",e=>{e.preventDefault();sendWaitingMessage(s);});
    wireWaitingChannel(s,"room",s.roomPath,80);
    wireWaitingChannel(s,"lobby","chats/lobby",50);
    return s;
  }
  function wireWaitingChannel(s,channel,loc,limit){
    if(s.offs[channel])return;
    s.messages[channel]={};s.loaded[channel]=false;s.errors[channel]="";s.unread[channel] ||= 0;s.drafts[channel] ||= "";s.sending[channel]=false;
    s.offs[channel]=onValue(query(ref(db,loc),limitToLast(limit)),snap=>receiveWaitingMessages(s,channel,snap.val()||{}),err=>{
      if(waitingChat!==s)return;
      s.loaded[channel]=false;s.errors[channel]=channel==="room"?"방 채팅 연결 오류 · Firebase 규칙 또는 방 상태를 확인해 줘.":isWaitingWhisper(channel)?"귓속말 연결 오류":"길드 라운지 연결 오류";
      if(channel===s.channel)paintWaitingLog(s,true);paintWaitingControls(s);
      console.error("대기실 채팅",err);
    });
  }
  function syncWaitingWhispers(s){
    const targets=Object.keys(s.room.players||{}).filter(k=>k!==uid);
    for(const channel of Object.keys(s.offs)){
      const target=whisperTarget(channel);
      if(!target||targets.includes(target))continue;
      s.offs[channel]?.();delete s.offs[channel];
      for(const key of ["messages","loaded","errors","drafts","unread","sending","status"])delete s[key][channel];
    }
    for(const target of targets){
      const channel=whisperChannel(target);
      if(!s.offs[channel])wireWaitingChannel(s,channel,waitingWhisperPath(s.room,target),50);
    }
    if(isWaitingWhisper(s.channel)&&!targets.includes(whisperTarget(s.channel))){
      const next=targets[0]?whisperChannel(targets[0]):"whisper";
      if(next!==s.channel)selectWaitingChannel(s,next);
    }
  }
  const stickerWords=["레디해요!","한 판 더!","빨리 와요","잠깐만!","안녕하세요","잘 부탁해!","수고했어♡","ㅋㅋㅋㅋ","미안해요ㅠ","너무해!","좋아 좋아!","나 잘하지?","두근두근","졸려요 Zz","헉?!","안녕~"];
  let stickerLast=0;
  function paintStickers(s){
    if(!s.mount)return;
    for(const [who,st] of Object.entries(s.stickers||{})){
      const left=st.until-Date.now();if(left<=0){delete s.stickers[who];continue;}
      const mount=s.el.closest(".mafia-waiting-room,.gm-replay-waiting")||s.mount;
      const slot=[...mount.querySelectorAll('[data-sticker-uid]')].find(x=>x.dataset.stickerUid===who);if(!slot)continue;
      if(slot.querySelector('.gm-sticker-bubble')?.dataset.stickerKey===st.key)continue;
      slot.querySelector('.gm-sticker-bubble')?.remove();const b=D.createElement('span');b.className='gm-sticker-bubble gm-sticker-'+(st.i%4);b.dataset.stickerKey=st.key;b.textContent=stickerWords[st.i];b.style.animationDelay=`-${3000-left}ms`;(slot.querySelector('.mafia-player-avatar,.gmp-avatar')||slot).append(b);setTimeout(()=>b.remove(),left);
    }
  }
  function showSticker(s,m){const match=m.text.match(/^\[GM-STICKER:(\d+)\]$/);if(!match)return;const i=Number(match[1]);if(!stickerWords[i]||!s.room.players?.[m.uid])return;s.stickers ||= {};const old=s.stickers[m.uid];if(old&&old.i===i&&old.until>Date.now()+1500)return;s.stickers[m.uid]={i,until:Date.now()+3000,key:String(Date.now())};paintStickers(s);}
  function stickerPanel(s){if(s.el.querySelector(".gm-sticker-panel"))return;const panel=D.createElement("details");panel.className="gm-sticker-panel";panel.innerHTML='<summary>✦ 감정표현 스티커</summary><div>'+stickerWords.map((w,i)=>`<button type="button" class="gm-sticker-${i%4}" data-sticker="${i}">${esc(w)}</button>`).join("")+'</div>';panel.addEventListener("click",async e=>{const b=e.target.closest("[data-sticker]");if(!b||now()-stickerLast<2000)return;stickerLast=now();showSticker(s,{uid,text:"[GM-STICKER:"+b.dataset.sticker+"]"});try{if(!connected||!canUseWaitingChat(s.room))throw Error("방 연결을 확인해 주세요.");await set(push(ref(db,s.roomPath)),{uid,nickname:String(s.room.players[uid]?.nickname||"플레이어"),text:"[GM-STICKER:"+b.dataset.sticker+"]",createdAt:serverTimestamp()});}catch(err){console.error(err);s.status.room="스티커 전송 실패: "+(err.code||err.message);paintWaitingControls(s);}});s.el.append(panel);}
  function syncWaitingChat(container,room){
    if(!container||!canUseWaitingChat(room)){disposeWaitingChat();return;}
    installWaitingChatStyle();
    const roomPath=waitingRoomPath(room);
    if(waitingChat&&waitingChat.roomPath!==roomPath)disposeWaitingChat();
    const s=waitingChat||createWaitingChat(room);s.room=room;syncWaitingWhispers(s);stickerPanel(s);
    if(s.mount!==container||!s.el.isConnected){
      s.mount?.classList.remove("gm-waiting-chat-enabled");
      s.mount=container;container.classList.add("gm-waiting-chat-enabled");container.append(s.el);
      const top=s.scrollTop,bottom=s.followBottom;
      paintWaitingLog(s,bottom);
      if(!bottom)s.el.querySelector(".gm-wc-log").scrollTop=top;
      paintWaitingControls(s);
      const input=s.el.querySelector(".gm-wc-input");
      if(s.wantFocus&&!input.disabled&&(!D.activeElement||D.activeElement===D.body)){
        const selection=s.selection.slice();input.focus({preventScroll:true});
        try{input.setSelectionRange(...selection);}catch{}
      }
    }else paintWaitingControls(s);
    paintStickers(s);
  }
  function installStyle(){
    if(!D.getElementById("gm-online-style")){const e=D.createElement("style");e.id="gm-online-style";e.textContent=style+`
#gm-online-dialog .gmp-board .gmp-person{position:relative}
#gm-online-dialog .gmp-board .gmp-person:not(.dead) .gmp-avatar{animation:gmIdle 2.8s ease-in-out infinite;transform-origin:center bottom}
#gm-online-dialog .gmp-board .gmp-person:nth-child(even) .gmp-avatar{animation-delay:-1.4s}
#gm-online-dialog .gmp-board .gmp-person.dead .gmp-avatar{filter:grayscale(1);opacity:.55}
#gm-online-dialog .gm-talk{position:absolute;top:2px;left:8px;right:8px;z-index:2;background:#f4e9f5;color:#251a2c;border-radius:9px;padding:4px 7px;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;animation:gmBubble .2s ease-out}
#gm-online-dialog .gm-votes{position:absolute;right:5px;top:5px;background:#a72b43;color:white;border-radius:12px;padding:2px 7px;font-size:11px}
#gm-online-dialog .gm-cinematic{position:absolute;inset:0;z-index:9999;display:grid;place-content:center;text-align:center;pointer-events:none;background:rgba(12,8,19,.88);color:#fff;animation:gmScene 1.65s both;gap:8px;padding:20px}
#gm-online-dialog .gm-cinematic strong{font-size:clamp(24px,5vw,46px);letter-spacing:.06em;color:var(--gm-accent,#e8d2ff)}
#gm-online-dialog .gm-cinematic span{font-size:14px;color:#e5dbe8}
#gm-online-dialog .gm-cinematic .gmp-avatar{margin:auto;width:86px;height:86px;animation:gmBubble .4s both}
#gm-online-dialog .gm-reveal{animation:gmBubble .45s both}
#gm-online-dialog .gm-ready{animation:gmIdle .55s ease-in-out 2}
@keyframes gmIdle{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes gmBubble{from{opacity:0;transform:translateY(8px) scale(.92)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes gmScene{0%{opacity:0}15%,70%{opacity:1}100%{opacity:0}}
@media(prefers-reduced-motion:reduce){#gm-online-dialog .gmp-avatar,#gm-online-dialog .gm-talk,#gm-online-dialog .gm-ready,#gm-online-dialog .gm-reveal,#gm-online-dialog .gm-cinematic{animation:none!important}#gm-online-dialog .gm-cinematic{display:none}}
`;D.head.append(e);}
    if(dialog)return;
    dialog=D.createElement("dialog");dialog.id="gm-online-dialog";dialog.setAttribute("aria-label","마피아 실시간 게임");
    D.body.append(dialog);dialog.addEventListener("close",stop);dialog.addEventListener("click",onClick);dialog.addEventListener("submit",onSubmit);
    dialog.addEventListener("input",e=>{if(active&&e.target.matches("textarea[data-chat-input]"))active.drafts[active.channel]=e.target.value;});
    dialog.addEventListener("keydown",e=>{
      if(e.target.matches("textarea[data-chat-input]")&&e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.target.form.requestSubmit();}
    });
    root.visualViewport?.addEventListener("resize",viewport);root.addEventListener("resize",viewport);
  }
  function viewport(){if(!dialog)return;const h=root.visualViewport?.height||root.innerHeight;dialog.style.setProperty("--gmp-viewport",Math.floor(h)+"px");dialog.setAttribute("data-compact",h<500?"true":"false");}
  function stop(){
    disposeWaitingChat();
    audio.phase("lobby");
    if(active){for(const off of active.offs)off();if(active.ghostOff)active.ghostOff();if(active.mafiaOff)active.mafiaOff();if(active.inputOff)active.inputOff();if(active.teamOffs)for(const off of active.teamOffs)off();active=null;}
    if(interval){clearInterval(interval);interval=null;}
  }
  function canSend(){return !!active&&!!me()&& (active.channel==="mafia"?me().alive&&active.view.mafiaChat&&active.pub.phase==="night":active.channel==="dead"?!me().alive:me().alive&&(["day","vote","ended"].includes(active.pub.phase)||(active.pub.phase==="defense"&&active.pub.nomineeUid===uid)));}
  function messages(){
    if(!active?.pub)return [];
    const own=me();
    const system=active.channel==="public"?toArray(active.pub.publicLog):[];
    const chat=Object.values(active.chats[active.channel]||{}).map(m=>({...m,name:active.pub.players?.[m.uid]?.name||"플레이어"}));
    return [...system,...chat].map((m,i)=>({...m,n:i})).sort((a,b)=>(a.at||0)-(b.at||0)||a.n-b.n);
  }
  function logMarkup(){
    const msgs=messages();
    if(!msgs.length)return '<p class="gmp-chat-empty">아직 메시지가 없어.</p>';
    return msgs.map(x=>x.uid?'<div class="gmp-bubble '+(x.uid===uid?"self":"")+'"><b>'+esc(x.name)+(x.uid===uid?" · 나":"")+'</b><p>'+esc(x.text)+'</p></div>':
      '<article class="gmp-chat-event event-'+(eventLabels[x.event]?x.event:"notice")+'"><div class="gmp-event-meta"><b>'+esc(eventLabels[x.event]||"알림")+'</b><span>'+esc(x.day)+'일 차</span></div><p>'+esc(x.event==="report"?String(x.text).replace(/^기자의 보도:\s*/,""):x.text)+'</p></article>').join("");
  }
  function refreshLog(force=false){
    const el=dialog?.querySelector("#gm-online-messages");if(!el)return;
    const bottom=el.scrollHeight-el.scrollTop-el.clientHeight<80;
    el.innerHTML=logMarkup();if(force||bottom)el.scrollTop=el.scrollHeight;updateSpeech();
  }
  const introRemaining = pub => pub?.revision===0?Math.max(0,Math.ceil(((pub.introUntil||0)-now())/1000)):0;
  const REVEAL_MS=12000;
  function replayAvatar(a,k,p){return rankProfiles?.[k]?.avatar||p.avatar||a.pub?.players?.[k]?.avatar||{};}
  function replayAvatarSignature(a){return JSON.stringify(Object.entries(a.replayRoom?.players||{}).map(([k,p])=>[k,replayAvatar(a,k,p)]));}
  function finalRoleMarkup(a){
    const pub=a.pub;if(pub?.phase!=="ended")return "";
    const players=Object.entries(pub.players||{}).sort((x,y)=>x[1].id-y[1].id);
    const result=pub.winner==="mafia"?"마피아 팀 승리":pub.winner==="citizen"?"시민 팀 승리":"무승부";
    return `<section class="gm-role-result" role="dialog" aria-label="모든 플레이어 직업 공개"><div class="gm-result-card"><h2>${result}</h2><p>모든 플레이어 직업 공개</p><div class="gm-result-grid">${players.map(([k,p])=>{
      const role=ROLES[p.role];return `<div class="gm-result-player ${role?.team==="mafia"?"evil":"good"} ${p.alive?"":"dead"}"><div class="gmp-avatar">${safeAvatar(p.avatar)}</div><strong>${esc(p.name)}${k===uid?" (나)":""}</strong><span class="gm-result-role">${esc(role?.icon||"")} ${esc(role?.name||"미확인")}</span><small>${role?.team==="mafia"?"마피아 팀":"시민 팀"} · ${p.alive?"생존":"탈락"}</small></div>`;
    }).join("")}</div><p>${esc(a.rewardStatus||"보상 지급 확인 중…")}</p><p>${a.replay?"":"잠시 후 대기실로 자동 이동합니다."}</p><button type="button" data-action="result-close">결과 닫기</button></div></section>`;
  }
  function renderReplay(a){
    const room=a.replayRoom;if(active!==a||!room||!room.players?.[uid])return;
    const people=Object.entries(room.players),ready=people.filter(([,p])=>p.ready).length;
    a.replayProfileSignature=replayAvatarSignature(a);
    audio.phase("lobby");dialog.setAttribute("data-mode","waiting");
    dialog.innerHTML=`<div class="gmp-wrap gmp-live gm-replay-waiting"><header class="gmp-head"><div><span class="gmp-label">GANGMINI · 방 ${esc(a.id)}</span><h2>다시 시작 대기실</h2></div><button type="button" data-action="close">×</button></header><div class="gmp-status"><h3>준비 ${ready}/${people.length} · 최대 12명</h3><p>${esc(a.rewardStatus||"보상 확인 중")}</p></div><div class="gmp-players">${people.map(([k,p])=>`<div data-sticker-uid="${esc(k)}" class="gmp-person ${p.ready?"gm-ready":""}"><div class="gmp-avatar">${safeAvatar(replayAvatar(a,k,p))}</div><div class="gmp-personinfo"><b>${esc(p.nickname||"플레이어")}${k===uid?" (나)":""}</b><small>${levelText(k)?levelText(k)+" · ":""}${k===room.hostUid?"방장 · ":""}${p.ready?"✓ 준비 완료":"대기 중"}</small></div>${room.hostUid===uid&&k!==uid&&room.status==="waiting"?`<button type="button" class="gm-room-danger" data-action="replay-kick" data-uid="${esc(k)}">강퇴</button>`:""}</div>`).join("")}</div><div class="gmp-actions"><button type="button" data-action="replay-ready" ${a.rewardDone&&room.status==="waiting"?"":"disabled"}>${room.players[uid].ready?"준비 취소":"준비"}</button>${!a.rewardDone?'<button type="button" data-action="replay-reward">보상 다시 확인</button>':""}${room.hostUid===uid?`<button type="button" data-action="replay-start" ${allReady(people.map(([,p])=>p))&&!starting&&a.rewardDone&&["waiting","starting"].includes(room.status)?"":"disabled"}>${esc(starting?"게임 시작 중…":room.status==="starting"?"시작 복구 / 다시 시도":startLabel(people.map(([,p])=>p),"게임 다시 시작"))}</button>`:""}<button type="button" data-action="result-open">직업 결과 다시 보기</button><button type="button" data-action="replay-leave">방 나가기</button>${room.hostUid===uid&&room.status==="waiting"?'<button type="button" class="gm-room-danger" data-action="replay-delete">방 삭제</button>':""}</div></div>`;
    syncWaitingChat(dialog.querySelector(".gm-replay-waiting"),room);
    if(a.showResult)dialog.insertAdjacentHTML("beforeend",finalRoleMarkup(a));
  }
  function replayTick(a){
    if(!a.endSeen)a.endSeen=now();
    if(!a.replayWired){a.replayWired=true;a.offs.push(onValue(ref(db,"mafiaRooms/"+a.id),snap=>{if(active!==a)return;a.replayRoom=snap.val();if(a.replayRoom?.lastCompletedAt===a.pub.createdAt&&a.replayRoom.status!=="playing"&&a.replayRoom.players?.[uid]){if(!a.replay)a.showResult=false;a.replay=true;renderReplay(a);}else if(a.replay){disposeWaitingChat();if(!a.replayRoom?.players?.[uid]){
      const kicked=!!a.replayRoom?.kicked?.[uid];forget(a.id);
      if(!a.rewardDone)claimReward(a);
      if(dialog.open)dialog.close();
      if(!a.leaving)alert(kicked?"방장에 의해 강제 퇴장됐어.":"방이 삭제되었거나 더 이상 참가 중이 아니야.");
    }else schedule();}},console.error));}
    if(a.replay){audio.phase("lobby");return;}
    if(isHost()&&connected&&now()-a.endSeen>=REVEAL_MS&&!a.resetBusy&&a.replayRoom?.status==="playing"&&a.replayRoom.lastCompletedAt!==a.pub.createdAt){a.resetBusy=true;runTransaction(ref(db,"mafiaRooms/"+a.id),room=>{if(!room||room.hostUid!==uid||room.status!=="playing"||room.lastCompletedAt===a.pub.createdAt)return;room.status="waiting";room.lastCompletedAt=a.pub.createdAt;for(const p of Object.values(room.players||{}))p.ready=false;return room;},{applyLocally:false}).catch(console.error).finally(()=>a.resetBusy=false);}
  }
  function clock(){
    if(!active?.pub)return;
    const remaining=Math.max(0,Math.ceil((active.pub.deadline-now())/1000));
    const a=active;
    if(a.pub.phase==="ended"){
      if(connected&&!a.rewardDone&&!a.rewardBusy&&Date.now()>=(a.nextRewardRetry||0))claimReward(a);
      replayTick(a);if(a.replay)return;
    }
    const intro=introRemaining(a.pub), overlay=dialog?.querySelector("#gm-role-intro");
    if(overlay&&!intro){render();return;}
    audio.phase(intro?"intro":a.pub.phase);if(!intro&&a.pub.phase!=="ended")audio.tick(a.pub.revKey,remaining);
    const ic=dialog?.querySelector("#gm-role-intro-clock");if(ic)ic.textContent=intro+"초";
    const vc=dialog?.querySelector("#gm-verdict-clock");if(vc)vc.textContent=remaining+"초";
    const e=dialog?.querySelector("#gm-online-clock");
    if(e)e.textContent=!connected?"재연결 중":a.pub.phase==="ended"?"완료":isHost()&&a.hostError?"방장 연결 오류":isHost()&&!a.hostReady?"방장 데이터 연결 중":isHost()&&a.pending?"단계 진행 중…":intro?"직업 공개 · "+intro+"초":remaining?remaining+"초":isHost()&&a.advanceError?"진행 재시도 중":"방장 진행 대기";
    if(connected&&isHost()&&a.hostReady&&!a.pending&&a.pub.phase!=="ended"&&remaining===0&&Date.now()>=(a.nextRetry||0))advance(false);
  }
  function animateScene(a){
    const p=a.pub, previous=a.visualPhase, old=a.visualAlive;
    const alive=Object.fromEntries(Object.entries(p.players||{}).map(([k,x])=>[k,x.alive]));
    const fallen=old?Object.entries(p.players||{}).filter(([k,x])=>old[k]===true&&!x.alive):[];
    const contact=a.visualContact===false&&a.view.mafiaChat&&a.view.role==="spy";
    a.visualPhase=p.phase;a.visualAlive=alive;a.visualContact=!!a.view.mafiaChat;
    let title="",detail="",accent="#e8d2ff",avatar=null;
    if(previous&&previous!==p.phase){
      const labels={night:["밤이 되었습니다","마피아와 직업 능력의 시간","#b8a1ff"],day:["아침이 밝았습니다","토론을 시작하세요","#f4d28b"],defense:["최후의 반론",p.players?.[p.nomineeUid]?.name||"", "#ffb3bc"],ended:[p.winner==="draw"?"무승부":ROLES[a.view.role]?.team===p.winner?"VICTORY":"DEFEAT","게임 종료", "#f4d28b"]};
      if(labels[p.phase]) [title,detail,accent]=labels[p.phase];
      if(p.phase==="defense")avatar=p.players?.[p.nomineeUid]?.avatar;
    }
    if(fallen.length&&p.phase!=="ended"){title=previous==="verdict"?"처형되었습니다":"사망자 발생";detail=fallen.map(([,x])=>x.name).join(", ");accent="#ff8094";avatar=fallen[0][1].avatar;}
    if(contact){title="접선 성공";detail="마피아 비밀 채팅이 활성화되었습니다";accent="#ff8094";}
    if(title&&!introRemaining(p)){a.visualScene={title,detail,accent,avatar,until:Date.now()+1650};}
    const scene=a.visualScene;
    if(scene&&scene.until>Date.now()){
      const node=D.createElement("div");node.className="gm-cinematic";node.setAttribute("aria-hidden","true");node.style.setProperty("--gm-accent",scene.accent);node.style.animationDelay=`-${(1650-(scene.until-Date.now()))/1000}s`;
      node.innerHTML=`${scene.avatar?`<div class="gmp-avatar">${safeAvatar(scene.avatar)}</div>`:""}<strong>${esc(scene.title)}</strong><span>${esc(scene.detail)}</span>`;dialog.append(node);setTimeout(()=>node.remove(),Math.max(0,scene.until-Date.now()));
    }
    const intro=dialog.querySelector("#gm-role-intro .gmp-verdict-card");if(intro&&!a.visualIntro){intro.classList.add("gm-reveal");a.visualIntro=true;}
    updateSpeech();
  }
  function updateSpeech(){
    if(!active||!dialog)return;
    dialog.querySelectorAll(".gm-talk").forEach(n=>n.remove());
    const a=active;if(a.pub.phase==="night"&&(!a.view.mafiaChat||a.channel!=="mafia"||!me()?.alive))return;
    if(a.channel==="dead"&&me()?.alive)return;
    const latest={};for(const m of Object.values(a.chats[a.channel]||{})){if(m.uid&&typeof m.at==="number"&&now()-m.at<4000&&(!latest[m.uid]||latest[m.uid].at<m.at))latest[m.uid]=m;}
    for(const [k,m] of Object.entries(latest)){const p=a.pub.players?.[k];if(!p)continue;const card=dialog.querySelector(`.gmp-board [data-id="${Number(p.id)}"]`);if(!card)continue;const n=D.createElement("span");n.className="gm-talk";n.textContent=String(m.text||"").slice(0,32);card.append(n);setTimeout(()=>n.remove(),Math.max(0,4000-(now()-m.at)));}
  }
  function render(){
    const a=active;if(!a||!a.pub||!a.view||a.pub.revision!==a.view.revision||!me())return;
    if(a.replay){renderReplay(a);return;}
    const pub=a.pub,v=a.view,own=me(),r=ROLES[v.role];if(!r)return;
    const focus=D.activeElement?.matches?.("textarea[data-chat-input]");
    const boardScroll=dialog.querySelector(".gmp-board .gmp-players")?.scrollTop||0;
    const players=Object.entries(pub.players).sort((x,y)=>x[1].id-y[1].id);
    const ended=pub.phase==="ended",dead=!own.alive,night=pub.phase==="night",vote=pub.phase==="vote",defense=pub.phase==="defense",verdict=pub.phase==="verdict",nominee=pub.players?.[pub.nomineeUid],hasTarget=Object.values(v.eligible||{}).some(Boolean);
    const hideChat=night&&!dead&&!v.mafiaChat;
    const teamPicks=night&&!dead&&v.mafiaChat?Object.entries(a.teamTargets||{}).filter(([k,x])=>x&&isTargetId(x.target)&&players.some(([,p])=>p.alive&&String(p.id)===x.target)):[];
    const finalPick=[...teamPicks].sort((x,y)=>(Number(y[1].at)||0)-(Number(x[1].at)||0)||(pub.players[y[0]]?.id||0)-(pub.players[x[0]]?.id||0))[0];
    const publicChat=a.channel==="public",writable=canSend(),latest=toArray(v.privateLog).slice(-1)[0];
    const targetName=players.find(([k,p])=>p.id===a.selection)?.[1].name;
    const submitted=a.submission?.target;
    const instructions=ended?"게임이 종료됐어.":dead?"탈락했어. 사망자 채팅에서 대화하고 관전할 수 있어.":pub.phase==="day"?"생존자와 추리하고 토론해.":defense?(pub.nomineeUid===uid?"지금은 네가 반론할 시간이야. 채팅창에 반론을 입력해.":(nominee?.name||"지목된 사람")+"의 반론을 듣는 중이야."):verdict?(pub.nomineeUid===uid?"다른 플레이어의 찬반 투표를 기다려 줘.":(nominee?.name||"지목된 사람")+"의 처형에 찬성 또는 반대해 줘."):hasTarget?(night?r.action:"투표")+"할 대상을 선택하고 확정해. 미제출 시 기권 처리돼.":"이번 단계에서 선택할 대상이 없어.";
    const hint=publicChat?(dead?"생존자 채팅은 읽기만 가능해.":defense?(pub.nomineeUid===uid?"최후의 반론 · 지금 너만 발언할 수 있어.":"최후의 반론 · 지목된 사람만 발언할 수 있어."):verdict?"찬반 투표 중 · 채팅은 읽기만 가능해.":night?"밤에는 생존자 채팅을 읽기만 할 수 있어.":"생존자 채팅 · 낮과 투표 중에 대화할 수 있어."):a.channel==="mafia"?"마피아 팀 비밀 채팅 · 밤에만 대화 가능":"사망자끼리만 대화할 수 있어.";
    dialog.setAttribute("data-mode","live");viewport();
    dialog.innerHTML=`<div class="gmp-wrap gmp-live">
      <header class="gmp-head"><div><span class="gmp-label">GANGMINI · 실시간 멀티플레이 · V5.4 · 방 ${esc(a.id)}</span><h2>마피아 ${players.length}인 게임</h2></div><button class="gmp-close" type="button" data-action="close" aria-label="닫기">×</button></header>
      <div class="gmp-status ${esc(pub.phase)}"><div class="gmp-status-left"><span class="gmp-label">${pub.day}일 차</span><h3>${phaseNames[pub.phase]}</h3><span class="gmp-role-note">${r.icon} ${r.name} · ${dead?"탈락":"생존"}</span></div><span class="gmp-clock" id="gm-online-clock"></span></div>
      ${ended?`<div class="gmp-end"><h3>${pub.winner==="mafia"?"마피아 팀 승리":pub.winner==="citizen"?"시민 팀 승리":"무승부"}</h3><p>${esc(a.rewardStatus||"보상 지급 확인 중…")}</p><button type="button" data-action="result-open">직업 결과 보기</button>${!a.rewardDone?`<button type="button" data-action="reward" ${a.rewardBusy?"disabled":""}>보상 다시 확인</button>`:""}</div>`:""}
      <div class="gmp-controls">
       <div class="gmp-actionbar"><p>${esc(instructions)}</p><div class="gmp-actions">
        ${!ended&&own.alive&&(night||vote)&&hasTarget?`<strong>${submitted!==undefined?"✓ 제출 완료 · ":""}${esc(targetName||(submitted==="skip"?"기권":players.find(([,p])=>String(p.id)===submitted)?.[1].name)||"선택 없음")}</strong><button data-action="submit-target" type="button" class="gmp-primary" ${targetName&&connected?"":"disabled"}>선택 확정</button><button type="button" data-action="skip" ${connected?"":"disabled"}>기권</button>`:""}

        ${isHost()&&!ended?`<button type="button" data-action="advance" ${connected?"":"disabled"}>${night?"밤 결과 확인":vote?"투표 결과 확인":defense?"반론 종료":verdict?"찬반 결과 확인":"투표 시작"}</button>`:""}
       </div></div>
       <nav class="gmp-mobile-tabs" aria-label="게임 화면">${["board","chat","info"].map((key,i)=>hideChat&&key==="chat"?"":`<button type="button" data-action="view" data-view="${key}" aria-pressed="${a.mobile===key}">${["게임판",dead?"사망자 채팅":"채팅","내 정보"][i]}</button>`).join("")}</nav>
      </div>
      <div class="gmp-workspace" data-view="${a.mobile}" data-info-open="${a.info}">
       <section class="gmp-board${night&&!dead&&v.mafiaChat?" gm-has-team-picks":""}" aria-label="플레이어" style="--gm-player-rows:${Math.ceil(players.length/2)}"><div class="gmp-boardhead"><h3>참가자 ${players.length}명</h3><small>생존 ${players.filter(([,p])=>p.alive).length} · 탈락 ${players.filter(([,p])=>!p.alive).length}</small></div>
        ${night&&!dead&&v.mafiaChat?`<div class="gm-team-picks" style="color:#f2c478">🔪 공격 현황 · ${teamPicks.map(([k,x])=>esc(pub.players[k]?.name||"마피아")+" → "+esc(players.find(([,p])=>String(p.id)===x.target)?.[1].name||"?")).join(" / ")||"아직 선택 없음"}${finalPick?`<br>최종 공격 예정: ${esc(players.find(([,p])=>String(p.id)===finalPick[1].target)?.[1].name||"?")}`:""}</div>`:""}<div class="gmp-players">${players.map(([k,p])=>{
          const role=k===uid?r:ended?ROLES[p.role]:null;
          const known=v.known?.[p.id],clue=!role&&known?(known==="mafia-team"?"마피아 팀":known==="citizen"?"시민 팀":ROLES[known]?.name):"";
          return `<button class="gmp-person ${p.alive?"":"dead"} ${(defense||verdict)&&k===pub.nomineeUid?"nominee":""}" type="button" data-action="target" data-id="${p.id}" aria-pressed="${a.selection===p.id}" ${eligible(p.id)&&!ended?"":"disabled"}><div class="gmp-avatar">${safeAvatar(p.avatar)}</div>${(defense||verdict)&&pub.lastVote?.day===pub.day&&Number(pub.lastVote?.counts?.[p.id])>0?`<span class="gm-votes">${Number(pub.lastVote.counts[p.id])}표</span>`:""}<div class="gmp-personinfo"><span class="gmp-slotnum">${String(p.id+1).padStart(2,"0")}${k===uid?" · ME":k===pub.hostUid?" · 방장":""}${levelText(k)?" · "+levelText(k):""}</span><b>${esc(p.name)}${k===uid?" (나)":""}</b>${role?`<small class="gmp-role-${role.team==="mafia"?"evil":"good"}">${esc(role.name)}</small>`:""}${teamPicks.filter(([,x])=>x.target===String(p.id)).map(([k])=>`<small style="color:${k===uid?"#ff8094":"#f2c478"};font-weight:800">◎ ${k===uid?"내 선택":esc(pub.players[k]?.name||"동료")+" 선택"}</small>`).join("")}<small class="gmp-person-state">${(defense||verdict)&&k===pub.nomineeUid?"반론 대상":p.alive?"생존":"탈락"}</small>${clue?`<small>확인: ${esc(clue)}</small>`:""}</div></button>`;
        }).join("")}</div></section>
        <div class="gmp-bottom">
         <aside class="gmp-info"><div class="gmp-info-top"><div class="gmp-avatar">${safeAvatar(own.avatar)}</div><div class="gmp-info-copy"><h3>내 정보</h3><strong>${esc(own.name)}</strong><small class="gmp-role-${r.team==="mafia"?"evil":"good"}">${r.icon} ${r.name} · ${r.team==="mafia"?"마피아 팀":"시민 팀"}</small></div></div><p>${esc(r.help)}</p><section class="gmp-box gmp-private"><h3>내 능력 결과 · 비공개</h3><div class="gmp-log">${toArray(v.privateLog).map(x=>`<p><small>${x.day}일</small> · ${esc(x.text)}</p>`).join("")}</div></section></aside>
         <aside class="gmp-chat-panel" ${hideChat?'style="display:none!important"':""} aria-label="게임 채팅" data-channel="${a.channel}"><div class="gmp-chat-head"><h3>${publicChat?"💬 생존자 채팅":a.channel==="mafia"?"🔪 마피아 비밀 채팅":"👻 사망자 채팅"}</h3><div class="gmp-chat-tools"><button class="gmp-expand" type="button" data-action="info" aria-expanded="${a.info}">${a.info?"내 정보 닫기":"내 정보"}</button><div class="gmp-chat-tabs">${night&&!dead?"":`<button type="button" data-action="channel" data-channel="public" aria-pressed="${publicChat}">생존자</button>`}${v.mafiaChat&&night&&!dead?`<button type="button" data-action="channel" data-channel="mafia" aria-pressed="${a.channel==="mafia"}">마피아</button>`:""}${dead?`<button type="button" data-action="channel" data-channel="dead" aria-pressed="${!publicChat}">사망자</button>`:""}</div></div></div>
         <p class="gmp-chat-hint">${esc(hint)}</p><div class="gmp-private-preview"><strong>🔒 내 능력 결과</strong><span>${esc(latest?.text||"아직 결과가 없어.")}</span></div>
         <div class="gmp-chat-log" id="gm-online-messages" role="log" aria-live="polite">${logMarkup()}</div>
         <form class="gmp-discuss" data-form="chat"><textarea name="message" data-chat-input maxlength="300" rows="2" autocomplete="off" enterkeyhint="send" aria-label="채팅 메시지" placeholder="${writable?"메시지 입력…":"현재 채팅에서는 보낼 수 없어."}" ${writable?"":"disabled"}>${esc(a.drafts[a.channel]||"")}</textarea><button type="submit" ${writable&&connected?"":"disabled"}>전송</button></form><small class="gmp-chat-keyhint">Enter 전송 · Shift+Enter 줄바꿈</small></aside></div>
      </div><div class="gmp-toolrow"><span class="gmp-label">${connected?"연결됨":"연결 끊김 · 재접속 중"} · 방장 진행 방식</span><button type="button" data-action="close">🌳 광장으로 · 재접속 가능</button></div>
    </div>${verdict?`<section class="gmp-verdict-overlay" role="group" aria-label="최종 찬반 투표"><div class="gmp-verdict-card"><span class="gmp-label">FINAL VOTE</span><h2>최종 찬반 투표</h2><div class="gmp-verdict-clock" id="gm-verdict-clock">7초</div><div class="gmp-avatar">${safeAvatar(nominee?.avatar)}</div><h3>${esc(nominee?.name||"지목된 플레이어")}</h3><p>이 플레이어를 처형하시겠습니까?</p>${own.alive&&pub.nomineeUid!==uid&&eligible("yes")?`<div class="gmp-verdict-buttons"><button type="button" class="gmp-verdict-yes" data-action="verdict" data-choice="yes" ${connected&&!submitted&&!a.submitting?"":"disabled"}>찬성 · 처형</button><button type="button" class="gmp-verdict-no" data-action="verdict" data-choice="no" ${connected&&!submitted&&!a.submitting?"":"disabled"}>반대 · 생존</button></div><p>${submitted?"✓ "+(submitted==="yes"?"찬성":"반대")+" 제출 완료":"한 번만 투표할 수 있어."}</p>`:`<p>${dead?"관전 중":"반론 대상자는 투표할 수 없어."}</p>`}<small>시간이 끝나면 결과가 공개돼.</small></div></section>`:""}`;
    if(pub.phase==="extend")dialog.insertAdjacentHTML("beforeend",`<section class="gmp-verdict-overlay" role="dialog" aria-label="낮 시간 연장 투표"><div class="gmp-verdict-card"><span class="gmp-label">DAY ${pub.day} · 토론 시간 종료</span><h2>낮 시간을 연장하시겠습니까?</h2><p>과반수가 찬성하면 30초 연장됩니다.</p><div class="gmp-verdict-clock" id="gm-verdict-clock">7초</div>${own.alive&&eligible("yes")?`<div class="gmp-verdict-buttons"><button type="button" style="background:#205747" data-action="verdict" data-choice="yes" ${connected&&!submitted&&!a.submitting?"":"disabled"}>찬성 · 30초 연장</button><button type="button" style="background:#a72b43" data-action="verdict" data-choice="no" ${connected&&!submitted&&!a.submitting?"":"disabled"}>반대 · 지목 투표</button></div><p>${submitted?"✓ 제출 완료":"한 번만 투표할 수 있어."}</p>`:"<p>관전 중</p>"}<small>오늘의 연장 기회 1/1</small></div></section>`);
    if(introRemaining(pub))dialog.insertAdjacentHTML("beforeend",`<section id="gm-role-intro" class="gmp-verdict-overlay" role="dialog" aria-modal="true" aria-label="내 직업 공개"><div class="gmp-verdict-card" style="--role-color:${r.team==="mafia"?"#ff526e":"#8cdcb6"};border-color:var(--role-color)"><span class="gmp-label">YOUR ROLE · 당신의 직업은</span><div style="font-size:72px;line-height:1.3">${r.icon}</div><h2 style="font-size:36px;color:var(--role-color)">${esc(r.name)}</h2><strong style="color:var(--role-color)">${r.team==="mafia"?"마피아 팀":"시민 팀"}</strong><p>${esc(r.help)}</p><small>잠시 후 밤이 시작됩니다.</small><div class="gmp-verdict-clock" id="gm-role-intro-clock">${introRemaining(pub)}초</div></div></section>`);
    if(ended&&(!a.resultDismissed||a.showResult))dialog.insertAdjacentHTML("beforeend",finalRoleMarkup(a));
    const boardGrid=dialog.querySelector(".gmp-board .gmp-players");if(boardGrid)boardGrid.scrollTop=boardScroll;
    const log=dialog.querySelector("#gm-online-messages");if(log)log.scrollTop=log.scrollHeight;
    if(focus&&writable){const input=dialog.querySelector("textarea[data-chat-input]");if(input?.offsetParent!==null){input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length);}}
    animateScene(a);
    clock();
  }
  function onClick(e){
    const b=e.target.closest("[data-action]");if(!b||b.disabled||!active)return;
    const a=active;
    if(b.dataset.action==="result-open"){if(a.pub?.phase==="ended"){a.showResult=true;render();}return;}
    if(b.dataset.action==="result-close"){a.showResult=false;a.resultDismissed=true;render();return;}
    if(a.replay){
      switch(b.dataset.action){
        case "replay-ready":if(a.rewardDone)root.guildFirebase.setMafiaReady(a.id,!a.replayRoom?.players?.[uid]?.ready).catch(report);break;
        case "replay-start":startRoom(a.id);break;
        case "replay-reward":claimReward(a);break;
        case "replay-kick":{
          const target=b.dataset.uid,room=a.replayRoom,name=room?.players?.[target]?.nickname||"플레이어";
          if(room?.hostUid!==uid||!room.players?.[target]||target===uid||!confirm(name+"님을 강제 퇴장시킬까?"))break;
          b.disabled=true;root.guildFirebase.kickMafiaPlayer(a.id,target).catch(report).finally(()=>b.disabled=false);break;
        }
        case "replay-delete":
          if(a.replayRoom?.hostUid===uid&&confirm("이 방을 삭제하면 모든 참가자가 퇴장해. 삭제할까?")){
            b.disabled=true;a.leaving=true;
            (async()=>{if(!a.rewardDone){await claimReward(a);if(!a.rewardDone)throw Error(a.rewardStatus||"보상 확인 후 다시 시도해 줘.");}await root.guildFirebase.deleteMafiaRoom(a.id);forget(a.id);if(active===a&&dialog.open)dialog.close();})().catch(report).finally(()=>{b.disabled=false;a.leaving=false;});
          }break;
        case "replay-leave":if(confirm("방에서 나갈까?")){
          b.disabled=true;a.leaving=true;
          (async()=>{if(!a.rewardDone){await claimReward(a);if(!a.rewardDone)throw Error(a.rewardStatus||"보상 저장을 확인한 후 다시 시도해 줘.");}await leaveWaitingRoom(a.id);if(active===a&&dialog.open)dialog.close();})().catch(report).finally(()=>{b.disabled=false;a.leaving=false;});
        }break;
        case "close":dialog.close();location.hash="lounge";break;
      }return;
    }
    if(introRemaining(a.pub))return;
    switch(b.dataset.action){
      case "reward":if(a.pub.phase==="ended")claimReward(a);break;
      case "close":if(confirm("게임 화면을 닫을까? 같은 계정으로 이어서 들어올 수 있어.")){dialog.close();location.hash="lounge";}break;
      case "view":a.mobile=b.dataset.view;render();break;
      case "info":a.info=!a.info;render();break;
      case "channel":if(me().alive&&a.pub.phase==="night"&&b.dataset.channel!=="mafia")return;if(b.dataset.channel==="mafia"&&(!a.view.mafiaChat||a.pub.phase!=="night"||!me().alive))return;if(b.dataset.channel==="dead"&&me().alive)return;a.channel=b.dataset.channel;render();break;
      case "target":if(eligible(b.dataset.id)){a.selection=Number(b.dataset.id);render();}break;
      case "submit-target":if(eligible(a.selection))submitTarget(String(a.selection));break;
      case "skip":submitTarget("skip");break;
      case "verdict":if(["verdict","extend"].includes(a.pub.phase)&&eligible(b.dataset.choice))submitTarget(b.dataset.choice);break;
      case "advance":if(isHost()&&(now()>=a.pub.deadline||confirm("아직 시간이 남았어. 다음 단계로 진행할까?")))advance(true);break;
    }
  }
  async function onSubmit(e){
    if(!e.target.matches('form[data-form="chat"]'))return;e.preventDefault();
    if(!connected||!canSend())return;
    const a=active,input=e.target.elements.message,text=input.value.trim().slice(0,300),ch=a.channel;
    if(!text||a.sending)return;
    a.sending=true;a.drafts[ch]="";input.value="";input.focus({preventScroll:true});
    try{await push(ref(db,chatPath(a.id,ch)),{uid,text,at:serverTimestamp()});}
    catch(err){if(!a.drafts[ch]){a.drafts[ch]=text;if(a.channel===ch)input.value=text;}report(err);}finally{a.sending=false;}
  }
  async function submitTarget(target){
    const a=active;if(!a||introRemaining(a.pub)||!connected||a.submitting||!me()?.alive||!["night","vote","verdict","extend"].includes(a.pub.phase))return;
    if(target!=="skip"&&!eligible(target))return;
    if(["verdict","extend"].includes(a.pub.phase)&&(a.submission||now()>=a.pub.deadline||!["yes","no"].includes(target)))return;
    const rev=a.pub.revKey;
    a.submitting=true;
    try{
      await set(ref(db,path(a.id)+"/inputs/"+rev+"/"+uid),{target,at:serverTimestamp()});
      if(active===a&&a.pub.revKey===rev){a.submission={target};audio.play("ready");render();}
    }catch(err){
      console.error("GANGMINI 능력 제출 오류",err);
      if(active===a){
        try{
          const fresh=await get(ref(db,path(a.id)+"/public"));
          if(fresh.val()?.revKey!==rev){alert("이미 다음 단계로 넘어갔어. 이번 선택은 제출되지 않았어.");return;}
        }catch{}
        report(Error("능력 제출에 실패했어. V3 Firebase 규칙이 게시되었는지 확인해 줘. ("+(err.code||err.message)+")"));
      }
    }finally{a.submitting=false;}
  }
  // Keep a complete, authorized host-only listener alive before calling transaction.
  // A transaction can initially receive null if this location is not cached.
  function wireHost(a){
    if(a.pub.hostUid!==uid||a.hostWired)return;
    a.hostWired=true;
    a.offs.push(onValue(ref(db,path(a.id)),snap=>{
      if(active!==a)return;
      const value=snap.val();
      if(value?.public?.phase==="night"&&!value.engine?.spyContact&&!a.contactBusy){const spy=toArray(value.engine?.players).find(p=>p.role==="spy"&&p.alive);const t=value.inputs?.[value.public.revKey]?.[spy?.uid]?.target;if(spy&&isTargetId(t)&&toArray(value.engine.players).some(p=>p.id===Number(t)&&p.role==="mafia"&&p.alive)){a.contactBusy=true;runTransaction(ref(db,path(a.id)),m=>{if(!m||m.public.phase!=="night"||m.engine.spyContact)return;const st=normalizeState(m.engine),sp=st.players.find(p=>p.role==="spy"&&p.alive),target=m.inputs?.[m.public.revKey]?.[sp?.uid]?.target;if(!sp||!st.players.some(p=>String(p.id)===target&&p.role==="mafia"&&p.alive))return;st.spyContact=true;for(const ally of st.players.filter(p=>p.role==="mafia")){ally.known[sp.id]="spy";sp.known[ally.id]="mafia";secret(st,ally,"스파이와 접선했어!");}secret(st,sp,"마피아와 접선했어! 비밀 채팅에 참여할 수 있어.");const next=buildMatch(m.meta,st,m.public.revision,now());m.engine=next.engine;m.views=next.views;return m;},{applyLocally:false}).catch(console.error).finally(()=>{a.contactBusy=false;});}}
      a.hostReady=Boolean(value?.engine&&value?.public&&value?.meta?.hostUid===uid);
      a.hostError=a.hostReady?null:"게임 전체 데이터를 불러오지 못했어.";
      if(a.hostReady&&value.public.revision!==a.lastHostRev){a.lastHostRev=value.public.revision;a.advanceError=null;}
      clock();
    },err=>{
      if(active!==a)return;a.hostReady=false;a.hostError=err.code||err.message;
      console.error("GANGMINI 방장 데이터 읽기 오류",err);clock();
    }));
  }
  async function advance(manual){
    const a=active;if(!a||introRemaining(a.pub)||!isHost()||a.pending||!connected||a.pub.phase==="ended")return;
    if(!a.hostReady){
      if(manual)report(Error(a.hostError?"방장 데이터 접근 실패: "+a.hostError:"방장 데이터 연결 중이야. 잠시 기다려 줘."));
      return;
    }
    a.pending=true;const expected=a.pub.revision;
    try{
      const result=await runTransaction(ref(db,path(a.id)),m=>{
        if(!m||!m.public||!m.engine||m.public.revision!==expected||m.meta.hostUid!==uid||((!manual||m.public.phase==="extend")&&now()<m.public.deadline))return;
        return advanceMatch(m,now());
      },{applyLocally:false});
      if(!result.committed){
        const fresh=await get(ref(db,path(a.id)));
        if(fresh.val()?.public?.revision===expected)throw Error("단계 저장이 완료되지 않았어. 다시 시도해 줘.");
      }
      a.advanceError=null;
    }catch(err){
      console.error("GANGMINI 단계 진행 오류",err);a.advanceError=err.code||err.message;a.nextRetry=Date.now()+3000;
      if(manual)report(Error("단계 진행에 실패했어. ("+(err.code||err.message)+")"));
    }finally{a.pending=false;}
  }
  function wirePhase(a){
    if(a.inputRev===a.pub.revKey)return;
    a.inputRev=a.pub.revKey;const inputRev=a.inputRev;a.selection=null;a.submission=null;
    if(a.inputOff)a.inputOff();
    a.inputOff=onValue(ref(db,path(a.id)+"/inputs/"+a.pub.revKey+"/"+uid),snap=>{
      if(active!==a||a.inputRev!==inputRev)return;a.submission=snap.val();render();
    },err=>console.error(err));
  }
  async function claimReward(a){
    if(a.rewardBusy||a.rewardDone||!connected||a.pub?.phase!=="ended"||!a.pub.createdAt)return;
    if(!a.miniSent){a.miniSent=true;root.dispatchEvent(new CustomEvent("mini-match",{detail:a.id}));}
    a.rewardBusy=true;
    a.nextRewardRetry=Date.now()+4500;
    const pub=a.pub,host=pub.hostUid===uid;
    const amount=pub.winner==="draw"?75:ROLES[a.view.role]?.team===pub.winner?150:50;
    try{
      // Preserve the original coin transaction and its anti-duplicate receipt.
      const coinTask=(async()=>{
        if(a.coinDone)return;
        try{
          const loc=ref(db,"economy/"+uid);
          const initial=await get(loc);
          if(!initial.exists()&&root.guildFirebase?.getMyEconomy)await root.guildFirebase.getMyEconomy();
          const result=await runTransaction(loc,e=>{
            if(!e||!Number.isFinite(e.coins)||Number(e.rewardReceipt?.createdAt||0)>=pub.createdAt)return;
            return {...e,coins:e.coins+amount,rewardReceipt:{room:a.id,createdAt:pub.createdAt}};
          },{applyLocally:false});
          const value=result.snapshot.val();
          if(result.committed||(value?.rewardReceipt?.createdAt===pub.createdAt&&value?.rewardReceipt?.room===a.id)){a.coinDone=true;a.coinText="+"+amount+" COIN";}
          else if(Number(value?.rewardReceipt?.createdAt||0)>pub.createdAt){a.coinDone=true;a.coinText="이전 코인 보상 기간 종료";}
          else a.coinText="코인 계정 확인 필요";
        }catch(err){a.coinText="코인 저장 실패";console.error("코인",err);}
      })();
      const xpTask=(async()=>{
        if(!a.xpDone){
          try{
            const result=await creditProgress(uid,pub,a.id);
            a.xpDone=true;
            a.xpText=result.older?"이전 XP 기간 종료":"+"+result.xp+" XP · Lv. "+result.after.level+(result.after.level>result.before.level?" (레벨 UP!)":"");
          }catch(err){a.xpText="경험치 저장 실패";console.error("경험치",err);}
        }
        // Original host credits the other seven players, even disconnected
        // participants. Self-claims are safe if both execute concurrently.
        if(host&&!a.hostXpDone){
          const others=Object.keys(pub.players||{}).filter(k=>k!==uid);
          const results=await Promise.allSettled(others.map(k=>creditProgress(k,pub,a.id)));
          a.hostXpDone=results.every(r=>r.status==="fulfilled");
          for(const row of results)if(row.status==="rejected")console.error("랭킹 정산",row.reason);
        }
      })();
      await Promise.all([coinTask,xpTask]);
      a.rewardDone=Boolean(a.coinDone&&a.xpDone&&(!host||a.hostXpDone));
      a.rewardStatus=[a.coinText||"코인 확인 중",a.xpText||"XP 확인 중",host&&!a.hostXpDone?"길드 랭킹 저장 재시도 중":""].filter(Boolean).join(" · ")+(a.rewardDone?" · 보상 완료":"");
    }catch(err){a.rewardStatus="보상 확인 실패 · 다시 확인해 줘.";console.error(err);}
    finally{a.rewardBusy=false;if(active===a)render();}
  }
  function wireTeamTargets(a){
    const allowed=a.pub.phase==="night"&&me()?.alive&&a.view.mafiaChat;
    const ids=allowed?Object.entries(a.pub.players||{}).filter(([k,p])=>p.alive&&(k===uid?a.view.role==="mafia":a.view.known?.[p.id]==="mafia")).map(([k])=>k):[];
    const key=allowed?a.pub.revKey+":"+ids.join(","):"";
    if(a.teamKey===key)return;
    for(const off of a.teamOffs||[])off();a.teamOffs=[];a.teamTargets={};a.teamKey=key;
    for(const k of ids)a.teamOffs.push(onValue(ref(db,path(a.id)+"/inputs/"+a.pub.revKey+"/"+k),snap=>{
      if(active!==a||a.teamKey!==key)return;
      a.teamTargets[k]=snap.val();render();
    },console.error));
  }
  function maybeRender(a){
    if(active!==a||!a.pub||!a.view||a.pub.revision!==a.view.revision||!me())return;
    if(a.revision!==a.pub.revision){
      if(a.revision!==null&&a.aliveCount>Object.values(a.pub.players||{}).filter(p=>p.alive).length)audio.play("death");
      a.aliveCount=Object.values(a.pub.players||{}).filter(p=>p.alive).length;
      a.revision=a.pub.revision;wirePhase(a);
      if(a.pub.phase==="ended")claimReward(a);
      if(a.pub.phase==="ended")audio.play((a.pub.winner==="mafia")===(["mafia","spy"].includes(a.view.role))?"win":"lose");
      if(me().alive&&a.pub.phase==="defense")a.channel="public";
      a.mobile=me().alive?(["day","defense","verdict"].includes(a.pub.phase)?"chat":"board"):"chat";
    }
    wireTeamTargets(a);
    const mafiaAccess=me().alive&&a.view.mafiaChat&&a.pub.phase==="night";
    if(mafiaAccess&&a.channel!=="mafia"){a.channel="mafia";a.mobile="chat";}
    if(mafiaAccess&&!a.mafiaOff){a.mafiaOff=onValue(query(ref(db,chatPath(a.id,"mafia")),limitToLast(250)),snap=>{if(active===a){a.chats.mafia=snap.val()||{};if(a.channel==="mafia")refreshLog();}},console.error);}
    if(!mafiaAccess&&me().alive&&a.pub.phase==="night"&&a.mobile==="chat")a.mobile="board";
    if(!mafiaAccess&&a.mafiaOff){a.mafiaOff();a.mafiaOff=null;a.chats.mafia={};if(a.channel==="mafia")a.channel="public";}
    if(!me().alive&&!a.ghostOff){
      a.channel="dead";a.mobile="chat";
      a.ghostOff=onValue(query(ref(db,chatPath(a.id,"dead")),limitToLast(250)),snap=>{if(active===a){a.chats.dead=snap.val()||{};if(a.channel==="dead")refreshLog();}},err=>console.error(err));
    }
    render();
  }
  let opening=false;
  async function openMatch(raw){
    const id=code(raw);if(id.length!==6||opening||active?.id===id)return;
    opening=true;
    try{
      const [p,v]=await Promise.all([get(ref(db,path(id)+"/public")),get(ref(db,path(id)+"/views/"+uid))]);
      if(!p.exists()||!v.exists())throw Error("참가한 게임이 없거나 아직 시작 전이야.");
      stop();installStyle();installWaitingChatStyle();remember(id);
      if(D.querySelector("#modal.open"))D.querySelector("#closeModal")?.click();
      const a=active={id,pub:p.val(),view:v.val(),revision:null,inputRev:null,mobile:"board",channel:"public",info:false,chats:{public:{},dead:{},mafia:{}},drafts:{public:"",dead:"",mafia:""},offs:[],pending:false};
      if(!dialog.open)dialog.showModal();
      wireHost(a);
      a.offs.push(onValue(ref(db,path(id)+"/public"),snap=>{if(active===a){const next=snap.val();if(next&&next.createdAt!==a.pub.createdAt){stop();openMatch(id).catch(report);return;}a.pub=next;maybeRender(a);}},err=>console.error(err)));
      a.offs.push(onValue(ref(db,path(id)+"/views/"+uid),snap=>{if(active===a){a.view=snap.val();maybeRender(a);}},err=>console.error(err)));
      a.offs.push(onValue(query(ref(db,chatPath(id,"public")),limitToLast(250)),snap=>{if(active===a){const next=snap.val()||{};if(a.chatLoaded&&Object.keys(next).some(k=>!a.chats.public[k]&&next[k].uid!==uid))audio.chat();a.chatLoaded=true;a.chats.public=next;if(a.channel==="public")refreshLog();}},err=>console.error(err)));
      maybeRender(a);interval=setInterval(clock,500);
    }finally{opening=false;}
  }
  async function startRoom(id){
    if(active?.id===id&&active.replay&&!active.rewardDone){report(Error("이전 게임 보상과 경험치를 먼저 확인해 줘."));return;}
    if(starting)return;starting=true;schedule();
    let locked=false;
    try{
      const r=ref(db,"mafiaRooms/"+id);
      const lock=await runTransaction(r,room=>{
        if(!room||room.hostUid!==uid||!["waiting","starting"].includes(room.status))return;
        const people=Object.values(room.players||{});
        if(!allReady(people))return;
        room.status="starting";room.maxPlayers=MAX_PLAYERS;return room;
      },{applyLocally:false});
      if(!lock.committed)throw Error("5~12명 모두 준비했는지 확인해 줘.");
      locked=true;
      const old=await get(ref(db,path(id)+"/public")).catch(()=>null);
      if(old?.exists()&&old.val().phase!=="ended"){await update(r,{status:"playing"});await openMatch(id);return;}
      const profiles=(await get(ref(db,"profiles"))).val()||{};
      const match=newMatch(lock.snapshot.val(),profiles,now());
      await update(ref(db),{[path(id)]:match,["mafiaRooms/"+id+"/status"]:"playing",...((old?.exists()||lock.snapshot.val().lastCompletedAt)?{["mafiaMatchChat/"+id]:null}:{})});
      locked=false;remember(id);await openMatch(id);
    }catch(err){
      if(locked){
        // Only unlock if no game exists; never erase a committed match.
        try{const p=await get(ref(db,path(id)+"/public"));if(p.exists())await update(ref(db,"mafiaRooms/"+id),{status:p.val().phase==="ended"?"waiting":"playing"});}
        catch{} // Rules deny reads before creation; host can retry the starting room.
      }
      report(err);
    }finally{starting=false;schedule();}
  }
  function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;scan();});}
  function scan(){
    if(!db||!uid)return;
    polishHomepage();
    mountProgress();
    const home=D.querySelector(".mafia-home");
    if(home&&!home.querySelector("#gm-online-resume")){
      const b=D.createElement("button");b.type="button";b.id="gm-online-resume";b.className="secondary";b.textContent="진행 중인 실시간 게임 재접속";
      b.onclick=()=>{const id=code(prompt("방 코드 (같은 Firebase 계정만 재접속 가능)",saved()||""));if(id.length===6)openMatch(id).catch(report);};
      home.prepend(b);
    }
    const roomEl=D.querySelector("#modal.open .mafia-waiting-room");
    const id=code(roomEl?.querySelector(".mafia-room-code strong")?.textContent);
    if(id!==waitId){
      if(waitUnsub)waitUnsub();waitUnsub=null;waitRoom=null;waitId=id;
      if(id.length===6)waitUnsub=onValue(ref(db,"mafiaRooms/"+id),snap=>{if(waitId===id){waitRoom=snap.val();schedule();}},err=>console.error(err));
    }
    // A replay waiting room uses the same chat component and subscriptions.
    if(active?.replay&&dialog?.open&&dialog.querySelector(".gm-replay-waiting")){
      if(active.replayRoom?.players?.[uid]&&active.replayProfileSignature!==replayAvatarSignature(active))renderReplay(active);
      syncWaitingChat(dialog.querySelector(".gm-replay-waiting"),active.replayRoom);
    }else if(roomEl&&waitRoom&&waitRoom.roomId===id&&waitRoom.players?.[uid]){
      syncWaitingChat(roomEl,waitRoom);
    }else disposeWaitingChat();
    if(!roomEl||!waitRoom||waitRoom.roomId!==id||!waitRoom.players?.[uid])return;
    remember(id);
    if(waitRoom.status==="playing"){
      if(active?.id!==id&&!opening&&roomEl.dataset.onlineOpened!==id){roomEl.dataset.onlineOpened=id;openMatch(id).catch(err=>{console.error(err);});}
      return;
    }
    if(waitRoom.hostUid!==uid)return;
    const area=roomEl.querySelector(".mafia-waiting-actions");if(!area)return;
    let b=area.querySelector("#gm-online-start");
    if(!b){b=D.createElement("button");b.type="button";b.id="gm-online-start";b.onclick=()=>startRoom(id);area.prepend(b);}
    const people=Object.values(waitRoom.players||{}),ready=allReady(people);
    const label=starting?"게임 시작 중…":waitRoom.status==="starting"?"시작 복구 / 다시 시도":startLabel(people,"실시간 게임 시작");
    if(b.textContent!==label)b.textContent=label;
    b.disabled=starting||!ready;
  }
  function polishHomepage(){
    const headings=[...D.querySelectorAll('h2,h3,h4,h5,strong')];
    const find=t=>headings.find(h=>h.textContent.replace(/\s/g,'')===t);
    const mafia=find('마피아');
    const names=['주사위','랜덤뽑기','초성퀴즈','끝말잇기','숫자맞히기','카드뒤집기','가위바위보'];
    const norm=t=>t.replace(/\s/g,'');
    const dice=headings.find(h=>norm(h.textContent)==='주사위');
    if(mafia&&dice){
      let card=mafia;
      while(card.parentElement&&!card.parentElement.contains(dice))card=card.parentElement;
      const grid=card.parentElement;
      if(grid&&grid!==D.body){
        const others=[...grid.children].filter(c=>c!==card&&[...c.querySelectorAll('h2,h3,h4,h5,strong')].some(h=>names.includes(norm(h.textContent))));
        if(others.length){
          const placeholder=D.createElement('div');placeholder.className=others[0].className;placeholder.setAttribute('aria-disabled','true');placeholder.style.pointerEvents='none';placeholder.innerHTML='<div style="font-size:28px;margin-bottom:18px">🔒</div><small>NEXT GAME</small><h3>준비중...</h3><p>새로운 게임을 준비하고 있습니다.</p><small>COMING SOON</small>';others[0].before(placeholder);others.forEach(c=>c.remove());grid.dataset.gmArena='true';
        }
      }
    }
    const chat=headings.find(h=>h.textContent.replace(/\s/g,'').includes('전체채팅'));
    const online=headings.find(h=>h.textContent.replace(/\s/g,'').includes('접속중인길드원'));
    if(chat&&online&&!chat.closest("#forestMap")){let a=chat;while(a.parentElement&&!a.parentElement.contains(online))a=a.parentElement;const parent=a.parentElement;if(parent&&parent!==D.body){let b=online;while(b.parentElement&&b.parentElement!==parent)b=b.parentElement;if(b!==a&&b.parentElement===parent){parent.dataset.gmLounge='true';a.dataset.gmLoungeChat='true';b.dataset.gmLoungeOnline='true';}}}
    if(!D.getElementById('gm-home-polish')){const style=D.createElement('style');style.id='gm-home-polish';style.textContent=`#gm-audio-settings, .gm-audio-confirm, #gm-coupon button{background:#a51e3c!important;color:#fff!important;border:1px solid #b83250!important;border-radius:8px!important;padding:9px 14px!important;font-weight:700!important;white-space:nowrap!important;opacity:1!important;-webkit-text-fill-color:#fff!important;font-size:13px!important} [data-gm-arena]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}[data-gm-lounge]{display:grid!important;grid-template-columns:minmax(0,7fr) minmax(0,3fr)!important;gap:12px!important}[data-gm-lounge-chat],[data-gm-lounge-online]{min-width:0!important;width:auto!important;max-width:none!important;grid-column:auto!important}@media(max-width:640px){[data-gm-lounge]{grid-template-columns:minmax(0,1fr)!important}[data-gm-arena]{grid-template-columns:repeat(2,minmax(0,1fr))!important}}`;D.head.append(style);}
  }
  function installCoupon(){
    if(D.getElementById("gm-coupon"))return;
    const panel=D.createElement("details");panel.id="gm-coupon";
    panel.innerHTML='<summary aria-label="보상 코드 입력"><span aria-hidden="true">🎁</span><span>보상 코드<span class="gm-coupon-extra"> 입력</span></span></summary><div class="gm-coupon-popover"><label for="gm-coupon-input">보상 코드 입력</label><form><input id="gm-coupon-input" aria-label="보상 코드" placeholder="코드 입력" maxlength="40" autocomplete="off"><button type="submit">입력</button></form><div role="status" aria-live="polite"></div></div>';
    const form=panel.querySelector("form"),input=panel.querySelector("input"),button=panel.querySelector("button"),status=panel.querySelector('[role="status"]');
    form.addEventListener("submit",async ev=>{
      ev.preventDefault();if(button.disabled)return;
      const code=input.value.trim().toUpperCase();const reward=code==="2027"?2027:1231;const key=code==="2027"?"coupon2027":"couponOPENDAY";if(code!=="OPENDAY"&&code!=="2027"){status.textContent="유효하지 않은 코드입니다.";return;}
      button.disabled=true;status.textContent="확인 중…";
      try{
        const loc=ref(db,"economy/"+uid);await get(loc);
        const result=await runTransaction(loc,e=>{
          if(!e||!Number.isSafeInteger(e.coins)||e[key]===true)return;
          return {...e,coins:e.coins+reward,[key]:true};
        },{applyLocally:false});
        status.textContent=result.committed?"+"+reward.toLocaleString()+" COIN 지급 완료!":result.snapshot.val()?.[key]===true?"이미 사용한 코드입니다.":"코인 계정이 준비되지 않았습니다. 다시 시도해 주세요.";
        if(result.committed)input.value="";
      }catch(err){status.textContent="등록 실패: "+(err.code||err.message);}
      finally{button.disabled=false;}
    });
    const actions=D.querySelector(".topbar .top-actions");
    const level=actions?.querySelector(".gm-top-level");
    if(level)level.before(panel);
    else if(actions)actions.prepend(panel);
    else D.body.prepend(panel);
    const summary=panel.querySelector("summary");
    // Opening the code field never changes the header layout.
    D.addEventListener("pointerdown",ev=>{if(panel.open&&!panel.contains(ev.target))panel.open=false;});
    panel.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&panel.open){ev.preventDefault();panel.open=false;summary.focus();}});
    panel.addEventListener("toggle",()=>{if(panel.open)input.focus({preventScroll:true});});
  }
  // A saved room is a membership, not permission to open stale game data.
  async function leaveWaitingRoom(id){
    if(!root.guildFirebase?.leaveMafiaRoom)throw Error("firebase.js 업데이트가 필요해.");
    await root.guildFirebase.leaveMafiaRoom(id);forget(id);
  }
  async function openSavedLobby(id){
    const room=(await get(ref(db,"mafiaRooms/"+id))).val();
    if(!room?.players?.[uid]){forget(id);return;}
    if(room.status==="playing"){await openMatch(id);return;}
    if(room.status==="waiting"&&room.lastCompletedAt){
      // Old players use the replay lobby (and keep their reward); new arrivals
      // may not be authorized to see the previous match.
      let previous;
      try{previous=(await get(ref(db,path(id)+"/public"))).val();}
      catch(err){if(!/permission.denied/i.test(String(err.code||err.message)))throw err;}
      if(previous?.phase==="ended"&&previous.createdAt===room.lastCompletedAt&&previous.players?.[uid]){
        await openMatch(id);return;
      }
    }
    if(!root.gmMafiaLobby?.reopen)throw Error("app.js 업데이트가 필요해.");
    root.gmMafiaLobby.reopen(id);
  }
  async function collectPreviousReward(id,room){
    if(!room?.lastCompletedAt)return;
    let p;
    try{p=(await get(ref(db,path(id)+"/public"))).val();}
    catch(err){if(/permission.denied/i.test(String(err.code||err.message)))return;throw err;}
    if(p?.phase!=="ended"||p.createdAt!==room.lastCompletedAt||!p.players?.[uid])return;
    const view=(await get(ref(db,path(id)+"/views/"+uid))).val();
    if(!view)return;
    const reward={id,pub:p,view};
    await claimReward(reward);
    if(!reward.rewardDone)throw Error(reward.rewardStatus||"이전 게임 보상을 확인하지 못했어. 다시 시도해 줘.");
  }
  function showRoomReturn(id,room){
    if(D.getElementById("gm-room-return"))return;
    const d=D.createElement("dialog");
    d.id="gm-room-return";d.setAttribute("aria-labelledby","gm-return-heading");
    d.innerHTML=`<div class="gm-return-content"><p class="gm-return-icon" aria-hidden="true">↪</p><h2 id="gm-return-heading">대기실로 돌아갈까요?</h2><p>이전에 참가한 마피아 대기실이 있어요.</p><div class="gm-return-room"><small>방 코드</small><strong>${esc(id)}</strong><span>${Object.keys(room.players||{}).length}/${MAX_PLAYERS}명 참가</span></div><div class="gm-return-actions"><button type="button" data-return="room">대기실 돌아가기</button><button type="button" data-return="home">홈으로 가기</button></div><p class="gm-return-note">홈으로 가면 기존 방에서 퇴장합니다.</p><p class="gm-return-error" role="status" aria-live="polite"></p></div>`;
    if(!D.getElementById("gm-room-return-style")){
      const s=D.createElement("style");s.id="gm-room-return-style";s.textContent=`
      #gm-room-return{position:fixed;inset:0;margin:auto;width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);box-sizing:border-box;background:#211824;color:#f6edf2;border:1px solid #634a5e;border-radius:20px;padding:26px;box-shadow:0 20px 70px #0009;overflow:auto}
      #gm-room-return::backdrop{background:#09060dcc;backdrop-filter:blur(5px)}
      #gm-room-return .gm-return-content{text-align:center}
      #gm-room-return h2{font-size:23px;line-height:1.4;margin:8px 0 12px;color:#fff}
      #gm-room-return p{margin:8px 0;color:#c7b6c8;font-size:14px;line-height:1.6}
      #gm-room-return .gm-return-icon{font-size:34px;color:#ff8094;font-weight:800}
      #gm-room-return .gm-return-room{display:grid;gap:5px;margin:20px 0;padding:14px;background:#17111c;border:1px solid #49364b;border-radius:12px}
      #gm-room-return .gm-return-room strong{font-size:26px;letter-spacing:.13em;color:#fff}
      #gm-room-return .gm-return-room small,#gm-room-return .gm-return-room span{font-size:12px;color:#c7b6c8}
      #gm-room-return .gm-return-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      #gm-room-return button{background:#a51e3c!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font-size:14px!important;font-weight:700;border:1px solid #c15369!important;border-radius:9px;padding:13px 6px;min-width:0;white-space:normal;cursor:pointer;opacity:1}
      #gm-room-return button[data-return="home"]{background:#382b3c!important;border-color:#71596e!important}
      #gm-room-return button:disabled{opacity:.55;cursor:wait}
      #gm-room-return .gm-return-note{font-size:12px;margin-top:13px}
      #gm-room-return .gm-return-error{color:#ff9aa9;font-size:13px;margin:0}
      #gm-room-return .gm-return-error:not(:empty){margin-top:10px}
      @media(max-width:360px){#gm-room-return{padding:18px}#gm-room-return .gm-return-actions{grid-template-columns:1fr}}
      `;D.head.append(s);
    }
    D.body.append(d);
    d.addEventListener("cancel",e=>e.preventDefault());
    d.addEventListener("close",()=>d.remove(),{once:true});
    const buttons=[...d.querySelectorAll("button")],status=d.querySelector(".gm-return-error");
    let busy=false;
    d.addEventListener("click",async e=>{
      const b=e.target.closest("button[data-return]");if(!b||busy)return;
      busy=true;buttons.forEach(x=>x.disabled=true);status.textContent="확인 중…";
      try{
        if(b.dataset.return==="room"){
          await openSavedLobby(id);
        }else{
          const fresh=(await get(ref(db,"mafiaRooms/"+id))).val();
          if(fresh?.players?.[uid]&&fresh.status==="waiting")await collectPreviousReward(id,fresh);
          await leaveWaitingRoom(id);
          root.gmMafiaLobby?.close();
        }
        d.close();
      }catch(err){
        console.error("대기실 복귀",err);status.textContent=err.message||"연결 오류가 발생했어. 다시 시도해 줘.";
      }finally{busy=false;buttons.forEach(x=>x.disabled=false);}
    });
    d.showModal();
  }
  async function restoreSavedRoom(){
    const id=saved();if(id.length!==6)return;
    try{
      const room=(await get(ref(db,"mafiaRooms/"+id))).val();
      if(saved()!==id)return;
      if(!room?.players?.[uid]){forget(id);return;}
      if(room.status==="waiting"){showRoomReturn(id,room);return;}
      if(room.status==="playing"){await openMatch(id);return;}
      if(room.status==="starting")await openSavedLobby(id);
    }catch(err){console.error("저장된 대기실 확인 실패",err);startupRestored=false;}
  }
  function boot(){
    if(db||!root.guildFirebase?.uid)return;
    audio.panel();audio.phase("lobby");
    db=getDatabase(getApp());uid=root.guildFirebase.uid;installStyle();installCoupon();connectProgress();
    onValue(ref(db,".info/serverTimeOffset"),snap=>{offset=Number(snap.val())||0;});
    onValue(ref(db,".info/connected"),snap=>{
      connected=Boolean(snap.val());if(active)render();if(waitingChat)paintWaitingControls(waitingChat);
      if(connected&&!startupRestored){startupRestored=true;restoreSavedRoom();}
    });
    new MutationObserver(schedule).observe(D.body,{childList:true,subtree:true});
    // The original homepage closes its modal by changing a class/aria state
    // without removing its inner HTML. Watch just that modal to stop listeners.
    const mainModal=D.getElementById("modal");
    if(mainModal)new MutationObserver(schedule).observe(mainModal,{attributes:true,attributeFilter:["class","aria-hidden"]});
    schedule();
  }
  D.addEventListener("visibilitychange",()=>{if(!D.hidden)clock();});
  root.addEventListener("guild-firebase-ready",boot);if(root.guildFirebase?.uid)boot();
})();
