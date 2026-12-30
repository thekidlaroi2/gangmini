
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

  const skin = "#ffe0c5";
  const skinShadow = "#e9b69d";
  const outline = "#35283e";
  const shoe = "#393047";

  const hairStyles = {
    short: `
      <rect x="23" y="19" width="50" height="28" fill="${hair}"/>
      <rect x="18" y="27" width="9" height="30" fill="${hair}"/>
      <rect x="69" y="27" width="9" height="30" fill="${hair}"/>
      <rect x="27" y="12" width="16" height="13" fill="${hair}"/>
      <rect x="43" y="8" width="17" height="15" fill="${hair}"/>
      <rect x="59" y="15" width="12" height="12" fill="${hair}"/>
      <rect x="25" y="25" width="13" height="17" fill="${hair}"/>
      <rect x="39" y="30" width="11" height="17" fill="${hair}"/>
      <rect x="52" y="25" width="12" height="18" fill="${hair}"/>
      <rect x="31" y="17" width="8" height="4" fill="#ffffff30"/>
      <rect x="45" y="13" width="9" height="4" fill="#ffffff35"/>
      <rect x="20" y="45" width="7" height="10" fill="${hair}"/>
      <rect x="69" y="44" width="7" height="11" fill="${hair}"/>
    `,
    long: `
      <rect x="22" y="18" width="52" height="29" fill="${hair}"/>
      <rect x="17" y="28" width="11" height="68" fill="${hair}"/>
      <rect x="68" y="28" width="11" height="68" fill="${hair}"/>
      <rect x="22" y="84" width="9" height="12" fill="${hair}"/>
      <rect x="66" y="84" width="9" height="12" fill="${hair}"/>
      <rect x="28" y="11" width="17" height="15" fill="${hair}"/>
      <rect x="45" y="8" width="17" height="17" fill="${hair}"/>
      <rect x="60" y="16" width="13" height="13" fill="${hair}"/>
      <rect x="25" y="26" width="14" height="19" fill="${hair}"/>
      <rect x="40" y="30" width="12" height="17" fill="${hair}"/>
      <rect x="54" y="25" width="12" height="20" fill="${hair}"/>
      <rect x="30" y="15" width="8" height="4" fill="#ffffff30"/>
      <rect x="47" y="12" width="9" height="4" fill="#ffffff35"/>
      <rect x="19" y="57" width="5" height="23" fill="#00000022"/>
      <rect x="72" y="58" width="5" height="22" fill="#00000022"/>
    `,
    curly: `
      <rect x="24" y="18" width="48" height="29" fill="${hair}"/>
      <rect x="17" y="30" width="12" height="26" fill="${hair}"/>
      <rect x="67" y="29" width="12" height="27" fill="${hair}"/>
      <rect x="25" y="10" width="13" height="14" fill="${hair}"/>
      <rect x="38" y="7" width="17" height="17" fill="${hair}"/>
      <rect x="55" y="12" width="15" height="14" fill="${hair}"/>
      <rect x="20" y="22" width="13" height="13" fill="${hair}"/>
      <rect x="63" y="22" width="13" height="14" fill="${hair}"/>
      <rect x="28" y="29" width="14" height="17" fill="${hair}"/>
      <rect x="44" y="25" width="12" height="21" fill="${hair}"/>
      <rect x="57" y="29" width="11" height="16" fill="${hair}"/>
      <rect x="30" y="14" width="7" height="4" fill="#ffffff30"/>
      <rect x="44" y="11" width="9" height="4" fill="#ffffff35"/>
    `
  };

  const expressions = {
    smile: `
      <!-- 눈썹 -->
      <rect x="29" y="43" width="12" height="3" fill="${hair}"/>
      <rect x="55" y="43" width="12" height="3" fill="${hair}"/>
      <!-- 큰 눈 -->
      <rect x="30" y="49" width="12" height="13" fill="#33243d"/>
      <rect x="54" y="49" width="12" height="13" fill="#33243d"/>
      <rect x="32" y="50" width="8" height="9" fill="#5b477d"/>
      <rect x="56" y="50" width="8" height="9" fill="#5b477d"/>
      <rect x="33" y="50" width="4" height="4" fill="#ffffff"/>
      <rect x="57" y="50" width="4" height="4" fill="#ffffff"/>
      <rect x="38" y="57" width="3" height="3" fill="#b8a4ff"/>
      <rect x="62" y="57" width="3" height="3" fill="#b8a4ff"/>
      <!-- 속눈썹 -->
      <rect x="28" y="48" width="3" height="4" fill="${outline}"/>
      <rect x="65" y="48" width="3" height="4" fill="${outline}"/>
      <!-- 입 -->
      <rect x="43" y="69" width="10" height="3" fill="#b95e77"/>
      <rect x="41" y="67" width="3" height="3" fill="#b95e77"/>
      <rect x="52" y="67" width="3" height="3" fill="#b95e77"/>
      <!-- 볼터치 -->
      <rect x="25" y="62" width="9" height="4" fill="#f3a1a7"/>
      <rect x="62" y="62" width="9" height="4" fill="#f3a1a7"/>
      <rect x="27" y="61" width="5" height="2" fill="#ffc4c4"/>
      <rect x="64" y="61" width="5" height="2" fill="#ffc4c4"/>
    `,
    cute: `
      <rect x="29" y="43" width="12" height="3" fill="${hair}"/>
      <rect x="55" y="43" width="12" height="3" fill="${hair}"/>
      <rect x="29" y="48" width="14" height="15" fill="#30213c"/>
      <rect x="53" y="48" width="14" height="15" fill="#30213c"/>
      <rect x="31" y="49" width="10" height="11" fill="#7054a2"/>
      <rect x="55" y="49" width="10" height="11" fill="#7054a2"/>
      <rect x="32" y="49" width="5" height="5" fill="#ffffff"/>
      <rect x="56" y="49" width="5" height="5" fill="#ffffff"/>
      <rect x="38" y="58" width="3" height="3" fill="#d9baff"/>
      <rect x="62" y="58" width="3" height="3" fill="#d9baff"/>
      <rect x="42" y="68" width="12" height="5" fill="#b95e77"/>
      <rect x="45" y="67" width="6" height="3" fill="#ffffff"/>
      <rect x="24" y="61" width="11" height="6" fill="#f29ba8"/>
      <rect x="61" y="61" width="11" height="6" fill="#f29ba8"/>
    `,
    calm: `
      <rect x="29" y="45" width="13" height="3" fill="${hair}"/>
      <rect x="54" y="45" width="13" height="3" fill="${hair}"/>
      <rect x="31" y="51" width="11" height="9" fill="#35243e"/>
      <rect x="54" y="51" width="11" height="9" fill="#35243e"/>
      <rect x="33" y="51" width="5" height="4" fill="#ffffff"/>
      <rect x="56" y="51" width="5" height="4" fill="#ffffff"/>
      <rect x="43" y="69" width="11" height="3" fill="#b95e77"/>
      <rect x="26" y="62" width="7" height="3" fill="#f3a1a7"/>
      <rect x="63" y="62" width="7" height="3" fill="#f3a1a7"/>
    `
  };

  const clothes = {
    hoodie: `
      <rect x="28" y="91" width="40" height="34" fill="${outfit}"/>
      <rect x="19" y="98" width="12" height="25" fill="${outfit}"/>
      <rect x="65" y="98" width="12" height="25" fill="${outfit}"/>
      <rect x="34" y="85" width="28" height="13" fill="${outfit}"/>
      <rect x="36" y="87" width="24" height="4" fill="#ffffff35"/>
      <rect x="35" y="98" width="26" height="3" fill="#ffffff25"/>
      <rect x="38" y="104" width="20" height="13" fill="#00000018"/>
      <rect x="44" y="94" width="3" height="13" fill="#e9dfff"/>
      <rect x="51" y="94" width="3" height="13" fill="#e9dfff"/>
      <rect x="31" y="119" width="34" height="5" fill="#00000028"/>
      <rect x="21" y="117" width="8" height="7" fill="#f4c7ac"/>
      <rect x="67" y="117" width="8" height="7" fill="#f4c7ac"/>
    `,
    shirt: `
      <rect x="28" y="91" width="40" height="34" fill="${outfit}"/>
      <rect x="19" y="98" width="12" height="25" fill="${outfit}"/>
      <rect x="65" y="98" width="12" height="25" fill="${outfit}"/>
      <rect x="35" y="85" width="26" height="10" fill="${outfit}"/>
      <rect x="43" y="91" width="10" height="34" fill="#ffffff55"/>
      <rect x="46" y="94" width="4" height="4" fill="#ffffff"/>
      <rect x="46" y="103" width="4" height="4" fill="#ffffff"/>
      <rect x="46" y="112" width="4" height="4" fill="#ffffff"/>
      <rect x="31" y="120" width="34" height="4" fill="#00000022"/>
      <rect x="21" y="117" width="8" height="7" fill="#f4c7ac"/>
      <rect x="67" y="117" width="8" height="7" fill="#f4c7ac"/>
    `,
    sweater: `
      <rect x="25" y="91" width="46" height="34" fill="${outfit}"/>
      <rect x="17" y="98" width="14" height="25" fill="${outfit}"/>
      <rect x="65" y="98" width="14" height="25" fill="${outfit}"/>
      <rect x="34" y="85" width="28" height="10" fill="${outfit}"/>
      <rect x="26" y="96" width="44" height="3" fill="#ffffff30"/>
      <rect x="26" y="104" width="44" height="2" fill="#ffffff20"/>
      <rect x="26" y="115" width="44" height="3" fill="#00000020"/>
      <rect x="29" y="120" width="38" height="5" fill="#00000028"/>
      <rect x="19" y="117" width="9" height="7" fill="#f4c7ac"/>
      <rect x="68" y="117" width="9" height="7" fill="#f4c7ac"/>
    `
  };

  const hats = {
    cap: `
      <rect x="22" y="13" width="52" height="9" fill="#e8b66b"/>
      <rect x="18" y="20" width="60" height="7" fill="#d99b4f"/>
      <rect x="49" y="24" width="29" height="4" fill="#b8793d"/>
      <rect x="29" y="14" width="20" height="4" fill="#ffe0a1"/>
      <rect x="39" y="11" width="10" height="3" fill="#fff0c8"/>
    `,
    crown: `
      <rect x="26" y="9" width="44" height="11" fill="#f5cb56"/>
      <rect x="26" y="2" width="8" height="10" fill="#f5cb56"/>
      <rect x="44" y="0" width="8" height="12" fill="#ffe58a"/>
      <rect x="62" y="2" width="8" height="10" fill="#f5cb56"/>
      <rect x="30" y="12" width="36" height="4" fill="#fff1a6"/>
      <rect x="39" y="11" width="5" height="5" fill="#ff8b9f"/>
      <rect x="53" y="11" width="5" height="5" fill="#8edbff"/>
    `
  };

  const glasses = {
    round: `
      <rect x="24" y="48" width="19" height="16" fill="none" stroke="${outline}" stroke-width="3"/>
      <rect x="53" y="48" width="19" height="16" fill="none" stroke="${outline}" stroke-width="3"/>
      <rect x="43" y="53" width="10" height="3" fill="${outline}"/>
      <rect x="28" y="50" width="5" height="3" fill="#ffffff99"/>
      <rect x="57" y="50" width="5" height="3" fill="#ffffff99"/>
    `,
    black: `
      <rect x="25" y="49" width="19" height="11" fill="${outline}"/>
      <rect x="52" y="49" width="19" height="11" fill="${outline}"/>
      <rect x="44" y="52" width="8" height="3" fill="${outline}"/>
      <rect x="28" y="50" width="6" height="3" fill="#ffffff70"/>
      <rect x="55" y="50" width="6" height="3" fill="#ffffff70"/>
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
      <!-- 그림자 -->
      <ellipse cx="48" cy="140" rx="25" ry="3" fill="#17121f" opacity=".35"/>

      <!-- 뒷머리 -->
      ${hairStyles[customAvatar.hair] || hairStyles.short}

      <!-- 다리 -->
      <rect x="34" y="119" width="12" height="16" fill="#e8c8ac"/>
      <rect x="51" y="119" width="12" height="16" fill="#e8c8ac"/>
      <rect x="32" y="131" width="17" height="8" fill="${shoe}"/>
      <rect x="49" y="131" width="18" height="8" fill="${shoe}"/>
      <rect x="34" y="132" width="12" height="3" fill="#ffffff"/>
      <rect x="51" y="132" width="12" height="3" fill="#ffffff"/>
      <rect x="31" y="138" width="19" height="2" fill="${outline}"/>
      <rect x="48" y="138" width="20" height="2" fill="${outline}"/>

      <!-- 몸통 -->
      <rect x="32" y="83" width="32" height="11" fill="${skin}"/>
      ${clothes[customAvatar.outfit] || clothes.hoodie}

      <!-- 팔 그림자 -->
      <rect x="18" y="98" width="12" height="24" fill="${outline}"/>
      <rect x="66" y="98" width="12" height="24" fill="${outline}"/>
      <rect x="20" y="99" width="9" height="20" fill="${skin}"/>
      <rect x="67" y="99" width="9" height="20" fill="${skin}"/>
      <rect x="20" y="115" width="9" height="6" fill="${skinShadow}"/>
      <rect x="67" y="115" width="9" height="6" fill="${skinShadow}"/>

      <!-- 목 -->
      <rect x="39" y="77" width="18" height="12" fill="${skin}"/>
      <rect x="39" y="84" width="18" height="4" fill="${skinShadow}"/>

      <!-- 얼굴 외곽 -->
      <rect x="25" y="29" width="46" height="46" fill="${outline}"/>
      <rect x="22" y="38" width="5" height="26" fill="${outline}"/>
      <rect x="69" y="38" width="5" height="26" fill="${outline}"/>

      <!-- 얼굴 -->
      <rect x="27" y="30" width="42" height="43" fill="${skin}"/>
      <rect x="23" y="39" width="5" height="22" fill="${skin}"/>
      <rect x="68" y="39" width="5" height="22" fill="${skin}"/>
      <rect x="30" y="34" width="7" height="3" fill="#fff4e8"/>
      <rect x="58" y="34" width="7" height="3" fill="#fff4e8"/>
      <rect x="29" y="69" width="38" height="5" fill="${skinShadow}"/>
      <rect x="36" y="72" width="24" height="3" fill="${skinShadow}"/>

      <!-- 앞머리 -->
      <rect x="23" y="20" width="50" height="20" fill="${hair}"/>
      <rect x="20" y="29" width="10" height="19" fill="${hair}"/>
      <rect x="66" y="28" width="10" height="20" fill="${hair}"/>
      <rect x="27" y="15" width="15" height="12" fill="${hair}"/>
      <rect x="41" y="11" width="16" height="15" fill="${hair}"/>
      <rect x="56" y="16" width="14" height="12" fill="${hair}"/>
      <rect x="27" y="27" width="12" height="16" fill="${hair}"/>
      <rect x="40" y="30" width="11" height="17" fill="${hair}"/>
      <rect x="53" y="26" width="12" height="17" fill="${hair}"/>
      <rect x="32" y="19" width="8" height="3" fill="#ffffff40"/>
      <rect x="45" y="15" width="8" height="3" fill="#ffffff45"/>
      <rect x="59" y="20" width="6" height="3" fill="#ffffff30"/>
      <rect x="22" y="43" width="6" height="7" fill="${hair}"/>
      <rect x="68" y="42" width="6" height="8" fill="${hair}"/>

      <!-- 얼굴 표정 -->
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
