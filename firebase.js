
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getDatabase,
  ref as rawRef,
  refFromURL,
  set,
  update,
  get,
  onValue,
  onDisconnect,
  push,
  query,
  limitToLast,
  serverTimestamp,
  runTransaction,
  remove
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

import {
  getAuth,
  signInAnonymously,
  EmailAuthProvider, GoogleAuthProvider, linkWithCredential, linkWithPopup, signInWithEmailAndPassword, signInWithPopup, signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

/* ===== FIREBASE CONFIG ===== */

const firebaseConfig = {
  apiKey: "AIzaSyCIeW1NhDbtYo3Nx72FgNeAUX5Vq_U5pbg",
  authDomain: "gangmini-53dfd.firebaseapp.com",
  databaseURL: "https://gangmini-53dfd-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "gangmini-53dfd",
  storageBucket: "gangmini-53dfd.firebasestorage.app",
  messagingSenderId: "950596822026",
  appId: "1:950596822026:web:c1dc5ef950e9d70e9c6bf3",
  measurementId: "G-N83M2G5ZJ2"
};

/* ===== INITIALIZE ===== */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const ref = (database,path) => path?.startsWith(".info/") ? refFromURL(database, firebaseConfig.databaseURL + "/" + path) : rawRef(database,path);
let serverOffset = 0;
onValue(ref(db,".info/serverTimeOffset"), snap => { serverOffset = Number(snap.val()) || 0; }, console.error);

window.guildFirebase = null;

/* ===== HELPERS ===== */

function cleanMessage(value) {
  return String(value || "").trim().slice(0, 300);
}

function cleanNickname(value) {
  return String(value || "플레이어")
    .trim()
    .slice(0, 12) || "플레이어";
}

function chatPath(type, roomId) {
  if (type === "lobby") {
    return "chats/lobby";
  }

  if (type === "game") {
    if (roomId !== "mafia") {
      throw new Error("현재 이용할 수 있는 게임 채팅은 마피아뿐입니다.");
    }

    return "chats/games/mafia";
  }

  throw new Error("잘못된 채팅 종류입니다.");
}

function whisperPath(uidA, uidB) {
  if (!uidA || !uidB || uidA === uidB) {
    throw new Error("귓속말 상대가 올바르지 않습니다.");
  }

  const ids = [uidA, uidB].sort();
  return `whispers/${ids[0]}/${ids[1]}`;
}

function cleanRoomId(value) {
  const id = String(value || "").trim().toUpperCase();

  if (!/^[A-Z0-9]{6}$/.test(id)) {
    throw new Error("방 코드는 영문 또는 숫자 6자리입니다.");
  }

  return id;
}

function createRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";

  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }

  return result;
}

/* ===== GANGMINI SHOP / TITLE CATALOG ===== */
// A personal, non-purchasable mailbox title. Only this profile can store its receipt.
const honorRecipient = "iawVxBeTwvbVOt68aPJg4fVFxNW2";
const honorTitle = Object.freeze({id:"honor2026",name:"2026 명예 강미니",color:"#e5a02b",rarity:"전설",award:true});
const GALA = window.GangminiExpansion?.titles || [];
const TITLE_CATALOG = Object.freeze([
  ...GALA,
  Object.freeze({ id: "ddong", name: "똥", rarity: "일반", price: 100, color: "#b9b9c2" }),
  Object.freeze({ id: "eom", name: "엄", rarity: "고급", price: 200, color: "#76d49b" }),
  Object.freeze({ id: "yareureong", name: "야르렁", rarity: "희귀", price: 400, color: "#6baaff" }),
  Object.freeze({ id: "ppupputti", name: "뿌뿌띠", rarity: "희귀", price: 400, color: "#6baaff" }),
  Object.freeze({ id: "minigame_master", name: "미니게임 강자", rarity: "영웅", price: 800, color: "#c891ff" }),
  Object.freeze({ id: "legend_pending", name: "준비중...", rarity: "전설", price: null, color: "#ffcf63", locked: true })
]);
const LEGACY_AVATAR_CATALOG = Object.freeze([
  {
    "id": "hair_crop",
    "slot": "hair",
    "value": "crop",
    "name": "숏 크롭",
    "price": 150,
    "rarity": "일반",
    "color": "#c4c5ce",
    "type": "avatar"
  },
  {
    "id": "hair_bob",
    "slot": "hair",
    "value": "bob",
    "name": "보브 컷",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_pony",
    "slot": "hair",
    "value": "pony",
    "name": "하이 포니테일",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_twin",
    "slot": "hair",
    "value": "twin",
    "name": "트윈테일",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_wolf",
    "slot": "hair",
    "value": "wolf",
    "name": "울프 / 샤기 컷",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_straight",
    "slot": "hair",
    "value": "straight",
    "name": "롱 스트레이트",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_buns",
    "slot": "hair",
    "value": "buns",
    "name": "더블 번",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_pomade",
    "slot": "hair",
    "value": "pomade",
    "name": "업스타일 / 포마드",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_afro",
    "slot": "hair",
    "value": "afro",
    "name": "곱슬 / 아프로 펌",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_beanie",
    "slot": "hair",
    "value": "beanie",
    "name": "비니 덮개형",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_silver",
    "slot": "hair",
    "value": "silver",
    "name": "실버 레이어드",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_tee",
    "slot": "outfit",
    "value": "tee",
    "name": "베이직 티셔츠 & 청바지",
    "price": 150,
    "rarity": "일반",
    "color": "#c4c5ce",
    "type": "avatar"
  },
  {
    "id": "outfit_zip",
    "slot": "outfit",
    "value": "zip",
    "name": "후디 집업",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_school",
    "slot": "outfit",
    "value": "school",
    "name": "교복 / 블레이저 세트",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_robe",
    "slot": "outfit",
    "value": "robe",
    "name": "판타지 로브 / 튜닉",
    "price": 600,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "outfit_armor",
    "slot": "outfit",
    "value": "armor",
    "name": "경량 플레이트 아머",
    "price": 650,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "outfit_leather",
    "slot": "outfit",
    "value": "leather",
    "name": "레더 재킷 & 부츠",
    "price": 450,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_track",
    "slot": "outfit",
    "value": "track",
    "name": "트레이닝복 / 저지",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_work",
    "slot": "outfit",
    "value": "work",
    "name": "앞치마 / 워크웨어",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_suit",
    "slot": "outfit",
    "value": "suit",
    "name": "정장 / 수트",
    "price": 700,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "outfit_dress",
    "slot": "outfit",
    "value": "dress",
    "name": "원피스 / 드레스",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "face_focus",
    "slot": "face",
    "value": "focus",
    "name": "초집중 / 전투 눈빛",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_shock",
    "slot": "face",
    "value": "shock",
    "name": "당황 / 벙찜",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_rage",
    "slot": "face",
    "value": "rage",
    "name": "극대노 / 도발",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "face_ko",
    "slot": "face",
    "value": "ko",
    "name": "기절 / 탈진",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "face_glow",
    "slot": "face",
    "value": "glow",
    "name": "마력의 눈동자",
    "price": 600,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "hat_cat",
    "slot": "hat",
    "value": "cat",
    "name": "고양이 귀",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_mohawk",
    "slot": "hair",
    "value": "mohawk",
    "name": "스파이크 모히칸",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_undercut",
    "slot": "hair",
    "value": "undercut",
    "name": "비대칭 언더컷",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_braids",
    "slot": "hair",
    "value": "braids",
    "name": "더블 브레이드",
    "price": 450,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_locs",
    "slot": "hair",
    "value": "locs",
    "name": "비즈 드레드락",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_trench",
    "slot": "outfit",
    "value": "trench",
    "name": "클래식 트렌치코트",
    "price": 450,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_sailor",
    "slot": "outfit",
    "value": "sailor",
    "name": "마린 세일러 룩",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_overalls",
    "slot": "outfit",
    "value": "overalls",
    "name": "데님 멜빵바지",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_astronaut",
    "slot": "outfit",
    "value": "astronaut",
    "name": "우주 탐사복",
    "price": 650,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "face_wink",
    "slot": "face",
    "value": "wink",
    "name": "윙크",
    "price": 150,
    "rarity": "일반",
    "color": "#c4c5ce",
    "type": "avatar"
  },
  {
    "id": "face_sleepy",
    "slot": "face",
    "value": "sleepy",
    "name": "졸린 눈",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_teary",
    "slot": "face",
    "value": "teary",
    "name": "울먹이는 눈",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_tongue",
    "slot": "face",
    "value": "tongue",
    "name": "메롱",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hat_beret",
    "slot": "hat",
    "value": "beret",
    "name": "와인 베레모",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hat_witch",
    "slot": "hat",
    "value": "witch",
    "name": "별빛 마녀 모자",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hat_rabbit",
    "slot": "hat",
    "value": "rabbit",
    "name": "토끼 귀 머리띠",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hat_headphones",
    "slot": "hat",
    "value": "headphones",
    "name": "레트로 헤드폰",
    "price": 400,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  }
].map(item => Object.freeze(item)));
const AVATAR_CATALOG = Object.freeze([...LEGACY_AVATAR_CATALOG,...(window.GangminiExpansion?.catalog || []).map(item=>Object.freeze(item))]);
const SHOP_ITEM_IDS = AVATAR_CATALOG.map(item => item.id);
// New ownership keys are created only when purchased; legacy wallets remain intact.
const REQUIRED_SHOP_ITEM_IDS = LEGACY_AVATAR_CATALOG.map(item => item.id);
const SHOP_TITLE_IDS = TITLE_CATALOG.filter(item => !item.locked && !item.award).map(item => item.id);
const SHOP_START_COINS = 300;
const SHOP_DAILY_COINS = 100;
const SHOP_STREAK_BONUS = 500;
const SHOP_DAY_MS = 86400000;
const SHOP_KST_OFFSET_MS = 32400000;

function shopDay(ms) {
  return Math.floor((ms + SHOP_KST_OFFSET_MS) / SHOP_DAY_MS);
}

function newEconomy() {
  return {
    coins: SHOP_START_COINS,
    ownedTitles: Object.fromEntries(SHOP_TITLE_IDS.map(id => [id, false])),
    ownedItems: Object.fromEntries(REQUIRED_SHOP_ITEM_IDS.map(id => [id, false])),
    equippedTitle: "none",
    lastClaimDay: -1,
    streak: 0
  };
}

// A return value of undefined aborts the transaction without a write.
function economyBuy(state, id) {
  const item = TITLE_CATALOG.find(entry => entry.id === id && !entry.locked && !entry.award);
  if (!state || !item || !Number.isSafeInteger(state.coins) ||
      state.coins < item.price || state.ownedTitles?.[id] === true) return;
  return { ...state, coins: state.coins - item.price,
    ownedTitles: { ...state.ownedTitles, [id]: true } };
}

function normalizeItems(state) {
  return {...state, ownedItems: {...state.ownedItems, ...Object.fromEntries(REQUIRED_SHOP_ITEM_IDS.map(id => [id,state.ownedItems?.[id] === true]))}};
}
function economyBuyAvatar(state,id) {
  const item = AVATAR_CATALOG.find(entry => entry.id === id);
  if (!item || item.award || !state || !Number.isSafeInteger(state.coins) || state.coins < item.price || state.ownedItems?.[id] === true) return;
  return {...normalizeItems(state),...(item.value.startsWith('nova') ? {novaSale:{id,price:item.price}} : {}),coins:state.coins-item.price,ownedItems:{...normalizeItems(state).ownedItems,[id]:true}};
}
function economyEquip(state, id) {
  if (!state || (id !== "none" && ((!SHOP_TITLE_IDS.includes(id) && !GALA.some(t=>t.id===id)) ||
      state.ownedTitles?.[id] !== true))) return;
  return { ...state, equippedTitle: id };
}

function galaPayment(state, grants) {
  if (!state || !Number.isSafeInteger(state.coins)) return;
  const outstanding=GALA.filter(t=>grants?.[t.id]===true && state.ownedTitles?.[t.id]!==true);
  if(!outstanding.length)return;
  const paid=outstanding.reduce((sum,t)=>sum+t.coins,0);
  const titles={...state.ownedTitles};
  for(const t of outstanding)titles[t.id]=true;
  return {...state, coins:state.coins+paid, galaPaid:(state.galaPaid||0)+paid,
    ownedTitles:titles, ...(titles.gala26_9?{ownedItems:{...state.ownedItems,hat_gala26:true}}:{})};
}

function economyClaim(state, day) {
  if (!state || !Number.isSafeInteger(day) || state.lastClaimDay >= day) return;
  const streak = state.lastClaimDay === day - 1 ? state.streak + 1 : 1;
  const reward = SHOP_DAILY_COINS + (streak % 7 === 0 ? SHOP_STREAK_BONUS : 0);
  return { ...state, coins: state.coins + reward, lastClaimDay: day, streak };
}


/* GANGMINI 9.2 speed quiz. Actual prompts and private guesses live outside
   the public room. One explainer arbitrates; RTDB transactions serialize
   state changes, including the single winning answer for each round. */
const sqSlotKeys=Array.from({length:10},(_,i)=>"s"+i);
const sqRoomRef=id=>ref(db,"speedQuizRooms/"+cleanRoomId(id));
const sqSecretRef=(id,match)=>ref(db,"speedQuizSecrets/"+cleanRoomId(id)+"/"+sqSafeId(match));
const sqInputRef=(id,match)=>ref(db,"speedQuizInputs/"+cleanRoomId(id)+"/"+sqSafeId(match));
function sqSafeId(id){if(!/^[A-Za-z0-9_-]{1,80}$/.test(String(id)))throw Error("게임 ID가 올바르지 않아.");return String(id);}
const sqSlot=(r,uid)=>sqSlotKeys.find(k=>r?.slots?.[k]?.uid===uid);
const sqTeam=k=>Math.floor(Number(k?.slice(1))/2);
const sqRole=k=>Number(k?.slice(1))%2===0?"explain":"guess";
const sqNow=()=>Date.now()+serverOffset;
const sqId=()=>crypto.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now();
function sqNewMatch(r,id,at){
  const stats={};for(let i=0;i<r.maxPlayers/2;i++)stats["t"+i]={score:0,correct:0,penalties:0};
  return {id,refereeUid:r.slots.s0.uid,round:1,readyRound:0,startedAt:at,stats,seq:0};
}
const sqNormalized=t=>String(t??"").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}\p{C}]/gu,"");
function sqContainsLetter(text,word){
  const clean=sqNormalized(text),letters=[...new Set([...sqNormalized(word)])];
  return letters.some(letter=>clean.includes(letter));
}
function sqAddLog(match,entry){
  match.log={...match.log,["h"+entry.seq]:entry};
  for(const key of Object.keys(match.log).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1))).slice(0,-100))delete match.log[key];
}
function sqApplyCommand(room,command,slotKey,word,at){
  const m=room?.match;
  if(room?.status!=="playing"||!m||!command||!slotKey||room.slots[slotKey]?.uid!==command.uid)return;
  // Acknowledging a command and changing the score happen in one transaction.
  const prev=m.acks?.[command.uid];if(prev?.id===command.id)return;
  const match={...m,acks:{...m.acks},stats:{...m.stats}};
  const next={...room,match,updatedAt:at};
  const team="t"+sqTeam(slotKey),role=sqRole(slotKey);
  const ack=(type)=>{match.acks[command.uid]={id:command.id,type,round:m.round};};
  if(command.round!==m.round||m.readyRound!==m.round||!word){ack("stale");return next;}
  const text=cleanMessage(command.text);
  if(!text||command.kind!==role){ack("invalid");return next;}
  const s={...match.stats[team]},event={team,round:m.round,uid:command.uid,seq:(m.seq||0)+1,at};
  match.seq=event.seq;
  if(role==="explain"){
    if(sqContainsLetter(text,word)){
      s.penalties++;s.score=Math.max(0,s.score-1);match.stats[team]=s;
      match.event={...event,type:"forbidden"};ack("forbidden");return next;
    }
    const hint={text,team,uid:command.uid,round:m.round,at,seq:event.seq,type:"hint"};
    match.hints={...m.hints,[team]:hint};
    sqAddLog(match,hint);match.event={...event,type:"hint"};ack("hint");return next;
  }
  // A guesser's non-matching text is ordinary public chat, never a penalty.
  if(sqNormalized(text)!==sqNormalized(word)){
    sqAddLog(match,{...event,type:"talk",text});
    match.event={...event,type:"talk"};ack("talk");return next;
  }
  s.correct++;s.score++;match.stats[team]=s;match.event={...event,type:"correct",answer:word};match.lastCorrect=match.event;ack("correct");
  sqAddLog(match,{...match.event,text:word});
  if(s.score>=15){next.status="finished";match.winner=team;match.endedAt=at;}
  else{match.round=m.round+1;match.readyRound=0;delete match.hints;}
  return next;
}
function sqCreateService(uid,nicknameFn,ensureWallet){
  const trans=async(loc,fn)=>{await get(loc);return runTransaction(loc,fn,{applyLocally:false});};
  const fail=(r,text)=>{if(!r.committed)throw Error(text);return r.snapshot.val();};
  async function create(maxPlayers){
    if(![4,6,8,10].includes(maxPlayers))throw Error("참가 인원을 선택해 줘.");
    for(let i=0;i<8;i++){
      const id=createRoomCode(),at=serverTimestamp();
      const r=await trans(sqRoomRef(id),old=>old?undefined:{roomId:id,hostUid:uid,maxPlayers,status:"waiting",createdAt:at,updatedAt:at,slots:{s0:{uid,nickname:nicknameFn(),ready:false}}});
      if(r.committed)return id;
    }
    throw Error("방 코드 생성에 실패했어.");
  }
  async function join(raw){
    const id=cleanRoomId(raw);
    const initial=(await get(sqRoomRef(id))).val();if(sqSlot(initial,uid))return id;
    const r=await trans(sqRoomRef(id),room=>{
      if(!room)return;
      if(sqSlot(room,uid))return room;
      if(room.status!=="waiting")return;
      const free=sqSlotKeys.slice(0,room.maxPlayers).find(k=>!room.slots?.[k]);if(!free)return;
      return {...room,slots:{...room.slots,[free]:{uid,nickname:nicknameFn(),ready:false}},updatedAt:serverTimestamp()};
    });
    fail(r,"방이 없거나 정원이 찼거나 이미 게임 중이야.");return id;
  }
  async function select(id,key){
    const r=await trans(sqRoomRef(id),room=>{
      const old=sqSlot(room,uid);if(!old||room.status!=="waiting"||!sqSlotKeys.slice(0,room.maxPlayers).includes(key))return;
      if(old===key)return room;
      if(room.slots[key])return;
      const slots={...room.slots,[key]:{...room.slots[old],ready:false}};delete slots[old];
      return {...room,slots,updatedAt:serverTimestamp()};
    });fail(r,"이미 선택된 자리거나 방 상태가 바뀌었어.");
  }
  async function swap(id,a,b){
    const r=await trans(sqRoomRef(id),room=>{
      if(room?.hostUid!==uid||room.status!=="waiting"||a===b||!sqSlotKeys.slice(0,room.maxPlayers).includes(a)||!sqSlotKeys.slice(0,room.maxPlayers).includes(b)||!room.slots[a]||!room.slots[b])return;
      const slots={...room.slots,[a]:{...room.slots[b],ready:false},[b]:{...room.slots[a],ready:false}};
      return {...room,slots,updatedAt:serverTimestamp()};
    });fail(r,"방장만 두 참가자의 자리를 바꿀 수 있어.");
  }
  async function ready(id){
    const r=await trans(sqRoomRef(id),room=>{
      const key=sqSlot(room,uid);if(!key||room.status!=="waiting")return;
      return {...room,slots:{...room.slots,[key]:{...room.slots[key],ready:!room.slots[key].ready}},updatedAt:serverTimestamp()};
    });fail(r,"준비 상태를 변경할 수 없어.");
  }
  async function start(id){
    const matchId=sqId(),at=serverTimestamp();
    const r=await trans(sqRoomRef(id),room=>{
      if(room?.hostUid!==uid||room.status!=="waiting"||!sqSlotKeys.slice(0,room.maxPlayers).every(k=>room.slots?.[k]?.ready))return;
      return {...room,status:"playing",match:sqNewMatch(room,matchId,at),updatedAt:at};
    });fail(r,"모든 자리에 길드원이 입장하고 준비해야 시작할 수 있어.");
  }
  async function leave(id){
    const finished=(await get(sqRoomRef(id))).val();if(finished?.status==="finished"&&sqSlot(finished,uid))await ensurePayout(id,finished.match.id);
    const loc=sqRoomRef(id);const r=await trans(loc,room=>{
      const key=sqSlot(room,uid);if(!key)return;
      if(room.status==="playing")return {...room,status:"aborted",updatedAt:serverTimestamp()};
      const slots={...room.slots};delete slots[key];
      const members=Object.values(slots);if(!members.length)return null;
      return {...room,slots,hostUid:room.hostUid===uid?members[0].uid:room.hostUid,updatedAt:serverTimestamp()};
    });
    if(!r.committed&&sqSlot(r.snapshot.val(),uid))throw Error("퇴장에 실패했어. 다시 시도해 줘.");
    if(r.committed&&r.snapshot.val()?.status==="aborted"&&sqSlot(r.snapshot.val(),uid))await leave(id);
  }
  async function rematch(id){
    const finished=(await get(sqRoomRef(id))).val();if(finished?.status==="finished")await ensurePayout(id,finished.match.id);
    const r=await trans(sqRoomRef(id),room=>{
      if(room?.hostUid!==uid||!["finished","aborted"].includes(room.status))return;
      const slots=Object.fromEntries(Object.entries(room.slots||{}).map(([key,p])=>[key,{...p,ready:false}]));
      const next={...room,slots,status:"waiting",updatedAt:serverTimestamp()};delete next.match;return next;
    });fail(r,"방장만 다시 대기실로 이동할 수 있어.");
  }
  async function submit(id,matchId,round,kind,text){
    const loc=sqInputRef(id,matchId),mine=ref(db,"speedQuizInputs/"+cleanRoomId(id)+"/"+sqSafeId(matchId)+"/"+uid);
    text=cleanMessage(text).slice(0,120);
    if(!text)throw Error("내용을 입력해 줘.");
    if((await get(mine)).exists())throw Error("이전 입력을 처리 중이야. 잠시 기다려 줘.");
    const command={id:sqId(),uid,round,kind,text,at:serverTimestamp()};
    await set(mine,command);return command.id;
  }
  // The designated explainer alone is authorized to create the prompt and
  // read private input. No answer is present in the public room until solved.
  async function prepare(id,matchId,pool){
    const loc=sqRoomRef(id),room=(await get(loc)).val(),m=room?.match;
    if(room?.status!=="playing"||m?.id!==matchId||m.refereeUid!==uid)return null;
    const round=m.round,secret=sqSecretRef(id,matchId);
    if(m.readyRound!==round&&m.lastCorrect?.at&&sqNow()<Number(m.lastCorrect.at)+2000)return null;
    if(m.readyRound===round)return (await get(secret)).val();
    const seeded=crypto.getRandomValues(new Uint32Array(1))[0];
    const result=await trans(secret,old=>{
      if(old?.round>=round)return;
      const used={...(old?.used||{})};
      let available=pool.map((word,i)=>({word,i})).filter(x=>!used["w"+x.i]);
      if(!available.length){for(const key of Object.keys(used))delete used[key];available=pool.map((word,i)=>({word,i})).filter(x=>x.word!==old?.word);}
      const q=available[seeded%available.length];if(!q)return;
      used["w"+q.i]=true;return {round,word:q.word,used};
    });
    const prompt=result.snapshot.val();
    if(prompt?.round!==round||!prompt.word)return null;
    await trans(loc,r=>r?.status==="playing"&&r.match?.id===matchId&&r.match.refereeUid===uid&&r.match.round===round&&r.match.readyRound!==round?{...r,match:{...r.match,readyRound:round},updatedAt:serverTimestamp()}:undefined);
    return prompt;
  }
  async function process(id,matchId,pool){
    const loc=sqRoomRef(id),room=(await get(loc)).val();
    if(room?.status!=="playing"||room.match?.id!==matchId||room.match.refereeUid!==uid)return;
    const prompt=await prepare(id,matchId,pool);if(!prompt)return;
    const inputs=sqInputRef(id,matchId),entries=Object.entries((await get(inputs)).val()||{}).sort((a,b)=>(a[1].at||0)-(b[1].at||0)||String(a[1].id).localeCompare(String(b[1].id)));
    for(const [member,c] of entries){
      // The transaction callback can run repeatedly. An ack prevents double
      // charging if the referee disconnects after committing but before cleanup.
      const result=await trans(loc,r=>{
        if(r?.match?.id!==matchId||r.match.refereeUid!==uid||r.status!=="playing")return;
        const key=sqSlot(r,member);if(!key||member!==c.uid)return;
        // Do not apply new-round submissions with the previous prompt.
        if(c.round===r.match.round&&r.match.readyRound===r.match.round&&prompt.round!==r.match.round)return;
        return sqApplyCommand(r,c,key,prompt.round===r.match.round?prompt.word:null,serverTimestamp());
      });
      const state=result.snapshot.val(),ack=state?.match?.acks?.[member];
      if(ack?.id===c.id||state?.status!=="playing"||state?.match?.id!==matchId||!sqSlot(state,member)){
        const child=ref(db,"speedQuizInputs/"+cleanRoomId(id)+"/"+sqSafeId(matchId)+"/"+member);
        await trans(child,v=>v?.id===c.id?null:undefined);
      }
    }
  }
  function waitingChatRef(id,epoch){return ref(db,"speedQuizRoomChat/"+cleanRoomId(id)+"/"+sqSafeId(String(epoch)));}
  async function sendWaitingChat(id,epoch,text){
    const room=(await get(sqRoomRef(id))).val(),key=sqSlot(room,uid);
    if(room?.status!=="waiting"||!key||String(room.createdAt)!==String(epoch))throw Error("대기방 상태가 바뀌었어.");
    text=cleanMessage(text);if(!text)return;
    await set(push(waitingChatRef(id,epoch)),{uid,nickname:room.slots[key].nickname,text,createdAt:serverTimestamp()});
  }
  function payoutRef(id,matchId){return ref(db,"speedQuizPayouts/"+cleanRoomId(id)+"/"+sqSafeId(matchId));}
  async function ensurePayout(id,matchId){
    const loc=payoutRef(id,matchId),first=await get(loc);
    if(first.exists())return first.val();
    const room=(await get(sqRoomRef(id))).val(),m=room?.match;
    if(room?.status!=="finished"||m?.id!==matchId||!sqSlot(room,uid)||m.stats?.[m.winner]?.score!==15)throw Error("완료된 경기 보상을 확인할 수 없어.");
    const players={};
    for(const [key,p] of Object.entries(room.slots||{}))players[p.uid]="t"+sqTeam(key)===m.winner?150:50;
    const proof={createdAt:m.startedAt,endedAt:m.endedAt,winner:m.winner,players};
    try{await set(loc,proof);}catch(error){const latest=await get(loc);if(latest.exists())return latest.val();throw error;}
    return proof;
  }
  // A verified payout is shared by both teams. Only store one result per player and match.
  const scoreKey="gmQuizScores:"+uid;
  let posting=false;
  async function sendScores(){
    if(posting||auth.currentUser?.uid!==uid)return;
    posting=true;
    try{
      const pending=JSON.parse(localStorage.getItem(scoreKey)||"{}");
      for(const [match,room] of Object.entries(pending)){
        const jwt=await auth.currentUser.getIdToken();
        const result=await fetch("https://gangmini-image-liar.comfortingdrive8192.chatgpt.site/scores",{method:"POST",credentials:"omit",redirect:"error",body:JSON.stringify({room,match,jwt}),signal:AbortSignal.timeout(10000)});
        if(!result.ok)continue;
        const list=JSON.parse(localStorage.getItem(scoreKey)||"{}");delete list[match];localStorage.setItem(scoreKey,JSON.stringify(list));
        window.dispatchEvent(new Event("guild-score"));
      }
    }catch(e){console.warn("전적 갱신 대기",e)}finally{posting=false}
  }
  sendScores();setInterval(sendScores,60000);
  async function claimReward(id,matchId){
    const proof=await ensurePayout(id,matchId),amount=proof.players?.[uid];
    if(![50,150].includes(amount)||!Number.isFinite(proof.createdAt))throw Error("보상을 받을 수 없는 경기야.");
    try{const pending=JSON.parse(localStorage.getItem(scoreKey)||"{}");pending[matchId]=cleanRoomId(id);localStorage.setItem(scoreKey,JSON.stringify(pending));sendScores()}catch{}
    if(ensureWallet)await ensureWallet();
    const wallet=ref(db,"economy/"+uid),res=await trans(wallet,e=>{
      if(!e||!Number.isSafeInteger(e.coins)||Number(e.speedQuizRewardReceipt?.createdAt||0)>=proof.createdAt)return;
      return {...e,coins:e.coins+amount,speedQuizRewardReceipt:{room:cleanRoomId(id),match:sqSafeId(matchId),createdAt:proof.createdAt}};
    }),latest=res.snapshot.val()?.speedQuizRewardReceipt;
    if(res.committed||latest?.room===id&&latest?.match===matchId&&latest?.createdAt===proof.createdAt)return {amount,already:!res.committed};
    if(Number(latest?.createdAt||0)>proof.createdAt)throw Error("이전 경기 보상보다 더 최근 경기 보상을 받았어.");
    throw Error("코인 지급을 확인하지 못했어.");
  }
  return {create,join,select,swap,ready,start,leave,rematch,submit,process,sendWaitingChat,claimReward,
    listenWaitingChat:(id,epoch,fn,err)=>onValue(query(waitingChatRef(id,epoch),limitToLast(100)),s=>fn(s.val()||{}),err),
    listenRooms:(fn,err)=>onValue(ref(db,"speedQuizRooms"),s=>fn(s.val()||{}),err),
    listenRoom:(id,fn,err)=>onValue(sqRoomRef(id),s=>fn(s.val()),err),
    listenSecret:(id,m,fn,err)=>onValue(sqSecretRef(id,m),s=>{const v=s.val();fn(v?{round:v.round,word:v.word}:null)},err),
    listenInputs:(id,m,fn,err)=>onValue(sqInputRef(id,m),()=>fn(),err)};
}

/* ===== ANONYMOUS LOGIN ===== */



onAuthStateChanged(auth, async user => {
  if (!user) { signInAnonymously(auth).catch(console.error); return; }
  if (window.guildFirebase?.uid === user.uid) return;
  if (window.guildFirebase) { location.reload(); return; }

  const uid = user.uid;
  let nickname = cleanNickname(
    localStorage.getItem("guildPlayer")
  );

  const myPresence = ref(db, `presence/${uid}`);
  const myProfile = ref(db, `profiles/${uid}`);

  try {
    /* 접속 종료 시 접속 기록 삭제 */
    await onDisconnect(myPresence).remove();

    /* 현재 접속 상태 등록 */
    await set(myPresence, {
      nickname,
      online: true,
      lastSeen: serverTimestamp()
    });

    let lastActivity=Date.now(), lastWrite=0, offline=false;
    const touch=()=>{lastActivity=Date.now();if(offline||lastActivity-lastWrite>30000){offline=false;lastWrite=lastActivity;update(myPresence,{nickname,online:true,lastSeen:serverTimestamp()}).catch(console.error);}};
    for(const event of ["pointerdown","keydown","touchstart","scroll"]) window.addEventListener(event,touch,{passive:true});
    setInterval(()=>{if(!offline&&Date.now()-lastActivity>=3600000){offline=true;update(myPresence,{online:false}).catch(console.error);}},15000);
    onValue(ref(db,".info/connected"),snap=>{if(snap.val()){onDisconnect(myPresence).remove().then(()=>update(myPresence,{nickname,online:!offline,lastSeen:serverTimestamp()})).catch(console.error);}});
    /* 기존 프로필 확인 */
    const profileSnapshot = await get(myProfile);

    if (!profileSnapshot.exists()) {
      await set(myProfile, {
        nickname,
        avatar: {},
        updatedAt: serverTimestamp()
      });
    }

    /* ===== CHAT FUNCTIONS ===== */

    async function sendMessage(type, roomId, message) {
      const text = cleanMessage(message);
      if (!text) return;

      const path = chatPath(type, roomId);
      const messageRef = push(ref(db, path));

      await set(messageRef, {
        uid,
        nickname,
        text,
        createdAt: serverTimestamp()
      });
    }

    function listenChat(type, roomId, callback) {
      const path = chatPath(type, roomId);

      const messagesQuery = query(
        ref(db, path),
        limitToLast(50)
      );

      return onValue(
        messagesQuery,
        snapshot => callback(snapshot.val() || {}),
        error => console.error("채팅 불러오기 오류:", error)
      );
    }

    /* ===== WHISPER FUNCTIONS ===== */

    async function sendWhisper(otherUid, message) {
      const text = cleanMessage(message);
      if (!text) return;

      const path = whisperPath(uid, otherUid);
      const messageRef = push(ref(db, path));

      await set(messageRef, {
        uid,
        nickname,
        text,
        createdAt: serverTimestamp()
      });
    }

    function listenWhisper(otherUid, callback) {
      const path = whisperPath(uid, otherUid);

      const messagesQuery = query(
        ref(db, path),
        limitToLast(50)
      );

      return onValue(
        messagesQuery,
        snapshot => callback(snapshot.val() || {}),
        error => console.error("귓속말 불러오기 오류:", error)
      );
    }

    /* ===== MAFIA ROOM FUNCTIONS ===== */

    // 방 생성
    async function createMafiaRoom() {
      let roomId;
      let created = false;

      for (let attempt = 0; attempt < 10; attempt++) {
        roomId = createRoomCode();

        const roomRef = ref(db, `mafiaRooms/${roomId}`);

        const result = await runTransaction(roomRef, current => {
          if (current !== null) return;

          return {
            roomId,
            hostUid: uid,
            hostNickname: nickname,
            status: "waiting",
            maxPlayers: 12,
            createdAt: serverTimestamp(),
            players: {
              [uid]: {
                uid,
                nickname,
                ready: true,
                joinedAt: serverTimestamp()
              }
            }
          };
        });

        if (result.committed) {
          created = true;
          break;
        }
      }

      if (!created) {
        throw new Error("방 생성에 실패했습니다. 다시 시도해 주세요.");
      }

      return roomId;
    }

    // A short-lived join gate serializes membership additions without giving
    // ordinary participants permission to overwrite or remove other players.
    async function joinMafiaRoom(inputRoomId) {
      const roomId=cleanRoomId(inputRoomId),loc=ref(db,"mafiaRooms/"+roomId),gate=ref(db,"mafiaRooms/"+roomId+"/joinGate");
      const first=(await get(loc)).val();
      if(!first||first.status!=="waiting")throw Error("대기 중인 방이 아니야.");
      if(first.kicked?.[uid])throw Error("방장에 의해 퇴장된 방에는 다시 들어갈 수 없어.");
      if(first.players?.[uid])return roomId;
      const token=crypto.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now();
      
      let locked=false;
      // A tab that closes during a join releases its gate after 15 seconds.
      for(let attempt=0;attempt<8&&!locked;attempt++){
        const r=await runTransaction(gate,g=>{
          if(g&&g.at+15000>=Date.now()+serverOffset)return;
          return {uid,token,at:serverTimestamp()};
        },{applyLocally:false});
        locked=r.committed&&r.snapshot.val()?.token===token;
        if(!locked)await new Promise(r=>setTimeout(r,280));
      }
      if(!locked)throw Error("다른 참가자가 입장 중이야. 잠시 후 다시 시도해 줘.");
      try{
        const room=(await get(loc)).val();
        if(!room||room.status!=="waiting"||room.kicked?.[uid])throw Error("방 상태가 바뀌었어.");
        if(room.players?.[uid])return roomId;
        if(Object.keys(room.players||{}).length>=12)throw Error("방 인원이 가득 찼어.");
        await set(ref(db,"mafiaRooms/"+roomId+"/players/"+uid),{uid,nickname,ready:false,joinedAt:serverTimestamp()});
        return roomId;
      }finally{
        await runTransaction(gate,g=>g?.uid===uid&&g.token===token?null:undefined,{applyLocally:false}).catch(console.error);
      }
    }

    function roomExpired(room,presence,now){return room?.status==="waiting"&&Object.values(room.players||{}).every(p=>now-Math.max(Number(p.joinedAt)||0,Number(room.createdAt)||0,Number(presence[p.uid]?.lastSeen)||0)>=1800000);}
    let cachedPresence={};
    onValue(ref(db,"presence"),snap=>{cachedPresence=snap.val()||{};},console.error);
    async function sweepIdleRooms(){const rooms=(await get(ref(db,"mafiaRooms"))).val()||{};for(const [id,room] of Object.entries(rooms)){if(!/^[A-Z0-9]{6}$/.test(id)||!roomExpired(room,cachedPresence,Date.now()+serverOffset))continue;await runTransaction(ref(db,"mafiaRooms/"+id),r=>roomExpired(r,cachedPresence,Date.now()+serverOffset)?null:undefined,{applyLocally:false}).catch(console.error);}}
    setInterval(()=>sweepIdleRooms().catch(console.error),60000);
    function listenMafiaRooms(callback) {
      return onValue(ref(db,"mafiaRooms"),snapshot=>{
        const waiting=Object.values(snapshot.val()||{}).filter(room=>room?.status==="waiting"&&room.roomId&&Object.keys(room.players||{}).length>0&&!roomExpired(room,cachedPresence,Date.now()+serverOffset)).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
        callback(waiting);
      },error=>console.error("마피아 방 목록 오류:",error));
    }
    function listenMafiaRoom(roomId,callback) {
      return onValue(ref(db,"mafiaRooms/"+cleanRoomId(roomId)),snap=>callback(snap.val()),error=>console.error("마피아 방 연결 오류:",error));
    }
    async function setMafiaReady(roomId,ready) {
      const id=cleanRoomId(roomId),room=(await get(ref(db,"mafiaRooms/"+id))).val();
      if(!room?.players?.[uid]||room.status!=="waiting")throw Error("준비 상태를 변경할 수 없어.");
      await set(ref(db,"mafiaRooms/"+id+"/players/"+uid+"/ready"),Boolean(ready));
    }
    async function leaveMafiaRoom(roomId) {
      const id=cleanRoomId(roomId),loc=ref(db,"mafiaRooms/"+id);
      for(let attempt=0;attempt<3;attempt++){
        const room=(await get(loc)).val();
        if(!room?.players?.[uid])return;
        if(room.status!=="waiting")throw Error("게임이 시작되었거나 방 상태가 바뀌었어.");
        try{
          if(room.hostUid!==uid){
            await remove(ref(db,"mafiaRooms/"+id+"/players/"+uid));
          }else{
            const r=await runTransaction(loc,fresh=>{
              if(!fresh||fresh.status!=="waiting"||fresh.hostUid!==uid||!fresh.players?.[uid])return;
              delete fresh.players[uid];
              const remaining=Object.entries(fresh.players);
              if(!remaining.length)return null;
              remaining.sort((a,b)=>(Number(a[1].joinedAt)||0)-(Number(b[1].joinedAt)||0)||a[0].localeCompare(b[0]));
              fresh.hostUid=remaining[0][0];fresh.hostNickname=remaining[0][1].nickname||"플레이어";return fresh;
            },{applyLocally:false});
            if(!r.committed)continue;
          }
          return;
        }catch(err){if(attempt===2)throw err;}
      }
      throw Error("방 상태가 바뀌었어. 다시 시도해 줘.");
    }
    async function kickMafiaPlayer(roomId,targetUid){
      const id=cleanRoomId(roomId),target=String(targetUid||"");
      if(!target||target===uid)throw Error("강퇴할 참가자를 확인해 줘.");
      const loc=ref(db,"mafiaRooms/"+id);
      await get(loc);
      const result=await runTransaction(loc,room=>{
        if(!room||room.status!=="waiting"||room.hostUid!==uid||!room.players?.[target])return;
        delete room.players[target];room.kicked=room.kicked||{};
        room.kicked[target]=true;
        return room;
      },{applyLocally:false});
      if(!result.committed)throw Error("방장만 대기 중인 참가자를 강퇴할 수 있어.");
    }
    async function deleteMafiaRoom(roomId){
      const id=cleanRoomId(roomId),loc=ref(db,"mafiaRooms/"+id);await get(loc);
      const result=await runTransaction(loc,room=>room?.status==="waiting"&&room.hostUid===uid?null:undefined,{applyLocally:false});
      if(!result.committed)throw Error("방장만 대기 중인 방을 삭제할 수 있어.");
    }
    async function cleanEmptyMafiaRooms(){
      const rooms=(await get(ref(db,"mafiaRooms"))).val()||{};
      const candidates=Object.entries(rooms).filter(([k,room])=>/^[A-Z0-9]{6}$/.test(k)&&room&&room.status!=="playing"&&!Object.keys(room.players||{}).length);
      const results=await Promise.allSettled(candidates.map(([id])=>runTransaction(ref(db,"mafiaRooms/"+id),room=>room&&room.status!=="playing"&&!Object.keys(room.players||{}).length?null:undefined,{applyLocally:false})));
      if(results.some(r=>r.status==="rejected"))throw Error("일부 빈 방을 정리하지 못했어. 새로고침 후 다시 시도해 줘.");
      return results.filter(r=>r.value?.committed).length;
    }

    /* ===== SHOP: separate atomic wallet per Firebase UID ===== */
    const myEconomy = ref(db, `economy/${uid}`);

    // Lazy initialization: economy access failures never interrupt chat/login.
    async function ensureMyEconomy() {
      const snapshot = await get(myEconomy);
      if (snapshot.exists() && REQUIRED_SHOP_ITEM_IDS.every(id => typeof snapshot.val().ownedItems?.[id] === "boolean")) return snapshot.val();
      const result = await runTransaction(myEconomy,
        state => state === null ? newEconomy() : normalizeItems(state),
        { applyLocally: false });
      const data = result.snapshot.val();
      if (!data) throw new Error("코인 지갑을 초기화할 수 없습니다.");
      return data;
    }

    async function buyTitle(id) {
      const item = TITLE_CATALOG.find(entry => entry.id === id && !entry.locked && !entry.award);
      if (!item) throw new Error("현재 구매할 수 없는 칭호입니다.");
      await ensureMyEconomy();
      const result = await runTransaction(myEconomy,
        state => economyBuy(state, id), { applyLocally: false });
      if (!result.committed) {
        const latest = result.snapshot.val();
        if (latest?.ownedTitles?.[id] === true) throw new Error("이미 보유한 칭호입니다.");
        throw new Error("코인이 부족하거나 구매할 수 없습니다.");
      }
      return result.snapshot.val();
    }

    async function buyAvatarItem(id) {
      if (!SHOP_ITEM_IDS.includes(id) || AVATAR_CATALOG.find(t=>t.id===id)?.award) throw new Error("구매할 수 없는 아이템입니다.");
      await ensureMyEconomy();
      const result = await runTransaction(myEconomy,state => economyBuyAvatar(state,id), {applyLocally:false});
      if (!result.committed) throw new Error(result.snapshot.val()?.ownedItems?.[id] ? "이미 보유한 아이템입니다." : "코인이 부족합니다.");
      return result.snapshot.val();
    }

    const honorRef = ref(db, 'profiles/'+honorRecipient+'/honor2026');
    const honorMail = uid === honorRecipient ? {
      title: honorTitle,
      listen: (callback, error) => onValue(honorRef, s=>callback(s.val()), error),
      async claim() {
        await runTransaction(honorRef, prior=>prior ?? "owned", {applyLocally:false});
      }
    } : null;

    async function equipTitle(id) {
      id = String(id || "none");
      if (id === honorTitle.id) {
        if (!honorMail || !["owned","equipped"].includes((await get(honorRef)).val()))
          throw Error("우편함에서 칭호를 먼저 받아 줘.");
        await set(honorRef,"equipped");
        return (await get(myEconomy)).val();
      }
      await ensureMyEconomy();
      const result = await runTransaction(myEconomy,
        state => economyEquip(state, id), { applyLocally: false });
      if (!result.committed) throw new Error("보유한 칭호만 장착할 수 있습니다.");
      if (honorMail && (await get(honorRef)).val() === "equipped") await set(honorRef,"owned");
      return result.snapshot.val();
    }

    async function claimDailyCoins() {
      await ensureMyEconomy();
      const offset = serverOffset;
      const day = shopDay(Date.now() + offset);
      const result = await runTransaction(myEconomy,
        state => economyClaim(state, day), { applyLocally: false });
      if (!result.committed) throw new Error("오늘의 출석 보상을 이미 받았습니다.");
      return result.snapshot.val();
    }

    function listenMyEconomy(callback, onError = console.error) {
      // The UI first calls getMyEconomy(), then subscribes here.
      return onValue(myEconomy, snapshot => callback(snapshot.val()), onError);
    }

    function listenEquippedTitle(otherUid, callback, onError = console.error) {
      if (typeof otherUid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(otherUid)) {
        throw new Error("사용자 ID가 올바르지 않습니다.");
      }
      let current=null, honorary=false;
      const paint=()=>callback(honorary ? honorTitle : current);
      const stop=onValue(ref(db, `economy/${otherUid}/equippedTitle`), snapshot => {
        current=TITLE_CATALOG.find(item => item.id === snapshot.val() && !item.locked) || null;
        paint();
      }, onError);
      if(otherUid!==honorRecipient)return stop;
      const stopHonor=onValue(honorRef,s=>{honorary=s.val()==="equipped";paint()},onError);
      return ()=>{stop();stopHonor()};
    }

    /* ===== PUBLIC FIREBASE FUNCTIONS ===== */

    window.guildFirebase = {
      uid,
      speedQuiz:sqCreateService(uid,()=>nickname,ensureMyEconomy),
      async moveForest(x,y,dir) {
        if(!Number.isFinite(x)||!Number.isFinite(y)) return;
        await update(myPresence,{forest:{x:Math.max(5,Math.min(95,x)),y:Math.max(32,Math.min(94,y)),dir:dir===-1?-1:1}});
      },
      account: () => ({anonymous:auth.currentUser?.isAnonymous,email:auth.currentUser?.email}),
      async accountAction(mode,email,password){
        if(mode==="register") await linkWithCredential(auth.currentUser,EmailAuthProvider.credential(email,password));
        else if(mode==="googleLink") await linkWithPopup(auth.currentUser,new GoogleAuthProvider());
        else if(mode==="googleLogin") await signInWithPopup(auth,new GoogleAuthProvider());
        else if(mode==="login") await signInWithEmailAndPassword(auth,email,password);
        else if(mode==="logout") {await remove(myPresence).catch(()=>{});await signOut(auth);}
        location.reload();
      },
      /* 상점 / 지갑 / 칭호 API */
      titleCatalog: TITLE_CATALOG,
      avatarCatalog: AVATAR_CATALOG,
      buyAvatarItem,
      getMyEconomy: ensureMyEconomy,
      async redeemGala(){
        const grant=(await get(ref(db,'awards2027Results/finale/grants/'+uid))).val();
        if(!grant)return null;
        await ensureMyEconomy();
        const result=await runTransaction(myEconomy,s=>galaPayment(s,grant),{applyLocally:false});
        const wallet=result.snapshot.val();
        const earned=GALA.filter(t=>grant[t.id]===true);
        if(!earned.length || earned.some(t=>wallet?.ownedTitles?.[t.id]!==true))throw Error('미지급');
        return {fresh:result.committed,earned};
      },
      listenMyEconomy,
      buyTitle,
      equipTitle,
      claimDailyCoins,
      honorMail,
      listenEquippedTitle,


      /* 프로필 저장 */
      async saveProfile(profile) {
        await update(myProfile, {
          ...profile,
          updatedAt: serverTimestamp()
        });
      },

      /* 닉네임 변경 */
      async updateNickname(newNickname) {
        const next=cleanNickname(newNickname);
        await update(ref(db,"/"),{
          ["profiles/"+uid+"/nickname"]:next,
          ["profiles/"+uid+"/updatedAt"]:serverTimestamp(),
          ["presence/"+uid+"/nickname"]:next,
          ["presence/"+uid+"/lastSeen"]:serverTimestamp()
        });
        nickname=next;
        localStorage.setItem("guildPlayer",nickname);
      },

      /* 내 프로필 불러오기 */
      async getMyProfile() {
        const snapshot = await get(myProfile);
        return snapshot.val();
      },

      /* 접속자 목록 */
      listenPresence(callback) {
        return onValue(ref(db, "presence"), snapshot => {
          callback(snapshot.val() || {});
        });
      },

      /* 전체 프로필 */
      listenProfiles(callback) {
        return onValue(ref(db, "profiles"), snapshot => {
          callback(snapshot.val() || {});
        });
      },

      /* 전체 채팅 */
      sendLobbyMessage(message) {
        return sendMessage("lobby", null, message);
      },

      listenLobbyChat(callback) {
        return listenChat("lobby", null, callback);
      },

      /* 마피아 게임 채팅 */
      sendGameMessage(gameId, message) {
        return sendMessage("game", gameId, message);
      },

      listenGameChat(gameId, callback) {
        return listenChat("game", gameId, callback);
      },

      /* 귓속말 */
      sendWhisper,
      listenWhisper,

      /* 마피아 방 기능 */
      createMafiaRoom,
      joinMafiaRoom,
      listenMafiaRooms,
      listenMafiaRoom,
      setMafiaReady,
      leaveMafiaRoom,
      kickMafiaPlayer,
      deleteMafiaRoom,
      cleanEmptyMafiaRooms
    };

    console.log("GUILD PLAY Firebase 연결 성공!");
    console.log("내 UID:", uid);

    window.dispatchEvent(new Event("guild-firebase-ready"));
    if (GALA.length && !document.getElementById('votePanel'))
      window.guildFirebase.redeemGala().catch(err=>console.warn("어워즈 보상 수령 대기",err));

  } catch (error) {
    console.error("Firebase 데이터 연결 오류:", error);
  }
});

// Read-only SDK binding reuse for HUMAN AUCTION; existing game APIs unchanged.
export { db, ref, get, set, update, remove, onValue, push, query, limitToLast, runTransaction, serverTimestamp };
export const auctionNow = () => Date.now() + serverOffset;
