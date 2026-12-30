
const $ = selector => document.querySelector(selector);

const modal = $("#modal");
const gameBody = $("#gameBody");
const modalTitle = $("#modalTitle");

let player = localStorage.getItem("guildPlayer") || "플레이어";
let sound = true;
let firebaseConnected = false;

let currentRoomId = null;
let roomUnsubscribe = null;
let roomsUnsubscribe = null;
let lobbyUnsubscribe = null;
let presenceUnsubscribe = null;
let profilesUnsubscribe = null;
let whisperUnsubscribe = null;
let currentWhisperUid = null;

let currentPresence = {};
let currentProfiles = {};

const avatarDefaults = {
  hair: "short",
  hairColor: "#49305f",
  face: "smile",
  outfit: "hoodie",
  outfitColor: "#9b7cff",
  hat: "none",
  glasses: "none"
};

let avatar = {
  ...avatarDefaults,
  ...JSON.parse(localStorage.getItem("guildAvatar") || "{}")
};

if ($("#playerName")) {
  $("#playerName").value = player;
}

/* =================================
   공통 기능
================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function openGame(name) {
  modalTitle.textContent = name;
  gameBody.innerHTML = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeGame() {
  if (roomUnsubscribe) {
    roomUnsubscribe();
    roomUnsubscribe = null;
  }

  if (roomsUnsubscribe) {
    roomsUnsubscribe();
    roomsUnsubscribe = null;
  }

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

$("#closeModal").onclick = closeGame;

modal.onclick = event => {
  if (event.target === modal) closeGame();
};

$("#soundBtn").onclick = () => {
  sound = !sound;
  $("#soundBtn").textContent = sound
    ? "♫ 사운드"
    : "♪ 사운드 OFF";
};

$("#saveName").onclick = async () => {
  const newName = $("#playerName").value.trim().slice(0, 12);

  player = newName || "플레이어";
  $("#playerName").value = player;

  localStorage.setItem("guildPlayer", player);

  if (window.guildFirebase) {
    try {
      await window.guildFirebase.updateNickname(player);
      await window.guildFirebase.saveProfile({
        nickname: player,
        avatar
      });
    } catch (error) {
      console.error(error);
      alert("닉네임 저장 중 오류가 발생했어.");
      return;
    }
  }

  renderDashboard();
  alert("닉네임을 저장했어!");
};

/* =================================
   픽셀 캐릭터
================================= */


function pixelCharacter(customAvatar = avatar, className = "") {
  const hair = customAvatar.hairColor || "#49305f";
  const outfit = customAvatar.outfitColor || "#9b7cff";

  const skin = "#f3c9a9";
  const skinShadow = "#d99c82";
  const outline = "#292334";
  const shoe = "#373044";

  const hairBack = {
    short: `
      <rect x="29" y="12" width="38" height="8" fill="${hair}"/>
      <rect x="21" y="20" width="54" height="12" fill="${hair}"/>
      <rect x="17" y="28" width="8" height="30" fill="${hair}"/>
      <rect x="71" y="28" width="8" height="30" fill="${hair}"/>
    `,
    long: `
      <rect x="29" y="12" width="38" height="8" fill="${hair}"/>
      <rect x="21" y="20" width="54" height="16" fill="${hair}"/>
      <rect x="17" y="28" width="10" height="66" fill="${hair}"/>
      <rect x="69" y="28" width="10" height="66" fill="${hair}"/>
      <rect x="21" y="76" width="8" height="14" fill="#00000022"/>
      <rect x="69" y="76" width="8" height="14" fill="#00000022"/>
    `,
    curly: `
      <rect x="29" y="12" width="38" height="8" fill="${hair}"/>
      <rect x="21" y="20" width="54" height="16" fill="${hair}"/>
      <rect x="17" y="28" width="12" height="24" fill="${hair}"/>
      <rect x="67" y="28" width="12" height="24" fill="${hair}"/>
      <rect x="29" y="28" width="16" height="12" fill="${hair}"/>
      <rect x="49" y="24" width="18" height="12" fill="${hair}"/>
    `
  };

  const face = {
    smile: `
      <rect x="32" y="49" width="7" height="8" fill="${outline}"/>
      <rect x="57" y="49" width="7" height="8" fill="${outline}"/>
      <rect x="34" y="49" width="2" height="2" fill="#ffffff"/>
      <rect x="59" y="49" width="2" height="2" fill="#ffffff"/>
      <rect x="43" y="66" width="10" height="3" fill="#bd637b"/>
      <rect x="41" y="64" width="14" height="3" fill="#bd637b"/>
      <rect x="26" y="61" width="8" height="4" fill="#ed9ba4"/>
      <rect x="62" y="61" width="8" height="4" fill="#ed9ba4"/>
    `,
    cute: `
      <rect x="31" y="48" width="9" height="10" fill="${outline}"/>
      <rect x="56" y="48" width="9" height="10" fill="${outline}"/>
      <rect x="33" y="48" width="3" height="3" fill="#ffffff"/>
      <rect x="58" y="48" width="3" height="3" fill="#ffffff"/>
      <rect x="43" y="65" width="12" height="4" fill="#bd637b"/>
      <rect x="27" y="60" width="9" height="5" fill="#ed9ba4"/>
      <rect x="60" y="60" width="9" height="5" fill="#ed9ba4"/>
    `,
    calm: `
      <rect x="32" y="51" width="9" height="3" fill="${outline}"/>
      <rect x="56" y="51" width="9" height="3" fill="${outline}"/>
      <rect x="43" y="66" width="12" height="3" fill="#bd637b"/>
    `
  };

  const outfits = {
    hoodie: `
      <rect x="27" y="91" width="42" height="35" fill="${outfit}"/>
      <rect x="20" y="98" width="10" height="26" fill="${outfit}"/>
      <rect x="66" y="98" width="10" height="26" fill="${outfit}"/>
      <rect x="35" y="85" width="26" height="10" fill="${outfit}"/>
      <rect x="35" y="91" width="26" height="5" fill="#ffffff22"/>
      <rect x="37" y="106" width="22" height="12" fill="#00000018"/>
      <rect x="46" y="96" width="4" height="14" fill="#ffffff55"/>
      <rect x="32" y="121" width="36" height="5" fill="#00000030"/>
    `,
    shirt: `
      <rect x="27" y="91" width="42" height="35" fill="${outfit}"/>
      <rect x="20" y="98" width="10" height="26" fill="${outfit}"/>
      <rect x="66" y="98" width="10" height="26" fill="${outfit}"/>
      <rect x="35" y="85" width="26" height="10" fill="${outfit}"/>
      <rect x="45" y="91" width="6" height="35" fill="#ffffff55"/>
      <rect x="38" y="95" width="4" height="4" fill="#ffffff99"/>
      <rect x="54" y="95" width="4" height="4" fill="#ffffff99"/>
    `,
    sweater: `
      <rect x="24" y="91" width="48" height="35" fill="${outfit}"/>
      <rect x="17" y="98" width="12" height="26" fill="${outfit}"/>
      <rect x="67" y="98" width="12" height="26" fill="${outfit}"/>
      <rect x="34" y="85" width="28" height="10" fill="${outfit}"/>
      <rect x="27" y="111" width="42" height="4" fill="#ffffff35"/>
      <rect x="27" y="120" width="42" height="5" fill="#00000022"/>
    `
  };

  const hat = {
    cap: `
      <rect x="22" y="12" width="52" height="8" fill="#d9a45b"/>
      <rect x="18" y="20" width="60" height="7" fill="#d9a45b"/>
      <rect x="53" y="23" width="25" height="4" fill="#b77a40"/>
      <rect x="32" y="14" width="20" height="3" fill="#f6d18b"/>
    `,
    crown: `
      <rect x="27" y="5" width="42" height="10" fill="#e9bc50"/>
      <rect x="27" y="0" width="8" height="8" fill="#e9bc50"/>
      <rect x="44" y="0" width="8" height="8" fill="#e9bc50"/>
      <rect x="61" y="0" width="8" height="8" fill="#e9bc50"/>
      <rect x="34" y="9" width="28" height="3" fill="#fff0a0"/>
    `
  };

  const glasses = {
    round: `
      <rect x="24" y="44" width="19" height="17" rx="3"
        fill="none" stroke="${outline}" stroke-width="3"/>
      <rect x="53" y="44" width="19" height="17" rx="3"
        fill="none" stroke="${outline}" stroke-width="3"/>
      <rect x="43" y="49" width="10" height="3" fill="${outline}"/>
    `,
    black: `
      <rect x="24" y="47" width="20" height="10" fill="${outline}"/>
      <rect x="52" y="47" width="20" height="10" fill="${outline}"/>
      <rect x="44" y="49" width="8" height="3" fill="${outline}"/>
      <rect x="27" y="48" width="6" height="2" fill="#ffffff55"/>
      <rect x="55" y="48" width="6" height="2" fill="#ffffff55"/>
    `
  };

  return `
    <svg
      class="pixel-character ${className}"
      viewBox="0 0 96 144"
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges"
      aria-label="GANGMINI 픽셀 캐릭터"
    >
      <!-- Hair behind -->
      ${hairBack[customAvatar.hair] || hairBack.short}

      <!-- Legs -->
      <rect x="34" y="121" width="11" height="13" fill="#e1c8ad"/>
      <rect x="51" y="121" width="11" height="13" fill="#e1c8ad"/>
      <rect x="31" y="132" width="17" height="7" fill="${shoe}"/>
      <rect x="48" y="132" width="18" height="7" fill="${shoe}"/>
      <rect x="33" y="133" width="12" height="2" fill="#777187"/>
      <rect x="50" y="133" width="12" height="2" fill="#777187"/>

      <!-- Body -->
      <rect x="30" y="82" width="36" height="10" fill="${skin}"/>
      <rect x="29" y="91" width="38" height="30" fill="${outfit}"/>

      <!-- Arms -->
      <rect x="19" y="96" width="11" height="22" fill="${skin}"/>
      <rect x="66" y="96" width="11" height="22" fill="${skin}"/>
      <rect x="20" y="112" width="9" height="8" fill="${skinShadow}"/>
      <rect x="67" y="112" width="9" height="8" fill="${skinShadow}"/>

      <!-- Outfit -->
      ${outfits[customAvatar.outfit] || outfits.hoodie}

      <!-- Outfit details -->
      <rect x="31" y="121" width="34" height="3" fill="#00000025"/>
      <rect x="31" y="94" width="3" height="20" fill="#ffffff20"/>
      <rect x="62" y="94" width="3" height="20" fill="#00000020"/>

      <!-- Neck -->
      <rect x="39" y="76" width="18" height="12" fill="${skin}"/>
      <rect x="39" y="84" width="18" height="4" fill="${skinShadow}"/>

      <!-- Face -->
      <rect x="25" y="25" width="46" height="52" fill="${skin}"/>
      <rect x="21" y="35" width="5" height="28" fill="${skinShadow}"/>
      <rect x="70" y="35" width="5" height="28" fill="${skinShadow}"/>
      <rect x="31" y="30" width="8" height="3" fill="#ffffff40"/>
      <rect x="57" y="30" width="8" height="3" fill="#ffffff40"/>
      <rect x="28" y="70" width="40" height="5" fill="${skinShadow}"/>

      <!-- Hair front -->
      <rect x="25" y="19" width="46" height="10" fill="${hair}"/>
      <rect x="21" y="25" width="10" height="19" fill="${hair}"/>
      <rect x="65" y="25" width="10" height="19" fill="${hair}"/>
      <rect x="30" y="25" width="13" height="7" fill="#ffffff18"/>
      <rect x="44" y="20" width="12" height="5" fill="#ffffff25"/>
      <rect x="31" y="31" width="14" height="8" fill="${hair}"/>
      <rect x="47" y="29" width="12" height="7" fill="${hair}"/>

      <!-- Face expression -->
      ${face[customAvatar.face] || face.smile}

      <!-- Glasses -->
      ${glasses[customAvatar.glasses] || ""}

      <!-- Hat -->
      ${hat[customAvatar.hat] || ""}
    </svg>
  `;
}


function saveAvatar() {
  localStorage.setItem("guildAvatar", JSON.stringify(avatar));

  if (window.guildFirebase) {
    window.guildFirebase.saveProfile({
      nickname: player,
      avatar
    }).catch(console.error);
  }

  renderDashboard();
}

/* =================================
   아바타 설정
================================= */

function renderDashboard() {
  let dashboard = document.querySelector(".guild-dashboard");

  if (!dashboard) {
    dashboard = document.createElement("section");
    dashboard.className = "guild-dashboard";

    const stats = document.querySelector(".stats");

    if (stats) {
      stats.after(dashboard);
    } else {
      const main = document.querySelector("main");
      if (main) main.prepend(dashboard);
    }
  }

  const isEditing = dashboard.dataset.editing === "true";

  dashboard.innerHTML = `
    <div class="guild-profile-card">
      <div class="profile-avatar">
        ${pixelCharacter(avatar, "my-avatar")}
      </div>

      <div class="profile-info">
        <span class="profile-label">MY PROFILE</span>
        <strong>${escapeHTML(player)}</strong>
        <small>나만의 픽셀 캐릭터</small>
      </div>

      <button id="editAvatarButton" class="avatar-edit-button">
        ${isEditing ? "꾸미기 닫기" : "아바타 꾸미기"}
      </button>
    </div>

    <div class="avatar-editor" ${isEditing ? "" : "hidden"}>
      <div class="avatar-editor-heading">
        <div>
          <span class="profile-label">AVATAR CUSTOMIZE</span>
          <h3>나만의 캐릭터 만들기</h3>
        </div>
      </div>

      <div class="avatar-editor-preview">
        ${pixelCharacter(avatar)}
      </div>

      <h4>헤어스타일</h4>
      <div class="avatar-options">
        <button data-type="hair" data-value="short">짧은 머리</button>
        <button data-type="hair" data-value="long">긴 머리</button>
        <button data-type="hair" data-value="curly">앞머리</button>
      </div>

      <h4>헤어 컬러</h4>
      <div class="avatar-options">
        <button data-type="hairColor" data-value="#49305f">🟣</button>
        <button data-type="hairColor" data-value="#302c35">⚫</button>
        <button data-type="hairColor" data-value="#d9a45b">🟡</button>
        <button data-type="hairColor" data-value="#e8d5b4">⚪</button>
        <button data-type="hairColor" data-value="#b56a82">🩷</button>
      </div>

      <h4>표정</h4>
      <div class="avatar-options">
        <button data-type="face" data-value="smile">😊</button>
        <button data-type="face" data-value="cute">🥰</button>
        <button data-type="face" data-value="calm">😐</button>
      </div>

      <h4>의상</h4>
      <div class="avatar-options">
        <button data-type="outfit" data-value="hoodie">후드</button>
        <button data-type="outfit" data-value="shirt">셔츠</button>
        <button data-type="outfit" data-value="sweater">니트</button>
      </div>

      <h4>의상 컬러</h4>
      <div class="avatar-options">
        <button data-type="outfitColor" data-value="#9b7cff">🟣</button>
        <button data-type="outfitColor" data-value="#4c9ed0">🔵</button>
        <button data-type="outfitColor" data-value="#e16c83">🩷</button>
        <button data-type="outfitColor" data-value="#62bd91">🟢</button>
        <button data-type="outfitColor" data-value="#30394f">⚫</button>
      </div>

      <h4>모자</h4>
      <div class="avatar-options">
        <button data-type="hat" data-value="none">없음</button>
        <button data-type="hat" data-value="cap">모자</button>
        <button data-type="hat" data-value="crown">왕관</button>
      </div>

      <h4>안경</h4>
      <div class="avatar-options">
        <button data-type="glasses" data-value="none">없음</button>
        <button data-type="glasses" data-value="round">동그란 안경</button>
        <button data-type="glasses" data-value="black">선글라스</button>
      </div>
    </div>
  `;

  $("#editAvatarButton").onclick = () => {
    dashboard.dataset.editing =
      dashboard.dataset.editing === "true" ? "false" : "true";

    renderDashboard();
  };

  dashboard.querySelectorAll("[data-type]").forEach(button => {
    button.onclick = () => {
      avatar[button.dataset.type] = button.dataset.value;
      saveAvatar();
    };
  });
}

/* =================================
   게임 포털
================================= */

const gameCatalog = [
  {
    id: "mafia",
    icon: "🕵️",
    name: "마피아",
    tag: "SOCIAL DEDUCTION",
    description: "친구들 사이에 숨어 있는 마피아를 찾아라.",
    status: "PLAY NOW",
    ready: true
  },
  {
    id: "dice",
    icon: "🎲",
    name: "주사위",
    tag: "LUCKY GAME",
    description: "운을 시험하고 친구들과 대결해 봐.",
    status: "COMING SOON"
  },
  {
    id: "random",
    icon: "🎁",
    name: "랜덤 뽑기",
    tag: "RANDOM PICK",
    description: "누가 뽑힐지 모르는 짜릿한 랜덤 게임.",
    status: "COMING SOON"
  },
  {
    id: "quiz",
    icon: "💡",
    name: "초성 퀴즈",
    tag: "QUIZ",
    description: "초성만 보고 정답을 맞혀 봐.",
    status: "COMING SOON"
  },
  {
    id: "word",
    icon: "📝",
    name: "끝말잇기",
    tag: "WORD GAME",
    description: "친구들과 이어 가는 단어 대결.",
    status: "COMING SOON"
  },
  {
    id: "number",
    icon: "🔢",
    name: "숫자 맞히기",
    tag: "GUESS NUMBER",
    description: "숨겨진 숫자를 추리해 봐.",
    status: "COMING SOON"
  },
  {
    id: "memory",
    icon: "🃏",
    name: "카드 뒤집기",
    tag: "MEMORY GAME",
    description: "기억력을 이용해 같은 카드를 찾아라.",
    status: "COMING SOON"
  },
  {
    id: "rps",
    icon: "✊",
    name: "가위바위보",
    tag: "CLASSIC GAME",
    description: "간단하지만 승부는 치열하게.",
    status: "COMING SOON"
  }
];

function renderGamePortal() {
  const grid = document.querySelector(".game-grid");
  if (!grid) return;

  grid.innerHTML = gameCatalog.map(game => `
    <button
      class="game-card ${game.ready ? "available" : "coming-soon"}"
      data-game="${game.id}"
      ${game.ready ? "" : "disabled"}
    >
      <span class="game-icon">${game.icon}</span>
      <span class="game-tag">${game.tag}</span>
      <b>${game.name}</b>
      <small>${game.description}</small>
      <i>${game.status} ${game.ready ? "→" : "·"}</i>
    </button>
  `).join("");

  grid.querySelectorAll('[data-game="mafia"]').forEach(button => {
    button.onclick = mafiaHome;
  });
}

/* =================================
   채팅
================================= */

function renderMessages(container, messages) {
  if (!container) return;

  const entries = Object.entries(messages || {});

  if (!entries.length) {
    container.innerHTML = `
      <div class="chat-welcome">
        <span>💬</span>
        <b>아직 메시지가 없어.</b>
      </div>
    `;
    return;
  }

  container.innerHTML = entries.map(([id, message]) => `
    <div class="chat-message">
      <div class="chat-message-meta">
        <b>${escapeHTML(message.nickname || "플레이어")}</b>
      </div>
      <div class="chat-message-text">${escapeHTML(message.text || "")}</div>
    </div>
  `).join("");

  container.scrollTop = container.scrollHeight;
}

function startLobbyChat() {
  if (!window.guildFirebase || lobbyUnsubscribe) return;

  lobbyUnsubscribe = window.guildFirebase.listenLobbyChat(messages => {
    renderMessages($("#lobbyMessages"), messages);
  });
}

$("#lobbyChatForm").onsubmit = async event => {
  event.preventDefault();

  const input = $("#lobbyChatInput");
  const message = input.value.trim();

  if (!message || !window.guildFirebase) return;

  try {
    await window.guildFirebase.sendLobbyMessage(message);
    input.value = "";
  } catch (error) {
    console.error(error);
    alert("메시지를 보내지 못했어.");
  }
};

function renderMembers(presence, profiles = {}) {
  const list = $("#chatMemberList");
  if (!list) return;

  const members = Object.entries(presence || {})
    .filter(([id, data]) => data && data.online)
    .sort((a, b) => {
      if (a[0] === window.guildFirebase?.uid) return -1;
      if (b[0] === window.guildFirebase?.uid) return 1;
      return 0;
    });

  const count = $("#chatOnlineCount");
  if (count) count.textContent = members.length;

  if (!members.length) {
    list.innerHTML = `<div class="dashboard-empty">접속자가 없어.</div>`;
    return;
  }

  list.innerHTML = members.map(([uid, data]) => {
    const profile = profiles[uid] || {};
    const memberAvatar = {
      ...avatarDefaults,
      ...(profile.avatar || {})
    };

    return `
      <div class="chat-member">
        <div class="member-avatar">
          ${pixelCharacter(memberAvatar)}
        </div>
        <div class="member-info">
          <b>${escapeHTML(data.nickname || "플레이어")}</b>
          <small>온라인</small>
        </div>
        ${uid !== window.guildFirebase?.uid
          ? `<button class="whisper-open" data-uid="${escapeHTML(uid)}" data-name="${escapeHTML(data.nickname || "플레이어")}">귓속말</button>`
          : `<span class="me-label">ME</span>`
        }
      </div>
    `;
  }).join("");

  list.querySelectorAll(".whisper-open").forEach(button => {
    button.onclick = () => {
      openWhisper(button.dataset.uid, button.dataset.name);
    };
  });
}

function openWhisper(uid, name) {
  currentWhisperUid = uid;

  $("#whisperSection").hidden = false;
  $("#whisperTargetName").textContent = name;

  if (whisperUnsubscribe) whisperUnsubscribe();

  whisperUnsubscribe = window.guildFirebase.listenWhisper(uid, messages => {
    renderMessages($("#whisperMessages"), messages);
  });

  $("#whisperChatInput").focus();
}

$("#closeWhisper").onclick = () => {
  if (whisperUnsubscribe) {
    whisperUnsubscribe();
    whisperUnsubscribe = null;
  }

  currentWhisperUid = null;
  $("#whisperSection").hidden = true;
};

$("#whisperChatForm").onsubmit = async event => {
  event.preventDefault();

  const input = $("#whisperChatInput");
  const message = input.value.trim();

  if (!message || !currentWhisperUid) return;

  try {
    await window.guildFirebase.sendWhisper(currentWhisperUid, message);
    input.value = "";
  } catch (error) {
    console.error(error);
    alert("귓속말 전송에 실패했어.");
  }
};

/* =================================
   마피아 게임
================================= */

function mafiaHome() {
  if (roomUnsubscribe) {
    roomUnsubscribe();
    roomUnsubscribe = null;
  }

  if (roomsUnsubscribe) {
    roomsUnsubscribe();
    roomsUnsubscribe = null;
  }

  currentRoomId = null;

  openGame("마피아");

  gameBody.innerHTML = `
    <div class="game-ui mafia-home">
      <div class="big-emoji">🕵️</div>
      <p>
        8명의 플레이어 중 숨어 있는 마피아를 찾아내라.<br>
        친구를 믿을 것인가, 의심할 것인가?
      </p>

      <div class="mafia-create-box">
        <h3>새로운 방 만들기</h3>
        <p>방을 만들면 자동으로 방장이 돼.</p>
        <button id="createMafiaRoom">✦ 방 만들기</button>
      </div>

      <div class="mafia-join-box">
        <h3>방 코드로 참가하기</h3>
        <input
          id="mafiaRoomCode"
          maxlength="6"
          placeholder="6자리 방 코드 입력"
          autocomplete="off"
        >
        <button id="joinMafiaRoom">방 참가하기</button>
      </div>

      <div class="mafia-room-list">
        <div class="mafia-list-heading">
          <h3>대기 중인 방</h3>
          <button class="secondary" id="refreshMafiaRooms">새로고침</button>
        </div>
        <div id="mafiaRooms">
          <p class="hint">방 목록 불러오는 중...</p>
        </div>
      </div>

      <p class="hint" id="mafiaNotice">
        Firebase 연결을 확인하고 있어.
      </p>
    </div>
  `;

  $("#createMafiaRoom").onclick = createRoom;
  $("#joinMafiaRoom").onclick = joinRoom;

  $("#mafiaRoomCode").oninput = event => {
    event.target.value = event.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6);
  };

  $("#refreshMafiaRooms").onclick = loadRooms;

  if (window.guildFirebase) {
    loadRooms();
  } else {
    $("#mafiaNotice").textContent = "Firebase 연결 대기 중...";
  }
}

async function createRoom() {
  if (!window.guildFirebase) {
    alert("Firebase 연결을 기다려 줘.");
    return;
  }

  const button = $("#createMafiaRoom");
  button.disabled = true;
  button.textContent = "방 만드는 중...";

  try {
    const roomId = await window.guildFirebase.createMafiaRoom();
    enterRoom(roomId);
  } catch (error) {
    console.error(error);
    alert(error.message || "방 생성에 실패했어.");

    if (button) {
      button.disabled = false;
      button.textContent = "✦ 방 만들기";
    }
  }
}

async function joinRoom() {
  if (!window.guildFirebase) {
    alert("Firebase 연결을 기다려 줘.");
    return;
  }

  const roomId = $("#mafiaRoomCode").value.trim();

  if (roomId.length !== 6) {
    alert("6자리 방 코드를 입력해 줘.");
    return;
  }

  try {
    const joinedId = await window.guildFirebase.joinMafiaRoom(roomId);
    enterRoom(joinedId);
  } catch (error) {
    console.error(error);
    alert(error.message || "방 참가에 실패했어.");
  }
}

function loadRooms() {
  if (!window.guildFirebase) return;

  if (roomsUnsubscribe) {
    roomsUnsubscribe();
    roomsUnsubscribe = null;
  }

  const container = $("#mafiaRooms");
  if (!container) return;

  container.innerHTML = `<p class="hint">방 목록 불러오는 중...</p>`;

  roomsUnsubscribe = window.guildFirebase.listenMafiaRooms(rooms => {
    renderRoomList(rooms);
  });
}

function renderRoomList(rooms) {
  const container = $("#mafiaRooms");
  if (!container) return;

  if (!rooms.length) {
    container.innerHTML = `
      <p class="hint">현재 대기 중인 방이 없어. 첫 번째 방을 만들어 봐!</p>
    `;
    return;
  }

  container.innerHTML = rooms.map(room => {
    const players = Object.values(room.players || {});
    const full = players.length >= 8;

    return `
      <div class="mafia-room-item">
        <div>
          <b>${escapeHTML(room.hostNickname || "플레이어")}의 방</b>
          <small>방 코드 ${escapeHTML(room.roomId)}</small>
          <small>${players.length}/8명 참가</small>
        </div>
        <button
          class="room-join-button"
          data-room="${escapeHTML(room.roomId)}"
          ${full ? "disabled" : ""}
        >
          ${full ? "가득 참" : "참가"}
        </button>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-room]").forEach(button => {
    button.onclick = async () => {
      try {
        const roomId = await window.guildFirebase.joinMafiaRoom(
          button.dataset.room
        );
        enterRoom(roomId);
      } catch (error) {
        alert(error.message || "방 참가에 실패했어.");
      }
    };
  });
}

function enterRoom(roomId) {
  if (roomUnsubscribe) {
    roomUnsubscribe();
    roomUnsubscribe = null;
  }

  if (roomsUnsubscribe) {
    roomsUnsubscribe();
    roomsUnsubscribe = null;
  }

  currentRoomId = roomId;
  renderWaitingRoom(null);

  roomUnsubscribe = window.guildFirebase.listenMafiaRoom(
    roomId,
    room => {
      if (!room) {
        alert("방이 삭제되었어.");
        mafiaHome();
        return;
      }

      renderWaitingRoom(room);
    }
  );
}

function getRoomPlayerAvatar(member) {
  const profile = currentProfiles[member.uid] || {};

  return {
    ...avatarDefaults,
    ...(profile.avatar || member.avatar || {})
  };
}

function renderWaitingRoom(room) {
  if (!currentRoomId) return;

  if (!room) {
    gameBody.innerHTML = `
      <div class="game-ui">
        <div class="big-emoji">⏳</div>
        <p>대기실 연결 중...</p>
      </div>
    `;
    return;
  }

  const players = Object.values(room.players || {});
  const isHost = room.hostUid === window.guildFirebase.uid;
  const myPlayer = room.players?.[window.guildFirebase.uid];

  gameBody.innerHTML = `
    <div class="game-ui mafia-waiting-room">
      <div class="mafia-room-header">
        <span class="eyebrow">GUILD PLAY / MAFIA</span>
        <h3>게임 대기실</h3>
        <p>친구들에게 방 코드를 공유해 줘.</p>
      </div>

      <div class="mafia-room-code">
        <small>ROOM CODE</small>
        <strong>${escapeHTML(room.roomId)}</strong>
        <button id="copyMafiaCode" class="secondary">코드 복사</button>
      </div>

      <div class="mafia-player-count">
        참가 인원 <b>${players.length}</b> / 8
      </div>

      <div class="mafia-player-grid">
        ${Array.from({ length: 8 }, (_, index) => {
          const member = players[index];

          if (!member) {
            return `
              <div class="mafia-player-slot empty">
                <span>＋</span>
                <small>참가 대기 중</small>
              </div>
            `;
          }

          const host = member.uid === room.hostUid;
          const memberAvatar = getRoomPlayerAvatar(member);

          return `
            <div class="mafia-player-slot">
              <div class="mafia-player-avatar">
                ${pixelCharacter(memberAvatar)}
              </div>

              <b>${escapeHTML(member.nickname || "플레이어")}</b>

              ${host ? `<small class="host-label">👑 방장</small>` : ""}

              <small class="${member.ready ? "ready-label" : "not-ready-label"}">
                ${member.ready ? "✓ 준비 완료" : "준비 중"}
              </small>
            </div>
          `;
        }).join("")}
      </div>

      <div class="mafia-waiting-actions">
        <button id="toggleMafiaReady">
          ${myPlayer?.ready ? "준비 취소" : "준비 완료"}
        </button>
        <button id="leaveMafiaRoom" class="secondary">방 나가기</button>
      </div>

      <div class="mafia-waiting-message">
        ${isHost
          ? "👑 방장입니다. 모든 플레이어가 참가하고 준비할 때까지 기다려 주세요."
          : "방장이 게임을 시작할 때까지 기다려 주세요."
        }
      </div>

      <p class="hint">
        참가자들의 아바타는 각자의 프로필 설정을 기준으로 표시돼.
      </p>
    </div>
  `;

  $("#copyMafiaCode").onclick = async () => {
    try {
      await navigator.clipboard.writeText(room.roomId);
      $("#copyMafiaCode").textContent = "복사 완료!";
    } catch {
      alert("방 코드: " + room.roomId);
    }
  };

  $("#toggleMafiaReady").onclick = async () => {
    try {
      await window.guildFirebase.setMafiaReady(
        currentRoomId,
        !myPlayer?.ready
      );
    } catch (error) {
      alert(error.message || "준비 상태 변경 실패");
    }
  };

  $("#leaveMafiaRoom").onclick = async () => {
    if (!confirm("정말 방에서 나갈까?")) return;

    try {
      await window.guildFirebase.leaveMafiaRoom(currentRoomId);

      if (roomUnsubscribe) {
        roomUnsubscribe();
        roomUnsubscribe = null;
      }

      currentRoomId = null;
      mafiaHome();
    } catch (error) {
      alert(error.message || "방 나가기 실패");
    }
  };
}

/* =================================
   Firebase 연결
================================= */

function connectGuildFirebase() {
  if (firebaseConnected || !window.guildFirebase) return;

  firebaseConnected = true;

  console.log("GUILD PLAY 연결 완료");

  startLobbyChat();

  if (presenceUnsubscribe) presenceUnsubscribe();
  if (profilesUnsubscribe) profilesUnsubscribe();

  presenceUnsubscribe = window.guildFirebase.listenPresence(data => {
    currentPresence = data || {};
    renderMembers(currentPresence, currentProfiles);
  });

  profilesUnsubscribe = window.guildFirebase.listenProfiles(data => {
    currentProfiles = data || {};
    renderMembers(currentPresence, currentProfiles);

    if (currentRoomId) {
      // 프로필 변경 사항을 대기실에도 즉시 반영
      // 현재 방 데이터는 실시간 구독에서 다시 렌더링돼.
    }
  });

  window.guildFirebase.getMyProfile().then(profile => {
    if (profile?.avatar) {
      avatar = {
        ...avatarDefaults,
        ...profile.avatar
      };

      localStorage.setItem("guildAvatar", JSON.stringify(avatar));
      renderDashboard();
    }
  }).catch(console.error);

  if (currentRoomId) {
    enterRoom(currentRoomId);
  }
}

/* =================================
   시작
================================= */

window.addEventListener("guild-firebase-ready", connectGuildFirebase);

if (window.guildFirebase) {
  connectGuildFirebase();
}

renderDashboard();
renderGamePortal();

console.log("GUILD PLAY 준비 완료");
