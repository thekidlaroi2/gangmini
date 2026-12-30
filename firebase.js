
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
const TITLE_CATALOG = Object.freeze([
  Object.freeze({ id: "ddong", name: "똥", rarity: "일반", price: 100, color: "#b9b9c2" }),
  Object.freeze({ id: "eom", name: "엄", rarity: "고급", price: 200, color: "#76d49b" }),
  Object.freeze({ id: "yareureong", name: "야르렁", rarity: "희귀", price: 400, color: "#6baaff" }),
  Object.freeze({ id: "ppupputti", name: "뿌뿌띠", rarity: "희귀", price: 400, color: "#6baaff" }),
  Object.freeze({ id: "minigame_master", name: "미니게임 강자", rarity: "영웅", price: 800, color: "#c891ff" }),
  Object.freeze({ id: "legend_pending", name: "준비중...", rarity: "전설", price: null, color: "#ffcf63", locked: true })
]);
const AVATAR_CATALOG = Object.freeze([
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
const SHOP_ITEM_IDS = AVATAR_CATALOG.map(item => item.id);
const SHOP_TITLE_IDS = TITLE_CATALOG.filter(item => !item.locked).map(item => item.id);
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
    ownedItems: Object.fromEntries(SHOP_ITEM_IDS.map(id => [id, false])),
    equippedTitle: "none",
    lastClaimDay: -1,
    streak: 0
  };
}

// A return value of undefined aborts the transaction without a write.
function economyBuy(state, id) {
  const item = TITLE_CATALOG.find(entry => entry.id === id && !entry.locked);
  if (!state || !item || !Number.isSafeInteger(state.coins) ||
      state.coins < item.price || state.ownedTitles?.[id] === true) return;
  return { ...state, coins: state.coins - item.price,
    ownedTitles: { ...state.ownedTitles, [id]: true } };
}

function normalizeItems(state) {
  return {...state, ownedItems: {...state.ownedItems, ...Object.fromEntries(SHOP_ITEM_IDS.map(id => [id,state.ownedItems?.[id] === true]))}};
}
function economyBuyAvatar(state,id) {
  const item = AVATAR_CATALOG.find(entry => entry.id === id);
  if (!item || !state || !Number.isSafeInteger(state.coins) || state.coins < item.price || state.ownedItems?.[id] === true) return;
  return {...normalizeItems(state),coins:state.coins-item.price,ownedItems:{...normalizeItems(state).ownedItems,[id]:true}};
}
function economyEquip(state, id) {
  if (!state || (id !== "none" && (!SHOP_TITLE_IDS.includes(id) ||
      state.ownedTitles?.[id] !== true))) return;
  return { ...state, equippedTitle: id };
}

function economyClaim(state, day) {
  if (!state || !Number.isSafeInteger(day) || state.lastClaimDay >= day) return;
  const streak = state.lastClaimDay === day - 1 ? state.streak + 1 : 1;
  const reward = SHOP_DAILY_COINS + (streak % 7 === 0 ? SHOP_STREAK_BONUS : 0);
  return { ...state, coins: state.coins + reward, lastClaimDay: day, streak };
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
      if (snapshot.exists() && SHOP_ITEM_IDS.every(id => typeof snapshot.val().ownedItems?.[id] === "boolean")) return snapshot.val();
      const result = await runTransaction(myEconomy,
        state => state === null ? newEconomy() : normalizeItems(state),
        { applyLocally: false });
      const data = result.snapshot.val();
      if (!data) throw new Error("코인 지갑을 초기화할 수 없습니다.");
      return data;
    }

    async function buyTitle(id) {
      const item = TITLE_CATALOG.find(entry => entry.id === id && !entry.locked);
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
      if (!SHOP_ITEM_IDS.includes(id)) throw new Error("구매할 수 없는 아이템입니다.");
      await ensureMyEconomy();
      const result = await runTransaction(myEconomy,state => economyBuyAvatar(state,id), {applyLocally:false});
      if (!result.committed) throw new Error(result.snapshot.val()?.ownedItems?.[id] ? "이미 보유한 아이템입니다." : "코인이 부족합니다.");
      return result.snapshot.val();
    }

    async function equipTitle(id) {
      id = String(id || "none");
      await ensureMyEconomy();
      const result = await runTransaction(myEconomy,
        state => economyEquip(state, id), { applyLocally: false });
      if (!result.committed) throw new Error("보유한 칭호만 장착할 수 있습니다.");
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
      return onValue(ref(db, `economy/${otherUid}/equippedTitle`), snapshot => {
        const id = snapshot.val() || "none";
        callback(TITLE_CATALOG.find(item => item.id === id && !item.locked) || null);
      }, onError);
    }

    /* ===== PUBLIC FIREBASE FUNCTIONS ===== */

    window.guildFirebase = {
      uid,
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
      listenMyEconomy,
      buyTitle,
      equipTitle,
      claimDailyCoins,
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
        nickname = cleanNickname(newNickname);

        localStorage.setItem("guildPlayer", nickname);

        await update(myProfile, {
          nickname,
          updatedAt: serverTimestamp()
        });

        await update(myPresence, {
          nickname,
          lastSeen: serverTimestamp()
        });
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

  } catch (error) {
    console.error("Firebase 데이터 연결 오류:", error);
  }
});
