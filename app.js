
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

/* =========================
   공통 기능
========================= */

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

/* =========================
   픽셀 캐릭터
========================= */

function pixelCharacter(customAvatar = avatar) {
  const hair = customAvatar.hairColor || "#49305f";
  const outfit = customAvatar.outfitColor || "#9b7cff";

  let hairShape = "";

  if (customAvatar.hair === "short") {
    hairShape = `
      <rect x="28" y="12" width="40" height="8" fill="${hair}"/>
      <rect x="20" y="20" width="56" height="12" fill="${hair}"/>
      <rect x="16" y="28" width="8" height="16" fill="${hair}"/>
      <rect x="72" y="28" width="8" height="16" fill="${hair}"/>
    `;
  } else if (customAvatar.hair === "long") {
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
      <rect x="32" y="28" width="16" height="8" fill="${hair}"/>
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
      <rect x="24" y="56" width="8" height="4" fill="#f19aab"/>
      <rect x="64" y="56" width="8" height="4" fill="#f19aab"/>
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

  if (customAvatar.hat === "cap") {
    hatShape = `
      <rect x="20" y="12" width="56" height="8" fill="#e6c46a"/>
      <rect x="16" y="20" width="64" height="5" fill="#e6c46a"/>
    `;
  }

  if (customAvatar.hat === "crown") {
    hatShape = `
      <rect x="28" y="4" width="40" height="8" fill="#f3c85c"/>
      <rect x="28" y="0" width="8" height="8" fill="#f3c85c"/>
      <rect x="44" y="0" width="8" height="8" fill="#f3c85c"/>
      <rect x="60" y="0" width="8" height="8" fill="#f3c85c"/>
    `;
  }

  let glassesShape = "";

  if (customAvatar.glasses === "round") {
    glassesShape = `
      <rect x="24" y="40" width="20" height="16"
        fill="none" stroke="#28243a" stroke-width="3"/>
      <rect x="52" y="40" width="20" height="16"
        fill="none" stroke="#28243a" stroke-width="3"/>
      <rect x="44" y="46" width="8" height="3" fill="#28243a"/>
    `;
  }

  if (customAvatar.glasses === "black") {
    glassesShape = `
      <rect x="24" y="42" width="20" height="10" fill="#29243a"/>
      <rect x="52" y="42" width="20" height="10" fill="#29243a"/>
      <rect x="44" y="45" width="8" height="3" fill="#29243a"/>
    `;
  }

  return `
    <svg class="pixel-character"
      viewBox="0 0 96 140"
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges">
      <rect x="24" y="20" width="48" height="52" fill="#f2c7a5"/>
      ${hairShape}
      ${faces[customAvatar.face] || faces.smile}
      ${glassesShape}
      ${hatShape}
      <rect x="16" y="80" width="64" height="8" fill="#f2c7a5"/>
      ${outfits[customAvatar.outfit] || outfits.hoodie}
      <rect x="32" y="120" width="12" height="12" fill="#d6d8e8"/>
      <rect x="52" y="120" width="12" height="12" fill="#d6d8e8"/>
      <rect x="28" y="132" width="20" height="4" fill="#34344c"/>
      <rect x="48" y="132" width="20" height="4" fill="#34344c"/>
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
        <button data-type="face" data-value="cute">🥰</button>
        <button data-type="face" data-value="calm">😐</button>
      </div>

      <h3>의상</h3>
      <div class="avatar-options">
        <button data-type="outfit" data-value="hoodie">후드</button>
        <button data-type="outfit" data-value="shirt">셔츠</button>
        <button data-type="outfit" data-value="sweater">니트</button>
      </div>

      <h3>의상 컬러</h3>
      <div class="avatar-options">
        <button data-type="outfitColor" data-value="#9b7cff">🟣</button>
        <button data-type="outfitColor" data-value="#4c9ed0">🔵</button>
        <button data-type="outfitColor" data-value="#e16c83">🩷</button>
        <button data-type="outfitColor" data-value="#62bd91">🟢</button>
        <button data-type="outfitColor" data-value="#30394f">⚫</button>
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
    </div>
  `;

  dashboard.querySelectorAll("[data-type]").forEach(button => {
    button.onclick = () => {
      avatar[button.dataset.type] = button.dataset.value;
      saveAvatar();
    };
  });
}

/* =========================
   채팅
========================= */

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

  $("#chatOnlineCount").textContent = members.length;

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

/* =========================
   마피아 게임
========================= */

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

  openGame("마피아 게임");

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
    button.disabled = false;
    button.textContent = "✦ 방 만들기";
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

  $("#mafiaRooms").innerHTML = `<p class="hint">방 목록 불러오는 중...</p>`;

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
        <span class="eyebrow">MAFIA PRIVATE ROOM</span>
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

          return `
            <div class="mafia-player-slot">
              <div class="mafia-player-avatar">🧸</div>
              <b>${escapeHTML(member.nickname || "플레이어")}</b>
              ${host ? `<small class="host-label">👑 방장</small>` : ""}
              <small class="${member.ready ? "ready-label" : "not-ready-label"}">
                ${member.ready ? "준비 완료" : "준비 중"}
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
        현재는 대기실 기능을 테스트하는 단계야.
        게임 시작과 직업 배정은 다음 단계에서 연결할게.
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

/* =========================
   게임 버튼
========================= */

document.querySelectorAll("[data-game]").forEach(button => {
  button.onclick = () => {
    if (button.dataset.game === "mafia") {
      mafiaHome();
    }
  };
});

/* =========================
   Firebase 연결
========================= */

function connectGuildFirebase() {
  if (firebaseConnected || !window.guildFirebase) return;

  firebaseConnected = true;

  console.log("GUILD PLAY 연결 완료");

  startLobbyChat();

  if (presenceUnsubscribe) presenceUnsubscribe();
  if (profilesUnsubscribe) profilesUnsubscribe();

  let currentPresence = {};
  let currentProfiles = {};

  presenceUnsubscribe = window.guildFirebase.listenPresence(data => {
    currentPresence = data;
    renderMembers(currentPresence, currentProfiles);
  });

  profilesUnsubscribe = window.guildFirebase.listenProfiles(data => {
    currentProfiles = data;
    renderMembers(currentPresence, currentProfiles);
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

window.addEventListener("guild-firebase-ready", connectGuildFirebase);

if (window.guildFirebase) {
  connectGuildFirebase();
}

renderDashboard();

console.log("GUILD PLAY MAFIA 준비 완료");
