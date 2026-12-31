const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const path=require('node:path');const root=path.resolve(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('app.js');
const fn=source.slice(source.indexOf('function sqCelebrateAnswer('),source.indexOf('async function sqSubmit('));
const style=read('style.css'),html=read('index.html'),workflow=read('.github/workflows/deploy.yml');
const arenaCode=source.slice(source.indexOf('const sqTrayArt='),source.indexOf('function sqUpdatePrompt('));
for (let count=2;count<=5;count++) for(let winner=0;winner<count;winner++){
 const towers=Array.from({length:count},(_,i)=>{let classes=new Set();return {dataset:{tower:String(i)},offsetWidth:80,classList:{add:x=>classes.add(x),remove:(...x)=>x.forEach(k=>classes.delete(k)),contains:x=>classes.has(x)}}});
 const event={textContent:''},input={value:'answer'},audio=[],timers=new Map();let n=0;
 const ctx=vm.createContext({sqLastTrayKey:'',sqBody:{querySelectorAll:()=>towers},sqName:i=>'ABCDE'[i]+'팀',sqPlay:x=>audio.push(x),$:id=>id==='\x23sqRoundEvent'?event:input,setTimeout:(cb,ms)=>{timers.set(++n,{cb,ms});return n;},clearTimeout:id=>timers.delete(id),Date});
 vm.runInContext(fn,ctx);
 const m={id:'match1',lastCorrect:{type:'correct',seq:1,team:'t'+winner,answer:'정답',at:Date.now()},event:{type:'talk',seq:2}};
 ctx.sqCelebrateAnswer(m);
 assert(towers[winner].classList.contains('sq-hit'));
 assert(!towers[winner].classList.contains('sq-tray-hit'));
 for(let i=0;i<count;i++)if(i!==winner)assert(towers[i].classList.contains('sq-tray-hit'));
 assert.equal(audio.length,1);assert.equal(input.value,'');assert(event.textContent.includes('정답'));
 ctx.sqCelebrateAnswer(m);assert.equal(audio.length,1);
 ctx.sqCelebrateAnswer({...m,id:'old',lastCorrect:{...m.lastCorrect,at:Date.now()-9999}});assert.equal(audio.length,1);
 for(const t of timers.values())t.cb();for(const t of towers)assert(!t.classList.contains('sq-tray-hit')&&!t.classList.contains('sq-hit'));
 const m2={id:'match2',lastCorrect:{...m.lastCorrect,seq:3,team:'t'+((winner+1)%count)}};
 ctx.sqCelebrateAnswer(m2);assert(towers[(winner+1)%count].classList.contains('sq-hit'));assert.equal(audio.length,2);
}
for (let count=2;count<=5;count++){
  const ctx=vm.createContext({sqView:'',sqRenderKey:'',sqEventSeq:0,sqLogSign:'',sqLastAck:'',sqAmExplainer:()=>false,sqIndex:()=>0,sqKey:()=> 's0',sqRoomHeader:()=>'',sqName:i=>'ABCDE'[i]+'팀',sqColors:['rose','blue','green','amber','violet'],sqText:x=>x,sqMe:()=> 'u0',sqBody:{innerHTML:'',querySelectorAll:()=>[]},sqPlay:()=>{},sqWireHeader:()=>{},sqSubmit:()=>{},$:()=>({}),sqAvatarPose:()=>{}});
  vm.runInContext(arenaCode,ctx);
  const r={maxPlayers:count*2,slots:Object.fromEntries(Array.from({length:count*2},(_,i)=>['s'+i,{nickname:'참가자'+i,uid:'u'+i}]))};
  ctx.sqBuildArena(r);
  const markup=ctx.sqBody.innerHTML;
  assert.equal((markup.match(/class="sq-tray-rig"/g)||[]).length,count*2);
  assert.equal((markup.match(/class="sq-tray-impact"/g)||[]).length,count*2);
  assert(!markup.includes('sq-bucket'));
}
const render=source.slice(source.indexOf('function sqRenderRoom('),source.indexOf('function sqFinishRoom('));
const r={status:'finished',roomId:'TEST01',match:{id:'m1'}};
let updates=0,finish=0,delay=0,callback;
const ctx=vm.createContext({sqView:'playing',sqMatchId:'m1',sqFinishTimer:null,sqSession:7,sqRoom:r,sqUpdateArena:()=>updates++,sqRewardResults:new Map(),sqRememberReward:()=>{},sqClaimReward:()=>{},sqFinishRoom:()=>finish++,setTimeout:(cb,d)=>{callback=cb;delay=d;return 1}});
vm.runInContext(render,ctx);ctx.sqRenderRoom(r);ctx.sqRenderRoom(r);assert.equal(updates,1);assert.equal(finish,0);assert.equal(delay,1400);callback();assert.equal(finish,1);
assert(!html.includes('./auction/'));assert(!source.includes('human-auction'));assert(!workflow.includes('auction/'));assert(!source.includes('sq-bucket'));assert(!style.includes('sq-bucket'));assert(style.includes('.sq-tray-hit .sq-tray-rig'));assert(style.includes('prefers-reduced-motion'));
console.log('PASS: 14 winner/loser combinations (2–5 teams), stale/deduplicated events, 4 arena sizes, final-round transition, retired game and bucket removal.');
