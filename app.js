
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
  const a = { ...avatarDefaults, ...(customAvatar || {}) };

  const validColor = (value, fallback) =>
    /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : fallback;

  const hair = validColor(a.hairColor, "#49305f");
  const outfit = validColor(a.outfitColor, "#9b7cff");
  const outline = "#302333";
  const skin = "#f4c9a8";
  const skinShadow = "#dfa98e";

  const hairBack = {
    short: `
      <path d="
        M31 52 L27 39 L31 26 L42 17 L56 13
        L74 14 L89 22 L98 36 L99 52
        L94 68 L87 72 L82 53 L76 43
        L62 39 L48 42 L39 53 L36 70
        L29 70 L25 60 Z"
        fill="${hair}" stroke="${outline}" stroke-width="3"/>
      <path d="M34 35 L44 23 L58 19 L74 20"
        fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width="3"/>
    `,
    long: `
      <path d="
        M29 54 L26 38 L32 25 L44 16 L60 13
        L77 16 L91 25 L99 40 L100 61
        L98 103 L91 111 L82 106 L81 76
        L75 57 L43 57 L39 78 L38 106
        L29 112 L20 105 L23 75 Z"
        fill="${hair}" stroke="${outline}" stroke-width="3"/>
      <path d="M31 43 L43 25 L60 19 L77 22 L90 33"
        fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width="3"/>
      <path d="M27 75 L28 99 M94 69 L94 99"
        stroke="#ffffff" stroke-opacity=".12" stroke-width="3"/>
    `,
    curly: `
      <path d="
        M29 55 L26 40 L33 26 L45 17 L60 13
        L77 16 L91 26 L100 42 L99 60
        L94 74 L86 76 L82 53 L74 42
        L60 37 L46 42 L37 54 L35 73
        L27 76 L23 63 Z"
        fill="${hair}" stroke="${outline}" stroke-width="3"/>
      <rect x="30" y="23" width="15" height="13" fill="${hair}" stroke="${outline}" stroke-width="2"/>
      <rect x="43" y="15" width="16" height="13" fill="${hair}" stroke="${outline}" stroke-width="2"/>
      <rect x="60" y="14" width="16" height="13" fill="${hair}" stroke="${outline}" stroke-width="2"/>
      <rect x="77" y="22" width="15" height="13" fill="${hair}" stroke="${outline}" stroke-width="2"/>
      <rect x="46" y="18" width="6" height="3" fill="#ffffff" opacity=".2"/>
      <rect x="67" y="17" width="6" height="3" fill="#ffffff" opacity=".2"/>
    `
  };

  const hairFront = {
    short: `
      <path d="
        M29 47 L30 33 L41 23 L53 20
        L63 25 L72 20 L85 25 L96 38
        L97 51 L88 47 L82 39 L74 47
        L66 40 L57 49 L48 42 L39 52
        L32 56 Z"
        fill="${hair}" stroke="${outline}" stroke-width="3"/>
      <path d="M39 30 L51 25 L59 27"
        stroke="#ffffff" stroke-opacity=".22" stroke-width="2" fill="none"/>
    `,
    long: `
      <path d="
        M28 49 L29 34 L40 23 L53 20
        L64 24 L76 21 L89 29 L97 42
        L98 55 L89 50 L82 45 L77 57
        L69 62 L67 43 L58 51 L50 61
        L46 44 L37 56 L31 61 Z"
        fill="${hair}" stroke="${outline}" stroke-width="3"/>
      <path d="M39 30 L53 25 L62 27"
        stroke="#ffffff" stroke-opacity=".2" stroke-width="2" fill="none"/>
    `,
    curly: `
      <path d="
        M28 48 L30 34 L41 24 L54 21
        L64 25 L77 22 L89 31 L97 45
        L94 56 L85 51 L79 59 L70 51
        L63 59 L54 51 L46 59 L38 50
        L31 57 Z"
        fill="${hair}" stroke="${outline}" stroke-width="3"/>
      <rect x="40" y="26" width="8" height="4" fill="#ffffff" opacity=".2"/>
      <rect x="68" y="25" width="8" height="4" fill="#ffffff" opacity=".2"/>
    `
  };

  const bottoms = `
    <path d="M43 119 H62 V145 H42 V137 H39 V127 H43 Z"
      fill="#394052" stroke="${outline}" stroke-width="3"/>
    <path d="M66 119 H85 V127 H89 V137 H86 V145 H66 Z"
      fill="#394052" stroke="${outline}" stroke-width="3"/>
    <path d="M61 124 H67 V143 H61 Z" fill="#252b3a"/>
  `;

  const shoes = `
    <path d="M40 140 H60 V149 H65 V155 H35 V149 H40 Z"
      fill="#eee8e5" stroke="${outline}" stroke-width="3"/>
    <path d="M68 140 H86 V149 H92 V155 H64 V149 H68 Z"
      fill="#eee8e5" stroke="${outline}" stroke-width="3"/>
    <path d="M37 151 H63 M66 151 H90"
      stroke="#b7a9a9" stroke-width="2"/>
  `;

  const clothes = {
    hoodie: `
      <path d="
        M45 88 L52 82 H76 L83 88
        L94 95 L101 119 L92 126
        H36 L27 119 L34 95 Z"
        fill="${outfit}" stroke="${outline}" stroke-width="3"/>
      <path d="M51 83 L64 95 L77 83 L74 102 H54 Z"
        fill="#ffffff" opacity=".2"/>
      <path d="M55 91 V103 M73 91 V103"
        stroke="#fff0e5" stroke-width="2"/>
      <path d="M47 105 H81 V117 H47 Z"
        fill="#000000" opacity=".1" stroke="${outline}" stroke-width="2"/>
      <path d="M28 113 H39 V122 H28 Z M89 113 H100 V122 H89 Z"
        fill="${outfit}" stroke="${outline}" stroke-width="2"/>
      <path d="M42 122 H86" stroke="#ffffff" stroke-opacity=".3" stroke-width="2"/>
    `,
    shirt: `
      <path d="
        M48 85 H80 L91 94 L98 121
        H30 L37 94 Z"
        fill="${outfit}" stroke="${outline}" stroke-width="3"/>
      <path d="M49 84 L64 99 L79 84 L75 105 H53 Z"
        fill="#f5eadb" stroke="${outline}" stroke-width="2"/>
      <path d="M64 98 V121" stroke="#f5eadb" stroke-width="3"/>
      <rect x="62" y="105" width="4" height="3" fill="#d4b58b"/>
      <rect x="62" y="114" width="4" height="3" fill="#d4b58b"/>
      <path d="M37 95 L30 115 L40 119 L47 100 M91 95 L98 115 L88 119 L81 100"
        fill="${outfit}" stroke="${outline}" stroke-width="2"/>
      <path d="M77 103 H87 V112 H77 Z"
        fill="#ffffff" opacity=".12" stroke="${outline}" stroke-width="1"/>
    `,
    sweater: `
      <path d="
        M43 88 L52 82 H76 L85 88
        L95 97 L101 120 L92 126
        H36 L27 120 L33 97 Z"
        fill="${outfit}" stroke="${outline}" stroke-width="3"/>
      <path d="M52 84 Q64 98 77 84"
        fill="none" stroke="#ffffff" stroke-width="5"/>
      <path d="M52 84 Q64 98 77 84"
        fill="none" stroke="${outline}" stroke-width="2"/>
      <path d="M45 101 V116 M52 100 V117 M76 100 V117 M83 101 V116"
        stroke="#ffffff" stroke-opacity=".25" stroke-width="2"/>
      <path d="M28 113 H39 V122 H28 Z M89 113 H100 V122 H89 Z"
        fill="${outfit}" stroke="${outline}" stroke-width="2"/>
      <path d="M37 121 H91" stroke="#ffffff" stroke-opacity=".3" stroke-width="3"/>
    `
  };

  const face = `
    <path d="
      M39 34 H48 V29 H80 V34 H89
      V42 H95 V57 H98 V72 H94 V82
      H87 V90 H77 V95 H51 V92
      H41 V85 H34 V77 H30 V58
      H33 V44 H39 Z"
      fill="${skin}" stroke="${outline}" stroke-width="3"/>

    <path d="M34 57 H29 V73 H35 Z M93 57 H98 V73 H92 Z"
      fill="${skinShadow}" stroke="${outline}" stroke-width="2"/>

    <path d="M40 38 H54 V41 H40 Z"
      fill="#ffffff" opacity=".2"/>
  `;

  const expressions = {
    smile: `
      <path d="M40 55 H57 V72 H40 Z M71 55 H88 V72 H71 Z"
        fill="#ffffff"/>
      <path d="M44 56 H54 V71 H44 Z M75 56 H85 V71 H75 Z"
        fill="#38253d"/>
      <path d="M46 57 H51 V63 H46 Z M77 57 H82 V63 H77 Z"
        fill="#ffffff"/>
      <path d="M53 78 H75 V82 H70 V86 H58 V82 H53 Z"
        fill="#a94f65"/>
      <path d="M59 78 H69 V81 H59 Z" fill="#fff1e8"/>
      <path d="M34 75 H45 V79 H34 Z M83 75 H94 V79 H83 Z"
        fill="#ef929f" opacity=".65"/>
    `,
    cute: `
      <path d="M39 54 H57 V73 H39 Z M71 54 H89 V73 H71 Z"
        fill="#35233b"/>
      <path d="M42 56 H49 V63 H42 Z M74 56 H81 V63 H74 Z"
        fill="#ffffff"/>
      <path d="M54 79 H74 V83 H69 V86 H59 V83 H54 Z"
        fill="#ae526b"/>
      <path d="M59 79 H69 V82 H59 Z" fill="#fff1e8"/>
      <path d="M32 74 H46 V80 H32 Z M82 74 H96 V80 H82 Z"
        fill="#f18da4" opacity=".7"/>
    `,
    calm: `
      <path d="M41 60 H57 V65 H41 Z M71 60 H87 V65 H71 Z"
        fill="#38253d"/>
      <path d="M44 57 H56 V60 H44 Z M72 57 H84 V60 H72 Z"
        fill="#38253d"/>
      <path d="M58 81 H70 V84 H58 Z" fill="#a94f65"/>
      <path d="M34 75 H44 V78 H34 Z M84 75 H94 V78 H84 Z"
        fill="#ef929f" opacity=".45"/>
    `
  };

  const hats = {
    cap: `
      <path d="M31 37 V27 H42 V20 H57 V17 H76 V21 H89 V29 H96 V39 H75 V35 H48 V39 Z"
        fill="#d9a45b" stroke="${outline}" stroke-width="3"/>
      <path d="M73 35 H100 V42 H76 Z"
        fill="#b77a40" stroke="${outline}" stroke-width="2"/>
      <path d="M49 23 H70 V26 H49 Z" fill="#ffe1a4"/>
    `,
    crown: `
      <path d="M31 38 L28 18 L44 28 L64 12 L83 28 L98 18 L95 40 Z"
        fill="#f2c64d" stroke="${outline}" stroke-width="3"/>
      <path d="M34 36 H92 V44 H34 Z"
        fill="#e5a52f" stroke="${outline}" stroke-width="2"/>
      <rect x="59" y="24" width="10" height="10" fill="#e879a6"/>
      <rect x="41" y="32" width="6" height="5" fill="#8bd6ed"/>
      <rect x="81" y="32" width="6" height="5" fill="#8bd6ed"/>
    `
  };

  const glasses = {
    round: `
      <g fill="none" stroke="#302238" stroke-width="3">
        <rect x="37" y="54" width="21" height="21" rx="6"/>
        <rect x="70" y="54" width="21" height="21" rx="6"/>
        <path d="M58 62 H70 M37 60 H32 M91 60 H96"/>
      </g>
      <rect x="41" y="57" width="6" height="3" fill="#ffffff" opacity=".7"/>
      <rect x="74" y="57" width="6" height="3" fill="#ffffff" opacity=".7"/>
    `,
    black: `
      <path d="M35 54 H59 V73 H39 L35 68 Z M69 54 H93 V68 L89 73 H69 Z"
        fill="#292334" stroke="#17131e" stroke-width="3"/>
      <rect x="59" y="60" width="10" height="4" fill="#292334"/>
      <rect x="39" y="57" width="8" height="3" fill="#ffffff" opacity=".35"/>
      <rect x="73" y="57" width="8" height="3" fill="#ffffff" opacity=".35"/>
    `
  };

  return `
    <svg class="pixel-character ${escapeHTML(className)}"
      viewBox="0 0 128 160"
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges"
      role="img"
      aria-label="GANGMINI 캐릭터">

      <ellipse cx="64" cy="155" rx="31" ry="3"
        fill="#17121f" opacity=".2"/>

      ${hairBack[a.hair] || hairBack.short}

      ${bottoms}
      ${shoes}

      ${clothes[a.outfit] || clothes.hoodie}

      <!-- 얼굴과 귀 -->
      ${face}

      <!-- 목이 보이지 않도록 머리와 상체를 자연스럽게 연결 -->

      ${expressions[a.face] || expressions.smile}

      ${hairFront[a.hair] || hairFront.short}

      ${glasses[a.glasses] || ""}
      ${hats[a.hat] || ""}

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
