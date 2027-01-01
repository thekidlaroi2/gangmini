export function youtube(input){
 const raw=input.trim()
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
export function music(box,s,preview=false){
 let player,observer,done=false,started=false
 const blocked=()=>localStorage.getItem('miniQuiet')==='yes'
 const volume=()=>Math.max(0,Math.min(100,Number(localStorage.getItem('miniVolume')??35)))
 box.innerHTML='<div class="miSound"><b>♫ 프로필 BGM</b><label><input type="checkbox"> 전체 차단</label></div><div class="miScreen"></div><div class="miSound"><button type="button">▶ 재생</button><label>음량 <input type="range" min="0" max="100"></label></div><small role="status"></small>'
 const mute=box.querySelector('[type=checkbox]'),slider=box.querySelector('[type=range]'),play=box.querySelector('button'),msg=box.querySelector('small'),screen=box.querySelector('.miScreen')
 mute.checked=blocked();slider.value=volume()
 function stop(){observer?.disconnect();player?.destroy?.();player=null;screen.replaceChildren();started=false}
 function setup(){
  stop()
  play.parentNode.hidden=screen.hidden=!s.video||blocked()
  msg.textContent=blocked()?'이 기기에서 프로필 음악을 차단했어.':!s.video?'등록된 음악이 없어.':'플레이어 준비 중…'
  if(!s.video||blocked())return
  const slot=document.createElement('div');screen.append(slot)
  play.disabled=true
  function unavailable(){msg.textContent='재생할 수 없는 영상이야. 외부 재생 허용 여부를 확인해 줘.'}
  observer=new IntersectionObserver(async entries=>{
   const visible=entries.at(-1).intersectionRatio>=.55&&!document.hidden
   if(!visible){player?.pauseVideo?.();return}
   if(started||done||!slot.isConnected)return
   started=true
   try{
    const api=await loadApi()
    if(done||!slot.isConnected||blocked())return
    player=new api.Player(slot,{width:'100%',height:'100%',videoId:s.video,playerVars:{origin:location.origin,playsinline:1,start:s.start,controls:1,autoplay:0},
     events:{
      onReady:e=>{
       if(done)return
       play.disabled=false;e.target.setVolume(volume())
       msg.textContent='소리가 안 나면 ▶ 재생을 눌러 줘.'
       const r=screen.getBoundingClientRect()
       if(!document.hidden&&Math.min(innerHeight,r.bottom)-Math.max(0,r.top)>r.height*.55&&(preview||window.guildSound!==false))e.target.playVideo()
      },
      onError:unavailable,
      onAutoplayBlocked:()=>msg.textContent='자동 재생이 차단됐어. ▶ 재생을 눌러 줘.',
      onStateChange:e=>{
       play.textContent=e.data===1?'Ⅱ 일시정지':'▶ 재생'
       if(e.data===1)msg.textContent=''
       if(e.data===0&&s.loop&&!done&&!document.hidden){e.target.seekTo(s.start,true);e.target.playVideo()}
      }
     }})
   }catch{if(!done)unavailable()}
  },{threshold:[0,.55]})
  observer.observe(screen)
 }
 play.onclick=()=>{if(player?.getPlayerState?.()===1)player.pauseVideo();else{player?.unMute?.();player?.playVideo?.()}}
 slider.oninput=()=>{localStorage.setItem('miniVolume',slider.value);player?.setVolume?.(+slider.value)}
 mute.onchange=()=>{localStorage.setItem('miniQuiet',mute.checked?'yes':'no');setup()}
 const pause=()=>{if(document.hidden)player?.pauseVideo?.()}
 document.addEventListener('visibilitychange',pause)
 setup()
 return ()=>{done=true;stop();document.removeEventListener('visibilitychange',pause)}
}
