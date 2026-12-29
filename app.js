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

const gameChatNames = {
  dice: "🎲 주사위 게임 채팅",
  draw: "🎯 랜덤 뽑기 채팅",
  quiz: "🧠 초성 퀴즈 채팅",
  word: "💬 끝말잇기 채팅",
  number: "🔢 숫자 맞히기 채팅",
  memory: "🃏 카드 뒤집기 채팅",
  rps: "✊ 가위바위보 채팅",
  duel: "⚔️ 1대1 대결 채팅"
};

if ($("#playerName")) {
  $("#playerName").value = player;
}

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
    }).catch(error => {
      console.error("아바타 저장 실패:", error);
    });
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

  // 게임별 채팅창을 게임 화면 아래에 생성
  if (!$("#gameChatPanel")) {
    gameBody.insertAdjacentHTML("beforeend", `
      <section class="game-chat-panel" id="gameChatPanel">
        <h3 id="gameChatTitle">💬 게임 채팅</h3>

        <div class="game-chat-messages" id="gameChatMessages">
          <div class="chat-welcome">
            <span>💬</span>
            <b>채팅 연결 중...</b>
          </div>
        </div>

        <form class="chat-input-area" id="gameChatForm">
          <input
            id="gameChatInput"
            type="text"
            maxlength="300"
            placeholder="게임 채팅 입력..."
            autocomplete="off"
          >
          <button type="submit">전송</button>
        </form>
      </section>
    `);
  }

  if (activeGameId) {
    startGameChat(activeGameId);
  }
}

$("#closeModal").onclick = closeGame;

modal.onclick = event => {
  if (event.target === modal) {
    closeGame();
  }
};

$("#soundBtn").onclick = () => {
  sound = !sound;
  $("#soundBtn").textContent = sound
    ? "♫ 사운드"
    : "♪ 사운드 OFF";
};

$("#saveName").onclick = async () => {
  player = $("#playerName").value.trim() || "플레이어";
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
      <rect x="24" y="28" width="48" height="8" fill="${hair}"/>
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
      <rect x="44" y="100" width="8" height="12" fill="#ffffff55"/>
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
      <rect x="24" y="40" width="20" height="16"
        fill="none" stroke="#28243a" stroke-width="3"/>
      <rect x="52" y="40" width="20" height="16"
        fill="none" stroke="#28243a" stroke-width="3"/>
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
    <svg class="pixel-character"
      viewBox="0 0 96 140"
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges">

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

    if (stats) {
      stats.after(dashboard);
    }
  }

  dashboard.innerHTML = `
    <div class="guild-panel">
      <h3>🎮 MY PIXEL AVATAR</h3>

      <div class="avatar-preview">
        ${pixelCharacter()}
      </div>

      <div class="avatar-name">
        <strong>${escapeHTML(player)}</strong>
        <br>
        <small>나만의 픽셀 캐릭터</small>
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

      <button class="avatar-edit-button" id="saveAvatar">
        캐릭터 저장하기 ✨
      </button>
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

    if (avatar[type] === value) {
      button.classList.add("active");
    }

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
        await window.guildFirebase.saveProfile({
          nickname: player,
          avatar
        });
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
   미니게임
========================= */

const games = {

  dice() {
    openGame("🎲 주사위 게임");

    ui(`
      <p>주사위를 굴려 오늘의 운을 시험해 봐!</p>
      <div class="big-emoji" id="die">🎲</div>
      <div class="result" id="dieResult">READY?</div>
      <button id="roll">주사위 굴리기</button>
    `);

    $("#roll").onclick = () => {
      const number = 1 + Math.floor(Math.random() * 6);

      $("#die").textContent =
        ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][number - 1];

      $("#dieResult").textContent =
        `${player}, ${number}이(가) 나왔어! ${number === 6 ? "대박! 최고 점수야!" : ""}`;
    };
  },

  draw() {
    openGame("🎯 랜덤 뽑기");

    ui(`
      <p>참가자 이름을 쉼표나 줄바꿈으로 구분해서 입력해 줘.</p>
      <textarea id="names" rows="4" placeholder="철수, 영희, 민수"></textarea>
      <button id="pick">주인공 뽑기!</button>
      <div class="result" id="picked">누가 뽑힐까?</div>
    `);

    $("#pick").onclick = () => {
      const names = $("#names").value
        .split(/[,\n]/)
        .map(value => value.trim())
        .filter(Boolean);

      $("#picked").textContent = names.length
        ? names[Math.floor(Math.random() * names.length)] + " 당첨! 🎉"
        : "이름을 먼저 입력해 줘.";
    };
  },

  quiz() {
    const questions = [
      ["ㅂㄴㄴ", "바나나"],
      ["ㄱㅁㅂ", "김밥"],
      ["ㅎㄷㅍ", "휴대폰"],
      ["ㅈㄷㅊ", "자동차"],
      ["ㄱㅇㅅ", "강아지"],
      ["ㅂㄷㄱ", "비둘기"],
      ["ㅅㄱㅌ", "삼겹살"],
      ["ㅇㅅㄱ", "아이스크림"]
    ];

    const question = questions[
      Math.floor(Math.random() * questions.length)
    ];

    openGame("🧠 초성 퀴즈");

    ui(`
      <p>초성을 보고 정답을 입력해 봐!</p>
      <div class="result" style="font-size:35px;letter-spacing:8px">
        ${question[0]}
      </div>
      <input id="answer" placeholder="정답 입력">
      <button id="check">정답 확인</button>
      <div id="quizResult" class="result">정답을 맞혀봐!</div>
      <button class="secondary" id="next">다른 문제</button>
    `);

    $("#check").onclick = () => {
      const answer = $("#answer").value.trim().replaceAll(" ", "");

      $("#quizResult").textContent =
        answer === question[1]
          ? "정답! 🎉"
          : "아쉽지만 다시 생각해 봐!";
    };

    $("#next").onclick = () => games.quiz();
  },

  word() {
    let last = "사과";
    const used = ["사과"];

    openGame("💬 끝말잇기");

    ui(`
      <p>첫 단어는 <b>사과</b>야. 마지막 글자로 시작하는 단어를 입력해 봐.</p>
      <div class="result" id="lastWord">사과</div>
      <input id="wordInput" placeholder="다음 단어">
      <button id="wordSend">이어가기</button>
      <div class="log" id="wordLog">시작: 사과</div>
      <p class="hint">기본 연습 모드야.</p>
    `);

    $("#wordSend").onclick = () => {
      const word = $("#wordInput").value.trim();

      if (!word) return;

      const log = $("#wordLog");

      if (word[0] !== last.at(-1)) {
        log.textContent += "\n❌ 마지막 글자로 시작해야 해.";
        return;
      }

      if (used.includes(word)) {
        log.textContent += "\n❌ 이미 나온 단어야.";
        return;
      }

      used.push(word);
      last = word;

      $("#lastWord").textContent = word;
      log.textContent += "\n✅ " + word;
      $("#wordInput").value = "";
    };
  },

  number() {
    let target = 1 + Math.floor(Math.random() * 100);
    let tries = 0;

    openGame("🔢 숫자 맞히기");

    ui(`
      <p>1부터 100 사이에 숨겨진 숫자를 맞혀 봐!</p>
      <input id="guess" type="number" min="1" max="100" placeholder="숫자 입력">
      <button id="guessBtn">확인</button>
      <div class="result" id="guessResult">기회는 무제한!</div>
      <button class="secondary" id="resetNum">새 게임</button>
    `);

    $("#guessBtn").onclick = () => {
      const number = Number($("#guess").value);

      if (!Number.isInteger(number) || number < 1 || number > 100) {
        $("#guessResult").textContent =
          "1부터 100 사이 숫자를 입력해 줘.";
        return;
      }

      tries++;

      $("#guessResult").textContent =
        number === target
          ? `정답! ${tries}번 만에 성공 🎉`
          : number < target
            ? "UP! 더 큰 숫자야 ⬆"
            : "DOWN! 더 작은 숫자야 ⬇";

      if (number === target) {
        $("#guessBtn").disabled = true;
      }
    };

    $("#resetNum").onclick = () => games.number();
  },

  memory() {
    const icons = ["🍒", "🍋", "🍇", "🍉", "🍀", "⭐", "💎", "🔥"];
    const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);

    let opened = [];
    let matched = 0;
    let moves = 0;
    let locked = false;

    openGame("🃏 카드 뒤집기");

    ui(`
      <p>같은 그림의 카드 8쌍을 찾아봐!</p>
      <div>
        시도 횟수: <b id="moves">0</b>
        · 찾은 짝: <b id="matched">0</b>/8
      </div>
      <div class="memory-grid" id="memoryGrid"></div>
      <button class="secondary" id="restartMemory">다시 시작</button>
    `);

    const grid = $("#memoryGrid");

    deck.forEach((value, index) => {
      const button = document.createElement("button");

      button.className = "memory-card";
      button.textContent = "✦";

      button.onclick = () => {
        if (
          locked ||
          button.classList.contains("done") ||
          opened.some(item => item.index === index)
        ) return;

        button.textContent = value;
        opened.push({ index, value, button });

        if (opened.length === 2) {
          moves++;
          $("#moves").textContent = moves;

          if (opened[0].value === opened[1].value) {
            opened.forEach(item => item.button.classList.add("done"));

            matched++;
            $("#matched").textContent = matched;
            opened = [];

            if (matched === 8) {
              setTimeout(() => {
                alert(`완료! ${moves}번 만에 성공! 🎉`);
              }, 150);
            }
          } else {
            locked = true;

            const pair = [...opened];

            setTimeout(() => {
              pair.forEach(item => {
                item.button.textContent = "✦";
              });

              opened = [];
              locked = false;
            }, 650);
          }
        }
      };

      grid.append(button);
    });

    $("#restartMemory").onclick = () => games.memory();
  },

  rps() {
    const options = ["가위", "바위", "보"];

    const emoji = {
      가위: "✌️",
      바위: "✊",
      보: "✋"
    };

    let score = [0, 0, 0];

    openGame("✊ 가위바위보");

    ui(`
      <p>컴퓨터와 한 판 승부! 무엇을 낼까?</p>

      <div style="display:flex;gap:8px;justify-content:center">
        ${options.map(value => `
          <button class="rps" data-v="${value}" style="font-size:25px">
            ${emoji[value]}<br><small>${value}</small>
          </button>
        `).join("")}
      </div>

      <div class="result" id="rpsResult">선택을 기다리는 중...</div>
      <div id="score" class="hint">승리 0 · 무승부 0 · 패배 0</div>
    `);

    document.querySelectorAll(".rps").forEach(button => {
      button.onclick = () => {
        const mine = button.dataset.v;
        const computer = options[Math.floor(Math.random() * 3)];

        const result = mine === computer
          ? 1
          : (
            mine === "가위" && computer === "보" ||
            mine === "바위" && computer === "가위" ||
            mine === "보" && computer === "바위"
          ) ? 0 : 2;

        score[result]++;

        $("#rpsResult").textContent =
          `나 ${emoji[mine]} ${mine} VS ${emoji[computer]} ${computer} — ${["승리! 🎉", "무승부!", "패배!"][result]}`;

        $("#score").textContent =
          `승리 ${score[0]} · 무승부 ${score[1]} · 패배 ${score[2]}`;
      };
    });
  },

  duel() {
    openGame("⚔️ 실시간 1대1 대결");

    ui(`
      <p>친구와 방 코드를 공유하는 1대1 대결 모드야.</p>
      <div class="result">REALTIME DUEL</div>
      <p>실시간 대결은 별도의 방 생성 및 동기화 기능이 필요해.</p>
      <label>방 코드</label>
      <input id="roomCode" placeholder="예: GUILD123">
      <button id="makeRoom">방 만들기</button>
      <button class="secondary" id="joinRoom">방 참가</button>
      <div class="log" id="duelMsg">대결 기능은 아직 준비 중이야.</div>
    `);

    $("#makeRoom").onclick = () => {
      const code = Math.random()
        .toString(36)
        .substring(2, 9)
        .toUpperCase();

      $("#roomCode").value = code;
      $("#duelMsg").textContent = `방 코드 ${code} 생성 완료!`;
    };

    $("#joinRoom").onclick = () => {
      const code = $("#roomCode").value.trim();

      $("#duelMsg").textContent = code
        ? "현재 온라인 대결 서버는 아직 연결되지 않았어."
        : "방 코드를 먼저 입력해 줘.";
    };
  }
};

/* =========================
   게임 버튼 연결
========================= */

document.querySelectorAll("[data-game]").forEach(button => {
  button.onclick = () => {
    const gameId = button.dataset.game;
    const game = games[gameId];

    if (game) {
      activeGameId = gameId;
      game();
    }
  };
});

/* =========================
   채팅 메시지 출력
========================= */

function renderChatMessages(container, messages, myUid) {
  if (!container) return;

  container.innerHTML = "";

  const entries = Object.entries(messages || {})
    .sort((a, b) => {
      return (a[1].createdAt || 0) - (b[1].createdAt || 0);
    });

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

    const date = message.createdAt
      ? new Date(message.createdAt)
      : new Date();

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

  if (lobbyUnsubscribe) {
    lobbyUnsubscribe();
  }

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
      alert("메시지를 보내지 못했어. Firebase 규칙을 확인해 줘.");
    }
  };
}

/* =========================
   게임별 채팅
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
      .filter(([id, user]) => {
        return user && user.online && id !== firebase.uid;
      });

    if (count) {
      count.textContent = onlineUsers.length;
    }

    if (!onlineUsers.length) {
      list.innerHTML = `
        <div class="chat-empty">
          다른 접속자가 아직 없어.
        </div>
      `;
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
        openWhisper(
          firebase,
          uid,
          user.nickname || "플레이어"
        );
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

  section.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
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

    if (section) {
      section.hidden = true;
    }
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

  console.log("GUILD PLAY 채팅 연결 성공!");
}

/* =========================
   Firebase 연결
========================= */

function connectGuildFirebase() {
  const firebase = window.guildFirebase;

  if (!firebase || firebaseConnected) return;

  firebaseConnected = true;

  console.log("GUILD PLAY Firebase 연결 성공!");

  // 기존 프로필 불러오기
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

      localStorage.setItem(
        "guildAvatar",
        JSON.stringify(avatar)
      );
    }

    renderDashboard();
  }).catch(error => {
    console.error("프로필 불러오기 실패:", error);
  });

  // 대시보드 접속자 목록
  firebase.listenPresence(users => {
    const list = $("#memberList");

    if (!list) return;

    const onlineUsers = Object.values(users || {})
      .filter(user => user && user.online);

    list.innerHTML = "";

    const heading = $("#onlineHeading");

    if (heading) {
      heading.textContent =
        `🟢 ONLINE MEMBERS (${onlineUsers.length})`;
    }

    if (!onlineUsers.length) {
      list.innerHTML = `
        <div class="dashboard-empty">
          아직 접속 중인 길드원이 없어.
        </div>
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

  // 전체 채팅과 귓속말 초기화
  setupChat(firebase);
}

window.addEventListener(
  "guild-firebase-ready",
  connectGuildFirebase
);

if (window.guildFirebase) {
  connectGuildFirebase();
}
