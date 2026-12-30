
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
  const hair = /^#[0-9a-fA-F]{6}$/.test(customAvatar.hairColor || "")
    ? customAvatar.hairColor : "#49305f";

  const outfit = /^#[0-9a-fA-F]{6}$/.test(customAvatar.outfitColor || "")
    ? customAvatar.outfitColor : "#9b7cff";

  const skin = "#ffdfc5";
  const outline = "#35263d";

  // 머리 뒤쪽
  
const hairBack = {
  short: `
    <!-- 짧은 단발: 귀 아래로 길어지지 않는 형태 -->
    <path d="M28 56 L25 43 L29 29 L39 20 L54 16 L73 17 L87 24 L96 37 L99 53 L95 68 L91 76 L84 70 L83 48 L75 37 L60 33 L44 36 L34 47 L34 70 L28 76 L24 67 Z"
      fill="${hair}" stroke="${outline}" stroke-width="3"/>
    <path d="M32 37 L41 26 L56 21 L71 23"
      fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="3"/>
  `,

  long: `
    <!-- 긴 머리: 어깨 아래까지 내려오는 양쪽 머리카락 -->
    <path d="M25 57 L23 39 L29 27 L40 19 L55 15 L74 17 L89 25 L98 39 L101 57 L99 88 L102 105 L94 112 L84 106 L82 79 L76 58 L43 58 L39 82 L38 107 L28 113 L20 105 L23 83 Z"
      fill="${hair}" stroke="${outline}" stroke-width="3"/>
    <path d="M29 42 L40 27 L55 21 L72 23 L86 32"
      fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width="3"/>
    <path d="M27 68 L27 99 M94 67 L95 98"
      fill="none" stroke="#ffffff" stroke-opacity=".12" stroke-width="3"/>
  `,

  curly: `
    <!-- 곱슬머리: 둥근 컬이 겹쳐지는 독립적인 실루엣 -->
    <path d="M25 55 L23 40 L30 28 L42 20 L57 16 L75 19 L89 27 L98 41 L101 57 L96 76 L88 82 L82 68 L80 51 L70 39 L56 35 L42 40 L34 52 L33 72 L26 81 L21 69 Z"
      fill="${hair}" stroke="${outline}" stroke-width="3"/>
    <circle cx="34" cy="29" r="8" fill="${hair}" stroke="${outline}" stroke-width="2"/>
    <circle cx="49" cy="21" r="9" fill="${hair}" stroke="${outline}" stroke-width="2"/>
    <circle cx="67" cy="21" r="9" fill="${hair}" stroke="${outline}" stroke-width="2"/>
    <circle cx="84" cy="30" r="8" fill="${hair}" stroke="${outline}" stroke-width="2"/>
    <rect x="43" y="18" width="8" height="3" fill="#ffffff" opacity=".2"/>
    <rect x="65" y="17" width="7" height="3" fill="#ffffff" opacity=".16"/>
  `
};


  // 몸체와 다리: 목을 그리지 않고 머리가 어깨를 덮도록 구성
  const body = `
    <path d="M39 91 H89 V101 H96 V119 H89 V126 H39 V119 H32 V101 H39 Z"
      fill="${skin}" stroke="${outline}" stroke-width="3"/>

    <path d="M42 112 H58 V125 H42 Z" fill="${skin}"/>
    <path d="M70 112 H85 V125 H70 Z" fill="${skin}"/>

    <path d="M34 119 H59 V126 H34 Z" fill="#51445d" stroke="${outline}" stroke-width="2"/>
    <path d="M68 119 H94 V126 H68 Z" fill="#51445d" stroke="${outline}" stroke-width="2"/>

    <rect x="39" y="120" width="16" height="2" fill="#bcb0c9"/>
    <rect x="73" y="120" width="16" height="2" fill="#bcb0c9"/>
  `;

  // 팔
  const arms = `
    <path d="M36 86 H25 V94 H21 V108 H27 V112 H39 V102 H43 Z"
      fill="${skin}" stroke="${outline}" stroke-width="3"/>
    <path d="M88 86 H99 V94 H103 V108 H97 V112 H85 V102 H81 Z"
      fill="${skin}" stroke="${outline}" stroke-width="3"/>
    <rect x="25" y="103" width="9" height="6" fill="#ffe9d7"/>
    <rect x="95" y="103" width="8" height="6" fill="#ffe9d7"/>
  `;

  // 의상
 
const clothes = {
  hoodie: `
    <!-- 넉넉한 후드티 -->
    <path d="M43 84 L51 79 H77 L85 84 L96 91 L103 119 L94 124 H34 L25 119 L32 91 Z"
      fill="${outfit}" stroke="${outline}" stroke-width="3"/>
    <!-- 후드 -->
    <path d="M49 82 Q64 94 79 82 L74 97 H54 Z"
      fill="#ffffff" opacity=".2"/>
    <path d="M53 84 L64 94 L75 84"
      fill="none" stroke="${outline}" stroke-width="2"/>
    <!-- 큰 앞주머니 -->
    <path d="M46 103 H82 V115 H46 Z"
      fill="#ffffff" opacity=".15" stroke="${outline}" stroke-width="2"/>
    <!-- 끈 -->
    <path d="M57 91 V100 M72 91 V100"
      stroke="#fff4ec" stroke-width="2"/>
    <!-- 소매 시보리 -->
    <rect x="26" y="112" width="11" height="8" fill="${outfit}" stroke="${outline}" stroke-width="2"/>
    <rect x="91" y="112" width="11" height="8" fill="${outfit}" stroke="${outline}" stroke-width="2"/>
    <path d="M43 118 H85" stroke="#ffffff" stroke-opacity=".2" stroke-width="2"/>
  `,

  shirt: `
    <!-- 셔츠: 허리까지 단정한 직선형 실루엣 -->
    <path d="M47 82 H81 L92 91 L99 119 H29 L36 91 Z"
      fill="${outfit}" stroke="${outline}" stroke-width="3"/>
    <!-- 칼라 -->
    <path d="M48 81 L64 96 L80 81 L75 105 H53 Z"
      fill="#fff0dc" stroke="${outline}" stroke-width="2"/>
    <!-- 단추 줄 -->
    <path d="M64 96 V118" stroke="#fff0dc" stroke-width="3"/>
    <rect x="62" y="103" width="4" height="3" fill="#d4b58b"/>
    <rect x="62" y="111" width="4" height="3" fill="#d4b58b"/>
    <!-- 가슴 주머니 -->
    <path d="M76 100 H87 V110 H76 Z"
      fill="#ffffff" opacity=".12" stroke="${outline}" stroke-width="1.5"/>
    <!-- 소매 -->
    <path d="M36 91 L29 111 L39 115 L47 97"
      fill="${outfit}" stroke="${outline}" stroke-width="2"/>
    <path d="M92 91 L99 111 L89 115 L81 97"
      fill="${outfit}" stroke="${outline}" stroke-width="2"/>
  `,

  sweater: `
    <!-- 니트: 둥근 목선과 도톰한 몸통 -->
    <path d="M42 84 Q48 79 56 82 H72 Q81 79 87 84 L96 94 L103 119 L94 124 H34 L25 119 L32 94 Z"
      fill="${outfit}" stroke="${outline}" stroke-width="3"/>
    <!-- 둥근 목 -->
    <path d="M52 81 Q64 94 77 81"
      fill="none" stroke="#ffffff" stroke-opacity=".65" stroke-width="5"/>
    <path d="M52 84 Q64 97 77 84"
      fill="none" stroke="${outline}" stroke-width="2"/>
    <!-- 니트 짜임 -->
    <path d="M43 99 V112 M49 98 V114 M79 98 V114 M85 99 V112"
      stroke="#ffffff" stroke-opacity=".22" stroke-width="2"/>
    <path d="M54 102 L58 106 L62 102 L66 106 L70 102 L74 106"
      fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="2"/>
    <!-- 소매 시보리와 밑단 -->
    <rect x="27" y="112" width="11" height="8" fill="${outfit}" stroke="${outline}" stroke-width="2"/>
    <rect x="90" y="112" width="11" height="8" fill="${outfit}" stroke="${outline}" stroke-width="2"/>
    <path d="M34 119 H94" stroke="#ffffff" stroke-opacity=".25" stroke-width="3"/>
  `
};

  // 둥글고 통통한 얼굴
  const faceShape = `
    <path d="M35 34 H43 V29 H84 V34 H92 V42 H97 V54 H100 V72 H96 V81 H89 V88 H78 V92 H48 V88 H37 V81 H30 V72 H27 V54 H30 V42 H35 Z"
      fill="${skin}" stroke="${outline}" stroke-width="3"/>

    <!-- 귀 -->
    <rect x="23" y="57" width="8" height="15" fill="${skin}" stroke="${outline}" stroke-width="2"/>
    <rect x="97" y="57" width="8" height="15" fill="${skin}" stroke="${outline}" stroke-width="2"/>

    <!-- 피부는 깨끗하게, 턱 음영 없음 -->
    <rect x="35" y="39" width="7" height="5" fill="#ffffff" opacity=".18"/>
    <rect x="42" y="34" width="15" height="3" fill="#ffffff" opacity=".15"/>
  `;

  // 표정
  const expressions = {
    smile: `
      <!-- 큰 눈 -->
      <rect x="40" y="54" width="15" height="19" fill="#ffffff"/>
      <rect x="73" y="54" width="15" height="19" fill="#ffffff"/>
      <rect x="43" y="55" width="10" height="16" fill="#302238"/>
      <rect x="76" y="55" width="10" height="16" fill="#302238"/>
      <rect x="44" y="55" width="5" height="6" fill="#ffffff"/>
      <rect x="77" y="55" width="5" height="6" fill="#ffffff"/>
      <rect x="49" y="66" width="4" height="4" fill="#a78ad1"/>
      <rect x="82" y="66" width="4" height="4" fill="#a78ad1"/>

      <!-- 작은 웃는 입 -->
      <path d="M55 78 H73 V82 H69 V85 H60 V82 H55 Z" fill="#b85f72"/>
      <rect x="60" y="78" width="9" height="3" fill="#fff0e8"/>

      <!-- 볼터치 -->
      <rect x="32" y="73" width="12" height="5" fill="#f58d9d" opacity=".55"/>
      <rect x="84" y="73" width="12" height="5" fill="#f58d9d" opacity=".55"/>
    `,
    cute: `
      <rect x="39" y="53" width="17" height="21" fill="#302238"/>
      <rect x="72" y="53" width="17" height="21" fill="#302238"/>
      <rect x="42" y="54" width="7" height="7" fill="#ffffff"/>
      <rect x="75" y="54" width="7" height="7" fill="#ffffff"/>
      <rect x="50" y="66" width="4" height="4" fill="#b99de8"/>
      <rect x="83" y="66" width="4" height="4" fill="#b99de8"/>
      <path d="M56 79 H72 V83 H68 V86 H60 V83 H56 Z" fill="#b85f72"/>
      <rect x="61" y="79" width="7" height="3" fill="#fff0e8"/>
      <rect x="30" y="73" width="15" height="6" fill="#f17e99" opacity=".65"/>
      <rect x="83" y="73" width="15" height="6" fill="#f17e99" opacity=".65"/>
    `,
    calm: `
      <rect x="40" y="60" width="15" height="5" fill="#302238"/>
      <rect x="74" y="60" width="15" height="5" fill="#302238"/>
      <rect x="43" y="58" width="9" height="3" fill="#302238"/>
      <rect x="77" y="58" width="9" height="3" fill="#302238"/>
      <rect x="59" y="81" width="12" height="3" fill="#b85f72"/>
      <rect x="32" y="74" width="11" height="4" fill="#f58d9d" opacity=".45"/>
      <rect x="85" y="74" width="11" height="4" fill="#f58d9d" opacity=".45"/>
    `
  };

  // 앞머리와 헤어스타일
 
const hairFront = {
  short: `
    <!-- 단정한 짧은 앞머리 -->
    <path d="M28 48 L29 34 L39 25 L51 23 L60 27 L68 24 L82 29 L94 41 L96 52 L87 48 L80 40 L72 46 L64 40 L54 48 L46 42 L37 51 Z"
      fill="${hair}" stroke="${outline}" stroke-width="3"/>
    <path d="M39 31 L51 27 L59 29"
      fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width="2"/>
  `,

  long: `
    <!-- 긴 머리: 양쪽으로 자연스럽게 갈라지는 앞머리 -->
    <path d="M27 51 L28 35 L38 25 L50 22 L62 25 L74 23 L87 30 L96 42 L98 55 L90 51 L83 44 L78 54 L71 60 L68 44 L59 50 L52 60 L47 44 L38 54 L33 62 Z"
      fill="${hair}" stroke="${outline}" stroke-width="3"/>
    <path d="M38 32 L49 27 L59 29"
      fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width="2"/>
  `,

  curly: `
    <!-- 곱슬 앞머리: 작은 컬이 이마 위에 모이는 형태 -->
    <path d="M27 49 L29 34 L39 26 L52 23 L64 26 L77 24 L90 33 L97 47 L94 54 L85 49 L79 57 L71 49 L64 56 L56 49 L48 57 L40 48 L33 55 Z"
      fill="${hair}" stroke="${outline}" stroke-width="3"/>
    <rect x="40" y="29" width="8" height="3" fill="#ffffff" opacity=".18"/>
    <rect x="68" y="28" width="8" height="3" fill="#ffffff" opacity=".18"/>
  `
};


  // 모자
  const hats = {
    cap: `
      <path d="M29 37 V28 H37 V21 H50 V17 H76 V21 H89 V28 H96 V39 H78 V35 H47 V39 Z"
        fill="#d9a45b" stroke="${outline}" stroke-width="3"/>
      <path d="M72 36 H99 V42 H76 Z" fill="#b77a40" stroke="${outline}" stroke-width="2"/>
      <rect x="48" y="22" width="22" height="3" fill="#ffe0a0"/>
    `,
    crown: `
      <path d="M30 37 L27 19 L43 28 L63 12 L82 28 L98 19 L94 40 Z"
        fill="#f2c64d" stroke="${outline}" stroke-width="3"/>
      <rect x="33" y="36" width="59" height="7" fill="#e8a92f" stroke="${outline}" stroke-width="2"/>
      <rect x="58" y="25" width="10" height="9" fill="#e879a6"/>
      <rect x="40" y="32" width="6" height="5" fill="#8bd6ed"/>
      <rect x="79" y="32" width="6" height="5" fill="#8bd6ed"/>
    `
  };

  // 안경
  const glasses = {
    round: `
      <g fill="none" stroke="#302238" stroke-width="3">
        <rect x="37" y="53" width="21" height="23" rx="8"/>
        <rect x="70" y="53" width="21" height="23" rx="8"/>
        <path d="M58 62 H70"/>
      </g>
      <rect x="41" y="56" width="6" height="3" fill="#ffffff" opacity=".7"/>
      <rect x="74" y="56" width="6" height="3" fill="#ffffff" opacity=".7"/>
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
    <svg class="pixel-character ${className}"
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges"
      role="img"
      aria-label="GANGMINI 캐릭터">

      <!-- 발밑 그림자 -->
      <ellipse cx="64" cy="126" rx="33" ry="3" fill="#17121f" opacity=".2"/>

      <!-- 뒷머리 -->
      ${hairBack[customAvatar.hair] || hairBack.short}

      <!-- 몸과 팔 -->
      ${body}
      ${arms}

      <!-- 의상 -->
      ${clothes[customAvatar.outfit] || clothes.hoodie}

      <!-- 얼굴과 귀 -->
      ${faceShape}

      <!-- 앞머리 -->
      ${hairFront[customAvatar.hair] || hairFront.short}

      <!-- 표정 -->
      ${expressions[customAvatar.face] || expressions.smile}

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
