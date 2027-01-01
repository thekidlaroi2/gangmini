// The official event only. Never imported by awards-test.html.
window.galaLedger=function(results,profiles,names,owner){
  const roster={},grants={},pending=[];
  function add(uid,i){(grants[uid]??={})['gala26_'+i]=true}
  for(let i=0;i<10;i++){
    const r=results[i]||{};
    for(const [uid,n] of Object.entries({...r.voters,...r.speakers})){
      if(!names.includes(n))continue;
      roster[uid]=n;add(uid,10)
    }
  }
  for(let i=0;i<10;i++)for(const n of new Set(results[i]?.winners||[])){
    if(!names.includes(n))continue;
    const ids=Object.keys(roster).filter(u=>roster[u]===n && (profiles[u]?.nickname===n || u===owner&&n==='더키드라로이'));
    if(ids.length===1)add(ids[0],i);
    else pending.push({i,n})
  }
  return {roster,grants,pending};
};
window.mountGala=function({api,db,ref,runTransaction,get,isOwner,owner,profiles,categories,names,avatar}){
  const el=id=>document.getElementById(id),stage=el('finale'),log=el('payout'),photo=el('groupPhoto');
  const branch=ref(db,'awards2027Results/finale');
  let drawing=false,locking=false,last='',redeeming=false,first=true,signature='',current,credits;
  function line(parent,tag,value){
    let t=document.createElement(tag);t.textContent=value;parent.append(t);return t
  }
  function play(){
    const roll=el('roll');
    credits?.cancel();
    credits=roll.animate([{transform:'translateY(0)'},{transform:'translateY('+Math.min(0,el('credits').clientHeight-roll.scrollHeight)+'px)'}],{duration:Math.max(18000,roll.scrollHeight*32),fill:'forwards',easing:'linear'});
    el('pauseRoll').textContent='일시정지';
    credits.onfinish=()=>el('pauseRoll').textContent='다시 보기';
  }
  el('pauseRoll').onclick=()=>{
    if(!credits||credits.playState==='finished')return play();
    if(credits.playState==='running'){credits.pause();el('pauseRoll').textContent='계속 보기'}
    else{credits.play();el('pauseRoll').textContent='일시정지'}
  };
  function showCredits(r,roster){
    const roll=el('roll');roll.replaceChildren();
    line(roll,'h2','2026 GANGMINI AWARDS');
    categories.forEach((c,i)=>{line(roll,'small',c);line(roll,'p',(r[i]?.winners||[]).join(' · ')||'수상자 없음')});
    line(roll,'small','함께한 길드원');line(roll,'p',Object.values(roster).join(' · '));
    line(roll,'h2','우리, 내년에도 같이 놀자!');
    play();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)el('pauseRoll').click()
  }
  async function shoot(){
    if(drawing||!current)return;
    drawing=true;
    const status=el('photoStatus'),save=el('savePhoto');save.hidden=true;
    status.textContent='길드원 아바타를 모으고 있어요.';
    try{
      const entries=Object.entries(current.roster||{}).sort((a,b)=>names.indexOf(a[1])-names.indexOf(b[1]));
      if(!entries.length){status.textContent='기록된 참가자가 없어요.';return}
      const cols=Math.min(8,Math.max(4,Math.ceil(Math.sqrt(entries.length*2)))),rows=Math.ceil(entries.length/cols);
      photo.width=1600;photo.height=Math.max(730,280+rows*245);
      const w=photo.width,h=photo.height,ctx=photo.getContext('2d'),bg=ctx.createLinearGradient(0,0,0,h);
      bg.addColorStop(0,'#120e20');bg.addColorStop(.55,'#46223a');bg.addColorStop(1,'#191223');
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#e1b86b';ctx.lineWidth=4;ctx.strokeRect(22,22,w-44,h-44);
      ctx.lineWidth=1;ctx.strokeRect(32,32,w-64,h-64);ctx.textAlign='center';
      for(let i=0;i<110;i++){ctx.fillStyle=['#a97c4b','#ffdf93','#733859'][i%3];ctx.fillRect(55+i*139%1490,50+i*187%(h-110),4,7)}
      ctx.fillStyle='#f8d187';ctx.font='bold 60px Georgia';ctx.fillText('2026 GANGMINI AWARDS',800,116);
      ctx.font='bold 27px sans-serif';ctx.fillStyle='#fff4de';ctx.fillText('함께 빛낸 우리들의 한 해',800,174);
      const cache=new Map();
      async function load(url){
        if(!cache.has(url)){const img=new Image();img.src=url;cache.set(url,img.decode().then(()=>img))}
        return cache.get(url)
      }
      const holder=document.createElement('div');holder.hidden=true;document.body.append(holder);
      try{
        for(const [uid] of entries){
          const box=document.createElement('div');box.innerHTML=avatar(current.looks?.[uid]||profiles()[uid]?.avatar);holder.append(box)
        }
        for(let n=0;n<100&&[...holder.querySelectorAll('[data-gm-color]')].some(x=>x.dataset.gmTinted!=='true');n++)await new Promise(r=>setTimeout(r,50));
        for(let i=0;i<entries.length;i++){
          const [uid,name]=entries[i],row=Math.floor(i/cols),count=Math.min(cols,entries.length-row*cols);
          const x=800+(i%cols-(count-1)/2)*Math.min(270,1480/cols),y=195+row*245+(h-280-rows*245)/2;
          const layers=await Promise.all([...holder.children[i].querySelectorAll('image')].map(t=>load(t.getAttribute('href'))));
          ctx.imageSmoothingEnabled=true;
          for(const img of layers)ctx.drawImage(img,x-107,y,214,214);
          ctx.fillStyle=current.grants?.[uid]?.gala26_9?'#ffe17b':'#fff6e7';
          ctx.font='bold 24px sans-serif';ctx.fillText(name,x,y+229,170)
        }
      }finally{holder.remove()}
      photo.hidden=false;save.hidden=false;status.textContent=entries.length+'명과 함께한 기념사진';
    }catch(e){status.textContent='아바타를 불러오지 못했어요. 잠시 후 다시 촬영해 주세요.';console.error(e)}
    finally{drawing=false}
  }
  el('retake').onclick=shoot;
  el('savePhoto').onclick=()=>photo.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='GANGMINI-Awards-2026.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  });
  async function redeem(){
    if(redeeming)return;
    redeeming=true;el('retryGala').disabled=true;
    try{
      const result=await api.redeemGala();
      log.textContent=result?'지급 완료 · '+result.earned.reduce((s,x)=>s+x.coins,0).toLocaleString('ko-KR')+'코인 · '+result.earned.map(x=>x.name).join(' / ')+(result.earned.some(x=>x.id==='gala26_9')?' · 황금 왕관':''):'현재 계정에 확정된 보상이 없습니다.';
      el('retryGala').hidden=!!result;
    }catch(e){log.textContent='지급 대기 중입니다. 연결과 Firebase 규칙을 확인하고 다시 받아 주세요.';el('retryGala').hidden=false}
    finally{redeeming=false;el('retryGala').disabled=false}
  }
  el('retryGala').onclick=redeem;
  function resolveMissing(data){
    const box=el('pendingGala');box.replaceChildren();
    if(!isOwner||!data.pending?.length)return;
    line(box,'h3','수상 계정 확인');
    line(box,'p','입장 기록과 프로필이 일치하지 않는 수상자입니다. 수상자 본인의 UID를 확인한 뒤 지정해 주세요.');
    for(const {i,n} of data.pending){
      const row=line(box,'div',categories[i]+' · '+n+' ');
      const input=line(row,'input','');input.placeholder='강미니 계정 UID';input.setAttribute('aria-label',n+' 계정 UID');
      const b=line(row,'button','지급 계정 확정');
      b.onclick=async()=>{
        const uid=input.value.trim(),p=profiles()[uid];
        if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!p?.nickname)return alert('등록된 계정을 확인해 주세요.');
        if(!confirm(n+'의 '+categories[i]+' 보상을 '+p.nickname+' ('+uid+') 계정으로 확정할까요?'))return;
        b.disabled=true;
        try{await runTransaction(branch,x=>{
          if(!x?.pending?.some(a=>a.i===i&&a.n===n))return;
          x.pending=x.pending.filter(a=>a.i!==i||a.n!==n);
          x.grants??={};(x.grants[uid]??={})['gala26_'+i]=true;return x
        },{applyLocally:false})}catch{alert('저장하지 못했습니다. 다시 시도해 주세요.');b.disabled=false}
      }
    }
  }
  async function refresh(results,round){
    if(round?.phase!=='done'||!results[9])return;
    stage.hidden=false;document.querySelector("dialog[open]")?.close();
    if(!results.finale&&isOwner&&!locking){
      locking=true;
      try{
        const people=(await get(ref(db,'profiles'))).val()||{};
        const ledger=window.galaLedger(results,people,names,owner);
        ledger.looks=Object.fromEntries(Object.keys(ledger.roster).filter(u=>people[u]?.avatar).map(u=>[u,people[u].avatar]));
        ledger.locked=true;
        await runTransaction(branch,old=>old?undefined:ledger,{applyLocally:false});
      }catch(e){log.textContent='참가 기록 저장 실패 · 시작 권한 계정에서 새로고침해 주세요.'}
      finally{locking=false}
      return
    }
    const data=results.finale;
    if(!data)return;
    current=data;
    if(first){
      first=false;stage.scrollIntoView({block:'start'});showCredits(results,data.roster||{});shoot();
      el('uidGala').textContent='내 계정 UID · '+api.uid;
    }
    const next=JSON.stringify(data.grants?.[api.uid]||{});
    if(next!==last){last=next;redeem()}
    const pending=JSON.stringify(data.pending||[]);
    if(pending!==signature){signature=pending;resolveMissing(data)}
  }
  return refresh
}
