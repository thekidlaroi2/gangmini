
const $ = selector => document.querySelector(selector);

const modal = $("#modal");
const gameBody = $("#gameBody");
const modalTitle = $("#modalTitle");

let sound = true;
let player = localStorage.getItem("guildPlayer") || "플레이어";
let firebaseConnected = false;
let activeGameId = null;
let currentWhisperUid = null;
let lobbyUnsubscribe = null;
let gameUnsubscribe = null;
let whisperUnsubscribe = null;
let chatInitialized = false;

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

const mafiaRoles = {
  mafia: {
    name: "마피아",
    emoji: "🔪",
    team: "mafia",
    description: "밤마다 시민 한 명을 제거합니다."
  },
  police: {
    name: "경찰",
    emoji: "🕵️",
    team: "citizen",
    description: "밤마다 한 명의 정체를 조사합니다."
  },
  doctor: {
    name: "의사",
    emoji: "💉",
    team: "citizen",
    description: "밤마다 한 명을 보호합니다."
  },
  spy: {
    name: "스파이",
    emoji: "🎭",
    team: "mafia",
    description: "마피아 진영에 속합니다."
  },
  soldier: {
    name: "군인",
    emoji: "🛡️",
    team: "citizen",
    description: "마피아의 첫 공격을 한 번 버팁니다."
  },
  politician: {
    name: "정치인",
    emoji: "⚖️",
    team: "citizen",
    description: "투표에서 두 표의 영향력을 가집니다."
  },
  reporter: {
    name: "기자",
    emoji: "📰",
    team: "citizen",
    description: "밤마다 한 명을 취재합니다."
  },
  medium: {
    name: "영매",
    emoji: "🔮",
    team: "citizen",
    description: "죽은 플레이어의 정체를 확인합니다."
  }
};

const gameChatNames = {
  mafia: "🎭 마피아 게임 채팅"
};

/* =========================
   공통 기능
========================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function saveAvatar() {
  localStorage.setItem("guildAvatar", JSON.stringify(avatar));

  if (window.guildFirebase) {
    window.guildFirebase.saveProfile({
      nickname: player,
      avatar
    }).catch(error => console.error("아바타 저장 실패:", error));
  }
}

function closeGame() {
  if (gameUnsubscribe) {
    gameUnsubscribe();
    gameUnsubscribe = null;
  }

  activeGameId = null;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function openGame(name) {
  modalTitle.textContent = name;
  gameBody.innerHTML = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function ui(html) {
  gameBody.innerHTML = `<div class="game-ui">${html}</div>`;

  if (activeGameId) {
    startGameChat(activeGameId);
  }
}

$("#closeModal").onclick = closeGame;

modal.onclick = event => {
  if (event.target === modal) closeGame();
};

$("#soundBtn").onclick = () => {
  sound = !sound;
  $("#soundBtn").textContent = sound ? "♫ 사운드" : "♪ 사운드 OFF";
};

$("#saveName").onclick = async () => {
  player = $("#playerName").value.trim() || "플레이어";
  $("#playerName").value = player;

  localStorage.setItem("guildPlayer", player);

  if (window.guildFirebase) {
    try {
      await window.guildFirebase.updateNickname(player);
      await window.guildFirebase.saveProfile({ nickname: player, avatar });
    } catch (error) {
      console.error("닉네임 저장 오류:", error);
    }
  }

  renderDashboard();
  alert("닉네임을 저장했어!");
};

/* =========================
   픽셀 캐릭터
========================= */

function pixelCharacter() {
  const hair = avatar.hairColor || "#49305f";
  const outfit = avatar.outfitColor || "#9b7cff";

  let hairShape = "";

  if (avatar.hair === "short") {
    hairShape = `
      <rect x="28" y="12" width="40" height="8" fill="${hair}"/>
      <rect x="20" y="20" width="56" height="12" fill="${hair}"/>
      <rect x="16" y="28" width="8" height="16" fill="${hair}"/>
      <rect x="72" y="28" width="8" height="16" fill="${hair}"/>
    `;
  } else if (avatar.hair === "long") {
    hairShape = `
      <rect x="28" y="12" width="40" height="8" fill="${hair}"/>
      <rect x="20" y="20" width="56" height="16" fill="${hair}"/>
      <rect x="16" y="28" width="8" height="52" fill="${hair}"/>
      <rect x="72" y="28" width="8" height="52" fill="${hair}"/>
    `;
  } else {
    hairShape = `
      <rect x="24" y="12" width="48" height="8" fill="${hair}"/>
      <rect x="16" y="20" width="64" height="16" fill="${hair}"/>
      <rect x="16" y="28" width="8" height="24" fill="${hair}"/>
      <rect x="72" y="28" width="8" height="24" fill="${hair}"/>
    `;
  }

  const faces = {
    smile: `
      <rect x="32" y="44" width="8" height="8" fill="#29243a"/>
      <rect x="56" y="44" width="8" height="8" fill="#29243a"/>
      <rect x="40" y="60" width="16" height="4" fill="#bd667d"/>
      <rect x="24" y="56" width="8" height="4" fill="#f19aab"/>
      <rect x="64" y="56" width="8" height="4" fill="#f19aab"/>
    `,
    cute: `
      <rect x="32" y="44" width="8" height="12" fill="#29243a"/>
      <rect x="56" y="44" width="8" height="12" fill="#29243a"/>
      <rect x="40" y="60" width="16" height="4" fill="#bd667d"/>
    `,
    calm: `
      <rect x="32" y="48" width="8" height="4" fill="#29243a"/>
      <rect x="56" y="48" width="8" height="4" fill="#29243a"/>
      <rect x="40" y="60" width="16" height="4" fill="#bd667d"/>
    `
  };

  const outfits = {
    hoodie: `
      <rect x="24" y="88" width="48" height="32" fill="${outfit}"/>
      <rect x="32" y="80" width="32" height="12" fill="${outfit}"/>
      <rect x="40" y="92" width="16" height="8" fill="#ffffff55"/>
    `,
    shirt: `
      <rect x="24" y="88" width="48" height="32" fill="${outfit}"/>
      <rect x="32" y="80" width="32" height="12" fill="${outfit}"/>
      <rect x="44" y="88" width="8" height="32" fill="#ffffff55"/>
    `,
    sweater: `
      <rect x="20" y="88" width="56" height="32" fill="${outfit}"/>
      <rect x="32" y="80" width="32" height="12" fill="${outfit}"/>
      <rect x="28" y="96" width="48" height="4" fill="#ffffff55"/>
    `
  };

  let hatShape = "";

  if (avatar.hat === "cap") {
    hatShape = `
      <rect x="20" y="12" width="56" height="8" fill="#e6c46a"/>
      <rect x="16" y="20" width="64" height="5" fill="#e6c46a"/>
    `;
  }

  if (avatar.hat === "crown") {
    hatShape = `
      <rect x="28" y="4" width="40" height="8" fill="#f3c85c"/>
      <rect x="28" y="0" width="8" height="8" fill="#f3c85c"/>
      <rect x="44" y="0" width="8" height="8" fill="#f3c85c"/>
      <rect x="60" y="0" width="8" height="8" fill="#f3c85c"/>
    `;
  }

  let glassesShape = "";

  if (avatar.glasses === "round") {
    glassesShape = `
      <rect x="24" y="40" width="20" height="16" fill="none" stroke="#28243a" stroke-width="3"/>
      <rect x="52" y="40" width="20" height="16" fill="none" stroke="#28243a" stroke-width="3"/>
      <rect x="44" y="46" width="8" height="3" fill="#28243a"/>
    `;
  }

  if (avatar.glasses === "black") {
    glassesShape = `
      <rect x="24" y="42" width="20" height="10" fill="#29243a"/>
      <rect x="52" y="42" width="20" height="10" fill="#29243a"/>
      <rect x="44" y="45" width="8" height="3" fill="#29243a"/>
    `;
  }

  return `
    <svg class="pixel-character" viewBox="0 0 96 140"
      xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
      <rect x="24" y="20" width="48" height="52" fill="#f2c7a5"/>
      ${hairShape}
      ${faces[avatar.face] || faces.smile}
      ${glassesShape}
      ${hatShape}
      <rect x="16" y="80" width="64" height="8" fill="#f2c7a5"/>
      ${outfits[avatar.outfit] || outfits.hoodie}
      <rect x="32" y="120" width="12" height="12" fill="#d6d8e8"/>
      <rect x="52" y="120" width="12" height="12" fill="#d6d8e8"/>
      <rect x="28" y="132" width="20" height="4" fill="#34344c"/>
      <rect x="48" y="132" width="20" height="4" fill="#34344c"/>
    </svg>
  `;
}

/* =========================
   대시보드
========================= */

function renderDashboard() {
  let dashboard = document.querySelector(".guild-dashboard");

  if (!dashboard) {
    dashboard = document.createElement("section");
    dashboard.className = "guild-dashboard";

    const stats = document.querySelector(".stats");
    if (stats) stats.after(dashboard);
  }

  dashboard.innerHTML = `
    <div class="guild-panel">
      <h3>🎮 MY PIXEL AVATAR</h3>
      <div class="avatar-preview">${pixelCharacter()}</div>
      <div class="avatar-name">
        <strong>${escapeHTML(player)}</strong>
        <br><small>나만의 픽셀 캐릭터</small>
      </div>

      <h3>헤어스타일</h3>
      <div class="avatar-options">
        <button data-type="hair" data-value="short">짧은 머리</button>
        <button data-type="hair" data-value="long">긴 머리</button>
        <button data-type="hair" data-value="curly">앞머리</button>
      </div>

      <h3>헤어 컬러</h3>
      <div class="avatar-options">
        <button data-type="hairColor" data-value="#49305f">🟣</button>
        <button data-type="hairColor" data-value="#302c35">⚫</button>
        <button data-type="hairColor" data-value="#d9a45b">🟡</button>
        <button data-type="hairColor" data-value="#e8d5b4">⚪</button>
        <button data-type="hairColor" data-value="#b56a82">🩷</button>
      </div>

      <h3>표정</h3>
      <div class="avatar-options">
        <button data-type="face" data-value="smile">😊</button>
        <button data-type="face" data-value="cute">🥺</button>
        <button data-type="face" data-value="calm">😐</button>
      </div>

      <h3>의상</h3>
      <div class="avatar-options">
        <button data-type="outfit" data-value="hoodie">후드티</button>
        <button data-type="outfit" data-value="shirt">셔츠</button>
        <button data-type="outfit" data-value="sweater">니트</button>
      </div>

      <h3>의상 컬러</h3>
      <div class="avatar-options">
        <button data-type="outfitColor" data-value="#9b7cff">🟣</button>
        <button data-type="outfitColor" data-value="#54e4ef">🔵</button>
        <button data-type="outfitColor" data-value="#ff82bd">🩷</button>
        <button data-type="outfitColor" data-value="#6be0ad">🟢</button>
        <button data-type="outfitColor" data-value="#f1c76b">🟡</button>
      </div>

      <h3>모자</h3>
      <div class="avatar-options">
        <button data-type="hat" data-value="none">없음</button>
        <button data-type="hat" data-value="cap">모자</button>
        <button data-type="hat" data-value="crown">왕관</button>
      </div>

      <h3>안경</h3>
      <div class="avatar-options">
        <button data-type="glasses" data-value="none">없음</button>
        <button data-type="glasses" data-value="round">동그란 안경</button>
        <button data-type="glasses" data-value="black">선글라스</button>
      </div>

      <button class="avatar-edit-button" id="saveAvatar">캐릭터 저장하기 ✨</button>
    </div>

    <div class="guild-panel">
      <h3 id="onlineHeading">🟢 ONLINE MEMBERS</h3>
      <div class="member-list" id="memberList">
        <div class="dashboard-empty">접속자 목록을 연결하는 중이야.</div>
      </div>
    </div>

    <div class="guild-panel">
      <h3>🏆 GUILD RANKING</h3>
      <div class="ranking-list" id="rankingList">
        <div class="dashboard-empty">랭킹 시스템 준비 중!</div>
      </div>
    </div>
  `;

  dashboard.querySelectorAll("[data-type]").forEach(button => {
    const type = button.dataset.type;
    const value = button.dataset.value;

    if (avatar[type] === value) button.classList.add("active");

    button.onclick = () => {
      avatar[type] = value;
      saveAvatar();
      renderDashboard();
    };
  });

  $("#saveAvatar").onclick = async () => {
    saveAvatar();

    if (window.guildFirebase) {
      try {
        await window.guildFirebase.saveProfile({ nickname: player, avatar });
      } catch (error) {
        console.error(error);
        alert("온라인 저장에 실패했어.");
        return;
      }
    }

    alert("캐릭터 저장 완료! 🎉");
  };
}

renderDashboard();

/* =========================
   마피아 게임
========================= */

const games = {
  mafia() {
    activeGameId = "mafia";
    openGame("🎭 GUILD MAFIA");

    ui(`
      <div class="game-status">
        8인 전용 심리 추리 게임
      </div>

      <div class="room-card">
        <h3>🎭 마피아 방 만들기</h3>
        <p>방 이름을 정하고 길드원을 초대해 보세요.</p>

        <input id="mafiaRoomName" maxlength="20"
          placeholder="방 이름 입력">

        <div class="game-actions">
          <button id="createMafiaRoom">방 만들기</button>
        </div>
      </div>

      <div class="room-card">
        <h3>🔑 방 코드로 입장</h3>
        <input id="mafiaJoinCode" maxlength="8"
          placeholder="방 코드 입력">

        <div class="game-actions">
          <button id="joinMafiaRoom">입장하기</button>
        </div>
      </div>

      <div class="game-status" id="mafiaMessage">
        방 기능을 준비하고 있습니다.
      </div>

      <h3>등장 직업</h3>
      <div class="role-list">
        ${Object.values(mafiaRoles).map(role => `
          <div class="role-card">
            <div style="font-size:28px">${role.emoji}</div>
            <b>${role.name}</b>
            <p style="font-size:12px;color:#b9aab8">
              ${role.description}
            </p>
          </div>
        `).join("")}
      </div>
    `);

    $("#createMafiaRoom").onclick = () => {
      const name = $("#mafiaRoomName").value.trim();

      if (!name) {
        $("#mafiaMessage").textContent = "방 이름을 입력해 줘.";
        return;
      }

      $("#mafiaMessage").textContent =
        "아직 실시간 방 서버가 연결되지 않았어. 다음 단계에서 연결할게.";
    };

    $("#joinMafiaRoom").onclick = () => {
      const code = $("#mafiaJoinCode").value.trim().toUpperCase();

      $("#mafiaMessage").textContent = code
        ? "실시간 방 입장 기능은 다음 단계에서 연결할게."
        : "방 코드를 입력해 줘.";
    };
  }
};

document.querySelectorAll("[data-game]").forEach(button => {
  button.onclick = () => {
    const gameId = button.dataset.game;
    if (games[gameId]) games[gameId]();
  };
});

/* =========================
   채팅 메시지 출력
========================= */

function renderChatMessages(container, messages, myUid) {
  if (!container) return;

  container.innerHTML = "";

  const entries = Object.entries(messages || {})
    .sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0));

  if (!entries.length) {
    container.innerHTML = `
      <div class="chat-welcome">
        <span>💬</span>
        <b>첫 번째 메시지를 남겨보세요!</b>
        <small>길드원들과 대화를 시작해 봐.</small>
      </div>
    `;
    return;
  }

  entries.forEach(([id, message]) => {
    if (!message) return;

    const mine = message.uid === myUid;
    const item = document.createElement("div");
    item.className = "chat-message" + (mine ? " mine" : "");

    const avatarBox = document.createElement("div");
    avatarBox.className = "chat-message-avatar";
    avatarBox.textContent = "🐣";

    const content = document.createElement("div");
    content.className = "chat-message-content";

    const name = document.createElement("span");
    name.className = "chat-message-name";
    name.textContent = message.nickname || "플레이어";

    const bubble = document.createElement("div");
    bubble.className = "chat-message-bubble";
    bubble.textContent = message.text || "";

    const time = document.createElement("span");
    time.className = "chat-message-time";

    const date = message.createdAt ? new Date(message.createdAt) : new Date();

    time.textContent = date.toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit"
    });

    content.append(name, bubble, time);
    item.append(avatarBox, content);
    container.append(item);
  });

  container.scrollTop = container.scrollHeight;
}

/* =========================
   전체 채팅
========================= */

function setupLobbyChat(firebase) {
  const form = $("#lobbyChatForm");
  const input = $("#lobbyChatInput");
  const messages = $("#lobbyMessages");

  if (!form || !input || !messages) return;

  if (lobbyUnsubscribe) lobbyUnsubscribe();

  lobbyUnsubscribe = firebase.listenLobbyChat(data => {
    renderChatMessages(messages, data, firebase.uid);
  });

  form.onsubmit = async event => {
    event.preventDefault();

    const text = input.value.trim();
    if (!text) return;

    try {
      await firebase.sendLobbyMessage(text);
      input.value = "";
    } catch (error) {
      console.error("전체 채팅 전송 실패:", error);
      alert("메시지를 보내지 못했어.");
    }
  };
}

/* =========================
   게임 채팅
========================= */

function startGameChat(gameId) {
  const firebase = window.guildFirebase;
  if (!firebase || !gameId) return;

  const messages = $("#gameChatMessages");
  const title = $("#gameChatTitle");

  if (!messages) return;

  if (gameUnsubscribe) {
    gameUnsubscribe();
    gameUnsubscribe = null;
  }

  if (title) {
    title.textContent = gameChatNames[gameId] || "게임 채팅";
  }

  gameUnsubscribe = firebase.listenGameChat(gameId, data => {
    renderChatMessages(messages, data, firebase.uid);
  });

  const form = $("#gameChatForm");
  const input = $("#gameChatInput");

  if (!form || !input) return;

  form.onsubmit = async event => {
    event.preventDefault();

    const text = input.value.trim();
    if (!text) return;

    try {
      await firebase.sendGameMessage(gameId, text);
      input.value = "";
    } catch (error) {
      console.error("게임 채팅 전송 실패:", error);
      alert("게임 채팅 전송에 실패했어.");
    }
  };
}

/* =========================
   온라인 길드원 목록
========================= */

function setupChatMembers(firebase) {
  const list = $("#chatMemberList");
  const count = $("#chatOnlineCount");

  if (!list) return;

  firebase.listenPresence(users => {
    list.innerHTML = "";

    const onlineUsers = Object.entries(users || {})
      .filter(([id, user]) => user && user.online && id !== firebase.uid);

    if (count) count.textContent = onlineUsers.length;

    if (!onlineUsers.length) {
      list.innerHTML = `<div class="chat-empty">다른 접속자가 아직 없어.</div>`;
      return;
    }

    onlineUsers.forEach(([uid, user]) => {
      const button = document.createElement("button");
      button.className = "chat-member-item";
      button.type = "button";

      const avatarIcon = document.createElement("span");
      avatarIcon.className = "chat-member-avatar";
      avatarIcon.textContent = "🐣";

      const name = document.createElement("span");
      name.className = "chat-member-name";
      name.textContent = user.nickname || "플레이어";

      button.append(avatarIcon, name);

      button.onclick = () => {
        openWhisper(firebase, uid, user.nickname || "플레이어");
      };

      list.append(button);
    });
  });
}

/* =========================
   귓속말
========================= */

function openWhisper(firebase, otherUid, nickname) {
  if (!otherUid || otherUid === firebase.uid) return;

  currentWhisperUid = otherUid;

  const section = $("#whisperSection");
  const target = $("#whisperTargetName");
  const messages = $("#whisperMessages");

  if (!section || !target || !messages) return;

  section.hidden = false;
  target.textContent = "✉️ " + nickname + " 님과의 비공개 대화";

  if (whisperUnsubscribe) {
    whisperUnsubscribe();
    whisperUnsubscribe = null;
  }

  messages.innerHTML = `
    <div class="chat-welcome">
      <span>✉️</span>
      <b>${escapeHTML(nickname)} 님과 대화 중</b>
      <small>두 사람만 볼 수 있는 귓속말이야.</small>
    </div>
  `;

  whisperUnsubscribe = firebase.listenWhisper(otherUid, data => {
    renderChatMessages(messages, data, firebase.uid);
  });

  section.scrollIntoView({ behavior: "smooth", block: "center" });
}

const whisperForm = $("#whisperChatForm");

if (whisperForm) {
  whisperForm.onsubmit = async event => {
    event.preventDefault();

    const firebase = window.guildFirebase;
    const input = $("#whisperChatInput");

    if (!firebase || !currentWhisperUid || !input) return;

    const text = input.value.trim();
    if (!text) return;

    try {
      await firebase.sendWhisper(currentWhisperUid, text);
      input.value = "";
    } catch (error) {
      console.error("귓속말 전송 실패:", error);
      alert("귓속말 전송에 실패했어.");
    }
  };
}

const closeWhisperButton = $("#closeWhisper");

if (closeWhisperButton) {
  closeWhisperButton.onclick = () => {
    if (whisperUnsubscribe) {
      whisperUnsubscribe();
      whisperUnsubscribe = null;
    }

    currentWhisperUid = null;

    const section = $("#whisperSection");
    if (section) section.hidden = true;
  };
}

/* =========================
   채팅 초기화
========================= */

function setupChat(firebase) {
  if (!firebase || chatInitialized) return;

  chatInitialized = true;
  setupLobbyChat(firebase);
  setupChatMembers(firebase);

  console.log("GUILD MAFIA 채팅 연결 성공!");
}

/* =========================
   Firebase 연결
========================= */

function connectGuildFirebase() {
  const firebase = window.guildFirebase;

  if (!firebase || firebaseConnected) return;

  firebaseConnected = true;

  console.log("GUILD MAFIA Firebase 연결 성공!");

  firebase.getMyProfile().then(profile => {
    if (!profile) return;

    if (profile.nickname) {
      player = profile.nickname;
      localStorage.setItem("guildPlayer", player);

      if ($("#playerName")) {
        $("#playerName").value = player;
      }
    }

    if (profile.avatar) {
      avatar = {
        ...avatarDefaults,
        ...profile.avatar
      };

      localStorage.setItem("guildAvatar", JSON.stringify(avatar));
    }

    renderDashboard();
  }).catch(error => {
    console.error("프로필 불러오기 실패:", error);
  });

  firebase.listenPresence(users => {
    const list = $("#memberList");
    if (!list) return;

    const onlineUsers = Object.values(users || {})
      .filter(user => user && user.online);

    list.innerHTML = "";

    const heading = $("#onlineHeading");

    if (heading) {
      heading.textContent = `🟢 ONLINE MEMBERS (${onlineUsers.length})`;
    }

    if (!onlineUsers.length) {
      list.innerHTML = `
        <div class="dashboard-empty">아직 접속 중인 길드원이 없어.</div>
      `;
      return;
    }

    onlineUsers.forEach(user => {
      const item = document.createElement("div");
      item.className = "member-item";

      const status = document.createElement("span");
      status.className = "member-status";

      const name = document.createElement("span");
      name.className = "member-name";
      name.textContent = user.nickname || "플레이어";

      const state = document.createElement("small");
      state.textContent = "ONLINE";

      item.append(status, name, state);
      list.append(item);
    });
  });

  setupChat(firebase);
}

window.addEventListener("guild-firebase-ready", connectGuildFirebase);

if (window.guildFirebase) {
  connectGuildFirebase();
}
