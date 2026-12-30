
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

  const hairShapes = {
    short: `
      <path d="M19 54 Q14 20 47 13 Q82 8 82 47 L77 70 L68 55 L28 60 L23 76 Z"
        fill="url(#hairGrad)" stroke="#302238" stroke-width="3"/>
      <path d="M23 39 Q36 13 59 21 Q70 23 77 38 Q62 30 54 43 Q42 34 32 53 Z"
        fill="${hair}" stroke="#302238" stroke-width="2"/>
      <path d="M27 37 Q38 19 53 22" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>
    `,
    long: `
      <path d="M17 52 Q13 15 48 12 Q84 9 84 48 L83 111 Q74 122 66 108 L66 59 L29 59 L29 111 Q18 119 14 105 Z"
        fill="url(#hairGrad)" stroke="#302238" stroke-width="3"/>
      <path d="M21 40 Q30 14 55 19 Q73 19 80 41 Q63 31 52 43 Q40 33 28 53 Z"
        fill="${hair}" stroke="#302238" stroke-width="2"/>
      <path d="M26 36 Q39 19 54 22" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>
    `,
    curly: `
      <path d="M17 54 Q10 19 39 14 Q57 4 75 19 Q91 31 81 65 L76 90 L67 57 L28 59 L22 88 Z"
        fill="url(#hairGrad)" stroke="#302238" stroke-width="3"/>
      <circle cx="27" cy="29" r="12" fill="${hair}"/>
      <circle cx="43" cy="18" r="12" fill="${hair}"/>
      <circle cx="59" cy="20" r="12" fill="${hair}"/>
      <circle cx="74" cy="32" r="12" fill="${hair}"/>
      <path d="M28 38 Q41 25 53 30 Q65 27 75 40 Q60 35 52 49 Q39 39 29 54 Z"
        fill="${hair}" stroke="#302238" stroke-width="2"/>
      <path d="M34 25 Q43 17 50 20" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/>
    `
  };

  const expressions = {
    smile: `
      <ellipse cx="36" cy="66" rx="6" ry="8" fill="#302238"/>
      <ellipse cx="60" cy="66" rx="6" ry="8" fill="#302238"/>
      <ellipse cx="34" cy="63" rx="2.3" ry="3" fill="white"/>
      <ellipse cx="58" cy="63" rx="2.3" ry="3" fill="white"/>
      <path d="M43 83 Q49 91 56 82" fill="none" stroke="#a94f67" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="27" cy="79" rx="6" ry="3" fill="#ee8e9c" opacity=".55"/>
      <ellipse cx="69" cy="79" rx="6" ry="3" fill="#ee8e9c" opacity=".55"/>
    `,
    cute: `
      <ellipse cx="36" cy="66" rx="7" ry="9" fill="#302238"/>
      <ellipse cx="60" cy="66" rx="7" ry="9" fill="#302238"/>
      <circle cx="34" cy="63" r="3" fill="white"/>
      <circle cx="58" cy="63" r="3" fill="white"/>
      <circle cx="39" cy="70" r="1.5" fill="white"/>
      <circle cx="63" cy="70" r="1.5" fill="white"/>
      <path d="M44 82 Q49 89 55 82" fill="none" stroke="#a94f67" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="27" cy="78" rx="7" ry="4" fill="#f17e99" opacity=".65"/>
      <ellipse cx="69" cy="78" rx="7" ry="4" fill="#f17e99" opacity=".65"/>
    `,
    calm: `
      <path d="M30 66 Q36 62 42 66" fill="none" stroke="#302238" stroke-width="3" stroke-linecap="round"/>
      <path d="M54 66 Q60 62 66 66" fill="none" stroke="#302238" stroke-width="3" stroke-linecap="round"/>
      <path d="M44 84 Q49 85 54 84" fill="none" stroke="#a94f67" stroke-width="3" stroke-linecap="round"/>
    `
  };

  const clothes = {
    hoodie: `
      <path d="M31 105 Q33 91 43 91 L56 91 Q69 93 72 105 L80 140 L22 140 Z"
        fill="url(#outfitGrad)" stroke="#302238" stroke-width="3"/>
      <path d="M40 94 Q49 108 60 94" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="3"/>
      <path d="M41 111 L42 123 M59 111 L58 123" stroke="#ffffff" stroke-opacity=".7" stroke-width="2"/>
      <path d="M39 126 Q49 132 61 126" fill="none" stroke="#302238" stroke-opacity=".35" stroke-width="2"/>
    `,
    shirt: `
      <path d="M31 105 Q35 92 44 92 L55 92 Q66 92 72 105 L80 140 L22 140 Z"
        fill="url(#outfitGrad)" stroke="#302238" stroke-width="3"/>
      <path d="M39 94 L49 106 L59 94 L54 115 L44 115 Z"
        fill="#fff1dc" stroke="#302238" stroke-width="2"/>
      <path d="M49 107 L49 137" stroke="#ffffff" stroke-opacity=".65" stroke-width="2"/>
      <circle cx="49" cy="120" r="1.5" fill="#fff1dc"/>
      <circle cx="49" cy="130" r="1.5" fill="#fff1dc"/>
    `,
    sweater: `
      <path d="M31 105 Q34 92 43 92 L57 92 Q67 94 72 105 L80 140 L22 140 Z"
        fill="url(#outfitGrad)" stroke="#302238" stroke-width="3"/>
      <path d="M35 97 Q49 110 65 97" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="4"/>
      <path d="M26 124 L72 124" stroke="#ffffff" stroke-opacity=".2" stroke-width="3"/>
      <path d="M28 133 L70 133" stroke="#302238" stroke-opacity=".18" stroke-width="2"/>
    `
  };

  const hats = {
    cap: `
      <path d="M23 38 Q25 13 49 13 Q73 13 76 38 Z"
        fill="#d9a45b" stroke="#302238" stroke-width="3"/>
      <path d="M47 35 Q69 30 83 43 Q65 49 47 42 Z"
        fill="#b77a40" stroke="#302238" stroke-width="2"/>
      <path d="M34 22 Q47 14 59 22" fill="none" stroke="#ffe0a0" stroke-width="3"/>
    `,
    crown: `
      <path d="M27 35 L24 12 L39 25 L49 8 L60 25 L75 12 L72 38 Z"
        fill="#f2c64d" stroke="#302238" stroke-width="3"/>
      <path d="M29 34 L70 34 L70 41 L29 41 Z" fill="#e8a92f" stroke="#302238" stroke-width="2"/>
      <circle cx="49" cy="29" r="4" fill="#e879a6"/>
      <circle cx="36" cy="31" r="2.5" fill="#8bd6ed"/>
      <circle cx="62" cy="31" r="2.5" fill="#8bd6ed"/>
    `
  };

  const glasses = {
    round: `
      <g fill="none" stroke="#302238" stroke-width="3">
        <circle cx="36" cy="68" r="10"/>
        <circle cx="60" cy="68" r="10"/>
        <path d="M46 67 L50 67"/>
      </g>
      <path d="M29 62 L33 60 M53 62 L57 60" stroke="white" stroke-width="2" opacity=".8"/>
    `,
    black: `
      <path d="M25 62 Q36 58 46 64 L44 73 Q35 79 27 72 Z
               M51 64 Q62 58 72 62 L70 72 Q62 79 53 73 Z"
        fill="#292334" stroke="#17131e" stroke-width="2"/>
      <path d="M46 66 L51 66" stroke="#292334" stroke-width="3"/>
      <path d="M29 64 L36 63 M55 64 L62 63" stroke="#ffffff" stroke-opacity=".4" stroke-width="2"/>
    `
  };

  return `
    <svg class="pixel-character ${className}"
      viewBox="0 0 100 150"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="GANGMINI 캐릭터">

      <defs>
        <linearGradient id="hairGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity=".22"/>
          <stop offset="45%" stop-color="${hair}"/>
          <stop offset="100%" stop-color="#211a2c"/>
        </linearGradient>
        <linearGradient id="outfitGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity=".3"/>
          <stop offset="35%" stop-color="${outfit}"/>
          <stop offset="100%" stop-color="#211a2c" stop-opacity=".35"/>
        </linearGradient>
        <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffe2c7"/>
          <stop offset="100%" stop-color="#e7a98e"/>
        </linearGradient>
      </defs>

      <!-- 그림자 -->
      <ellipse cx="50" cy="145" rx="24" ry="4" fill="#17121f" opacity=".22"/>

      <!-- 머리 뒤쪽 -->
      <path d="M20 49 Q14 15 49 13 Q84 12 82 50 L78 102 L22 102 Z"
        fill="url(#hairGrad)" stroke="#302238" stroke-width="3"/>

      <!-- 다리와 신발 -->
      <path d="M36 128 L35 140 L46 140 L47 128 Z" fill="#f0c5a5"/>
      <path d="M54 128 L53 140 L65 140 L64 128 Z" fill="#e6b18f"/>
      <path d="M30 137 Q40 132 48 139 L47 145 L29 145 Q25 142 30 137 Z"
        fill="#51435f" stroke="#302238" stroke-width="2"/>
      <path d="M51 139 Q60 132 69 138 L72 144 L52 145 Z"
        fill="#51435f" stroke="#302238" stroke-width="2"/>
      <path d="M32 140 L44 140 M55 140 L67 140" stroke="#ffffff" stroke-opacity=".5" stroke-width="2"/>

      <!-- 팔 -->
      <path d="M30 102 Q21 105 20 121 L27 129 L35 116 Z"
        fill="url(#skinGrad)" stroke="#302238" stroke-width="3"/>
      <path d="M70 102 Q79 105 80 121 L73 129 L65 116 Z"
        fill="url(#skinGrad)" stroke="#302238" stroke-width="3"/>

      <!-- 몸통 -->
      ${clothes[customAvatar.outfit] || clothes.hoodie}

      <!-- 목 -->
      <path d="M42 87 L42 101 Q50 108 58 101 L58 87 Z"
        fill="#eab89b"/>

      <!-- 얼굴 -->
      <path d="M25 43 Q25 26 49 26 Q75 26 75 48 L73 77 Q70 95 50 96 Q29 95 26 77 Z"
        fill="url(#skinGrad)" stroke="#302238" stroke-width="3"/>

      <!-- 귀 -->
      <ellipse cx="24" cy="65" rx="6" ry="9" fill="#edb89a" stroke="#302238" stroke-width="2"/>
      <ellipse cx="76" cy="65" rx="6" ry="9" fill="#edb89a" stroke="#302238" stroke-width="2"/>

      <!-- 얼굴 명암 -->
      <path d="M30 77 Q36 89 49 90 Q64 90 70 77"
        fill="none" stroke="#d58e83" stroke-opacity=".3" stroke-width="3"/>

      <!-- 헤어 -->
      ${hairShapes[customAvatar.hair] || hairShapes.short}

      <!-- 앞머리 디테일 -->
      <path d="M34 37 Q39 26 49 28" fill="none"
        stroke="#ffffff" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/>
      <path d="M60 29 Q69 32 71 42" fill="none"
        stroke="#ffffff" stroke-opacity=".16" stroke-width="2" stroke-linecap="round"/>

      <!-- 표정 -->
      ${expressions[customAvatar.face] || expressions.smile}

      <!-- 코 -->
      <ellipse cx="49" cy="76" rx="2" ry="1.5" fill="#cf907f" opacity=".65"/>

      <!-- 안경 -->
      ${glasses[customAvatar.glasses] || ""}

      <!-- 모자 -->
      ${hats[customAvatar.hat] || ""}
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
