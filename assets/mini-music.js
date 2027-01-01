export function youtube(input){
 const raw=input.trim().replaceAll('\\&',"&").replaceAll("&amp;","&")
 if(!raw)return {video:'',start:0}
 let u
 try{u=new URL(raw.includes('://')?raw:'https://'+raw)}catch{throw Error('유튜브 주소를 확인해 줘.')}
 const h=u.hostname.toLowerCase().replace(/^www\./,''),p=u.pathname.split('/')
 const video=h==='youtu.be'?p[1]:['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(h)?
  (p[1]==='watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(p[1])?p[2]:''):''
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!video||!/^[-\w]{11}$/.test(video))throw Error('유튜브 동영상 링크를 붙여넣어 줘.')
 const t=u.searchParams.get('t')||u.searchParams.get('start')||'0'
 const match=t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
 const start=match?Math.min(86400,(+match[1]||0)*3600+(+match[2]||0)*60+(+match[3]||0)):0
 return {video,start}
}
let loading
function loadApi(){
 if(window.YT?.Player)return Promise.resolve(window.YT)
 if(!loading)loading=new Promise((ok,no)=>{
  const s=document.createElement('script'),old=window.onYouTubeIframeAPIReady
  const timer=setTimeout(()=>{loading=null;no(Error())},12000)
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);ok(window.YT);old?.()}
  s.src='https://www.youtube.com/iframe_api'
  s.onerror=()=>{clearTimeout(timer);loading=null;no(Error())}
  document.head.append(s)
 })
 return loading
}
function issue(code){
 const messages={
  2:'영상 주소가 올바르지 않아. 다른 유튜브 링크를 넣어 줘.',
  5:'브라우저에서 영상을 재생하지 못했어. 다시 시도하거나 다른 브라우저로 열어 줘.',
  100:'삭제되거나 비공개인 영상일 수 있어. 다른 영상을 골라 줘.',
  101:'영상 게시자가 외부 재생을 허용하지 않았어. 다른 영상을 골라 줘.',
  153:'유튜브에서 사이트 정보를 확인하지 못했어. 일반 브라우저에서 강미니를 열어 줘.'
 }
 return (messages[code===150?101:code]||'영상을 불러오지 못했어. 잠시 후 다시 시도해 줘.')+' (YouTube '+code+')'
}
export function music(box,s,preview=false){
 let player,observer,timer,generation=0,failed=false
 const blocked=()=>localStorage.getItem('miniQuiet')==='yes'
 const volume=()=>Math.max(0,Math.min(100,Number(localStorage.getItem('miniVolume')??35)))
 box.innerHTML='<div class="miSound"><b>♫ 프로필 BGM</b><label><input type="checkbox"> 전체 차단</label></div><div class="miScreen"></div><div class="miSound"><button type="button">▶ 재생</button><label>음량 <input type="range" min="0" max="100"></label></div><small role="status"></small><div class="miSound" hidden><a target="_blank" rel="noopener noreferrer">YouTube에서 열기 ↗</a></div>'
 const mute=box.querySelector('[type=checkbox]'),slider=box.querySelector('[type=range]'),play=box.querySelector('button'),msg=box.querySelector('small'),screen=box.querySelector('.miScreen'),link=box.querySelector('a')
 link.href='https://www.youtube.com/watch?v='+encodeURIComponent(s.video)+'&t='+(Number(s.start)||0)+'s'
 mute.checked=blocked();slider.value=volume()
 function stop(){
  generation++;clearTimeout(timer);observer?.disconnect();player?.destroy?.();player=null;screen.replaceChildren()
 }
 function setup(){
  stop()
  const current=generation,live=()=>generation===current&&screen.isConnected&&!blocked()
  let started=false,visible=false
  failed=false;link.parentNode.hidden=true;play.disabled=true;play.textContent='▶ 재생'
  play.parentNode.hidden=screen.hidden=!s.video||blocked()
  msg.textContent=blocked()?'이 기기에서 프로필 음악을 차단했어.':!s.video?'등록된 음악이 없어.':'플레이어 준비 중…'
  if(!s.video||blocked())return
  function error(reason){
   if(!live())return
   clearTimeout(timer);failed=true
   msg.textContent=reason;link.parentNode.hidden=false;play.disabled=false;play.textContent='↻ 다시 시도'
  }
  function ready(){
   clearTimeout(timer);failed=false;link.parentNode.hidden=true;play.disabled=false;play.textContent='▶ 재생'
  }
  async function start(){
   if(started||!visible||document.hidden||!live())return
   started=true
   const slot=document.createElement('div')
   screen.append(slot)
   timer=setTimeout(()=>error('유튜브 연결이 지연되고 있어. 다시 시도해 줘.'),16000)
   try{
    const api=await loadApi()
    if(!live())return
    player=new api.Player(slot,{
     width:'100%',height:'100%',videoId:s.video,
     playerVars:{origin:location.origin,playsinline:1,start:s.start,controls:1,autoplay:0},
     events:{
     onReady:e=>{
      if(!live())return
      ready();e.target.setVolume(volume())
      msg.textContent='소리가 안 나면 ▶ 재생을 눌러 줘.'
      if(visible&&!document.hidden&&(preview||window.guildSound!==false))e.target.playVideo()
     },
     onError:e=>error(issue(Number(e.data))),
     onAutoplayBlocked:()=>{if(live()&&!failed)msg.textContent='자동 재생이 차단됐어. ▶ 재생을 눌러 줘.'},
     onStateChange:e=>{
      if(!live())return
      if(e.data===1){ready();play.textContent='Ⅱ 일시정지';msg.textContent=''}
      else if(!failed)play.textContent='▶ 재생'
      if(e.data===0&&s.loop&&visible&&!failed&&!document.hidden){e.target.seekTo(s.start,true);e.target.playVideo()}
     }
    }})
   }catch{error('유튜브 플레이어를 불러오지 못했어. 네트워크나 콘텐츠 차단 설정을 확인해 줘.')}
  }
  observer=new IntersectionObserver(entries=>{
   if(!live())return
   visible=entries.at(-1).intersectionRatio>=.55
   if(!visible){player?.pauseVideo?.();return}
   start()
  },{threshold:[0,.55]})
  observer.observe(screen)
  play.onclick=()=>{
   if(failed){setup();return}
   if(player?.getPlayerState?.()===1)player.pauseVideo()
   else{player?.unMute?.();player?.playVideo?.()}
  }
  wake=start
 }
 let wake=()=>{}
 slider.oninput=()=>{localStorage.setItem('miniVolume',slider.value);player?.setVolume?.(+slider.value)}
 mute.onchange=()=>{localStorage.setItem('miniQuiet',mute.checked?'yes':'no');setup()}
 const pause=()=>{if(document.hidden)player?.pauseVideo?.();else wake()}
 document.addEventListener('visibilitychange',pause)
 setup()
 return ()=>{stop();document.removeEventListener('visibilitychange',pause)}
}
