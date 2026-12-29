
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getDatabase,
  ref,
  set,
  update,
  get,
  onValue,
  onDisconnect,
  push,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

/* ===== FIREBASE CONFIG ===== */

const firebaseConfig = {
  apiKey: "AIzaSyCIeY1NhDbtYo3Nx72FgNeAUX5Vq_U5pbg",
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

window.guildFirebase = null;

/* ===== HELPERS ===== */

function cleanMessage(value) {
  return String(value || "").trim().slice(0, 300);
}

function chatPath(type, roomId) {
  if (type === "lobby") {
    return "chats/lobby";
  }

  if (type === "game") {
    const allowedGames = [
      "dice", "draw", "quiz", "word",
      "number", "memory", "rps", "duel"
    ];

    if (!allowedGames.includes(roomId)) {
      throw new Error("잘못된 게임 채팅방입니다.");
    }

    return `chats/games/${roomId}`;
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

/* ===== ANONYMOUS LOGIN ===== */

signInAnonymously(auth).catch(error => {
  console.error("Firebase 로그인 오류:", error);
});

onAuthStateChanged(auth, async user => {
  if (!user) return;

  const uid = user.uid;
  let nickname = localStorage.getItem("guildPlayer") || "플레이어";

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

      return onValue(messagesQuery, snapshot => {
        callback(snapshot.val() || {});
      }, error => {
        console.error("채팅 불러오기 오류:", error);
      });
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

      return onValue(messagesQuery, snapshot => {
        callback(snapshot.val() || {});
      }, error => {
        console.error("귓속말 불러오기 오류:", error);
      });
    }

    /* ===== PUBLIC FIREBASE FUNCTIONS ===== */

    window.guildFirebase = {
      uid,

      /* 프로필 저장 */
      async saveProfile(profile) {
        await update(myProfile, {
          ...profile,
          updatedAt: serverTimestamp()
        });
      },

      /* 닉네임 변경 */
      async updateNickname(newNickname) {
        nickname = String(newNickname || "플레이어").trim().slice(0, 12) || "플레이어";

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

      /* 게임별 채팅 */
      sendGameMessage(gameId, message) {
        return sendMessage("game", gameId, message);
      },

      listenGameChat(gameId, callback) {
        return listenChat("game", gameId, callback);
      },

      /* 귓속말 */
      sendWhisper,
      listenWhisper
    };

    console.log("GUILD PLAY Firebase 연결 성공!");
    console.log("내 UID:", uid);

    window.dispatchEvent(new Event("guild-firebase-ready"));

  } catch (error) {
    console.error("Firebase 데이터 연결 오류:", error);
  }
});
