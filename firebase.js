
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getDatabase,
  ref,
  set,
  update,
  get,
  onValue,
  onDisconnect,
  remove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

import {
  getAuth,
  signInAnonymously,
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

window.guildFirebase = null;

/* ===== ANONYMOUS LOGIN ===== */

signInAnonymously(auth).catch(error => {
  console.error("Firebase 로그인 오류:", error);
});

onAuthStateChanged(auth, async user => {
  if (!user) return;

  const uid = user.uid;
  const nickname = localStorage.getItem("guildPlayer") || "플레이어";

  const myPresence = ref(db, `presence/${uid}`);
  const myProfile = ref(db, `profiles/${uid}`);

  try {
    /* 접속 종료 시 접속 기록 자동 삭제 */
    await onDisconnect(myPresence).remove();

    /* 현재 접속 상태 등록 */
    await set(myPresence, {
      nickname,
      online: true,
      lastSeen: serverTimestamp()
    });

    /* 기존 프로필 불러오기 */
    const profileSnapshot = await get(myProfile);

    if (!profileSnapshot.exists()) {
      await set(myProfile, {
        nickname,
        avatar: {},
        updatedAt: serverTimestamp()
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
        await update(myProfile, {
          nickname: newNickname,
          updatedAt: serverTimestamp()
        });

        await update(myPresence, {
          nickname: newNickname,
          lastSeen: serverTimestamp()
        });
      },

      /* 내 프로필 불러오기 */
      async getMyProfile() {
        const snapshot = await get(myProfile);
        return snapshot.val();
      },

      /* 접속자 목록 실시간 감지 */
      listenPresence(callback) {
        return onValue(ref(db, "presence"), snapshot => {
          callback(snapshot.val() || {});
        });
      },

      /* 전체 프로필 실시간 감지 */
      listenProfiles(callback) {
        return onValue(ref(db, "profiles"), snapshot => {
          callback(snapshot.val() || {});
        });
      }
    };

    console.log("GUILD PLAY Firebase 연결 성공!");
    console.log("내 UID:", uid);

    window.dispatchEvent(new Event("guild-firebase-ready"));

  } catch (error) {
    console.error("Firebase 데이터 연결 오류:", error);
  }
});
