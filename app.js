
const $ = selector => document.querySelector(selector);

const modal = $("#modal");
const gameBody = $("#gameBody");
const modalTitle = $("#modalTitle");

let player = localStorage.getItem("guildPlayer") || "플레이어";
let sound = true;
let firebaseConnected = false;

let currentRoomId = null;
let gmLeavingRoom=false;
let gmLastWaitingRoom=null,gmWaitingAvatarSignature="";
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

/* =================================
   실시간 칭호 표시
================================= */

const gmPublicTitleSubscriptions = new Map();
let gmPublicTitleObserver = null;
let gmPublicTitleQueued = false;

function gmValidUid(value) {
  return typeof value === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function gmTitleSlot(uid, mode = "block") {
  if (!gmValidUid(uid)) return "";
  const layout = mode === "inline" ? "inline" : "block";
  return `<span class="gm-public-title gm-title-${layout}" data-gm-title-uid="${escapeHTML(uid)}" hidden></span>`;
}

function paintPublicTitle(node, item) {
  const hasTitle = !!item &&
    typeof item.name === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(item.color);
  const text = hasTitle
    ? node.classList.contains("gm-title-inline") ? "[" + item.name + "]" : item.name
    : "";
  if (node.textContent !== text) node.textContent = text;
  if (node.hidden === hasTitle) node.hidden = !hasTitle;
  if (hasTitle) {
    node.style.setProperty("--gm-public-title-color", item.color);
    node.classList.toggle("gm-public-title-hero", item.rarity === "영웅");
  } else {
    node.style.removeProperty("--gm-public-title-color");
    node.classList.remove("gm-public-title-hero");
  }
}

function reconcilePublicTitles() {
  gmPublicTitleQueued = false;

  const firebase = window.guildFirebase;
  if (!firebase || typeof firebase.listenEquippedTitle !== "function") return;

  const wanted = new Map();
  document.querySelectorAll("[data-gm-title-uid]").forEach(node => {
    // Closed whisper and mafia panels do not need active listeners.
    if (node.closest("#whisperSection")?.hidden) return;
    if (node.closest("#modal")?.getAttribute("aria-hidden") === "true") return;

    const uid = node.dataset.gmTitleUid;
    if (!gmValidUid(uid)) return;
    if (!wanted.has(uid)) wanted.set(uid, []);
    wanted.get(uid).push(node);
  });

  for (const [uid, entry] of gmPublicTitleSubscriptions) {
    if (!wanted.has(uid)) {
      if (typeof entry.unsubscribe === "function") entry.unsubscribe();
      gmPublicTitleSubscriptions.delete(uid);
    }
  }

  for (const [uid, nodes] of wanted) {
    let entry = gmPublicTitleSubscriptions.get(uid);
    if (entry) {
      entry.nodes = nodes;
      nodes.forEach(node => paintPublicTitle(node, entry.item));
      continue;
    }

    entry = { nodes, item: null, unsubscribe: null };
    gmPublicTitleSubscriptions.set(uid, entry);
    try {
      entry.unsubscribe = firebase.listenEquippedTitle(uid, item => {
        if (gmPublicTitleSubscriptions.get(uid) !== entry) return;
        entry.item = item || null;
        entry.nodes.forEach(node => paintPublicTitle(node, entry.item));
      }, error => {
        console.error("GANGMINI 칭호 읽기 오류:", error);
        entry.item = null;
        entry.nodes.forEach(node => paintPublicTitle(node, null));
      });
    } catch (error) {
      console.error("GANGMINI 칭호 연결 오류:", error);
      gmPublicTitleSubscriptions.delete(uid);
    }
  }
}

function schedulePublicTitles() {
  if (gmPublicTitleQueued) return;
  gmPublicTitleQueued = true;
  queueMicrotask(reconcilePublicTitles);
}

function startPublicTitleSync() {
  if (gmPublicTitleObserver) return;
  if (typeof window.guildFirebase?.listenEquippedTitle !== "function") {
    console.warn("칭호 표시: 새로운 firebase.js를 먼저 적용해 주세요.");
    return;
  }

  if (!document.getElementById("gm-public-title-style")) {
    const style = document.createElement("style");
    style.id = "gm-public-title-style";
    style.textContent = `
      .gm-public-title[hidden]{display:none!important}
      .gm-public-title{color:var(--gm-public-title-color,#c4c5ce)!important;font-size:11px!important;line-height:1.4;font-weight:900!important;overflow-wrap:anywhere;max-width:100%}
      .gm-public-title.gm-title-block{display:block;text-align:inherit}
      .gm-public-title.gm-title-inline{display:inline-block;margin-right:6px}
      .gm-public-title-hero{text-shadow:0 0 9px #b680ed80}
      .mafia-player-slot .gm-public-title{font-size:10px!important;text-align:center}
    `;
    document.head.append(style);
  }

  gmPublicTitleObserver = new MutationObserver(schedulePublicTitles);
  gmPublicTitleObserver.observe(document.body, {
    childList:true,
    subtree:true,
    attributes:true,
    attributeFilter:["hidden","aria-hidden"]
  });
  schedulePublicTitles();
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
  currentRoomId = null;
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
  if (
    window.GangminiCharacter &&
    typeof window.GangminiCharacter.render === "function"
  ) {
    return window.GangminiCharacter.render(
      customAvatar,
      `pixel-character ${className}`.trim()
    );
  }

  return `
    <div class="gangmini-character-error">
      캐릭터를 불러오는 중...
    </div>
  `;
}

// All avatar slots use the same profile write. Purchased items are checked
// against the authenticated user's wallet again before equipping.
const gmBasicAvatarOptions={
  hair:[["short","짧은 머리"],["long","긴 머리"],["curly","앞머리"]],
  face:[["smile","😊 미소"],["cute","🥰 귀여움"],["calm","😐 무표정"]],
  outfit:[["hoodie","후드"],["shirt","셔츠"],["sweater","니트"]],
  hat:[["none","없음"],["cap","모자"],["crown","왕관"]],
  glasses:[["none","없음"],["round","동그란 안경"],["black","선글라스"]]
};
let gmAvatarBusy=false,gmAvatarNotice="",gmAvatarError=false,gmAvatarRevision=0;
function gmSetAvatarStatus(message,error=false){
  gmAvatarNotice=message;gmAvatarError=error;
  const status=$("#gmAvatarStatus");
  if(status){status.textContent=message;status.classList.toggle("gm-avatar-error",error);}
}
async function gmCommitAvatar(next){
  if(window.guildFirebase)await window.guildFirebase.saveProfile({nickname:player,avatar:next});
  avatar=next;
  localStorage.setItem("guildAvatar",JSON.stringify(avatar));
}
async function gmAvatarChange(operation){
  if(gmAvatarBusy)throw new Error("다른 아이템을 장착하는 중이야. 잠시 기다려 줘.");
  gmAvatarBusy=true;gmAvatarRevision++;
  gmSetAvatarStatus("저장 중…");
  document.querySelectorAll(".avatar-editor [data-type]").forEach(button=>button.disabled=true);
  try{
    const result=await operation();
    gmSetAvatarStatus("장착 완료!");
    return result;
  }catch(error){
    gmSetAvatarStatus("장착 실패: "+(error?.message||"다시 시도해 줘."),true);
    throw error;
  }finally{
    gmAvatarBusy=false;renderDashboard();
    window.dispatchEvent(new Event("gm-avatar-changed"));
  }
}
function gmIsBasicOption(slot,value){
  if(slot==="hairColor"||slot==="outfitColor"){
    return (window.GangminiCharacter?.palettes?.[slot]||[[avatarDefaults[slot]]]).some(([hex])=>hex===value);
  }
  return (gmBasicAvatarOptions[slot]||[]).some(([v])=>v===value);
}
window.GangminiAvatarShop = {
  getAvatar: () => ({...avatar}),
  async equipItem(id, remove = false) {
    return gmAvatarChange(async()=>{
      const fb = window.guildFirebase;
      const item = fb?.avatarCatalog?.find(i => i.id === id);
      if (!item) throw new Error("계정 연결 또는 아이템 정보를 확인해 줘.");
      const wallet = await fb.getMyEconomy();
      if (wallet?.ownedItems?.[id]!==true) throw new Error("구매한 아이템만 장착할 수 있어.");
      if (remove && avatar[item.slot] !== item.value) return wallet;
      const next = {...avatar,[item.slot]:remove ? avatarDefaults[item.slot] : item.value};
      await gmCommitAvatar(next);
      return wallet;
    });
  }
};

/* =================================
   아바타 설정
================================= */

const gmV52Style=document.createElement("style");
gmV52Style.textContent=`
.avatar-options.gm-color-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:7px}
.avatar-options.gm-color-grid .gm-color-swatch{display:flex;align-items:center;flex-direction:column;justify-content:center;gap:4px;padding:7px 3px;border:1px solid #54405d;border-radius:9px;background:#211923;color:#efe7f4;min-width:0;min-height:58px;font-weight:600}
.gm-color-swatch span{display:block;height:24px;width:34px;border-radius:5px;background:var(--swatch);border:1px solid #ffffff45}
.gm-color-swatch small{font-size:10px;line-height:1.15;text-align:center;white-space:normal}
.avatar-options.gm-color-grid .gm-color-swatch[aria-pressed="true"]{border-color:#d1aaff;background:#4e3564;box-shadow:0 0 0 1px #b486ed}
.mafia-room-item .gm-room-list-actions{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:5px}
.mafia-list-heading .gm-room-tools{display:flex;gap:5px;flex-wrap:wrap}
#modal .gm-room-danger,#gm-online-dialog .gm-room-danger{background:#472434!important;color:#ffbccb!important;-webkit-text-fill-color:#ffbccb!important;border:1px solid #a55a71!important;border-radius:7px;cursor:pointer;font-size:11px;padding:5px 7px}
#modal .mafia-player-slot .gm-room-danger{min-height:26px;width:auto;margin:2px 0 0}
`;
document.head.append(gmV52Style);
function gmColorOptions(slot) {
  const colors=window.GangminiCharacter?.palettes?.[slot] || [[avatarDefaults[slot],"기본색"]];
  return colors.map(([hex,name]) => {
    const selected=avatar[slot]===hex;
    let swatch=hex,label=name;
    if(slot==="hairColor"&&avatar.hair==="silver"&&hex===avatarDefaults.hairColor){swatch="#cbcbd7";label="실버 기본색";}
    if(slot==="outfitColor"&&hex===avatarDefaults.outfitColor&&!["hoodie","shirt","sweater"].includes(avatar.outfit)){
      swatch=({school:"#4c445a",suit:"#3b373f",armor:"#707683",dress:"#b495bf",leather:"#433f47",track:"#664677",robe:"#694976",tee:"#f2e9e1",zip:"#b497bf",work:"#856454",trench:"#b9976b",sailor:"#35516c",overalls:"#507b8a",astronaut:"#d9e1de"})[avatar.outfit]||hex;
      label="원래 색상";
    }
    return `<button type="button" class="gm-color-swatch" data-type="${slot}" data-value="${escapeHTML(hex)}" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}" aria-pressed="${selected}" ${gmAvatarBusy?"disabled":""} style="--swatch:${swatch}"><span></span><small>${escapeHTML(label)}</small></button>`;
  }).join("");
}
function gmAvatarOptions(slot){
  const basic=gmBasicAvatarOptions[slot]||[];
  const owned=(window.GangminiShop?.getOwnedAvatarItems?.()||[]).filter(item=>item.slot===slot);
  const options=[...basic.map(([value,label])=>({value,name:label})),
                 ...owned.filter(item=>!basic.some(([v])=>v===item.value))];
  return options.map(item=>{
    const selected=avatar[slot]===item.value,paid=Boolean(item.id);
    return `<button type="button" class="gm-avatar-option${paid?" gm-owned-option":""}" data-type="${escapeHTML(slot)}" data-value="${escapeHTML(item.value)}"${paid?` data-item-id="${escapeHTML(item.id)}"`:""} aria-pressed="${selected}" ${gmAvatarBusy?"disabled":""}><span>${escapeHTML(item.name)}</span>${selected?'<small class="gm-equipped-option">✓ 장착 중</small>':paid?'<small>보유</small>':""}</button>`;
  }).join("");
}
function gmScrollToProfile(){
  let dashboard=$("#gm-profile");
  if(!dashboard){renderDashboard();dashboard=$("#gm-profile");}
  if(!dashboard)return;
  if(dashboard.dataset.editing!=="true"){
    dashboard.dataset.editing="true";
    gmAvatarNotice="";gmAvatarError=false;
    renderDashboard();
  }
  if(location.hash!=="#gm-profile")history.pushState(null,"","#gm-profile");
  requestAnimationFrame(()=>{
    const editor=$("#gmAvatarEditor");
    (editor&&!editor.hidden?editor:dashboard).scrollIntoView({behavior:"instant",block:"start"});
  });
}
function gmNavClick(event,open){
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();open();
}
window.addEventListener("gm-avatar-inventory-changed",()=>{
  if($(".guild-dashboard")?.dataset.editing==="true")renderDashboard();
});
$(".gm-nav-character")?.addEventListener("click",event=>gmNavClick(event,gmScrollToProfile));
const gmHeader=$(".topbar");
function gmMeasureHeader(){
  if(gmHeader)document.documentElement.style.setProperty("--gm-topbar-height",Math.ceil(gmHeader.getBoundingClientRect().height)+"px");
}
if(gmHeader){
  gmMeasureHeader();
  if(typeof ResizeObserver==="function")new ResizeObserver(gmMeasureHeader).observe(gmHeader);
  else window.addEventListener("resize",gmMeasureHeader);
}


function renderDashboard() {
  let dashboard = document.querySelector(".guild-dashboard");

  if (!dashboard) {
    dashboard = document.createElement("section");
    dashboard.className = "guild-dashboard";
    dashboard.id = "gm-profile";

    const stats = document.querySelector(".stats");

    if (stats) {
      stats.after(dashboard);
    } else {
      const main = document.querySelector("main");
      if (main) main.prepend(dashboard);
    }
  }

  dashboard.id = "gm-profile";
  const isEditing = dashboard.dataset.editing === "true";
  // Preserve the scroll position even when a purchase or profile save
  // rerenders the dashboard. Never replace the selected user's scroll with 0.
  const previousChoices=dashboard.querySelector("#gmAvatarEditor:not([hidden]) #gmAvatarChoices");
  if(previousChoices)dashboard.dataset.choicesScroll=String(previousChoices.scrollTop);
  const choiceScroll=Number(dashboard.dataset.choicesScroll)||0;
  const previousFocus=document.activeElement;
  const focusChoice=previousChoices?.contains(previousFocus)&&previousFocus?.matches("[data-type]")?{...previousFocus.dataset}:null;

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

      <button type="button" id="editAvatarButton" class="avatar-edit-button" aria-controls="gmAvatarEditor" aria-expanded="${isEditing}">
        ${isEditing ? "꾸미기 닫기" : "아바타 꾸미기"}
      </button>
    </div>

    <div id="gmAvatarEditor" class="avatar-editor" ${isEditing ? "" : "hidden"}>
      <aside class="gm-avatar-preview-pane" aria-label="고정 캐릭터 미리보기">
        <div class="gm-avatar-preview-head">
          <h3>내 캐릭터</h3>
          <button type="button" id="gmAvatarClose" aria-label="아바타 꾸미기 닫기">닫기</button>
        </div>
        <div class="avatar-editor-preview">${pixelCharacter(avatar)}</div>
        <div class="gm-avatar-preview-meta">
          <strong>${escapeHTML(player)}</strong>
          <p id="gmAvatarStatus" class="gm-avatar-status${gmAvatarError?" gm-avatar-error":""}" role="status" aria-live="polite">${escapeHTML(gmAvatarNotice)}</p>
        </div>
      </aside>
      <div id="gmAvatarChoices" class="gm-avatar-choices" tabindex="0" aria-label="아바타 파츠 선택 목록">
        <div class="avatar-editor-heading">
          <h3>아바타 꾸미기</h3>
          <p>기본 파츠와 구매한 아이템을 선택해 장착해 봐.</p>
          ${window.GangminiShop?.isInventoryReady?.()?"":'<p class="gm-inventory-loading">보유 아이템을 불러오는 중…</p>'}
        </div>

      <h4>헤어스타일</h4>
      <div class="avatar-options gm-part-options">
        ${gmAvatarOptions("hair")}
      </div>

      <h4>헤어 컬러</h4>
      <div class="avatar-options gm-color-grid">
        ${gmColorOptions("hairColor")}
      </div>

      <h4>표정</h4>
      <div class="avatar-options gm-part-options">
        ${gmAvatarOptions("face")}
      </div>

      <h4>의상</h4>
      <div class="avatar-options gm-part-options">
        ${gmAvatarOptions("outfit")}
      </div>

      <h4>의상 컬러</h4>
      <div class="avatar-options gm-color-grid">
        ${gmColorOptions("outfitColor")}
      </div>

      <h4>모자</h4>
      <div class="avatar-options gm-part-options">
        ${gmAvatarOptions("hat")}
      </div>

      <h4>안경</h4>
      <div class="avatar-options gm-part-options">
        ${gmAvatarOptions("glasses")}
      </div>
      </div>
    </div>
  `;

  $("#editAvatarButton").onclick = () => {
    if(dashboard.dataset.editing==="true"){
      dashboard.dataset.editing="false";
      renderDashboard();
    }else{
      gmScrollToProfile();
    }
  };
  const editor=dashboard.querySelector("#gmAvatarEditor");
  const choices=dashboard.querySelector("#gmAvatarChoices");
  const close=dashboard.querySelector("#gmAvatarClose");
  if(close)close.onclick=()=>{
    dashboard.dataset.editing="false";
    renderDashboard();
    requestAnimationFrame(()=>dashboard.scrollIntoView({behavior:"instant",block:"start"}));
  };
  if(isEditing&&choices){
    choices.scrollTop=choiceScroll;
    if(focusChoice){
      const target=[...choices.querySelectorAll("[data-type]")].find(b=>b.dataset.type===focusChoice.type&&b.dataset.value===focusChoice.value);
      target?.focus({preventScroll:true});
    }
    // Scrolling while the mouse is over the character also scrolls only the
    // clothing options. Outside the editor, normal page scrolling is intact.
    editor?.querySelector(".gm-avatar-preview-pane")?.addEventListener("wheel",event=>{
      if(event.ctrlKey||!event.deltaY||choices.scrollHeight<=choices.clientHeight)return;
      event.preventDefault();
      const unit=event.deltaMode===1?16:event.deltaMode===2?choices.clientHeight:1;
      choices.scrollTop+=event.deltaY*unit;
    },{passive:false});
  }

  dashboard.querySelectorAll("[data-type]").forEach(button => {
    button.onclick = async () => {
      if(gmAvatarBusy)return;
      const {type,value,itemId}=button.dataset;
      if(avatar[type]===value)return;
      try{
        if(itemId)await window.GangminiAvatarShop.equipItem(itemId);
        else if(gmIsBasicOption(type,value)){
          await gmAvatarChange(()=>gmCommitAvatar({...avatar,[type]:value}));
        }
      }catch(error){console.warn("아바타 장착 오류:",error);}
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
    id: "coming-soon",
    icon: "🔒",
    name: "준비중...",
    tag: "NEXT GAME",
    description: "새로운 게임을 준비하고 있습니다.",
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
        ${gmTitleSlot(message.uid, "inline")}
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
    forestReceiveChat(messages);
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

let memberListSignature = null;
function renderMembers(presence, profiles = {}) {
  forestRender(presence, profiles);
  const list = $("#chatMemberList");
  if (!list) return;

  const members = Object.entries(presence || {})
    .filter(([id, data]) => data && data.online && Date.now()-Number(data.lastSeen||0)<3600000)
    .sort((a, b) => {
      if (a[0] === window.guildFirebase?.uid) return -1;
      if (b[0] === window.guildFirebase?.uid) return 1;
      return a[0].localeCompare(b[0]);
    });

  const count = $("#chatOnlineCount");
  if (count && count.textContent !== String(members.length)) count.textContent = String(members.length);
  const signature = JSON.stringify(members.map(([uid, data]) => [uid, data.nickname || "플레이어", ...Object.keys(avatarDefaults).map(k => profiles[uid]?.avatar?.[k] ?? avatarDefaults[k])]));
  if (signature === memberListSignature) return;
  memberListSignature = signature;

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
          ${gmTitleSlot(uid)}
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
        5~12명의 플레이어 중 숨어 있는 마피아를 찾아내라.<br>
        친구를 믿을 것인가, 의심할 것인가?
      </p>

      <div class="mafia-create-box">
        <h3>새로운 방 만들기</h3>
        <p>최소 5명, 최대 12명이 참가할 수 있어. 방을 만들면 자동으로 방장이 돼.</p>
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
          <div class="gm-room-tools"><button class="secondary" id="refreshMafiaRooms">새로고침</button><button type="button" class="secondary" id="cleanMafiaRooms">빈 방 정리</button></div>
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
  $("#cleanMafiaRooms").onclick=async()=>{
    const b=$("#cleanMafiaRooms");if(!window.guildFirebase?.cleanEmptyMafiaRooms||!b)return;
    b.disabled=true;
    try{const n=await window.guildFirebase.cleanEmptyMafiaRooms();alert(n?n+"개의 빈 방을 정리했어.":"정리할 빈 방이 없어.");}
    catch(e){alert(e.message||"방 정리 실패");}finally{b.disabled=false;}
  };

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
    const players = Object.entries(room.players || {}).map(([uid, player]) => ({...player, uid}));
    const full = players.length >= 12;
    const self=window.guildFirebase?.uid,own=room.hostUid===self,blocked=Boolean(room.kicked?.[self]);

    return `
      <div class="mafia-room-item">
        <div>
          <b>${escapeHTML(room.hostNickname || "플레이어")}의 방</b>
          <small>방 코드 ${escapeHTML(room.roomId)}</small>
          <small>${players.length}/12명 참가</small>
        </div>
        <div class="gm-room-list-actions"><button
          class="room-join-button"
          data-room="${escapeHTML(room.roomId)}"
          ${full&&!room.players?.[self]||blocked ? "disabled" : ""}
        >
          ${blocked ? "퇴장된 방" : room.players?.[self]?"돌아가기":full?"가득 참":"참가"}
        </button>
        ${own?`<button type="button" class="gm-room-danger" data-delete-room="${escapeHTML(room.roomId)}">방 삭제</button>`:""}</div>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-delete-room]").forEach(button=>{
    button.onclick=async()=>{
      if(!confirm("이 대기방을 삭제할까? 참가자도 모두 퇴장하게 돼."))return;
      button.disabled=true;
      try{await window.guildFirebase.deleteMafiaRoom(button.dataset.deleteRoom);gmForgetRoom(button.dataset.deleteRoom);}
      catch(e){alert(e.message||"방 삭제 실패");}finally{button.disabled=false;}
    };
  });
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

// Keep the waiting-room membership across browser restarts.
function gmRememberRoom(roomId) {
  const uid = window.guildFirebase?.uid;
  if (!uid) return;
  try { localStorage.setItem("guildMafiaOnlineRoom:" + uid, roomId); } catch {}
}

function gmForgetRoom(roomId) {
  const uid = window.guildFirebase?.uid;
  if (!uid) return;
  try {
    const key = "guildMafiaOnlineRoom:" + uid;
    if (localStorage.getItem(key) === roomId) localStorage.removeItem(key);
  } catch {}
}

// Called by mafia-online.js only after verifying room membership.
window.gmMafiaLobby = {
  reopen(roomId) {
    openGame("마피아");
    enterRoom(roomId);
  },
  close() {
    closeGame();
    currentRoomId = null;
  }
};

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
  gmRememberRoom(roomId);
  renderWaitingRoom(null);

  roomUnsubscribe = window.guildFirebase.listenMafiaRoom(
    roomId,
    room => {
      if (!room || !room.players?.[window.guildFirebase.uid]) {
        gmForgetRoom(roomId);
        if(gmLeavingRoom)return;
        alert(room?.kicked?.[window.guildFirebase.uid] ? "방장에 의해 강제 퇴장됐어." : "방이 삭제되었거나 더 이상 참가 중이 아니야.");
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
  gmLastWaitingRoom=room;
  gmWaitingAvatarSignature=room?JSON.stringify(Object.values(room.players||{}).map(m=>[m.uid,getRoomPlayerAvatar(m)])):"";

  if (!room) {
    gameBody.innerHTML = `
      <div class="game-ui">
        <div class="big-emoji">⏳</div>
        <p>대기실 연결 중...</p>
      </div>
    `;
    return;
  }

  const players = Object.entries(room.players || {}).map(([uid, player]) => ({...player, uid}));
  const isHost = room.hostUid === window.guildFirebase.uid;
  const myPlayer = room.players?.[window.guildFirebase.uid];

  gameBody.innerHTML = `
    <div class="game-ui mafia-waiting-room">
      <div class="mafia-room-header">
        <span class="eyebrow">GANGMINI / MAFIA</span>
        <h3>게임 대기실</h3>
        <p>친구들에게 방 코드를 공유해 줘.</p>
      </div>

      <div class="mafia-room-code">
        <small>ROOM CODE</small>
        <strong>${escapeHTML(room.roomId)}</strong>
        <button id="copyMafiaCode" class="secondary">코드 복사</button>
      </div>

      <div class="mafia-player-count">
        참가 인원 <b>${players.length}</b> / 12 · 최소 5명
      </div>

      <div class="mafia-player-grid">
        ${Array.from({ length: 12 }, (_, index) => {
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
            <div class="mafia-player-slot" data-sticker-uid="${escapeHTML(member.uid)}">
              <div class="mafia-player-avatar">
                ${pixelCharacter(memberAvatar)}
              </div>

              ${gmTitleSlot(member.uid)}
              <b>${escapeHTML(member.nickname || "플레이어")}</b>

              ${host ? `<small class="host-label">👑 방장</small>` : ""}

              <small class="${member.ready ? "ready-label" : "not-ready-label"}">
                ${member.ready ? "✓ 준비 완료" : "준비 중"}
              </small>
              ${isHost&&member.uid!==window.guildFirebase.uid&&room.status==="waiting"?`<button type="button" class="gm-room-danger" data-kick-player="${escapeHTML(member.uid)}">강퇴</button>`:""}
            </div>
          `;
        }).join("")}
      </div>

      <div class="mafia-waiting-actions">
        <button id="toggleMafiaReady">
          ${myPlayer?.ready ? "준비 취소" : "준비 완료"}
        </button>
        <button id="leaveMafiaRoom" class="secondary">방 나가기</button>
        ${isHost&&room.status==="waiting"?'<button type="button" id="deleteCurrentMafiaRoom" class="gm-room-danger">방 삭제</button>':""}
      </div>

      <div class="mafia-waiting-message">
        ${isHost
          ? "👑 방장입니다. 5명 이상 모이고 모두 준비하면 게임을 시작할 수 있어요."
          : "방장이 게임을 시작할 때까지 기다려 주세요."
        }
      </div>

      <p class="hint">
        참가자들의 아바타는 각자의 프로필 설정을 기준으로 표시돼.
      </p>
    </div>
  `;

  gameBody.querySelectorAll("[data-kick-player]").forEach(b=>{
    b.onclick=async()=>{
      const target=b.dataset.kickPlayer,who=room.players?.[target]?.nickname||"플레이어";
      if(!confirm(who+"님을 이 방에서 강제 퇴장시킬까?"))return;
      b.disabled=true;try{await window.guildFirebase.kickMafiaPlayer(room.roomId,target);}
      catch(e){alert(e.message||"강제 퇴장 실패");}finally{b.disabled=false;}
    };
  });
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

  const deleteButton=$("#deleteCurrentMafiaRoom");
  if(deleteButton)deleteButton.onclick=async()=>{
    if(!confirm("방을 삭제하면 참가자 전원이 퇴장해. 삭제할까?"))return;
    gmLeavingRoom=true;deleteButton.disabled=true;
    try{
      await window.guildFirebase.deleteMafiaRoom(room.roomId);gmForgetRoom(room.roomId);
      if(roomUnsubscribe){roomUnsubscribe();roomUnsubscribe=null;}
      currentRoomId=null;mafiaHome();
    }catch(e){alert(e.message||"방 삭제 실패");}
    finally{gmLeavingRoom=false;deleteButton.disabled=false;}
  };
  $("#leaveMafiaRoom").onclick = async () => {
    if (!confirm("정말 방에서 나갈까?")) return;

    try {
      const leavingId = currentRoomId;
      gmLeavingRoom=true;
      await window.guildFirebase.leaveMafiaRoom(leavingId);
      gmForgetRoom(leavingId);

      if (roomUnsubscribe) {
        roomUnsubscribe();
        roomUnsubscribe = null;
      }

      currentRoomId = null;
      mafiaHome();
    } catch (error) {
      alert(error.message || "방 나가기 실패");
    } finally { gmLeavingRoom=false; }
  };
}

/* =================================
   Firebase 연결
================================= */

function connectGuildFirebase() {
  if (firebaseConnected || !window.guildFirebase) return;

  firebaseConnected = true;

  console.log("GANGMINI 연결 완료");

  startLobbyChat();
  startPublicTitleSync();

  if (presenceUnsubscribe) presenceUnsubscribe();
  if (profilesUnsubscribe) profilesUnsubscribe();

  presenceUnsubscribe = window.guildFirebase.listenPresence(data => {
    currentPresence = data || {};
    renderMembers(currentPresence, currentProfiles);
  });

  profilesUnsubscribe = window.guildFirebase.listenProfiles(data => {
    currentProfiles = data || {};
    renderMembers(currentPresence, currentProfiles);

    if(currentRoomId&&gmLastWaitingRoom?.roomId===currentRoomId&&modal.classList.contains("open")){
      const signature=JSON.stringify(Object.values(gmLastWaitingRoom.players||{}).map(m=>[m.uid,getRoomPlayerAvatar(m)]));
      if(signature!==gmWaitingAvatarSignature)renderWaitingRoom(gmLastWaitingRoom);
    }
  });

  const profileRevision=gmAvatarRevision;
  window.guildFirebase.getMyProfile().then(profile => {
    if (profile?.avatar && profileRevision===gmAvatarRevision && !gmAvatarBusy) {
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

renderDashboard();
renderGamePortal();

console.log("GANGMINI 준비 완료");

setInterval(()=>renderMembers(currentPresence,currentProfiles),30000);

/* v7.0 Secret Forest */
const forestNodes=new Map();
const forestSeenChat=new Set(), forestBubbles=new Map();
let forestChatReady=false;
function forestReceiveChat(messages){
  const entries=Object.entries(messages||{}).sort((a,b)=>Number(a[1]?.createdAt||0)-Number(b[1]?.createdAt||0));
  for(const [id,m] of entries){
    if(forestSeenChat.has(id))continue;
    forestSeenChat.add(id);
    if(!forestChatReady||!m?.uid||!m.text)continue;
    const bubble={text:String(m.text),until:Date.now()+5000};
    forestBubbles.set(m.uid,bubble);
    forestShowBubble(m.uid);
    setTimeout(()=>{if(forestBubbles.get(m.uid)===bubble){forestBubbles.delete(m.uid);forestNodes.get(m.uid)?.querySelector('.forest-bubble')?.remove();}},5000);
  }
  forestChatReady=true;
  while(forestSeenChat.size>200)forestSeenChat.delete(forestSeenChat.values().next().value);
}
function forestShowBubble(uid){
  const n=forestNodes.get(uid), b=forestBubbles.get(uid);
  if(!n||!b||b.until<=Date.now())return;
  let el=n.querySelector('.forest-bubble');
  if(!el){el=document.createElement('span');el.className='forest-bubble';n.append(el);}
  if(el.textContent!==b.text)el.textContent=b.text;
}

/* Position updates and avatar appearance are tracked independently. */
let forestPos=null, forestTarget=null, forestKeys=new Set(), forestSent=0, forestDirty=false, forestPending=false;
const forestMap=$("#forestMap"), forestActors=$("#forestActors");
let forestSpriteSeq=0;
const forestClamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function forestLimit(x,y) {
  // Keep characters within the open foreground and away from the pond and buildings.
  y=forestClamp(y,42,94);
  const edges=[[42,23,70],[50,12,78],[68,12,87],[80,17,85],[94,25,77]];
  let i=1;while(i<edges.length-1&&y>edges[i][0])i++;
  const a=edges[i-1],b=edges[i],t=(y-a[0])/(b[0]-a[0]);
  return {x:forestClamp(x,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t),y};
}
// Drive the gait from the movement loop, not a CSS animation or a database update.
function forestAvatar(n,av){
  const sprite=n.firstElementChild;
  sprite.innerHTML=pixelCharacter(av);
  n._forestRig=null;
  n._gait=0;
  const svg=sprite.querySelector('svg');
  if(!svg)return;
  const ns='http://www.w3.org/2000/svg', id='gm-forest-rig-'+(++forestSpriteSeq);
  const make=(name,attrs={})=>{const el=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
  const art=make('g',{id});
  for(const child of [...svg.children])art.append(child);
  const defs=make('defs');defs.append(art);
  const use=()=>make('use',{href:'#'+id});
  const body=make('g');
  const idle=use();body.append(idle);
  const fullLength=['robe','dress','trench','sailor','armor'].includes(av.outfit);
  let steps=null,left=null,right=null,hip=1615;
  if(!fullLength){
    const slice=(suffix,x,y,w,h)=>{
      const clip=make('clipPath',{id:id+suffix,clipPathUnits:'userSpaceOnUse'});
      clip.append(make('rect',{x,y,width:w,height:h}));defs.append(clip);
      // Clip before transforming, so the entire visible leg travels with its pose.
      const outer=make('g'),inner=make('g',{'clip-path':'url(#'+id+suffix+')'});
      inner.append(use());outer.append(inner);return outer;
    };
    steps=make('g',{display:'none'});
    left=slice('-left',0,hip,1024,2048-hip);
    right=slice('-right',1024,hip,1024,2048-hip);
    const upper=slice('-upper',0,0,2048,hip+48);
    steps.append(left,right,upper);body.append(steps);
  }
  svg.append(defs,body);
  n._forestRig={body,idle,steps,left,right,hip,active:false};
}
function forestAnimate(n,moving,dt){
  n.classList.toggle('walking',moving);
  const r=n._forestRig;
  if(!r)return;
  if(!moving){
    if(r.active){
      r.body.removeAttribute('transform');
      r.idle.removeAttribute('display');
      if(r.steps){r.steps.setAttribute('display','none');r.left.removeAttribute('transform');r.right.removeAttribute('transform');}
      r.active=false;
    }
    n._gait=0;
    return;
  }
  if(!r.active){
    r.active=true;
    if(r.steps){r.idle.setAttribute('display','none');r.steps.removeAttribute('display');}
  }
  n._gait=(n._gait+dt*2.35)%1;
  // Alternate a raised leg and a planted leg; the actual SVG geometry changes.
  const phase=n._gait*2*Math.PI, stride=Math.cos(phase);
  const bounce=24+52*Math.abs(Math.sin(phase));
  const lean=stride*3.1;
  r.body.setAttribute('transform','translate(0 '+(-bounce).toFixed(1)+') rotate('+lean.toFixed(2)+' 1024 1790)');
  if(r.steps){
    const leg=(node,x,v)=>{
      const lift=Math.max(0,v),extend=1-.44*lift;
      const swing=v*13;
      node.setAttribute('transform','translate('+x+' '+r.hip+') rotate('+swing.toFixed(2)+') scale(1 '+extend.toFixed(3)+') translate('+(-x)+' '+(-r.hip)+')');
    };
    leg(r.left,900,stride);leg(r.right,1148,-stride);
  }
}
function forestRender(presence,profiles){
  if(!forestActors)return;
  const active=new Set();
  for(const [uid,data] of Object.entries(presence||{})){
    if(!data?.online||Date.now()-Number(data.lastSeen||0)>=3600000)continue;
    active.add(uid);
    const mine=uid===window.guildFirebase?.uid;
    const seed=[...uid].reduce((a,c)=>a+c.charCodeAt(0),0);
    const raw=data.forest||{x:35+seed%31,y:66+seed%15,dir:1};
    const pos={...forestLimit(Number(raw.x)||50,Number(raw.y)||75),dir:raw.dir===-1?-1:1};
    if(mine&&!forestPos){forestPos={...pos};forestDirty=true;}
    let n=forestNodes.get(uid);
    if(!n){
      n=document.createElement('div');n.className='forest-actor';
      n.innerHTML='<div class="forest-sprite"></div><span class="forest-name"></span>';
      n._display={...pos};n._target={...pos};forestActors.append(n);forestNodes.set(uid,n);
    }
    const av={...avatarDefaults,...profiles[uid]?.avatar};
    const sig=JSON.stringify(Object.keys(avatarDefaults).map(k=>av[k]));
    if(n.dataset.avatar!==sig){n.dataset.avatar=sig;forestAvatar(n,av);}
    const name=n.querySelector(".forest-name"), label=(data.nickname||'플레이어')+(mine?' · 나':'');
    if(name.textContent!==label)name.textContent=label;
    if(!mine)n._target=pos;
    else forestPaint(n,forestPos);
    forestShowBubble(uid);
  }
  for(const [uid,n] of forestNodes)if(!active.has(uid)){n.remove();forestNodes.delete(uid);}
  const status=$('#forestStatus');
  if(window.guildFirebase&&status.textContent==='연결 중…')status.textContent='숲에 연결됨';
}
function forestPaint(n,p){
  n.style.left=p.x+'%';n.style.top=p.y+'%';n.style.zIndex=String(Math.round(p.y));n.firstElementChild.style.setProperty('--face',p.dir);
}
const forestKeyMap={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};
function forestStop(){forestKeys.clear();forestTarget=null;}
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(!forestKeyMap[k]||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)||e.target.isContentEditable||modal.classList.contains('open')||document.querySelector('dialog[open]')||document.activeElement!==forestMap)return;
  e.preventDefault();forestKeys.add(k);forestTarget=null;
});
window.addEventListener('keyup',e=>forestKeys.delete(e.key.toLowerCase()));
window.addEventListener('blur',forestStop);
forestMap.addEventListener('blur',forestStop);
$('#lobbyChatInput').addEventListener('focus',forestStop);
function forestChatCollapse(collapsed){$('#forestChat').classList.toggle('collapsed',collapsed);$('#forestChatToggle').textContent=collapsed?'펼치기':'접기';$('#forestChatToggle').setAttribute('aria-expanded',String(!collapsed));}
$('#forestChatToggle').onclick=()=>forestChatCollapse(!$('#forestChat').classList.contains('collapsed'));
if(matchMedia('(max-width:600px)').matches)forestChatCollapse(true);
forestMap.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('#forestChat'))return;
  forestMap.focus({preventScroll:true});const r=forestMap.getBoundingClientRect();
  forestTarget=forestLimit((e.clientX-r.left)/r.width*100,(e.clientY-r.top)/r.height*100);
});
$('#forestGame').onclick=()=>$('.game-grid [data-game="mafia"]')?.click();
let forestTick=performance.now();
function forestFrame(t){
  const dt=Math.min(.05,Math.max(0,(t-forestTick)/1000));forestTick=t;
  if(forestPos&&window.guildFirebase){
    if(modal.classList.contains('open')||document.querySelector('dialog[open]'))forestStop();
    const aspect=Math.max(.2,forestMap.clientHeight/Math.max(1,forestMap.clientWidth));
    let dx=0,dy=0;
    for(const k of forestKeys){dx+=forestKeyMap[k][0];dy+=forestKeyMap[k][1];}
    if(forestTarget&&!dx&&!dy){
      dx=forestTarget.x-forestPos.x;dy=(forestTarget.y-forestPos.y)*aspect;
      if(Math.hypot(dx,dy)<.20){forestTarget=null;dx=dy=0;}
    }
    const len=Math.hypot(dx,dy), local=forestNodes.get(window.guildFirebase.uid);
    let moving=false;
    if(len&&local){
      const step=Math.min(20*dt,forestTarget?len:Infinity);
      const next=forestLimit(forestPos.x+dx/len*step,forestPos.y+dy/len*step/aspect);
      moving=Math.hypot(next.x-forestPos.x,(next.y-forestPos.y)*aspect)>.0001;
      if(moving){Object.assign(forestPos,next);if(Math.abs(dx)>.01)forestPos.dir=dx<0?-1:1;forestDirty=true;forestPaint(local,forestPos);}
      else if(forestTarget)forestTarget=null;
    }
    if(local)forestAnimate(local,moving,dt);
    for(const [key,n] of forestNodes){
      if(key===window.guildFirebase.uid)continue;
      const a=n._display,b=n._target;if(!a||!b)continue;
      const dist=Math.hypot(b.x-a.x,(b.y-a.y)*aspect);
      const f=dist<.07?1:Math.min(1,dt*13);
      a.x+=(b.x-a.x)*f;a.y+=(b.y-a.y)*f;a.dir=b.dir;
      forestAnimate(n,dist>.12,dt);
      forestPaint(n,a);
    }
    if(forestDirty&&!forestPending&&t-forestSent>180){
      forestDirty=false;forestPending=true;forestSent=t;
      window.guildFirebase.moveForest(forestPos.x,forestPos.y,forestPos.dir).then(()=>{const el=$('#forestStatus');if(el.textContent!=='숲에 연결됨')el.textContent='숲에 연결됨';}).catch(e=>{console.error(e);$('#forestStatus').textContent='이동 동기화 실패: '+(e.code||e.message);}).finally(()=>forestPending=false);
    }
  }
  requestAnimationFrame(forestFrame);
}
requestAnimationFrame(forestFrame);
if(window.guildFirebase)connectGuildFirebase();
