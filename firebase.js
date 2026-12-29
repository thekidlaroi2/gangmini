
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  onValue,
  onDisconnect,
  onChildAdded,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCIeW1NhDbtYo3Nx72FgNeAUX5Vq_U5pbg",
  authDomain: "gangmini-53dfd.firebaseapp.com",
  databaseURL: "https://gangmini-53dfd-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "gangmini-53dfd",
  storageBucket: "gangmini-53dfd.firebasestorage.app",
  messagingSenderId: "950596822026",
  appId: "1:950596822026:web:c1dc5ef950e9d70e9c6bf3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

signInAnonymously(auth).catch(error => {
  console.error("로그인 오류:", error);
});

onAuthStateChanged(auth, async user => {
  if (!user) return;

  const uid = user.uid;
  const playerName = localStorage.getItem("guildPlayer") || "플레이어";
  const myPresence = ref(db, `presence/${uid}`);

  await onDisconnect(myPresence).remove();

  await set(myPresence, {
    nickname: playerName,
    online: true,
    lastSeen: serverTimestamp()
  });

  const presenceList = ref(db, "presence");

  onValue(presenceList, snapshot => {
    const users = snapshot.val() || {};
    console.log("현재 접속 중인 길드원:", users);
    console.log("접속자 수:", Object.keys(users).length);
  });
});

console.log("GUILD PLAY Firebase 연결 준비 완료!");
