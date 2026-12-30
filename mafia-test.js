/* GANGMINI | 8인 마피아 연습 모드 v8
   독립형 로컬 테스트. Firebase, 코인, 랭킹, 실제 대기실에 쓰지 않습니다. */
(function (root) {
  "use strict";
  const ROLES = {
    mafia: {name:"마피아", icon:"🔪", team:"mafia", action:"공격", help:"매일 밤 한 명을 공격해. 접선한 스파이는 공격할 수 없어."},
    police: {name:"경찰", icon:"🔎", team:"citizen", action:"조사", help:"밤에 한 명을 조사해 마피아 팀인지 알아내."},
    doctor: {name:"의사", icon:"🩺", team:"citizen", action:"치료", help:"밤에 한 명을 보호해. 자신도 치료할 수 있어."},
    spy: {name:"스파이", icon:"🕶️", team:"mafia", action:"탐색", help:"밤에 한 명의 직업을 확인해. 마피아를 발견하면 서로의 정체를 알게 돼."},
    soldier: {name:"군인", icon:"🛡️", team:"citizen", action:null, help:"첫 마피아 공격을 자동으로 버텨. 한 판에 한 번만 발동해."},
    politician: {name:"정치인", icon:"⚖️", team:"citizen", action:null, help:"낮 투표에서 한 표가 두 표로 계산돼."},
    reporter: {name:"기자", icon:"📰", team:"citizen", action:"취재", help:"한 판에 한 번, 밤에 취재한 플레이어의 직업을 다음 날 모두에게 공개해."},
    medium: {name:"영매", icon:"🔮", team:"citizen", action:"교신", help:"밤에 탈락한 플레이어 한 명의 직업을 확인해."}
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
  const secret = (s,p,text) => { if (p.id===0) s.privateLog.push({day:s.day,text}); };
  function createGame(selected="random",nickname="플레이어",avatar={},rng=Math.random) {
    const first = roleIds.includes(selected)?selected:pick(roleIds,rng);
    const deck = [first,...shuffle(roleIds.filter(id=>id!==first),rng)];
    const s = {day:1,phase:"night",winner:null,spyContact:false,publicLog:[],deadLog:[],privateLog:[],debugLog:[],ballots:[],lastVote:null,players:deck.map((role,i)=>({
      id:i,name:i===0?String(nickname).slice(0,12)||"플레이어":names[i-1],
      role,alive:true,shieldUsed:false,reportUsed:false,known:{},avatar:i===0?{...avatar}:{...skins[i-1]}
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
      !(p.role==="mafia" && s.spyContact && t.role==="spy"));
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
    if(p.id!==0)chatSay(s,p,"탈락했네... 남은 사람들을 지켜보자.","dead");
    else deadNPCReply(s);
  }
  function resolveNight(s,humanTarget=null,overrides={}) {
    if(s.phase!=="night")return false;
    const actions=new Map();
    for(const p of living(s)) {
      const target=Object.prototype.hasOwnProperty.call(overrides,p.id)?overrides[p.id]:p.id===0?humanTarget:chooseNPC(s,p);
      if(legal(s,p,target)) {
        actions.set(p.role,{actor:p,target:player(s,target)});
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
        s.spyContact=true; spy.target.known[spy.actor.id]="spy";
        secret(s,spy.actor,"마피아와 접선했어! "+spy.target.name+"이(가) 아군이야.");
        secret(s,spy.target,"스파이 "+spy.actor.name+"과(와) 접선했어!");
      }
    }
    if(medium) {
      medium.actor.known[medium.target.id]=medium.target.role;
      secret(s,medium.actor,"교신 결과: 탈락한 "+medium.target.name+"의 직업은 "+ROLES[medium.target.role].name+".");
    }
    if(doctor && doctor.actor.id===0) secret(s,doctor.actor,doctor.target.name+"을(를) 치료 대상으로 정했어.");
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
      npcTalk(s);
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
    if(s.phase!=="day")return false;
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
      if(s.nomineeId!==0)chatSay(s,player(s,s.nomineeId),"잠깐! 아직 확실한 근거가 없잖아. 내 말을 한 번 더 들어 줘.","public");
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
      const choice=Object.prototype.hasOwnProperty.call(overrides,p.id)?overrides[p.id]:(p.id===0?humanVote:(p.known[s.nomineeId]==="mafia-team"||ROLES[p.known[s.nomineeId]]?.team==="mafia"? "yes":p.known[s.nomineeId]==="citizen"?"no":(s.rng()<.55?"yes":"no")));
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
    if(s.day>=12){s.winner="draw";s.phase="ended";say(s,"12일 차 종료: 연습 모드 무승부.","result");return true;}
    s.day++;s.phase="night";say(s,"밤이 시작됐어.","night");return true;
  }
  const engine={ROLES,createGame,targets,resolveNight,startVote,resolveVote,startVerdict,resolveVerdict,canVerdict,checkWin,legal,own,living,canChat,sendChat};
  if(typeof module!=="undefined"&&module.exports)module.exports=engine;
  if(!root.document)return;

  // UI: 기존 마피아 모달 위에 별도 dialog를 띄웁니다.
  if(root.GangminiMafiaPractice)return;
  const D=root.document;
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const PHASE={night:"밤 · 능력 사용",day:"낮 · 토론",vote:"낮 · 투표",defense:"최후의 반론",verdict:"찬반 투표",ended:"게임 종료"};
  const TIME={night:15,day:25,vote:15,defense:20,verdict:15};
  let dialog=null,game=null,selected=null,debug=false,auto=false,timer=null,endAt=0;
  let setupRole="random",chatChannel="public",mobileView="board",drafts={public:"",dead:""},wasAlive=true,infoOpen=false;
  const style=`
    #gm-practice-launch{border:1px solid #66527b;border-radius:15px;padding:15px;margin:14px 0;background:#21192c;text-align:left;color:#f6edf6}
    #gm-practice-launch h3{margin:0 0 6px;color:#dec3ff;font-size:17px}
    #gm-practice-launch p{margin:0 0 12px;color:#beafce;font-size:13px;line-height:1.6}
    #gm-practice-launch button{width:100%;background:#7950ac;border:1px solid #a27bce;color:white;border-radius:10px;padding:10px;cursor:pointer;font:inherit;font-weight:800}
    #gm-practice-dialog{font-family:inherit;box-sizing:border-box;width:min(1180px,calc(100% - 20px));max-height:calc(100dvh - 20px);border:1px solid #5c476e;border-radius:20px;background:#18121f;color:#f5edf8;padding:0;overflow:auto;box-shadow:0 20px 80px #000b}
    #gm-practice-dialog::backdrop{background:#07050bd9}
    #gm-practice-dialog *{box-sizing:border-box}
    #gm-practice-dialog .gmp-wrap{padding:20px;display:grid;gap:15px}
    #gm-practice-dialog header.gmp-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
    #gm-practice-dialog h2,#gm-practice-dialog h3,#gm-practice-dialog p{margin:0}
    #gm-practice-dialog h2{font-size:23px;line-height:1.3}
    #gm-practice-dialog h3{font-size:15px}
    #gm-practice-dialog p,#gm-practice-dialog small{color:#b6a6c2;line-height:1.5}
    #gm-practice-dialog .gmp-label{color:#c7a1ed;font-size:11px;font-weight:850;letter-spacing:.06em}
    #gm-practice-dialog button,#gm-practice-dialog select,#gm-practice-dialog input{font:inherit;border:1px solid #59446a;color:#f5edf8;background:#2b2337;border-radius:10px;padding:9px 12px;min-height:41px}
    #gm-practice-dialog button{cursor:pointer;font-weight:750}
    #gm-practice-dialog button:hover:not(:disabled){border-color:#c2a0ed;background:#423252}
    #gm-practice-dialog button:focus-visible,#gm-practice-dialog select:focus-visible,#gm-practice-dialog input:focus-visible{outline:2px solid #d4afff;outline-offset:2px}
    #gm-practice-dialog button:disabled{opacity:.5;cursor:default}
    #gm-practice-dialog button.gmp-primary{background:#8053bc;border-color:#b78de9;color:white}
    #gm-practice-dialog .gmp-close{font-size:22px;padding:5px 12px;flex:none}
    #gm-practice-dialog .gmp-box{background:#21192a;border:1px solid #493650;border-radius:13px;padding:14px;display:grid;gap:10px}
    #gm-practice-dialog .gmp-roles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    #gm-practice-dialog .gmp-role-option{text-align:left;display:grid;gap:4px;align-content:start}
    #gm-practice-dialog button[aria-pressed="true"]{border-color:#d9b8ff;background:#4d3468;box-shadow:inset 0 0 0 1px #a884df}
    #gm-practice-dialog .gmp-role-option small{font-size:11px;font-weight:400}
    #gm-practice-dialog .gmp-status{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:12px;border-radius:12px;background:#332544;border:1px solid #735991}
    #gm-practice-dialog .gmp-status.day,#gm-practice-dialog .gmp-status.vote{background:#382c24;border-color:#937646}
    #gm-practice-dialog .gmp-clock{font-weight:900;color:#f5d6a5;white-space:nowrap}
    #gm-practice-dialog .gmp-players{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    #gm-practice-dialog .gmp-person{width:100%;min-width:0;padding:8px 4px;display:grid;justify-items:center;align-content:start;gap:3px;background:#272034;position:relative;text-align:center}
    #gm-practice-dialog .gmp-person.dead{background:#1b1820;color:#b8aabc;opacity:.85}
    #gm-practice-dialog .gmp-person:disabled{opacity:1}
    #gm-practice-dialog .gmp-person.dead:disabled{opacity:.88}
    #gm-practice-dialog .gmp-person.dead .gmp-avatar{filter:saturate(.66);opacity:.82}
    #gm-practice-dialog .gmp-avatar{width:min(100%,164px);aspect-ratio:1;display:grid;place-items:center;overflow:hidden}
    #gm-practice-dialog .gmp-avatar svg{width:100%;height:100%;max-width:none;max-height:none;display:block}
    #gm-practice-dialog .gmp-person{padding:8px 5px 10px;min-height:0}
    #gm-practice-dialog .gmp-person b{font-size:14px}
    #gm-practice-dialog .gmp-person small{font-size:12px}
    #gm-practice-dialog .gmp-person .gmp-person-state{color:#a8d6bd}
    #gm-practice-dialog .gmp-person.dead .gmp-person-state{color:#ffa8ad}
    #gm-practice-dialog .gmp-workspace{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(300px,1fr);gap:14px;align-items:start}
    #gm-practice-dialog .gmp-board{min-width:0;display:grid;gap:10px}
    #gm-practice-dialog .gmp-chat-panel{position:sticky;top:10px;min-width:0;display:grid;gap:10px;background:#201929;border:1px solid #544263;border-radius:14px;padding:12px}
    #gm-practice-dialog .gmp-chat-panel h3{font-size:17px}
    #gm-practice-dialog .gmp-chat-tabs,#gm-practice-dialog .gmp-mobile-tabs{display:flex;gap:6px}
    #gm-practice-dialog .gmp-chat-tabs button,#gm-practice-dialog .gmp-mobile-tabs button{flex:1;min-width:0;padding:8px 5px}
    #gm-practice-dialog .gmp-mobile-tabs{display:none}
    #gm-practice-dialog .gmp-chat-log{height:clamp(250px,49dvh,490px);overflow-y:auto;overscroll-behavior:contain;background:#15101d;border:1px solid #3c3046;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:9px;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-chat-log .gmp-chat-system{font-size:12px;text-align:center;color:#b7a7c3;margin:2px 0;padding:4px}
    #gm-practice-dialog .gmp-bubble{display:grid;gap:3px;align-self:flex-start;max-width:94%}
    #gm-practice-dialog .gmp-bubble.self{align-self:flex-end;text-align:right}
    #gm-practice-dialog .gmp-bubble b{font-size:11px;color:#c8b7dc}
    #gm-practice-dialog .gmp-bubble p{white-space:pre-wrap;text-align:left;background:#342740;color:#f8effc;border-radius:4px 12px 12px 12px;padding:8px 10px}
    #gm-practice-dialog .gmp-bubble.self p{background:#6c4898;border-radius:12px 4px 12px 12px}
    #gm-practice-dialog .gmp-chat-panel[data-channel="dead"]{border-color:#88617e}
    #gm-practice-dialog .gmp-chat-panel[data-channel="dead"] .gmp-bubble p{background:#433247}
    #gm-practice-dialog .gmp-chat-panel[data-channel="dead"] .gmp-bubble.self p{background:#79466c}
    #gm-practice-dialog .gmp-chat-hint{font-size:12px;min-height:18px}
    #gm-practice-dialog .gmp-discuss textarea{flex:1;min-width:0;width:100%;resize:vertical;font:inherit;font-size:16px;line-height:1.4;padding:10px;border:1px solid #695477;border-radius:10px;color:#f6edf8;background:#15101d;min-height:48px;max-height:120px}
    #gm-practice-dialog .gmp-discuss textarea:focus{outline:2px solid #c29bea;outline-offset:1px}
    #gm-practice-dialog .gmp-discuss button{flex:none;min-width:60px;align-self:stretch;background:#8053bc;border-color:#b78de9}
    #gm-practice-dialog .gmp-controls{display:grid;gap:6px}
    #gm-practice-dialog .gmp-actionbar{display:grid;gap:7px;padding:10px 12px;background:#21192a;border:1px solid #493650;border-radius:12px}
    #gm-practice-dialog .gmp-actionbar .gmp-actions{align-items:center}
    #gm-practice-dialog .gmp-actionbar p{font-size:13px}
    #gm-practice-dialog .gmp-person b{font-size:14px;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-person small{font-size:12px;min-height:15px}
    #gm-practice-dialog .gmp-role-evil{color:#ff98a6}
    #gm-practice-dialog .gmp-role-good{color:#8cdcb6}
    #gm-practice-dialog .gmp-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    #gm-practice-dialog .gmp-actions{display:flex;flex-wrap:wrap;gap:8px}
    #gm-practice-dialog .gmp-actions .gmp-primary{flex:1;min-width:150px}
    #gm-practice-dialog .gmp-log{max-height:165px;overflow-y:auto;display:grid;gap:6px;align-content:start;font-size:13px;line-height:1.55;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-log p{color:#e1d5e8}
    #gm-practice-dialog .gmp-private{border-color:#6e557f}
    #gm-practice-dialog .gmp-discuss{display:flex;gap:8px}
    #gm-practice-dialog .gmp-discuss input{flex:1;min-width:0}
    #gm-practice-dialog .gmp-dead{color:#ffafaa;font-size:13px}
    #gm-practice-dialog .gmp-end{padding:18px;border-radius:12px;background:#39264b;text-align:center;border:1px solid #986ecd}
    #gm-practice-dialog .gmp-end h3{font-size:23px;color:#f9e4b8}
    #gm-practice-dialog .gmp-votes{font-size:12px;color:#d5c4de;line-height:1.7;overflow-wrap:anywhere}
    @media(max-width:800px){
      #gm-practice-dialog{width:calc(100% - 12px);max-height:calc(100dvh - 12px);border-radius:13px}
      #gm-practice-dialog .gmp-wrap{padding:12px;gap:9px}
      #gm-practice-dialog .gmp-workspace{grid-template-columns:minmax(0,1fr);gap:8px}
      #gm-practice-dialog .gmp-controls{position:sticky;top:0;z-index:3;background:#18121f;padding:4px 0}
      #gm-practice-dialog .gmp-mobile-tabs{display:flex;background:#18121f;padding:2px 0}
      #gm-practice-dialog .gmp-workspace[data-view="board"] .gmp-chat-panel{display:none}
      #gm-practice-dialog .gmp-workspace[data-view="chat"] .gmp-board{display:none}
      #gm-practice-dialog .gmp-chat-panel{position:static}
      #gm-practice-dialog .gmp-chat-log{height:clamp(165px,42dvh,440px)}
      #gm-practice-dialog .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      #gm-practice-dialog .gmp-avatar{width:min(100%,150px)}
      #gm-practice-dialog .gmp-person b{font-size:13px}
      #gm-practice-dialog .gmp-person small{font-size:11px}
      #gm-practice-dialog .gmp-box{padding:10px}
      #gm-practice-dialog h2{font-size:19px}
      #gm-practice-dialog .gmp-actionbar .gmp-actions button{min-height:44px}
    }
    @media(min-width:801px) and (max-width:1000px){#gm-practice-dialog .gmp-players{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:340px){#gm-practice-dialog .gmp-roles{grid-template-columns:1fr}}
    /* Full-window GANGMINI arena: large player cards above a permanently docked chat. */
    #gm-practice-dialog[data-mode="live"]{margin:auto;width:calc(100% - 16px);max-width:none;height:calc(var(--gmp-viewport,100dvh) - 16px);max-height:none;overflow:hidden;border-radius:14px;background:#120f19}
    #gm-practice-dialog .gmp-live{height:100%;min-height:0;display:flex;flex-direction:column;gap:8px;padding:12px}
    #gm-practice-dialog .gmp-live .gmp-head{flex:none;padding:2px 4px}
    #gm-practice-dialog .gmp-live .gmp-label{letter-spacing:.05em}
    #gm-practice-dialog .gmp-live h2{font-size:20px}
    #gm-practice-dialog .gmp-live .gmp-status{flex:none;padding:8px 12px;gap:8px;flex-wrap:nowrap;background:#261e36}
    #gm-practice-dialog .gmp-live .gmp-status.day,#gm-practice-dialog .gmp-live .gmp-status.vote{background:#392e27}
    #gm-practice-dialog .gmp-live .gmp-status h3{font-size:15px}
    #gm-practice-dialog .gmp-status-left{display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap}
    #gm-practice-dialog .gmp-role-note{border-left:1px solid #755e86;padding-left:10px;font-size:12px;color:#d7cbdc}
    #gm-practice-dialog .gmp-live .gmp-controls{flex:none;position:static;background:transparent;padding:0;gap:5px}
    #gm-practice-dialog .gmp-live .gmp-actionbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px}
    #gm-practice-dialog .gmp-live .gmp-actionbar p{flex:1;min-width:0}
    #gm-practice-dialog .gmp-live .gmp-actions{flex:none}
    #gm-practice-dialog .gmp-live .gmp-actions strong{font-size:12px}
    #gm-practice-dialog .gmp-live .gmp-actions button{min-height:38px;padding:7px 12px}
    #gm-practice-dialog .gmp-live .gmp-workspace{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) clamp(240px,32dvh,350px);gap:8px;min-height:0;flex:1;align-items:stretch}
    #gm-practice-dialog .gmp-live .gmp-workspace[data-expanded="true"]{grid-template-rows:minmax(0,1fr) clamp(285px,45dvh,490px)}
    #gm-practice-dialog .gmp-live .gmp-board{overflow:auto;overscroll-behavior:contain;background:#1c1724;border:1px solid #463650;border-radius:12px;padding:10px;min-height:0;display:block}
    #gm-practice-dialog .gmp-boardhead{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 8px;padding:0 2px}
    #gm-practice-dialog .gmp-boardhead h3{font-size:15px}
    #gm-practice-dialog .gmp-live .gmp-players{grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
    #gm-practice-dialog .gmp-live .gmp-person{position:relative;min-height:clamp(196px,24dvh,260px);padding:7px 8px;display:flex;align-items:center;justify-content:flex-start;gap:5px;text-align:left;background:linear-gradient(145deg,#30263c,#261f30);border:1px solid #665073;border-radius:12px;overflow:hidden}
    #gm-practice-dialog .gmp-live .gmp-person[aria-pressed="true"]{background:#493363;border:2px solid #d6a6ff}
    #gm-practice-dialog .gmp-live .gmp-person.dead{background:#231e29;border-color:#554149}
    #gm-practice-dialog .gmp-live .gmp-avatar{flex:0 0 66%;width:66%;height:clamp(186px,23dvh,245px);aspect-ratio:auto;min-width:0;overflow:visible}
    #gm-practice-dialog .gmp-live .gmp-avatar svg{width:100%;height:100%;max-width:none;max-height:none}
    #gm-practice-dialog .gmp-live .gmp-personinfo{display:flex;flex:1;min-width:0;flex-direction:column;justify-content:center;align-items:flex-start;gap:5px;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-live .gmp-person b{font-size:clamp(13px,1.12vw,17px);line-height:1.35;text-align:left;word-break:keep-all;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-live .gmp-person small{font-size:12px;min-height:0;line-height:1.4;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-live .gmp-person .gmp-slotnum{font-size:10px;font-weight:850;color:#c9a9e1}
    #gm-practice-dialog .gmp-live .gmp-person-state{font-size:11px;border-radius:6px;background:#1a2325;padding:3px 6px;white-space:nowrap}
    #gm-practice-dialog .gmp-live .gmp-person.dead .gmp-person-state{background:#38212c}
    #gm-practice-dialog .gmp-live .gmp-bottom{min-width:0;min-height:0;display:grid;grid-template-columns:minmax(210px,25%) minmax(0,1fr);gap:8px;align-items:stretch}
    #gm-practice-dialog .gmp-live .gmp-info{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;background:#211a2a;border:1px solid #544263;border-radius:12px;padding:11px}
    #gm-practice-dialog .gmp-live .gmp-info h3{font-size:14px;color:#dec6ef}
    #gm-practice-dialog .gmp-live .gmp-info p{font-size:12px}
    #gm-practice-dialog .gmp-info-top{display:flex;gap:8px;align-items:center;border-bottom:1px solid #42334c;padding-bottom:8px}
    #gm-practice-dialog .gmp-info-top .gmp-avatar{flex:0 0 76px;width:76px;height:90px}
    #gm-practice-dialog .gmp-info-copy{min-width:0;display:grid;gap:3px;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-info-copy strong{font-size:15px;color:#f6eaf9}
    #gm-practice-dialog .gmp-live .gmp-info .gmp-box{padding:8px;border-radius:8px;gap:4px}
    #gm-practice-dialog .gmp-live .gmp-info details summary{cursor:pointer;color:#dec6ef;font-size:12px;font-weight:750;padding:5px}
    #gm-practice-dialog .gmp-live .gmp-info .gmp-log{max-height:140px}
    #gm-practice-dialog .gmp-live .gmp-chat-panel{position:static;display:flex;flex-direction:column;gap:6px;padding:9px 11px;border-radius:12px;min-height:0;height:100%}
    #gm-practice-dialog .gmp-chat-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex:none}
    #gm-practice-dialog .gmp-chat-head h3{font-size:15px;white-space:nowrap}
    #gm-practice-dialog .gmp-chat-head .gmp-chat-tools{display:flex;gap:6px;align-items:center}
    #gm-practice-dialog .gmp-chat-head .gmp-expand{font-size:12px;min-height:32px;padding:4px 8px}
    #gm-practice-dialog .gmp-live .gmp-chat-tabs{flex:0 0 auto}
    #gm-practice-dialog .gmp-live .gmp-chat-tabs button{min-height:32px;padding:4px 12px;font-size:12px}
    #gm-practice-dialog .gmp-live .gmp-chat-hint{font-size:11px;min-height:0}
    #gm-practice-dialog .gmp-live .gmp-chat-log{flex:1;height:auto;min-height:0;gap:5px;padding:7px 10px}
    #gm-practice-dialog .gmp-live .gmp-bubble{gap:2px;max-width:92%}
    #gm-practice-dialog .gmp-live .gmp-bubble p{padding:5px 9px}
    #gm-practice-dialog .gmp-live .gmp-chat-system{margin:0;padding:2px;font-size:12px;text-align:left}
    #gm-practice-dialog .gmp-live .gmp-discuss{flex:none}
    #gm-practice-dialog .gmp-live .gmp-discuss textarea{min-height:42px;height:44px;max-height:80px;resize:vertical;padding:8px}
    #gm-practice-dialog .gmp-live .gmp-discuss button{min-width:72px}
    #gm-practice-dialog .gmp-live .gmp-chat-keyhint{font-size:10px;line-height:1}
    #gm-practice-dialog .gmp-live .gmp-toolrow{flex:none;display:flex;gap:6px;align-items:center;justify-content:flex-end}
    #gm-practice-dialog .gmp-live .gmp-toolrow button{min-height:32px;font-size:12px;padding:5px 10px}
    #gm-practice-dialog .gmp-live .gmp-end{flex:none;padding:8px;display:flex;align-items:center;justify-content:center;gap:12px}
    #gm-practice-dialog .gmp-live .gmp-end h3{font-size:18px}
    @media(min-width:801px) and (max-width:1150px){
      #gm-practice-dialog .gmp-live .gmp-players{grid-template-columns:repeat(3,minmax(0,1fr))}
    }
    @media(max-width:800px){
      #gm-practice-dialog[data-mode="live"]{width:100%;height:var(--gmp-viewport,100dvh);max-height:none;margin:0;border:0;border-radius:0}
      #gm-practice-dialog .gmp-live{padding:8px;gap:6px}
      #gm-practice-dialog .gmp-live h2{font-size:17px}
      #gm-practice-dialog .gmp-live .gmp-status{padding:6px 8px}
      #gm-practice-dialog .gmp-live .gmp-status h3{font-size:13px}
      #gm-practice-dialog .gmp-live .gmp-role-note{font-size:11px}
      #gm-practice-dialog .gmp-live .gmp-actionbar{padding:6px;align-items:stretch;flex-direction:column;gap:4px}
      #gm-practice-dialog .gmp-live .gmp-actionbar p{font-size:11px}
      #gm-practice-dialog .gmp-live .gmp-actions button{min-height:38px;min-width:0}
      #gm-practice-dialog .gmp-live .gmp-mobile-tabs{display:flex;padding:0}
      #gm-practice-dialog .gmp-live .gmp-mobile-tabs button{min-height:38px;font-size:13px}
      #gm-practice-dialog .gmp-live .gmp-workspace{display:flex;flex-direction:column;gap:0}
      #gm-practice-dialog .gmp-live .gmp-board{flex:1;min-height:0;padding:8px}
      #gm-practice-dialog .gmp-live .gmp-bottom{flex:1;min-height:0;display:flex;flex-direction:column}
      #gm-practice-dialog .gmp-live .gmp-workspace[data-view="board"] .gmp-bottom{display:none}
      #gm-practice-dialog .gmp-live .gmp-workspace[data-view="chat"] .gmp-board,
      #gm-practice-dialog .gmp-live .gmp-workspace[data-view="info"] .gmp-board{display:none}
      #gm-practice-dialog .gmp-live .gmp-workspace[data-view="chat"] .gmp-info,
      #gm-practice-dialog .gmp-live .gmp-workspace[data-view="info"] .gmp-chat-panel{display:none}
      #gm-practice-dialog .gmp-live .gmp-workspace[data-view="info"] .gmp-info{flex:1}
      #gm-practice-dialog .gmp-live .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      #gm-practice-dialog .gmp-live .gmp-person{flex-direction:column;justify-content:center;min-height:0;padding:6px;gap:3px;text-align:center}
      #gm-practice-dialog .gmp-live .gmp-avatar{flex:none;width:100%;height:auto;aspect-ratio:1;max-width:210px}
      #gm-practice-dialog .gmp-live .gmp-personinfo{align-items:center;gap:3px;width:100%}
      #gm-practice-dialog .gmp-live .gmp-person b{font-size:13px;text-align:center}
      #gm-practice-dialog .gmp-live .gmp-person small{font-size:11px}
      #gm-practice-dialog .gmp-live .gmp-person .gmp-slotnum{position:absolute;left:8px;top:6px}
      #gm-practice-dialog .gmp-live .gmp-info-top .gmp-avatar{flex:0 0 92px;width:92px;height:100px}
      #gm-practice-dialog .gmp-live .gmp-chat-panel{flex:1;min-height:0;padding:8px}
      #gm-practice-dialog .gmp-chat-head .gmp-expand{display:none}
      #gm-practice-dialog .gmp-live .gmp-chat-log{font-size:14px}
      #gm-practice-dialog .gmp-live .gmp-discuss textarea{font-size:16px;min-height:46px}
      #gm-practice-dialog .gmp-live .gmp-toolrow{justify-content:space-between}
      #gm-practice-dialog .gmp-live .gmp-toolrow button{font-size:11px;padding:5px 7px;min-height:34px}
    }
    #gm-practice-dialog[data-compact="true"] .gmp-live .gmp-role-note,
    #gm-practice-dialog[data-compact="true"] .gmp-live .gmp-actionbar p,
    #gm-practice-dialog[data-compact="true"] .gmp-live .gmp-chat-keyhint,
    #gm-practice-dialog[data-compact="true"] .gmp-live .gmp-toolrow{display:none}
    #gm-practice-dialog[data-compact="true"] .gmp-live{gap:4px;padding:5px}
    /* Expand the existing multiplayer waiting room as well; no game/chat logic changes. */
    #modal:has(.mafia-waiting-room) .modal{width:min(1480px,calc(100vw - 20px))!important;max-width:none!important;max-height:calc(100dvh - 20px)!important;overflow-y:auto!important}
    #modal .mafia-waiting-room .mafia-player-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:12px!important}
    #modal .mafia-waiting-room .mafia-player-slot{min-height:230px!important;padding:14px!important;min-width:0;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:6px}
    #modal .mafia-waiting-room .mafia-player-avatar{width:min(100%,190px)!important;height:190px!important;max-width:none!important;overflow:visible!important}
    #modal .mafia-waiting-room .mafia-player-avatar .pixel-character{display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important}
    @media(max-width:800px){#modal .mafia-waiting-room .mafia-player-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}#modal .mafia-waiting-room .mafia-player-slot{min-height:178px!important;padding:8px!important}#modal .mafia-waiting-room .mafia-player-avatar{width:min(100%,150px)!important;height:150px!important}}
    /* v5: chat and game notice readability, independent of the site's pixel font */
    #gm-practice-dialog .gmp-chat-panel,#gm-practice-dialog .gmp-info,#gm-practice-dialog .gmp-actionbar{font-family:system-ui,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif}
    #gm-practice-dialog .gmp-live .gmp-chat-panel{gap:8px;padding:10px 12px;background:#211a2a}
    #gm-practice-dialog .gmp-live .gmp-chat-head h3{font:750 17px/1.4 system-ui,"Noto Sans KR",sans-serif;color:#ffffff}
    #gm-practice-dialog .gmp-live .gmp-chat-hint{color:#e6d8ef;font-size:13px;line-height:1.45}
    #gm-practice-dialog .gmp-live .gmp-chat-log{background:#15101c;color:#fff;gap:10px;padding:10px;font-family:system-ui,"Noto Sans KR","Malgun Gothic",sans-serif;font-size:16px;line-height:1.55;scrollbar-color:#79678b #211a2a}
    #gm-practice-dialog .gmp-live .gmp-chat-event{flex:none;display:grid;gap:5px;align-self:stretch;min-width:0;padding:9px 12px;border:1px solid #4d405e;border-left:4px solid #bca5e2;background:#2b2337;border-radius:8px;text-align:left;color:#fff}
    #gm-practice-dialog .gmp-live .gmp-event-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;line-height:1.3}
    #gm-practice-dialog .gmp-live .gmp-event-meta b{font-size:13px;font-weight:850;color:#ede0ff}
    #gm-practice-dialog .gmp-live .gmp-event-meta span{color:#ded2e8;font-size:12px;font-weight:650}
    #gm-practice-dialog .gmp-live .gmp-chat-event p{margin:0;color:#fff;font-size:16px;font-weight:750;line-height:1.5;overflow-wrap:anywhere}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-night{background:#28304b;border-color:#617ab8;border-left-color:#8aafff}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-night .gmp-event-meta b{color:#c6d8ff}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-day{background:#423521;border-color:#9c7b42;border-left-color:#ffce7b}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-day .gmp-event-meta b{color:#ffe3ac}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-death{background:#44232f;border-color:#a45b70;border-left-color:#ff8ca3}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-death .gmp-event-meta b{color:#ffc0ca}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-report{background:#443526;border-color:#a18247;border-left-color:#ffd47e}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-report .gmp-event-meta b{color:#ffe2a2}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-guard{background:#203c35;border-color:#568f7e;border-left-color:#8fe4b9}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-guard .gmp-event-meta b{color:#b8f5ce}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-vote,#gm-practice-dialog .gmp-live .gmp-chat-event.event-result{background:#38284e;border-color:#9472c8;border-left-color:#d0a7ff}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-vote .gmp-event-meta b,#gm-practice-dialog .gmp-live .gmp-chat-event.event-result .gmp-event-meta b{color:#e8ceff}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-ghost{background:#3a283c;border-color:#93668d;border-left-color:#e2a1d5}
    #gm-practice-dialog .gmp-live .gmp-bubble{flex:none;gap:4px;max-width:94%}
    #gm-practice-dialog .gmp-live .gmp-bubble b{font-size:14px;font-weight:750;color:#f4eafd;line-height:1.35}
    #gm-practice-dialog .gmp-live .gmp-bubble p{font-size:16px;font-weight:500;color:#fff;line-height:1.55;padding:8px 12px;background:#3b2e49}
    #gm-practice-dialog .gmp-live .gmp-bubble.self p{background:#674092;color:#fff}
    #gm-practice-dialog .gmp-live .gmp-chat-panel[data-channel="dead"] .gmp-bubble p{background:#47354a;color:#fff}
    #gm-practice-dialog .gmp-live .gmp-chat-panel[data-channel="dead"] .gmp-bubble.self p{background:#724369;color:#fff}
    #gm-practice-dialog .gmp-live .gmp-chat-empty{color:#eee3f5;font-size:15px;padding:12px;text-align:center}
    #gm-practice-dialog .gmp-live .gmp-chat-tabs button,#gm-practice-dialog .gmp-live .gmp-chat-head .gmp-expand{color:#fff;font-size:13px;font-weight:750}
    #gm-practice-dialog .gmp-live .gmp-discuss textarea{font-family:inherit;font-size:16px;line-height:1.5;color:#fff;background:#15101c}
    #gm-practice-dialog .gmp-live .gmp-discuss textarea::placeholder{color:#bdaec9;opacity:1}
    #gm-practice-dialog .gmp-live .gmp-discuss button{font-family:inherit;font-size:15px;font-weight:800;color:#fff;background:#7549a5}
    #gm-practice-dialog .gmp-live .gmp-chat-keyhint{font-size:12px;color:#d7c8e7}
    #gm-practice-dialog .gmp-live .gmp-info .gmp-log p,#gm-practice-dialog .gmp-live .gmp-info .gmp-votes,#gm-practice-dialog .gmp-live .gmp-info p{color:#f1e6fa;font-size:14px;line-height:1.55}
    #gm-practice-dialog .gmp-live .gmp-info .gmp-log small{color:#e1cfed;font-size:12px}
    #gm-practice-dialog .gmp-live .gmp-actionbar p{color:#f2e7fb;font-size:14px;line-height:1.5}
    @media(max-width:800px){
      #gm-practice-dialog .gmp-live .gmp-chat-panel{padding:8px;gap:7px}
      #gm-practice-dialog .gmp-live .gmp-chat-log{gap:9px;padding:8px}
      #gm-practice-dialog .gmp-live .gmp-chat-event{padding:8px 10px}
      #gm-practice-dialog .gmp-live .gmp-actionbar p{font-size:12px}
    }

    /* V6: fit all eight seats into the visible board, independent of chat height. */
    #gm-practice-dialog .gmp-live .gmp-workspace{min-width:0;min-height:0;overflow:hidden}
    #gm-practice-dialog .gmp-live .gmp-board{display:grid;grid-template-rows:auto minmax(0,1fr);gap:5px;padding:7px;min-width:0;min-height:0;overflow:hidden;overscroll-behavior:none}
    #gm-practice-dialog .gmp-live .gmp-boardhead{margin:0;min-height:0;padding:0 3px}
    #gm-practice-dialog .gmp-live .gmp-boardhead h3{font-size:14px;line-height:1.25}
    #gm-practice-dialog .gmp-live .gmp-boardhead small{font-size:12px;color:#e4d7f0}
    #gm-practice-dialog .gmp-live .gmp-players{width:100%;height:100%;min-width:0;min-height:0;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:7px;align-items:stretch;align-content:stretch}
    #gm-practice-dialog .gmp-live .gmp-person{display:flex;min-height:0!important;height:100%;max-height:100%;min-width:0;padding:4px 6px;align-items:center;justify-content:flex-start;flex-direction:row;gap:5px;text-align:left;overflow:hidden}
    #gm-practice-dialog .gmp-live .gmp-person .gmp-avatar{flex:0 0 58%;width:58%;height:100%;max-width:none;max-height:100%;min-width:0;min-height:0;aspect-ratio:auto;overflow:hidden;display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1fr);place-items:center}
    #gm-practice-dialog .gmp-live .gmp-person .gmp-avatar svg,#gm-practice-dialog .gmp-live .gmp-person .gmp-avatar>.pixel-character,#gm-practice-dialog .gmp-live .gmp-person .gmp-avatar>.gangmini-sprite{display:block;width:100%!important;height:100%!important;min-width:0;min-height:0;max-width:100%!important;max-height:100%!important;object-fit:contain;aspect-ratio:auto;image-rendering:pixelated}
    #gm-practice-dialog .gmp-live .gmp-personinfo{align-items:flex-start;width:auto;min-width:0;min-height:0;gap:3px}
    #gm-practice-dialog .gmp-live .gmp-person b{font-size:clamp(13px,1.13vw,18px);line-height:1.25;text-align:left}
    #gm-practice-dialog .gmp-live .gmp-person small{font-size:12px;min-height:0;line-height:1.2}
    #gm-practice-dialog .gmp-live .gmp-person .gmp-slotnum{position:static;font-size:10px;line-height:1.1}
    /* Important notices remain visibly distinct from player speech (also style legacy notices). */
    #gm-practice-dialog .gmp-live .gmp-chat-event p,#gm-practice-dialog .gmp-live .gmp-chat-log .gmp-chat-system{font-family:system-ui,"Noto Sans KR","Malgun Gothic",sans-serif!important;color:#fff!important;font-size:17px!important;font-weight:700!important;line-height:1.5!important;text-align:left!important}
    #gm-practice-dialog .gmp-live .gmp-chat-log .gmp-chat-system{flex:none;display:block;padding:8px 12px;background:#423521;border-left:4px solid #ffce7b;border-radius:7px}
    #gm-practice-dialog .gmp-live .gmp-event-meta b{color:#fff;font-size:14px;font-weight:800}
    #gm-practice-dialog .gmp-live .gmp-event-meta span{font-size:13px;color:#f4eafa}
    #gm-practice-dialog .gmp-live .gmp-chat-log{min-height:0;overflow-y:auto;overflow-x:hidden}
    #gm-practice-dialog .gmp-live .gmp-discuss textarea{resize:none}
    @media(max-width:800px){
      #gm-practice-dialog .gmp-live .gmp-board{padding:5px;gap:4px}
      #gm-practice-dialog .gmp-live .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:5px}
      #gm-practice-dialog .gmp-live .gmp-person{padding:3px 4px;gap:3px}
      #gm-practice-dialog .gmp-live .gmp-person .gmp-avatar{flex-basis:50%;width:50%;height:100%}
      #gm-practice-dialog .gmp-live .gmp-personinfo{gap:2px}
      #gm-practice-dialog .gmp-live .gmp-person b{font-size:13px}
      #gm-practice-dialog .gmp-live .gmp-person small{font-size:10px}
      #gm-practice-dialog .gmp-live .gmp-person-state{padding:2px 4px}
      #gm-practice-dialog .gmp-live .gmp-chat-event p{font-size:16px!important}
    }

    /* V7: two equal-height panels; two columns x four rows on the left. */
    #gm-practice-dialog .gmp-live .gmp-private-preview{display:flex;align-items:baseline;gap:8px;flex:none;padding:6px 10px;border:1px solid #66517c;border-radius:8px;background:#292136;color:#fff;font:500 14px/1.45 system-ui,"Noto Sans KR","Malgun Gothic",sans-serif}
    #gm-practice-dialog .gmp-live .gmp-private-preview strong{flex:none;color:#e4cbff;font-size:13px}
    #gm-practice-dialog .gmp-live .gmp-private-preview span{min-width:0;overflow-wrap:anywhere}
    @media(min-width:801px){
      #gm-practice-dialog .gmp-live .gmp-workspace,
      #gm-practice-dialog .gmp-live .gmp-workspace[data-info-open="true"]{display:grid;grid-template-columns:minmax(0,38fr) minmax(0,62fr);grid-template-rows:minmax(0,1fr);gap:12px;align-items:stretch;min-height:0;min-width:0}
      #gm-practice-dialog .gmp-live .gmp-board{height:100%;min-height:0;gap:8px;padding:10px;border-radius:12px}
      #gm-practice-dialog .gmp-live .gmp-players{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:8px;min-height:0;height:100%}
      #gm-practice-dialog .gmp-live .gmp-person{padding:5px 8px;gap:8px;min-height:0}
      #gm-practice-dialog .gmp-live .gmp-person .gmp-avatar{flex:0 0 55%;width:55%;height:100%;min-height:0}
      #gm-practice-dialog .gmp-live .gmp-person b{font-size:clamp(13px,1.08vw,17px)}
      #gm-practice-dialog .gmp-live .gmp-bottom{height:100%;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:8px}
      #gm-practice-dialog .gmp-live .gmp-info{display:none}
      #gm-practice-dialog .gmp-live .gmp-workspace[data-info-open="true"] .gmp-bottom{grid-template-rows:minmax(0,30%) minmax(0,1fr)}
      #gm-practice-dialog .gmp-live .gmp-workspace[data-info-open="true"] .gmp-info{display:flex}
      #gm-practice-dialog .gmp-live .gmp-chat-panel{height:100%;min-height:0;min-width:0;padding:12px;gap:9px;overflow:hidden}
      #gm-practice-dialog .gmp-live .gmp-chat-log{flex:1;min-height:0;overflow:auto}
      #gm-practice-dialog .gmp-live .gmp-discuss textarea{min-height:48px;height:48px}
      #gm-practice-dialog .gmp-live .gmp-chat-keyhint{flex:none}
    }
    @media(min-width:801px) and (max-width:1150px){
      #gm-practice-dialog .gmp-live .gmp-board{padding:6px;gap:5px}
      #gm-practice-dialog .gmp-live .gmp-players{gap:6px}
      #gm-practice-dialog .gmp-live .gmp-person{padding:3px 4px;gap:3px}
      #gm-practice-dialog .gmp-live .gmp-person .gmp-avatar{flex-basis:48%;width:48%}
      #gm-practice-dialog .gmp-live .gmp-person b{font-size:13px}
      #gm-practice-dialog .gmp-live .gmp-person small{font-size:10px}
      #gm-practice-dialog .gmp-live .gmp-personinfo{gap:2px}
    }
    @media(min-width:801px) and (max-height:700px){
      #gm-practice-dialog .gmp-live{padding:7px;gap:5px}
      #gm-practice-dialog .gmp-live .gmp-board{padding:6px;gap:5px}
      #gm-practice-dialog .gmp-live .gmp-players{gap:5px}
      #gm-practice-dialog .gmp-live .gmp-person{padding:3px 5px;gap:4px}
      #gm-practice-dialog .gmp-live .gmp-personinfo{gap:2px}
      #gm-practice-dialog .gmp-live .gmp-person .gmp-slotnum{font-size:9px}
      #gm-practice-dialog .gmp-live .gmp-person small{font-size:10px}
      #gm-practice-dialog .gmp-live .gmp-chat-panel{padding:8px;gap:6px}
    }
    @media(max-width:800px){
      #gm-practice-dialog .gmp-live .gmp-private-preview{font-size:13px;display:block}
      #gm-practice-dialog .gmp-live .gmp-private-preview strong{margin-right:6px}
    }
    #gm-practice-dialog[data-compact="true"] .gmp-live .gmp-private-preview{display:none}

    #gm-practice-dialog .gmp-live .gmp-status.defense,#gm-practice-dialog .gmp-live .gmp-status.verdict{background:#453126;border-color:#d6a05f}
    #gm-practice-dialog .gmp-live .gmp-person.nominee,#gm-practice-dialog .gmp-live .gmp-person.nominee:disabled{border:2px solid #ffbd76;background:#473142;opacity:1}
    #gm-practice-dialog .gmp-live .gmp-person.nominee .gmp-person-state{color:#ffe1ae;background:#60391e;font-weight:800}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-defense{background:#493225;border-color:#ac784e;border-left-color:#ffbd76}
    #gm-practice-dialog .gmp-live .gmp-chat-event.event-verdict{background:#38284e;border-color:#9472c8;border-left-color:#d0a7ff}
    #gm-practice-dialog .gmp-live button.gmp-verdict-yes{background:#7d263b;border-color:#c66c83;color:#fff}
    #gm-practice-dialog .gmp-live button.gmp-verdict-no{background:#235646;border-color:#669d89;color:#fff}
    #gm-practice-dialog .gmp-live button.gmp-verdict-yes[aria-pressed="true"],#gm-practice-dialog .gmp-live button.gmp-verdict-no[aria-pressed="true"]{outline:2px solid #fff;outline-offset:-3px}

  `;
  function syncViewport(){
    if(!dialog?.style)return;
    const v=root.visualViewport;
    const h=v?.height||root.innerHeight;
    if(h>0){dialog.style.setProperty("--gmp-viewport",Math.floor(h)+"px");dialog.setAttribute("data-compact",h<500?"true":"false");}
  }
  function install() {
    if(!D.body)return;
    if(!D.getElementById("gm-practice-style")) {
      const el=D.createElement("style");el.id="gm-practice-style";el.textContent=style;D.head.append(el);
    }
    const home=D.querySelector(".mafia-home");
    if(home&&!home.querySelector("#gm-practice-launch")) {
      const box=D.createElement("section");box.id="gm-practice-launch";
      box.innerHTML='<h3>🤖 1인 연습 모드 · V8</h3><p>NPC 7명과 혼자 플레이하고 직업과 투표를 테스트해. 코인이나 랭킹에는 반영되지 않아.</p><button type="button">연습 게임 시작</button>';
      box.querySelector("button").onclick=open;
      const anchor=home.querySelector(".mafia-create-box");
      if(anchor)anchor.before(box);else home.append(box);
    }
    if(!dialog) {
      dialog=D.createElement("dialog");dialog.id="gm-practice-dialog";dialog.setAttribute("aria-label","마피아 1인 연습");
      D.body.append(dialog);
      dialog.addEventListener("click",handle);
      dialog.addEventListener("submit",handleChat);
      dialog.addEventListener("keydown",handleChatKey);
      dialog.addEventListener("input",e=>{if(e.target.matches("textarea[data-chat-input]"))drafts[chatChannel]=e.target.value;});
      dialog.addEventListener("close",()=>{stopTimer();game=null;selected=null;});
      dialog.addEventListener("cancel",()=>{stopTimer();});
      root.visualViewport?.addEventListener("resize",syncViewport);root.addEventListener?.("resize",syncViewport);syncViewport();
    }
  }
  const header=()=>'<header class="gmp-head"><div><span class="gmp-label">GANGMINI · 로컬 연습 · V8</span><h2>마피아 1인 연습</h2></div><button type="button" class="gmp-close" data-action="close" aria-label="닫기">×</button></header>';
  function open() {
    install();stopTimer();game=null;selected=null;setupRole="random";debug=false;auto=false;chatChannel="public";mobileView="board";drafts={public:"",dead:""};wasAlive=true;infoOpen=false;
    renderSetup();if(!dialog.open)dialog.showModal();
  }
  function renderSetup() {
    dialog.setAttribute("data-mode","setup");
    dialog.innerHTML='<div class="gmp-wrap">'+header()+`
    <section class="gmp-box"><h3>내 직업 선택</h3><p>8개의 직업을 한 번씩 배정해. 시민 팀 6명, 마피아 팀 2명. 나머지 직업은 NPC에게 무작위로 배정돼.</p>
      <button type="button" data-action="role" data-role="random" aria-pressed="${setupRole==="random"}">🎲 랜덤 직업</button>
      <div class="gmp-roles">${Object.entries(ROLES).map(([id,r])=>`<button type="button" class="gmp-role-option" data-action="role" data-role="${id}" aria-pressed="${setupRole===id}"><b>${r.icon} ${r.name}</b><small>${r.team==="mafia"?"마피아 팀":"시민 팀"} · ${r.help}</small></button>`).join("")}</div>
      <p>시민 팀은 마피아 팀을 모두 탈락시키면 승리, 마피아 팀은 생존 시민 수 이상이 되면 승리. 12일 차까지 승부가 나지 않으면 무승부야.</p>
      <div class="gmp-row"><button type="button" data-action="auto" aria-pressed="${auto}">자동 진행 ${auto?"ON":"OFF"}</button><button type="button" data-action="debug" aria-pressed="${debug}">전체 직업 공개 ${debug?"ON":"OFF"}</button></div>
      <button type="button" data-action="start" class="gmp-primary">8인 연습 시작</button>
      <small>기존 정식 멀티플레이와 분리된 로컬 연습이야. 원래의 마피아 대기실, 프로필, 지갑은 수정하지 않아.</small>
    </section></div>`;
  }
  function actualAvatar() {
    try {return root.GangminiAvatarShop?.getAvatar?.()||JSON.parse(root.localStorage.getItem("guildAvatar")||"{}");}catch{return {};}
  }
  function avatarHTML(p) {
    try {return root.GangminiCharacter?.render(p.avatar)||"👤";}catch{return "👤";}
  }
  function logHTML(list) {return list.length?list.map(x=>`<p><small>${x.day}일</small> · ${esc(x.text)}</p>`).join(""):"<p>아직 기록이 없어.</p>";}
  const eventStyles={
    notice:{label:"알림",css:"notice"},
    night:{label:"밤",css:"night"},
    day:{label:"낮",css:"day"},
    death:{label:"탈락",css:"death"},
    report:{label:"기자 보도",css:"report"},
    guard:{label:"방어",css:"guard"},
    vote:{label:"투표",css:"vote"},
    defense:{label:"최후의 반론",css:"defense"},
    verdict:{label:"찬반 투표",css:"verdict"},
    result:{label:"게임 결과",css:"result"},
    ghost:{label:"사망자",css:"ghost"}
  };
  function chatLogHTML(list) {
    if(!list.length)return '<p class="gmp-chat-empty">아직 메시지가 없어.</p>';
    return list.map(x=>{
      if(x.from===undefined) {
        const e=eventStyles[x.event]||eventStyles.notice;
        let body=x.text;
        if(x.event==="report")body=body.replace(/^기자의 보도:\s*/,"");
        return `<article class="gmp-chat-event event-${e.css}"><div class="gmp-event-meta"><b>${e.label}</b><span>${esc(x.day)}일 차</span></div><p>${esc(body)}</p></article>`;
      }
      return `<div class="gmp-bubble ${x.from===0?"self":""}"><b>${esc(x.name)}${x.from===0?" · 나":""}</b><p>${esc(x.text)}</p></div>`;
    }).join("");
  }
  function chatPanel(s,me) {
    const dead=chatChannel==="dead"&&!me.alive;
    const list=dead?s.deadLog:s.publicLog;
    const writable=canChat(s,me,chatChannel);
    const hint=dead?"사망자 "+deadCount(s)+"명 · 생존자에게 표시되지 않아."+(deadCount(s)===1?" 다른 탈락자가 생기면 함께 대화할 수 있어.":""):!me.alive?"생존자 채팅은 관전만 가능해. 사망자 탭에서 대화해.":s.phase==="defense"?(s.nomineeId===me.id?"최후의 반론 · 지금 너만 발언할 수 있어.":"최후의 반론 · 지목된 사람만 발언할 수 있어."):s.phase==="verdict"?"찬반 투표 중 · 채팅은 읽기만 가능해.":s.phase==="night"?"밤에는 생존자 채팅을 읽기만 할 수 있어.":s.phase==="ended"?"게임이 끝났어. 생존자끼리 대화할 수 있어.":"생존자 채팅 · 낮과 투표 중에 대화할 수 있어.";
    return `<aside class="gmp-chat-panel" data-channel="${dead?"dead":"public"}" aria-label="게임 채팅">
      <div class="gmp-chat-head"><h3>${dead?"👻 사망자 채팅":"💬 생존자 채팅"}</h3>
      <div class="gmp-chat-tools"><button type="button" class="gmp-expand" data-action="toggle-info" aria-expanded="${infoOpen}">${infoOpen?"내 정보 닫기":"내 정보"}</button><div class="gmp-chat-tabs"><button type="button" data-action="channel" data-channel="public" aria-pressed="${!dead}">생존자</button>${!me.alive?'<button type="button" data-action="channel" data-channel="dead" aria-pressed="'+dead+'">사망자</button>':""}</div></div></div>
      <p class="gmp-chat-hint">${esc(hint)}</p>
      <div class="gmp-private-preview"><strong>🔒 내 능력 결과</strong><span>${esc(s.privateLog[s.privateLog.length-1]?.text||"아직 확인된 결과가 없어.")}</span></div>
      <div class="gmp-chat-log" id="gmp-chat-messages" data-log role="log" aria-live="polite">${chatLogHTML(list)}</div>
      <form class="gmp-discuss" data-form="chat">
        <textarea name="message" data-chat-input rows="2" maxlength="300" enterkeyhint="send" autocomplete="off" aria-label="채팅 메시지" placeholder="${writable?"메시지 입력…":"현재 채팅에서는 보낼 수 없어."}" ${writable?"":"disabled"}>${esc(drafts[chatChannel]||"")}</textarea>
        <button type="submit" ${writable?"":"disabled"}>전송</button>
      </form>
      <small class="gmp-chat-keyhint">Enter 전송 · Shift+Enter 줄바꿈</small>
    </aside>`;
  }
  function refreshChatLog() {
    const log=dialog.querySelector("#gmp-chat-messages");
    if(!log||!game)return;
    log.innerHTML=chatLogHTML(chatChannel==="dead"&&!own(game).alive?game.deadLog:game.publicLog);
    log.scrollTop=log.scrollHeight;
  }
  function renderGame() {
    if(!game)return;const s=game,me=own(s),r=ROLES[me.role],end=s.phase==="ended";

    const chatFocused=D.activeElement?.matches?.("textarea[data-chat-input]");
    if(!me.alive&&wasAlive){chatChannel="dead";mobileView="chat";}else if(me.alive)chatChannel="public";
    wasAlive=me.alive;
    const validIds=new Set(targets(s,me).map(t=>t.id));
    const chosen=player(s,selected);
    const actionLabel=s.phase==="night"?(r.action||"능력 없음"):s.phase==="vote"?"투표":"";
    const advanceLabel=s.phase==="night"?"밤 결과 확인":s.phase==="day"?"투표 시작":s.phase==="defense"?"반론 종료":s.phase==="verdict"?"찬반 결과 확인":"투표 결과 확인";
    let instructions="";
    if(!me.alive&&!end)instructions="탈락했어. 사망자 채팅에서 대화하며 진행을 관전할 수 있어.";
    else if(s.phase==="night")instructions=validIds.size?(r.action+" 대상을 선택해. 선택하지 않고 넘어가면 능력을 사용하지 않아."):(me.role==="reporter"&&me.reportUsed?"이미 취재 능력을 사용했어.":me.role==="medium"?"아직 교신할 탈락자가 없어.":"이번 밤은 자동 능력만 적용돼.");
    else if(s.phase==="vote")instructions="투표할 플레이어를 선택해. 미선택 시 기권이야.";
    else if(s.phase==="day")instructions="NPC 토론을 확인한 후 투표를 시작해.";
    else if(s.phase==="defense")instructions=s.nomineeId===me.id?"지금은 네가 반론할 시간이야. 채팅창에 입력해.":player(s,s.nomineeId)?.name+"의 반론을 듣는 중이야.";
    else if(s.phase==="verdict")instructions=s.nomineeId===me.id?"다른 참가자의 찬반 투표 결과를 기다려 줘.":player(s,s.nomineeId)?.name+"의 처형에 찬성 또는 반대해 줘.";
    const showRole=p=>debug||end||p.id===0;
    let result="";
    if(end){const won=s.winner===r.team; result=`<div class="gmp-end"><h3>${s.winner==="draw"?"무승부":s.winner==="mafia"?"마피아 팀 승리":"시민 팀 승리"}</h3><p>${s.winner==="draw"?"연습 종료":won?"내 팀이 이겼어!":"내 팀이 패배했어."} · 보상 없음</p></div>`;}
    dialog.setAttribute("data-mode","live");syncViewport();
    dialog.innerHTML='<div class="gmp-wrap gmp-live">'+header()+`
      <div class="gmp-status ${s.phase}">
        <div class="gmp-status-left"><span class="gmp-label">${s.day}일 차</span><h3>${PHASE[s.phase]}</h3><span class="gmp-role-note">${r.icon} ${r.name} · ${me.alive?"생존":"탈락 / 관전"}</span></div>
        <span class="gmp-clock" id="gmp-clock">${end?"완료":auto?"자동 진행":"수동 진행"}</span>
      </div>
      ${result}
      <div class="gmp-controls">
      ${end?"":`<div class="gmp-actionbar"><p>${esc(instructions)}</p><div class="gmp-actions">${s.phase==="verdict"&&canVerdict(s,me)?`<button type="button" data-action="verdict" data-choice="yes" class="gmp-verdict-yes" aria-pressed="${selected==="yes"}">찬성 (처형)</button><button type="button" data-action="verdict" data-choice="no" class="gmp-verdict-no" aria-pressed="${selected==="no"}">반대 (생존)</button>`:`<strong>${chosen&&validIds.has(chosen.id)?esc(actionLabel+": "+chosen.name):"선택 없음"}</strong>`}${selected!==null?'<button type="button" data-action="clear">취소</button>':""}<button type="button" data-action="advance" class="gmp-primary">${advanceLabel}</button></div></div>`}
      <nav class="gmp-mobile-tabs" aria-label="연습 화면"><button type="button" data-action="view" data-view="board" aria-pressed="${mobileView==="board"}">게임판</button><button type="button" data-action="view" data-view="chat" aria-pressed="${mobileView==="chat"}">${me.alive?"채팅":"사망자 채팅"}</button><button type="button" data-action="view" data-view="info" aria-pressed="${mobileView==="info"}">내 정보</button></nav>
      </div>
      <div class="gmp-workspace" data-view="${mobileView}" data-info-open="${infoOpen}">
        <section class="gmp-board" aria-label="플레이어">
          <div class="gmp-boardhead"><h3>참가자 8명</h3><small>생존 ${living(s).length} · 탈락 ${deadCount(s)}</small></div>
          <div class="gmp-players">${s.players.map(p=>{
            const label=showRole(p)?ROLES[p.role].name:(p.alive?"생존":"탈락");
            const known=me.known[p.id],clue=!showRole(p)&&known?(known==="mafia-team"?"마피아 팀":known==="citizen"?"시민 팀":ROLES[known]?.name):"";
            return `<button type="button" class="gmp-person ${p.alive?"":"dead"} ${["defense","verdict"].includes(s.phase)&&p.id===s.nomineeId?"nominee":""}" data-action="target" data-id="${p.id}" aria-pressed="${selected===p.id}" ${validIds.has(p.id)?"":"disabled"} aria-label="${esc(p.name)} ${esc(label)}"><div class="gmp-avatar">${avatarHTML(p)}</div><div class="gmp-personinfo"><span class="gmp-slotnum">${String(p.id+1).padStart(2,"0")} ${p.id===0?" · ME":""}</span><b>${esc(p.name)}${p.id===0?" (나)":""}</b>${showRole(p)?`<small class="gmp-role-${ROLES[p.role].team==="mafia"?"evil":"good"}">${esc(label)}</small>`:""}<small class="gmp-person-state">${["defense","verdict"].includes(s.phase)&&p.id===s.nomineeId?"반론 대상":p.alive?"생존":"탈락"}</small>${clue?`<small>확인: ${esc(clue)}</small>`:""}</div></button>`;
          }).join("")}</div>
        </section>
        <div class="gmp-bottom">
          <aside class="gmp-info" aria-label="내 정보">
            <div class="gmp-info-top"><div class="gmp-avatar">${avatarHTML(me)}</div><div class="gmp-info-copy"><h3>내 정보</h3><strong>${esc(me.name)}</strong><small class="gmp-role-${r.team==="mafia"?"evil":"good"}">${r.icon} ${r.name} · ${r.team==="mafia"?"마피아 팀":"시민 팀"}</small><small>${me.alive?"생존":"탈락 · 관전 중"}</small></div></div>
            <p>${esc(r.help)}</p>
            <section class="gmp-box gmp-private"><h3>내 능력 결과 · 비공개</h3><div class="gmp-log" data-log>${logHTML(s.privateLog)}</div></section>
            ${s.lastVote?`<details class="gmp-box"><summary>직전 투표 · ${s.lastVote.day}일 차</summary><div class="gmp-votes">${s.ballots.map(v=>esc(player(s,v.from).name)+" → "+(v.to===null?"기권":esc(player(s,v.to).name))+(v.weight?" ("+v.weight+"표)":"")).join(" · ")}</div></details>`:""}
            ${debug?`<details class="gmp-box" open><summary>디버그 기록 · 전체 능력</summary><div class="gmp-log" data-log>${logHTML(s.debugLog)}</div></details>`:""}
          </aside>
          ${chatPanel(s,me)}
        </div>
      </div>
      <div class="gmp-toolrow"><button type="button" data-action="auto" aria-pressed="${auto}">자동 진행 ${auto?"ON":"OFF"}</button><button type="button" data-action="debug" aria-pressed="${debug}">전체 직업 공개 ${debug?"ON":"OFF"}</button><button type="button" data-action="restart">새 연습</button></div>
    </div>`;
    dialog.querySelectorAll("[data-log]").forEach(el=>el.scrollTop=el.scrollHeight);
    if(chatFocused&&canChat(s,me,chatChannel)){const input=dialog.querySelector("textarea[data-chat-input]");if(input&&input.offsetParent!==null){input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length);}}
    updateClock();
  }
  function stopTimer(){if(timer!==null)root.clearInterval(timer);timer=null;endAt=0;}
  function updateClock(){
    const el=dialog?.querySelector("#gmp-clock");if(!el||!game)return;
    el.textContent=game.phase==="ended"?"완료":auto&&endAt?"자동 "+Math.max(0,Math.ceil((endAt-Date.now())/1000))+"초":"수동 진행";
  }
  function startTimer(){
    stopTimer();if(!auto||!game||game.phase==="ended")return;
    endAt=Date.now()+TIME[game.phase]*1000;updateClock();
    timer=root.setInterval(()=>{
      if(!dialog.open||!game){stopTimer();return;}
      updateClock();
      if(Date.now()>=endAt)advance();
    },200);
  }
  function advance(){
    if(!game||game.phase==="ended")return;
    const previousView=mobileView;
    stopTimer();
    if(game.phase==="night")resolveNight(game,selected);
    else if(game.phase==="day")startVote(game);
    else if(game.phase==="vote")resolveVote(game,selected);
    else if(game.phase==="defense")startVerdict(game);
    else if(game.phase==="verdict")resolveVerdict(game,selected);
    selected=null;
    if(!own(game).alive){if(wasAlive){chatChannel="dead";mobileView="chat";}}else mobileView=["day","defense","verdict"].includes(game.phase)?"chat":"board";
    renderGame();if(previousView!==mobileView)dialog.scrollTop=0;startTimer();
  }
  function handle(e){
    const b=e.target.closest("button[data-action]");if(!b||b.disabled)return;
    switch(b.dataset.action){
      case "close":dialog.close();break;
      case "role":setupRole=b.dataset.role;renderSetup();break;
      case "auto":auto=!auto;if(game){renderGame();startTimer();}else renderSetup();break;
      case "debug":debug=!debug;if(debug)infoOpen=true;game?renderGame():renderSetup();break;
      case "start": {
        let nickname="플레이어";try{nickname=root.localStorage.getItem("guildPlayer")||nickname;}catch{}
        game=createGame(setupRole,nickname,actualAvatar());selected=null;chatChannel="public";mobileView="board";drafts={public:"",dead:""};wasAlive=true;infoOpen=false;renderGame();startTimer();break;
      }
      case "view":if(game){mobileView=["chat","info"].includes(b.dataset.view)?b.dataset.view:"board";renderGame();dialog.scrollTop=0;}break;
      case "toggle-info":if(game){infoOpen=!infoOpen;renderGame();}break;
      case "channel":if(game&&(b.dataset.channel==="public"||(!own(game).alive&&b.dataset.channel==="dead"))){chatChannel=b.dataset.channel;renderGame();}break;
      case "target": {
        const id=Number(b.dataset.id);if(legal(game,own(game),id)){selected=selected===id?null:id;renderGame();}break;
      }
      case "verdict":if(canVerdict(game,own(game))&&["yes","no"].includes(b.dataset.choice)){selected=b.dataset.choice;renderGame();}break;
      case "clear":selected=null;renderGame();break;
      case "advance":advance();break;
      case "restart":if(game?.phase==="ended"||root.confirm("현재 연습을 끝내고 새 게임을 시작할까?")){stopTimer();game=null;selected=null;renderSetup();}break;
    }
  }
  function handleChat(e){
    if(!e.target.matches('form[data-form="chat"]'))return;
    e.preventDefault();if(!game)return;
    const input=e.target.elements.message;
    if(sendChat(game,0,chatChannel,input.value)){
      drafts[chatChannel]="";input.value="";refreshChatLog();input.focus({preventScroll:true});
    }
  }
  function handleChatKey(e){
    if(e.target.matches("textarea[data-chat-input]")&&e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
      e.preventDefault();e.target.form.requestSubmit();
    }
  }
  root.GangminiMafiaPractice={open};
  function boot(){install();new MutationObserver(install).observe(D.body,{childList:true,subtree:true});}
  if(D.readyState==="loading")D.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})(typeof window!=="undefined"?window:globalThis);
