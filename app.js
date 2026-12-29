
const $ = s => document.querySelector(s);

const modal = $("#modal");
const body = $("#gameBody");
const title = $("#modalTitle");

let sound = true;
let player = localStorage.getItem("guildPlayer") || "플레이어";

$("#playerName").value = player;

$("#saveName").onclick = () => {
  player = $("#playerName").value.trim() || "플레이어";
  localStorage.setItem("guildPlayer", player);
  $("#playerName").value = player;
  alert("닉네임을 저장했어!");
  renderDashboard();
};

$("#soundBtn").onclick = () => {
  sound = !sound;
  $("#soundBtn").textContent = sound ? "♫ 사운드" : "♪ 사운드 OFF";
};

$("#closeModal").onclick = closeGame;
modal.onclick = e => {
  if (e.target === modal) closeGame();
};

function closeGame() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function openGame(name) {
  title.textContent = name;
  body.innerHTML = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function ui(html) {
  body.innerHTML = `<div class="game-ui">${html}</div>`;
}

/* ===== PIXEL AVATAR ===== */

const avatarDefaults = {
  hair: "short",
  hairColor: "#49305f",
  face: "smile",
  outfit: "hoodie",
  outfitColor: "#9b7cff"
};

let avatar = {
  ...avatarDefaults,
  ...JSON.parse(localStorage.getItem("guildAvatar") || "{}")
};

function saveAvatar() {
  localStorage.setItem("guildAvatar", JSON.stringify(avatar));
}

function pixelCharacter() {
  const hairColors = {
    "#49305f": "#49305f",
    "#302c35": "#302c35",
    "#d9a45b": "#d9a45b",
    "#e8d5b4": "#e8d5b4",
    "#b56a82": "#b56a82"
  };

  const hair = hairColors[avatar.hairColor] || "#49305f";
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

  return `
    <svg class="pixel-character" viewBox="0 0 96 140"
      xmlns="http://www.w3.org/2000/svg"
      shape-rendering="crispEdges">
      <rect x="24" y="20" width="48" height="52" fill="#f2c7a5"/>
      ${hairShape}
      ${faces[avatar.face] || faces.smile}
      <rect x="16" y="80" width="64" height="8" fill="#f2c7a5"/>
      ${outfits[avatar.outfit] || outfits.hoodie}
      <rect x="32" y="120" width="12" height="12" fill="#d6d8e8"/>
      <rect x="52" y="120" width="12" height="12" fill="#d6d8e8"/>
      <rect x="28" y="132" width="20" height="4" fill="#34344c"/>
      <rect x="48" y="132" width="20" height="4" fill="#34344c"/>
    </svg>
  `;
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
      <div class="avatar-preview" id="avatarPreview">
        ${pixelCharacter()}
      </div>
      <div style="text-align:center;margin-bottom:15px">
        <strong>${escapeHTML(player)}</strong>
        <br><small>나만의 픽셀 캐릭터</small>
      </div>

      <h3>헤어스타일</h3>
      <div class="avatar-options">
        <button data-type="hair" data-value="short">짧은 머리</button>
        <button data-type="hair" data-value="long">긴 머리</button>
        <button data-type="hair" data-value="curly">앞머리</button>
      </div>

      <h3 style="margin-top:17px">헤어 컬러</h3>
      <div class="avatar-options">
        <button data-type="hairColor" data-value="#49305f">🟣</button>
        <button data-type="hairColor" data-value="#302c35">⚫</button>
        <button data-type="hairColor" data-value="#d9a45b">🟡</button>
        <button data-type="hairColor" data-value="#e8d5b4">⚪</button>
        <button data-type="hairColor" data-value="#b56a82">🩷</button>
      </div>

      <h3 style="margin-top:17px">표정</h3>
      <div class="avatar-options">
        <button data-type="face" data-value="smile">😊</button>
        <button data-type="face" data-value="cute">🥺</button>
        <button data-type="face" data-value="calm">😐</button>
      </div>

      <h3 style="margin-top:17px">의상</h3>
      <div class="avatar-options">
        <button data-type="outfit" data-value="hoodie">후드티</button>
        <button data-type="outfit" data-value="shirt">셔츠</button>
        <button data-type="outfit" data-value="sweater">니트</button>
      </div>

      <h3 style="margin-top:17px">의상 컬러</h3>
      <div class="avatar-options">
        <button data-type="outfitColor" data-value="#9b7cff">🟣</button>
        <button data-type="outfitColor" data-value="#54e4ef">🔵</button>
        <button data-type="outfitColor" data-value="#ff82bd">🩷</button>
        <button data-type="outfitColor" data-value="#6be0ad">🟢</button>
        <button data-type="outfitColor" data-value="#f1c76b">🟡</button>
      </div>

      <button class="avatar-edit-button" id="saveAvatar">
        캐릭터 저장하기 ✨
      </button>
    </div>

    <div class="guild-panel">
      <h3>🟢 ONLINE MEMBERS</h3>
      <div class="member-list" id="memberList">
        <div class="dashboard-empty">
          접속자 목록을 연결하는 중이야.
        </div>
      </div>
    </div>

    <div class="guild-panel">
      <h3>🏆 GUILD RANKING</h3>
      <div class="ranking-list" id="rankingList">
        <div class="dashboard-empty">
          랭킹 시스템 준비 중!
        </div>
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

  $("#saveAvatar").onclick = () => {
    saveAvatar();
    alert("귀여운 캐릭터를 저장했어! 🎉");
  };
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

renderDashboard();

/* ===== MINI GAMES ===== */

const games = {
  dice() {
    openGame("🎲 주사위 게임");
    ui(`<p>버튼을 눌러 주사위를 굴려봐. 가장 높은 숫자에 도전!</p>
      <div class="big-emoji" id="die">🎲</div>
      <div class="result" id="dieResult">READY?</div>
      <button id="roll">주사위 굴리기</button>`);

    $("#roll").onclick = () => {
      let n = 1 + Math.floor(Math.random() * 6);
      $("#die").textContent = ["⚀","⚁","⚂","⚃","⚄","⚅"][n-1];
      $("#dieResult").textContent =
        `${player}, ${n}이(가) 나왔어! ${n===6?"대박! 최고 점수야!":""}`;
    };
  },

  draw() {
    openGame("🎯 랜덤 뽑기");
    ui(`<p>참가자 이름을 쉼표(,)로 구분해서 입력해줘.</p>
      <textarea id="names" rows="4" placeholder="철수, 영희, 민수, ..."></textarea>
      <button id="pick">주인공 뽑기!</button>
      <div class="result" id="picked">누가 뽑힐까?</div>`);

    $("#pick").onclick = () => {
      let a = $("#names").value.split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
      $("#picked").textContent = a.length
        ? a[Math.floor(Math.random()*a.length)]+" 당첨! 🎉"
        : "이름을 먼저 입력해줘.";
    };
  },

  quiz() {
    let qs = [
      ["ㅂㄴㄴ","바나나"],["ㄱㅁㅂ","김밥"],
      ["ㅎㄷㅍ","휴대폰"],["ㅈㄷㅊ","자동차"],
      ["ㄱㅇㅅ","강아지"],["ㅂㄷㄱ","비둘기"],
      ["ㅅㄱㅌ","삼겹살"],["ㅇㅅㄱ","아이스크림"]
    ];

    let q = qs[Math.floor(Math.random()*qs.length)];

    openGame("🧠 초성 퀴즈");
    ui(`<p>초성을 보고 정답을 입력해봐!</p>
      <div class="result" style="font-size:35px;letter-spacing:8px">${q[0]}</div>
      <input id="answer" placeholder="정답 입력">
      <button id="check">정답 확인</button>
      <div id="quizResult" class="result">정답을 맞혀봐!</div>
      <button class="secondary" id="next">다른 문제</button>`);

    $("#check").onclick = () => {
      $("#quizResult").textContent =
        $("#answer").value.trim().replaceAll(" ","") === q[1]
        ? "정답! 🎉" : "아쉽지만 다시 생각해봐!";
    };

    $("#next").onclick = () => games.quiz();
  },

  word() {
    let last = "사과";
    let used = ["사과"];

    openGame("💬 끝말잇기");
    ui(`<p>첫 단어는 <b>사과</b>야. 마지막 글자로 시작하는 단어를 입력해봐. (기본 연습 모드)</p>
      <div class="result" id="lastWord">사과</div>
      <input id="wordInput" placeholder="다음 단어">
      <button id="wordSend">이어가기</button>
      <div class="log" id="wordLog">시작: 사과</div>
      <p class="hint">현재는 기본 단어 사전 기반의 연습 모드야.</p>`);

    $("#wordSend").onclick = () => {
      let w = $("#wordInput").value.trim();
      if (!w) return;

      let log = $("#wordLog");

      if (w[0] !== last.at(-1)) {
        log.textContent += "\n❌ 마지막 글자로 시작해야 해.";
        return;
      }

      if (used.includes(w)) {
        log.textContent += "\n❌ 이미 나온 단어야.";
        return;
      }

      used.push(w);
      last = w;
      $("#lastWord").textContent = w;
      log.textContent += "\n✅ " + w;
      $("#wordInput").value = "";
    };
  },

  number() {
    let target = 1 + Math.floor(Math.random()*100);
    let tries = 0;

    openGame("🔢 숫자 맞히기");
    ui(`<p>1부터 100 사이에 숨겨진 숫자를 맞혀봐!</p>
      <input id="guess" type="number" min="1" max="100" placeholder="숫자 입력">
      <button id="guessBtn">확인</button>
      <div class="result" id="guessResult">기회는 무제한!</div>
      <button class="secondary" id="resetNum">새 게임</button>`);

    $("#guessBtn").onclick = () => {
      let n = Number($("#guess").value);
      if (n < 1 || n > 100) return;

      tries++;
      $("#guessResult").textContent = n === target
        ? `정답! ${tries}번 만에 성공 🎉`
        : n < target ? "UP! 더 큰 숫자야 ⬆" : "DOWN! 더 작은 숫자야 ⬇";

      if (n === target) $("#guessBtn").disabled = true;
    };

    $("#resetNum").onclick = () => games.number();
  },

  memory() {
    let icons = ["🍒","🍋","🍇","🍉","🍀","⭐","💎","🔥"];
    let deck = [...icons,...icons].sort(()=>Math.random()-.5);
    let opened = [];
    let matched = 0;
    let moves = 0;

    openGame("🃏 카드 뒤집기");
    ui(`<p>같은 그림의 카드 8쌍을 찾아봐!</p>
      <div>시도 횟수: <b id="moves">0</b> · 찾은 짝: <b id="matched">0</b>/8</div>
      <div class="memory-grid" id="memoryGrid"></div>
      <button class="secondary" id="restartMemory">다시 시작</button>`);

    let grid = $("#memoryGrid");

    deck.forEach((v,i) => {
      let b = document.createElement("button");
      b.className = "memory-card";
      b.textContent = "✦";
      b.dataset.i = i;

      b.onclick = () => {
        if (opened.length === 2 || b.classList.contains("done") ||
            opened.some(x=>x.i===i)) return;

        b.textContent = v;
        opened.push({i,v,b});

        if (opened.length === 2) {
          moves++;
          $("#moves").textContent = moves;

          if (opened[0].v === opened[1].v) {
            opened.forEach(x=>x.b.classList.add("done"));
            matched++;
            $("#matched").textContent = matched;
            opened = [];

            if (matched === 8) {
              setTimeout(()=>alert(`완료! ${moves}번 만에 성공!`),150);
            }
          } else {
            let pair = [...opened];
            setTimeout(()=>{
              pair.forEach(x=>x.b.textContent="✦");
              opened = [];
            },650);
          }
        }
      };

      grid.append(b);
    });

    $("#restartMemory").onclick = () => games.memory();
  },

  rps() {
    let opts = ["가위","바위","보"];
    let emoji = {가위:"✌️",바위:"✊",보:"✋"};

    openGame("✊ 가위바위보");
    ui(`<p>컴퓨터와 한 판 승부! 무엇을 낼까?</p>
      <div style="display:flex;gap:8px;justify-content:center">
        ${opts.map(x=>`<button class="rps" data-v="${x}" style="font-size:25px">${emoji[x]}<br><small>${x}</small></button>`).join("")}
      </div>
      <div class="result" id="rpsResult">선택을 기다리는 중...</div>
      <div id="score" class="hint">승리 0 · 무승부 0 · 패배 0</div>`);

    let score = [0,0,0];

    document.querySelectorAll(".rps").forEach(b=>b.onclick=()=>{
      let a = b.dataset.v;
      let c = opts[Math.floor(Math.random()*3)];

      let r = a===c ? 1 :
        (a==="가위"&&c==="보" || a==="바위"&&c==="가위" || a==="보"&&c==="바위") ? 0 : 2;

      score[r]++;

      $("#rpsResult").textContent =
        `나 ${emoji[a]} ${a} VS ${emoji[c]} ${c} 컴퓨터 — ${["승리! 🎉","무승부!","패배!"][r]}`;

      $("#score").textContent =
        `승리 ${score[0]} · 무승부 ${score[1]} · 패배 ${score[2]}`;
    });
  },

  duel() {
    openGame("⚔️ 실시간 1대1 대결");

    ui(`<p>친구와 방 코드를 공유해 1대1 대결을 시작할 수 있도록 준비 중이야.</p>
      <div class="result">REALTIME DUEL</div>
      <p>실시간 대결 기능은 Firebase 연결 작업이 필요해.</p>
      <label>방 코드</label>
      <input id="roomCode" placeholder="예: GUILD123">
      <button id="makeRoom">방 만들기</button>
      <button class="secondary" id="joinRoom">방 참가</button>
      <div class="log" id="duelMsg">온라인 대결 기능은 다음 단계에서 연결할 예정이야.</div>`);

    $("#makeRoom").onclick = () =>
      $("#duelMsg").textContent = "온라인 방 기능을 연결하는 중이야.";

    $("#joinRoom").onclick = () =>
      $("#duelMsg").textContent = "온라인 방 기능을 연결하는 중이야.";
  }
};

document.querySelectorAll("[data-game]").forEach(button => {
  button.onclick = () => games[button.dataset.game]?.();
});

/* ===== FIREBASE PROFILE & ONLINE CONNECTION ===== */

function connectGuildFirebase() {
  const firebase = window.guildFirebase;
  if (!firebase) return;

  console.log("길드 온라인 기능 연결 중...");

  /* 내 프로필 불러오기 */
  firebase.getMyProfile().then(profile => {
    if (profile) {
      if (profile.nickname) {
        player = profile.nickname;
        localStorage.setItem("guildPlayer", player);
        $("#playerName").value = player;
      }

      if (profile.avatar && Object.keys(profile.avatar).length) {
        avatar = { ...avatarDefaults, ...profile.avatar };
        saveAvatar();
      }

      renderDashboard();
    }
  }).catch(error => {
    console.error("프로필 불러오기 실패:", error);
  });

  /* 접속자 목록 실시간 표시 */
  firebase.listenPresence(users => {
    const list = $("#memberList");
    if (!list) return;

    const onlineUsers = Object.values(users)
      .filter(user => user && user.online);

    list.innerHTML = "";

    if (onlineUsers.length === 0) {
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

    const heading = document.querySelector(
      ".guild-panel:nth-child(2) h3"
    );

    if (heading) {
      heading.textContent = `🟢 ONLINE MEMBERS (${onlineUsers.length})`;
    }
  });

  /* 캐릭터 저장 시 Firebase에도 저장 */
  document.addEventListener("click", async event => {
    if (event.target.id !== "saveAvatar") return;

    try {
      await firebase.saveProfile({
        nickname: player,
        avatar: avatar
      });

      console.log("캐릭터 프로필 저장 성공!");
    } catch (error) {
      console.error("캐릭터 저장 실패:", error);
      alert("온라인 저장에 실패했어. 인터넷 연결을 확인해 줘.");
    }
  });

  /* 닉네임 변경 시 Firebase에도 반영 */
  $("#saveName").addEventListener("click", async () => {
    try {
      await firebase.updateNickname(player);
      await firebase.saveProfile({
        nickname: player,
        avatar: avatar
      });

      console.log("닉네임 동기화 성공!");
    } catch (error) {
      console.error("닉네임 동기화 실패:", error);
    }
  });
}

/* Firebase가 준비되면 연결 */
window.addEventListener("guild-firebase-ready", connectGuildFirebase);

/* 이미 Firebase가 준비된 경우에도 연결 */
if (window.guildFirebase) {
  connectGuildFirebase();
}
