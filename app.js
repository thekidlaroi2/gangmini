import {createTestGame,prepareTestRound,testGuess,testWord,TEST_UID} from "./speed-quiz-test.mjs?v=9.7";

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
      #forestMap .forest-overhead{position:absolute;left:0;bottom:100%;width:100%;display:flex;justify-content:center;pointer-events:none;z-index:5}
      #forestMap .forest-overhead .gm-public-title{
        flex:none;width:max-content;max-width:min(155px,38vw);text-align:center;
        background:rgba(34,24,48,.94);border:1px solid var(--gm-public-title-color);
        color:var(--gm-public-title-color)!important;box-shadow:0 2px 3px #20152955;
        font-size:clamp(10px,1vw,12px)!important;line-height:1.35;
        padding:2px 8px;margin-bottom:2px;border-radius:12px;word-break:keep-all;
      }
      #forestMap .forest-overhead .gm-public-title-hero{box-shadow:0 0 6px #c891ff99}
      #forestMap .forest-overhead .gm-public-title:not([hidden])~.forest-bubble{bottom:calc(100% + 4px)}
      #forestMap.photo-no-names .forest-overhead{visibility:hidden}
      @media(max-width:600px){#forestMap .forest-overhead .gm-public-title{padding:1px 5px}}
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
  window.guildSound = sound = !sound;
  $("#soundBtn").textContent = sound
    ? "♫ 사운드"
    : "♪ 사운드 OFF";
};

$("#saveName").onclick = async () => {
  const newName = $("#playerName").value.trim().slice(0, 12);

  const next=newName||"플레이어";
  try{
    if(window.guildFirebase)await window.guildFirebase.updateNickname(next);
    player=next;
    $("#playerName").value=player;
    localStorage.setItem("guildPlayer",player);
  }catch(error){
    $("#playerName").value=player;
    console.error(error);
    return alert("닉네임 저장 중 오류가 발생했어.");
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
      swatch=window.GangminiExpansion?.tint?.[avatar.outfit] ? "#"+window.GangminiExpansion.tint[avatar.outfit].map(v=>v.toString(16).padStart(2,"0")).join("") : ({school:"#4c445a",suit:"#3b373f",armor:"#707683",dress:"#b495bf",leather:"#433f47",track:"#664677",robe:"#694976",tee:"#f2e9e1",zip:"#b497bf",work:"#856454",trench:"#b9976b",sailor:"#35516c",overalls:"#507b8a",astronaut:"#d9e1de"})[avatar.outfit]||hex;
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
        <strong>${escapeHTML(player)} <button type="button" class="gmRename" aria-label="닉네임 수정">수정</button></strong>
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
          <strong>${escapeHTML(player)} <button type="button" class="gmRename" aria-label="닉네임 수정">수정</button></strong>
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

  dashboard.querySelectorAll(".gmRename").forEach(button=>button.onclick=e=>{
    e.stopPropagation();
    const value=prompt("변경할 닉네임을 입력해 줘. (1~12자)",player)?.trim();
    if(!value||value===player)return;
    if(value.length>12)return alert("닉네임은 12자까지 가능해.");
    $("#playerName").value=value;
    $("#saveName").click();
  });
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
    id: "speedquiz",
    icon: "⚡",
    name: "스피드퀴즈",
    tag: "4~10인 · 2인 팀전",
    description: "설명자와 정답자가 함께 15점을 모아 승리해!",
    status: "PLAY NOW",
    ready: true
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
  grid.querySelectorAll('[data-game="speedquiz"]').forEach(button=>button.onclick=()=>sqOpen());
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

// v8.5: emotes still travel through the existing realtime channel, but only
// ordinary messages and group-photo invitations appear in the public chat log.
let forestLobbyVisibleSignature=null;
function forestVisibleLobbyMessages(messages){
  return Object.fromEntries(Object.entries(messages||{}).filter(([,message])=>{
    const emote=forestEmoteFromText(message?.text);
    return !emote||emote.tone==="photo";
  }));
}
function startLobbyChat() {
  if (!window.guildFirebase || lobbyUnsubscribe) return;

  lobbyUnsubscribe = window.guildFirebase.listenLobbyChat(messages => {
    // Feed every event to the forest first, including hidden chat emotes.
    forestReceiveChat(messages);
    const visible=forestVisibleLobbyMessages(messages);
    const signature=JSON.stringify(visible);
    if(signature!==forestLobbyVisibleSignature){
      renderMessages($("#lobbyMessages"),visible);
      forestLobbyVisibleSignature=signature;
    }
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
      <div class="chat-member" data-member-uid="${escapeHTML(uid)}">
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
const forestSeenChat=new Set(), forestBubbles=new Map(),forestEmoteStates=new Map();
const forestEmoteCatalog=Object.freeze({
  hello:{icon:"👋",label:"안녕하세요!",message:"🌿 👋 안녕하세요!",tone:"hello",duration:4200},
  heart:{icon:"💗",label:"좋아해요!",message:"🌿 💗 좋아해요!",tone:"heart",duration:4200},
  cheer:{icon:"😆",label:"신나요!",message:"🌿 😆 신나요!",tone:"cheer",duration:4200},
  dance:{icon:"♫",label:"춤추자!",message:"🌿 💃 춤추자!",tone:"dance",duration:6500},
  photo:{icon:"📷",label:"사진 찍어요!",message:"🌿 📷 다 같이 사진 찍어요!",tone:"photo",duration:5000}
});
let forestChatReady=false,forestLastEmote=0;
function forestEmoteFromText(text){
  return Object.values(forestEmoteCatalog).find(e=>e.message===text)||null;
}
function forestReceiveChat(messages){
  const entries=Object.entries(messages||{}).sort((a,b)=>Number(a[1]?.createdAt||0)-Number(b[1]?.createdAt||0));
  for(const [id,m] of entries){
    if(forestSeenChat.has(id))continue;
    forestSeenChat.add(id);
    if(!forestChatReady||!m?.uid||!m.text)continue;
    const emote=forestEmoteFromText(m.text);
    if(emote){
      if(Number(m.createdAt)>0&&Date.now()-Number(m.createdAt)>15000)continue;
      forestApplyEmote(m.uid,emote);
    }else forestSetBubble(m.uid,{text:String(m.text),until:Date.now()+5000});
  }
  forestChatReady=true;
  while(forestSeenChat.size>200)forestSeenChat.delete(forestSeenChat.values().next().value);
}
function forestSetBubble(uid,bubble){
  forestBubbles.set(uid,bubble);forestShowBubble(uid);
  setTimeout(()=>{
    if(forestBubbles.get(uid)===bubble){
      forestBubbles.delete(uid);forestNodes.get(uid)?.querySelector(".forest-bubble")?.remove();
    }
  },Math.max(0,bubble.until-Date.now()));
}
function forestApplyEmote(uid,emote){
  const until=Date.now()+emote.duration;
  const state={tone:emote.tone,until};
  forestEmoteStates.set(uid,state);
  forestSetBubble(uid,{text:emote.icon+" "+emote.label,tone:emote.tone,until});
  setTimeout(()=>{if(forestEmoteStates.get(uid)===state)forestEmoteStates.delete(uid);},emote.duration+100);
}
function forestShowBubble(uid){
  const n=forestNodes.get(uid), b=forestBubbles.get(uid);
  if(!n||!b||b.until<=Date.now())return;
  let el=n.querySelector(".forest-bubble");
  if(!el){el=document.createElement("span");n.querySelector(".forest-overhead").append(el);}
  el.className="forest-bubble"+(b.tone?" forest-emote forest-emote-"+b.tone:"");
  if(el.textContent!==b.text)el.textContent=b.text;
}
function forestActionMessage(text){
  const el=$("#forestActionStatus");if(!el)return;
  el.textContent=text;
  if(text)setTimeout(()=>{if(el.textContent===text)el.textContent="";},5500);
}
async function forestSendEmote(key){
  const emote=forestEmoteCatalog[key],fb=window.guildFirebase;
  if(!emote||!fb){forestActionMessage("숲에 연결될 때까지 기다려 줘.");return;}
  if(Date.now()-forestLastEmote<1100)return;
  forestLastEmote=Date.now();
  try{await fb.sendLobbyMessage(emote.message);forestApplyEmote(fb.uid,emote);}
  catch(error){forestActionMessage("감정표현 전송 실패: "+(error.message||"다시 시도해 줘."));}
}

/* Position updates and avatar appearance are tracked independently. */
let forestPos=null, forestTarget=null, forestRestTarget=null, forestKeys=new Set(), forestSent=0, forestDirty=false, forestPending=false;
const forestRestSeats=[
  {x:40.6,y:40.5},{x:45.8,y:39.4},{x:55.5,y:39.4},{x:60.7,y:40.5},{x:48.6,y:41.45},{x:53.0,y:41.45}
];
function forestRestSeat(pos){
  return pos&&forestRestSeats.find(s=>Math.abs(Number(pos.x)-s.x)<.008&&Math.abs(Number(pos.y)-s.y)<.008)||null;
}
function forestPickRestSeat(){
  if(!forestPos)return null;
  const me=window.guildFirebase?.uid;
  const available=forestRestSeats.filter(s=>![...Object.entries(currentPresence||{})].some(([uid,data])=>uid!==me&&data?.online&&Date.now()-Number(data.lastSeen||0)<3600000&&forestRestSeat(data.forest)===s));
  return available.sort((a,b)=>Math.hypot(a.x-forestPos.x,a.y-forestPos.y)-Math.hypot(b.x-forestPos.x,b.y-forestPos.y))[0]||null;
}
function forestUpdateRestButton(){
  const button=$("#forestRestButton");if(!button)return;
  const resting=!!forestRestSeat(forestPos)&&!forestTarget;
  const text=resting?"🔥 일어나기":forestRestTarget?"🔥 이동 중 · 취소":"🔥 모닥불에서 쉬기";
  if(button.textContent!==text)button.textContent=text;
  const pressed=String(resting||!!forestRestTarget);if(button.getAttribute("aria-pressed")!==pressed)button.setAttribute("aria-pressed",pressed);
}
function forestToggleRest(){
  if(!forestPos||!window.guildFirebase){forestActionMessage("숲에 연결될 때까지 기다려 줘.");return;}
  if(forestRestTarget){forestStop();forestUpdateRestButton();return;}
  if(forestRestSeat(forestPos)){
    forestKeys.clear();forestRestTarget=null;
    forestTarget={x:forestPos.x,y:43.5};forestMap.focus({preventScroll:true});forestUpdateRestButton();return;
  }
  const seat=forestPickRestSeat();
  if(!seat){forestActionMessage("모닥불 주변이 가득 찼어. 잠시 뒤 다시 시도해 줘.");return;}
  forestMap.focus({preventScroll:true});forestKeys.clear();
  forestRestTarget=seat;forestTarget={...seat};forestUpdateRestButton();
}
const forestMap=$("#forestMap"), forestActors=$("#forestActors");
let forestSpriteSeq=0;
const forestClamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function forestLimit(x,y) {
  // The small open arc in front of the campfire is now walkable.
  if(y<42&&x>=39&&x<=62)return {x:forestClamp(x,39,62),y:forestClamp(y,39,42)};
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
  const fullLength=['robe','dress','trench','sailor','armor','varsity','hanbok','tennis','pinafore','puffer','cardigan_skirt','knight_cape','sailor_peacoat','idol_stage'].includes(av.outfit);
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
  if(!r.active||r.steps?.getAttribute('display')==='none'){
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
function forestPose(n,moving,dt,resting,uid){
  const emote=forestEmoteStates.get(uid);
  const liveEmote=emote&&emote.until>Date.now()?emote:null;
  const dancing=!!liveEmote&&liveEmote.tone==="dance"&&!moving&&!resting;
  const sitting=!!resting&&!moving;
  const r=n._forestRig;
  if(n._forestPose==="rest"&&(!sitting||n._poseRig!==r)&&r){r.active=true;forestAnimate(n,false,dt);}
  if(sitting){
    if(n._forestPose!=="rest"||n._poseRig!==r){
      forestAnimate(n,false,dt);
      if(r){
        r.body.setAttribute("transform",r.steps?"translate(0 115)":"translate(0 180) translate(1024 1900) scale(1 .9) translate(-1024 -1900)");
        if(r.steps){
          r.idle.setAttribute("display","none");r.steps.removeAttribute("display");
          r.left.setAttribute("transform","translate(900 "+r.hip+") rotate(22) scale(1 .55) translate(-900 "+(-r.hip)+")");
          r.right.setAttribute("transform","translate(1148 "+r.hip+") rotate(-22) scale(1 .55) translate(-1148 "+(-r.hip)+")");
        }
      }
    }
    n._forestPose="rest";n._poseRig=r;
  }else{
    forestAnimate(n,moving||dancing,dt);
    if(dancing&&r){
      const phase=n._gait*Math.PI*2;
      r.body.setAttribute("transform","translate("+ (Math.sin(phase)*76).toFixed(1)+" "+(-50-Math.abs(Math.cos(phase))*120).toFixed(1)+") rotate("+ (Math.sin(phase)*13).toFixed(1)+" 1024 1740)");
    }else if(!moving&&r&&liveEmote&&(liveEmote.tone==="hello"||liveEmote.tone==="heart"||liveEmote.tone==="cheer")){
      const time=Date.now()/1000;
      r.body.setAttribute("transform","translate(0 "+(-Math.abs(Math.sin(time*8))*65).toFixed(1)+") rotate("+ (Math.sin(time*8)*4).toFixed(1)+" 1024 1800)");
      r.active=true; // the normal idle path will reset the transform when the emote ends
    }
    n._forestPose=dancing?"dance":moving?"walk":"idle";n._poseRig=r;
  }
  n.classList.toggle("walking",moving);
  n.classList.toggle("resting",sitting);
  n.classList.toggle("dancing",dancing);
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
      n.dataset.uid=uid;n.setAttribute("role","button");n.tabIndex=0;
      n.innerHTML='<div class="forest-sprite"></div><span class="forest-name"></span><div class="forest-overhead">'+gmTitleSlot(uid)+'</div>';
      n._display={...pos};n._target={...pos};forestActors.append(n);forestNodes.set(uid,n);
    }
    const av={...avatarDefaults,...profiles[uid]?.avatar};
    const sig=JSON.stringify(Object.keys(avatarDefaults).map(k=>av[k]));
    if(n.dataset.avatar!==sig){n.dataset.avatar=sig;forestAvatar(n,av);}
    const name=n.querySelector(".forest-name"), label=(data.nickname||'플레이어')+(mine?' · 나':'');
    if(name.textContent!==label){name.textContent=label;n.setAttribute("aria-label",label+" 프로필");}
    if(!mine)n._target=pos;
    else forestPaint(n,forestPos);
    forestShowBubble(uid);
  }
  for(const [uid,n] of forestNodes)if(!active.has(uid)){n.remove();forestNodes.delete(uid);forestEmoteStates.delete(uid);forestBubbles.delete(uid);}
  const status=$('#forestStatus');
  if(window.guildFirebase&&status.textContent==='연결 중…')status.textContent='숲에 연결됨';
}
function forestPaint(n,p){
  const side=p.x<9?"right":p.x>91?"left":p.dir===-1?"right":"left";
  if(n.dataset.petSide!==side)n.dataset.petSide=side;
  if(n.dataset.petDir!==String(p.dir))n.dataset.petDir=p.dir;
  n.style.left=p.x+'%';n.style.top=p.y+'%';n.style.zIndex=String(Math.round(p.y));n.firstElementChild.style.setProperty('--face',p.dir);
}
const forestKeyMap={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};
function forestStop(){forestKeys.clear();forestTarget=null;forestRestTarget=null;}
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(!forestKeyMap[k]||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)||e.target.isContentEditable||modal.classList.contains('open')||document.querySelector('dialog[open]')||document.activeElement!==forestMap)return;
  e.preventDefault();forestKeys.add(k);forestTarget=null;forestRestTarget=null;
});
window.addEventListener('keyup',e=>forestKeys.delete(e.key.toLowerCase()));
window.addEventListener('blur',forestStop);
forestMap.addEventListener('blur',()=>forestKeys.clear());
$('#lobbyChatInput').addEventListener('focus',forestStop);
function forestChatCollapse(collapsed){$('#forestChat').classList.toggle('collapsed',collapsed);$('#forestChatToggle').textContent=collapsed?'펼치기':'접기';$('#forestChatToggle').setAttribute('aria-expanded',String(!collapsed));}
$('#forestChatToggle').onclick=()=>forestChatCollapse(!$('#forestChat').classList.contains('collapsed'));
if(matchMedia('(max-width:600px)').matches)forestChatCollapse(true);
forestMap.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest("#forestChat,.forest-actor,[data-forest-control]"))return;
  forestMap.focus({preventScroll:true});const r=forestMap.getBoundingClientRect();
  forestKeys.clear();forestRestTarget=null;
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
      if(Math.hypot(dx,dy)<.20){
        if(forestRestTarget){Object.assign(forestPos,forestRestTarget);forestDirty=true;}
        forestRestTarget=null;forestTarget=null;dx=dy=0;
      }
    }
    const len=Math.hypot(dx,dy), local=forestNodes.get(window.guildFirebase.uid);
    let moving=false;
    if(len&&local){
      const step=Math.min(20*dt,forestTarget?len:Infinity);
      const next=forestLimit(forestPos.x+dx/len*step,forestPos.y+dy/len*step/aspect);
      moving=Math.hypot(next.x-forestPos.x,(next.y-forestPos.y)*aspect)>.0001;
      if(moving){Object.assign(forestPos,next);if(Math.abs(dx)>.01)forestPos.dir=dx<0?-1:1;forestDirty=true;forestPaint(local,forestPos);}
      else if(forestTarget&&dt>0){forestTarget=null;forestRestTarget=null;}
    }
    if(local){
      forestPaint(local,forestPos);
      forestPose(local,moving,dt,!!forestRestSeat(forestPos)&&!forestTarget,window.guildFirebase.uid);
      forestUpdateRestButton();
    }
    for(const [key,n] of forestNodes){
      if(key===window.guildFirebase.uid)continue;
      const a=n._display,b=n._target;if(!a||!b)continue;
      const dist=Math.hypot(b.x-a.x,(b.y-a.y)*aspect);
      const f=dist<.07?1:Math.min(1,dt*13);
      a.x+=(b.x-a.x)*f;a.y+=(b.y-a.y)*f;a.dir=b.dir;
      forestPose(n,dist>.12,dt,dist<=.12&&!!forestRestSeat(b),key);
      forestPaint(n,a);
    }
    if(forestDirty&&!forestPending&&t-forestSent>180){
      forestDirty=false;forestPending=true;forestSent=t;
      window.guildFirebase.moveForest(forestPos.x,forestPos.y,forestPos.dir).then(()=>{const el=$('#forestStatus');if(el.textContent!=='숲에 연결됨')el.textContent='숲에 연결됨';}).catch(e=>{console.error(e);$('#forestStatus').textContent='이동 동기화 실패: '+(e.code||e.message);}).finally(()=>forestPending=false);
    }
  }
  requestAnimationFrame(forestFrame);
}

/* v8.4: social interactions, shared lighting and group photos. */
function forestOpenProfile(uid){
  const data=currentPresence[uid];if(!data?.online||Date.now()-Number(data.lastSeen||0)>=3600000)return;
  const mine=uid===window.guildFirebase?.uid,name=data.nickname||"플레이어";
  const profile=currentProfiles[uid]||{};
  const av={...avatarDefaults,...(mine?avatar:profile.avatar)};
  const row=[...document.querySelectorAll("#chatMemberList .chat-member")].find(n=>n.dataset.memberUid===uid);
  const level=row?.querySelector(".gm-level-mini")?.textContent?.trim()||"";
  const dialog=$("#forestProfileDialog"),content=$("#forestProfileContent");
  forestStop();
  content.innerHTML='<div class="forest-profile-avatar" data-pet-user="'+escapeHTML(uid)+'">'+pixelCharacter(av)+'</div><div class="forest-profile-name">'+escapeHTML(name)+'</div>'+gmTitleSlot(uid)+(level?'<div class="forest-profile-level">'+escapeHTML(level)+'</div>':'')+'<p class="forest-profile-online">● 접속 중'+(mine?' · 나':'')+'</p><button type="button" id="forestProfileAction">'+(mine?'🐻 아바타 꾸미기':'💌 귓속말 보내기')+'</button>';
  $("#forestProfileAction").onclick=()=>{
    dialog.close();
    if(mine){forestSetPhotoMode(false);gmScrollToProfile();}
    else if(window.guildFirebase&&currentPresence[uid]?.online){forestSetPhotoMode(false);openWhisper(uid,name);}
    else forestActionMessage("길드원이 오프라인 상태야.");
  };
  if(!dialog.open)dialog.showModal();
}
forestActors.addEventListener("click",e=>{const actor=e.target.closest(".forest-actor");if(actor&&!forestPhotoActive)forestOpenProfile(actor.dataset.uid);});
forestActors.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){const actor=e.target.closest(".forest-actor");if(actor&&!forestPhotoActive){e.preventDefault();forestOpenProfile(actor.dataset.uid);}}});
$("#forestProfileClose").onclick=()=>$("#forestProfileDialog").close();
$("#forestProfileDialog").addEventListener("close",()=>{$("#forestProfileContent").replaceChildren();});
document.querySelectorAll("[data-forest-emote]").forEach(b=>b.onclick=()=>{forestSendEmote(b.dataset.forestEmote);forestMap.focus({preventScroll:true});});
$("#forestRestButton").onclick=forestToggleRest;

// Everybody sees the same ten-minute cycle when their clocks agree.
const forestDaySmooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function forestDayState(ms){
  const s=((ms%600000)+600000)%600000/1000;
  if(s<210)return {label:"☀️ 낮",night:0,warm:0};
  if(s<270){const t=(s-210)/60;return {label:"🌇 노을",night:forestDaySmooth(t),warm:Math.sin(t*Math.PI)};}
  if(s<510)return {label:"🌙 밤",night:1,warm:0};
  const t=(s-510)/90;return {label:"🌤️ 새벽",night:1-forestDaySmooth(t),warm:Math.sin(t*Math.PI)*.65};
}
function forestDrawLights(ms=Date.now()){
  const canvas=$("#forestLights"),phase=$("#forestPhase");
  const state=forestDayState(ms);
  if(phase.textContent!==state.label)phase.textContent=state.label;
  phase.dataset.phase=state.night>.7?"night":state.warm>.1?"warm":"day";
  const c=canvas.getContext("2d");if(!c)return;
  const w=canvas.width,h=canvas.height;
  c.clearRect(0,0,w,h);
  c.save();c.scale(w/1672,h/941);
  if(state.warm>.001){
    const sunset=c.createLinearGradient(0,0,1672,941);
    sunset.addColorStop(0,"rgba(255,132,47,"+(.22*state.warm)+")");
    sunset.addColorStop(1,"rgba(158,79,111,"+(.10*state.warm)+")");
    c.fillStyle=sunset;c.fillRect(0,0,1672,941);
  }
  if(state.night>.001){
    const dark=c.createLinearGradient(0,0,0,941);
    dark.addColorStop(0,"rgba(15,28,68,"+(.69*state.night)+")");
    dark.addColorStop(1,"rgba(27,42,77,"+(.49*state.night)+")");
    c.fillStyle=dark;c.fillRect(0,0,1672,941);
    // Light pools around the visible windows, lanterns and central campfire.
    const lamps=[[168,153,95],[305,134,77],[113,286,97],[528,155,70],[848,269,125],[1069,148,76],[1195,194,100],[1320,123,89],[1510,441,82],[1410,785,85]];
    c.globalCompositeOperation="destination-out";
    for(const [x,y,r] of lamps){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,"rgba(0,0,0,.88)");g.addColorStop(.36,"rgba(0,0,0,.45)");g.addColorStop(1,"rgba(0,0,0,0)");
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    c.globalCompositeOperation="source-over";
    for(const [x,y,r] of lamps){
      const g=c.createRadialGradient(x,y,0,x,y,r*.85);
      g.addColorStop(0,"rgba(255,194,91,"+(.25*state.night)+")");g.addColorStop(1,"rgba(255,171,65,0)");
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
  }
  c.restore();
}
forestDrawLights();
setInterval(()=>{if(!document.hidden)forestDrawLights();},1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)forestDrawLights();});

let forestPhotoActive=false,forestPhotoShowNames=true,forestPhotoTicket=0,forestPhotoUrl=null;
function forestSetPhotoMode(on){
  forestPhotoActive=!!on;forestPhotoTicket++;
  forestMap.classList.toggle("photo-mode",forestPhotoActive);
  forestMap.classList.toggle("photo-no-names",forestPhotoActive&&!forestPhotoShowNames);
  $("#forestPhotoTools").hidden=!forestPhotoActive;
  $("#forestPhotoMode").setAttribute("aria-pressed",String(forestPhotoActive));
  $("#forestPhotoMode").textContent=forestPhotoActive?"📷 사진 모드 종료":"📷 사진 모드";
  $("#forestPhotoCountdown").hidden=true;
  $("#forestPhotoShoot").disabled=false;
  forestStop();
  if(on){forestMap.focus({preventScroll:true});forestActionMessage("길드원들과 원하는 위치에 모인 뒤 3초 촬영을 눌러 줘.");}
}
$("#forestPhotoMode").onclick=()=>forestSetPhotoMode(!forestPhotoActive);
$("#forestPhotoExit").onclick=()=>forestSetPhotoMode(false);
$("#forestPhotoNames").onclick=()=>{
  forestPhotoShowNames=!forestPhotoShowNames;
  forestMap.classList.toggle("photo-no-names",!forestPhotoShowNames);
  $("#forestPhotoNames").textContent=forestPhotoShowNames?"이름 숨기기":"이름 표시";
  $("#forestPhotoNames").setAttribute("aria-pressed",String(forestPhotoShowNames));forestMap.focus({preventScroll:true});
};
$("#forestPhotoInvite").onclick=()=>{forestSendEmote("photo");forestMap.focus({preventScroll:true});};
$("#forestPhotoClose").onclick=()=>$("#forestPhotoDialog").close();
$("#forestPhotoDialog").addEventListener("close",()=>{
  $("#forestPhotoPreview").removeAttribute("src");
  $("#forestPhotoDownload").removeAttribute("href");
  if(forestPhotoUrl){URL.revokeObjectURL(forestPhotoUrl);forestPhotoUrl=null;}
});
function forestPhotoCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
function forestPhotoImage(href){
  return new Promise((resolve,reject)=>{
    let url;try{url=new URL(href,document.baseURI);}catch(e){reject(e);return;}
    if(url.origin!==location.origin&&!url.href.startsWith("data:image/")){reject(new Error("지원하지 않는 이미지 주소"));return;}
    const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error("사진용 이미지를 불러오지 못했어."));i.src=url.href;
  });
}
function forestPhotoTransform(ctx,transform){
  for(const match of (transform||"").matchAll(/([a-z]+)\(([^)]*)\)/gi)){
    const a=match[2].trim().split(/[\s,]+/).map(Number);
    if(match[1]==="translate")ctx.translate(a[0],a[1]||0);
    else if(match[1]==="scale")ctx.scale(a[0],a[1]??a[0]);
    else if(match[1]==="rotate"){const x=a[1]||0,y=a[2]||0;ctx.translate(x,y);ctx.rotate(a[0]*Math.PI/180);ctx.translate(-x,-y);}
  }
}
function forestPhotoActorSnapshot(){
  const map=forestMap.getBoundingClientRect();
  const scaleX=1672/map.width,scaleY=941/map.height;
  const rectOf=el=>{const r=el.getBoundingClientRect();return {x:(r.left-map.left)*scaleX,y:(r.top-map.top)*scaleY,w:r.width*scaleX,h:r.height*scaleY};};
  return [...forestNodes.values()].map(n=>{
    const sprite=n.querySelector(".forest-sprite"),name=n.querySelector(".forest-name"),rig=n._forestRig;
    const badge=n.querySelector(".forest-overhead .gm-public-title:not([hidden])");
    const title=badge?{...rectOf(badge),text:badge.textContent,color:badge.style.getPropertyValue("--gm-public-title-color")}:null;
    return {title,sprite:rectOf(sprite),name:rectOf(name),label:name.textContent,dir:Number(sprite.style.getPropertyValue("--face"))===-1?-1:1,z:Number(n.style.zIndex)||0,
      layers:[...sprite.querySelectorAll("svg image")].map(i=>i.getAttribute("href")).filter(Boolean),
      body:rig?.body.getAttribute("transform")||"",steps:!!rig?.steps&&rig.steps.getAttribute("display")!=="none",
      left:rig?.left?.getAttribute("transform")||"",right:rig?.right?.getAttribute("transform")||"",hip:rig?.hip||1615};
  }).sort((a,b)=>a.z-b.z);
}
async function forestCapturePhoto(){
  const all=forestPhotoActorSnapshot(),showNames=forestPhotoShowNames;
  const output=forestPhotoCanvas(1672,941),ctx=output.getContext("2d");
  const overlays=["forestFx","forestLights"].map(id=>{
    const canvas=$("#"+id),copy=forestPhotoCanvas(1672,941);
    if(canvas.width&&canvas.height)copy.getContext("2d").drawImage(canvas,0,0,1672,941);
    return copy;
  });
  // Copy layers and poses at shutter time, before waiting for image decoding.
  const cache=new Map(),load=url=>{if(!cache.has(url))cache.set(url,forestPhotoImage(url));return cache.get(url);};
  const [background,characters]=await Promise.all([
    load("./assets/secret-forest-v74.png"),
    Promise.all(all.map(async a=>{
      if(!a.layers.length)throw new Error("캐릭터 준비가 끝난 뒤 다시 촬영해 줘.");
      const imgs=await Promise.all(a.layers.map(load)),art=forestPhotoCanvas(512,512),c=art.getContext("2d");
      c.imageSmoothingEnabled=false;
      imgs.forEach(img=>{const size=Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height),w=512*(img.naturalWidth||img.width)/size,h=512*(img.naturalHeight||img.height)/size;c.drawImage(img,(512-w)/2,(512-h)/2,w,h);});
      return art;
    }))
  ]);
  ctx.drawImage(background,0,0,1672,941);
  overlays.forEach(c=>ctx.drawImage(c,0,0));
  all.forEach((a,index)=>{
    const {x,y,w,h}=a.sprite,art=characters[index];
    ctx.save();ctx.fillStyle="rgba(23,38,22,.27)";ctx.beginPath();ctx.ellipse(x+w/2,y+h*.93,w*.20,h*.046,0,0,2*Math.PI);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(x+(a.dir<0?w:0),y);ctx.scale(a.dir*w/2048,h/2048);ctx.imageSmoothingEnabled=false;
    forestPhotoTransform(ctx,a.body);
    const draw=()=>ctx.drawImage(art,0,0,2048,2048);
    if(a.steps){
      const piece=(x,y,w,h,t)=>{ctx.save();forestPhotoTransform(ctx,t);ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();draw();ctx.restore();};
      piece(0,a.hip,1024,2048-a.hip,a.left);piece(1024,a.hip,1024,2048-a.hip,a.right);piece(0,0,2048,a.hip+48,"");
    }else draw();
    ctx.restore();
    if(showNames&&a.title){
      const t=a.title,tw=Math.max(32,t.w),th=Math.min(45,t.h),tx=Math.max(1,Math.min(1671-tw,x+w/2-tw/2)),ty=Math.max(1,t.y+t.h-th);
      ctx.save();ctx.beginPath();ctx.roundRect(tx,ty,tw,th,th/2);
      ctx.fillStyle="rgba(34,24,48,.94)";ctx.fill();ctx.strokeStyle=t.color;ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=t.color;ctx.font="900 "+Math.round(th*.56)+"px Noto Sans KR, sans-serif";
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(t.text,tx+tw/2,ty+th/2,tw-12);ctx.restore();
    }
    if(showNames&&a.label){
      const font=Math.max(14,Math.min(25,a.name.h*.64));ctx.save();ctx.font="bold "+font+"px Jua, Noto Sans KR, sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
      const max=235,characters=[...a.label],lines=[];let line="";
      for(const ch of characters){if(line&&ctx.measureText(line+ch).width>max-20){lines.push(line);line=ch;}else line+=ch;}if(line)lines.push(line);
      const bw=Math.min(max,Math.max(...lines.map(s=>ctx.measureText(s).width))+18),bh=lines.length*(font+3)+10,cx=Math.max(bw/2+2,Math.min(1670-bw/2,x+w/2)),by=Math.max(2,Math.min(939-bh,a.name.y));
      ctx.fillStyle="rgba(255,249,232,.94)";ctx.beginPath();ctx.roundRect(cx-bw/2,by,bw,bh,7);ctx.fill();
      ctx.fillStyle="#344d39";lines.forEach((s,i)=>ctx.fillText(s,cx,by+5+font/2+i*(font+3)));ctx.restore();
    }
  });
  return new Promise((resolve,reject)=>output.toBlob(b=>b?resolve(b):reject(new Error("PNG 저장에 실패했어.")),"image/png"));
}
async function forestTakePhoto(){
  if(!forestPhotoActive||$("#forestPhotoShoot").disabled)return;
  if(!forestNodes.size){forestActionMessage("숲에 연결된 다음 촬영해 줘.");return;}
  const ticket=++forestPhotoTicket,button=$("#forestPhotoShoot"),count=$("#forestPhotoCountdown");
  button.disabled=true;count.hidden=false;forestMap.focus({preventScroll:true});
  // The countdown is local so no one else's movement or chat is interrupted.
  try{
    for(let i=3;i>0;i--){if(ticket!==forestPhotoTicket||!forestPhotoActive)return;count.textContent=String(i);await new Promise(r=>setTimeout(r,1000));}
    if(ticket!==forestPhotoTicket||!forestPhotoActive)return;
    count.textContent="📸";
    const blob=await forestCapturePhoto();
    if(ticket!==forestPhotoTicket||!forestPhotoActive)return;
    if(forestPhotoUrl)URL.revokeObjectURL(forestPhotoUrl);
    forestPhotoUrl=URL.createObjectURL(blob);
    $("#forestPhotoPreview").src=forestPhotoUrl;
    const link=$("#forestPhotoDownload");link.href=forestPhotoUrl;link.download="GANGMINI-forest-"+new Date().toISOString().replace(/[:.]/g,"-")+".png";
    forestStop();$("#forestPhotoDialog").showModal();
  }catch(error){if(ticket===forestPhotoTicket)forestActionMessage("촬영 실패: "+(error.message||"다시 시도해 줘."));}
  finally{if(ticket===forestPhotoTicket){count.hidden=true;button.disabled=false;}}
}
$("#forestPhotoShoot").onclick=forestTakePhoto;

const sqWordPool=Object.freeze(["사자","호랑이","치타","표범","재규어","코끼리","기린","하마","코뿔소","얼룩말","캥거루","코알라","판다","북극곰","불곰","반달가슴곰","늑대","여우","사막여우","하이에나","사슴","노루","고라니","순록","낙타","알파카","라마","염소","송아지","젖소","황소","당나귀","돼지","멧돼지","토끼","산토끼","다람쥐","청설모","햄스터","고슴도치","두더지","비버","수달","너구리","라쿤","스컹크","원숭이","침팬지","고릴라","오랑우탄","나무늘보","개미핥기","박쥐","오리너구리","펭귄","타조","독수리","부엉이","올빼미","까마귀","까치","참새","비둘기","제비","갈매기","백조","오리","거위","병아리","앵무새","공작","홍학","두루미","황새","딱따구리","문어","오징어","낙지","해파리","불가사리","해마","고래","돌고래","상어","가오리","거북이","악어","도마뱀","이구아나","카멜레온","개구리","두꺼비","잠자리","나비","무당벌레","사마귀","메뚜기","매미","귀뚜라미","개미","꿀벌","나방","거미","지렁이","달팽이","가재","새우","소라","조개","전복","멸치","참치","연어","고등어","갈치","광어","복어","아귀","장어","김밥","떡볶이","순대","어묵","라면","우동","짜장면","짬뽕","탕수육","볶음밥","비빔밥","삼계탕","갈비탕","설렁탕","곰탕","뼈해장국","순두부찌개","김치찌개","된장찌개","부대찌개","청국장","감자탕","육개장","미역국","콩나물국","떡국","만둣국","칼국수","수제비","냉면","막국수","잔치국수","비빔국수","잡채","불고기","제육볶음","삼겹살","목살","닭갈비","닭발","찜닭","치킨","돈가스","함박스테이크","햄버거","피자","핫도그","샌드위치","토스트","타코","부리토","파스타","리조또","스테이크","초밥","회덮밥","포케","카레","오므라이스","유부초밥","주먹밥","소떡소떡","튀김","만두","군만두","찐빵","호빵","붕어빵","호떡","풀빵","계란빵","꽈배기","도넛","와플","팬케이크","크루아상","바게트","식빵","베이글","모닝빵","소금빵","마카롱","케이크","쿠키","브라우니","푸딩","젤리","초콜릿","사탕","솜사탕","팝콘","아이스크림","빙수","요거트","그릭요거트","주스","우유","두유","코코아","커피","녹차","홍차","보리차","수정과","식혜","누룽지","잡곡밥","달걀말이","계란찜","오징어볶음","낙지볶음","김치전","해물파전","감자전","동그랑땡","떡갈비","계란후라이","군고구마","군밤","꽃게탕","간장게장","양념게장","소갈비찜","오리구이","막창","곱창","닭꼬치","꼬치어묵","물냉면","비빔냉면","사과","바나나","딸기","포도","수박","참외","멜론","복숭아","자두","살구","체리","파인애플","키위","망고","오렌지","레몬","자몽","블루베리","라즈베리","석류","무화과","홍시","곶감","대추","유자","용과","코코넛","아보카도","토마토","방울토마토","오이","호박","단호박","가지","피망","파프리카","고추","양파","마늘","대파","쪽파","부추","상추","깻잎","양배추","배추","브로콜리","콜리플라워","당근","감자","고구마","옥수수","버섯","느타리버섯","팽이버섯","표고버섯","양송이버섯","우엉","연근","도라지","콩나물","숙주나물","시금치","미나리","고사리","완두콩","강낭콩","검은콩","땅콩","아몬드","호두","캐슈넛","도토리","민들레","장미","튤립","해바라기","백합","코스모스","국화","벚꽃","매화","개나리","진달래","수국","연꽃","무궁화","라벤더","안개꽃","선인장","다육식물","대나무","소나무","은행나무","단풍나무","버드나무","자작나무","느티나무","참나무","야자나무","전나무","연필","샤프","볼펜","만년필","지우개","형광펜","색연필","크레파스","물감","팔레트","스케치북","공책","일기장","노트북","책꽂이","책상","의자","가위","테이프","스테이플러","클립","계산기","복사기","프린터","칠판","분필","화이트보드","지구본","지도","나침반","망원경","현미경","돋보기","일회용컵","종이컵","텀블러","물병","주전자","냄비","프라이팬","국자","뒤집개","도마","수저","젓가락","포크","나이프","접시","밥그릇","공기","컵받침","쟁반","전자레인지","오븐","밥솥","토스터","믹서기","냉장고","냉동고","정수기","식기세척기","세탁기","건조기","청소기","다리미","선풍기","에어컨","가습기","제습기","공기청정기","헤어드라이어","전기장판","보일러","전화기","리모컨","텔레비전","스피커","헤드폰","이어폰","마이크","키보드","마우스","모니터","충전기","보조배터리","랜턴","손전등","알람시계","손목시계","벽시계","거울","칫솔","치약","비누","샴푸","린스","수건","휴지","면봉","손톱깎이","우산","장우산","우비","장화","슬리퍼","운동화","구두","부츠","샌들","양말","장갑","목도리","모자","야구모자","안경","선글라스","지갑","가방","배낭","손가방","캐리어","열쇠","자물쇠","옷걸이","빨래집게","커튼","이불","베개","매트리스","소파","쿠션","방석","카펫","깔개","쓰레기통","빗자루","걸레","양동이","대야","바구니","장난감","인형","봉제인형","로봇","퍼즐","블록","주사위","트럼프카드","보드게임","액자","꽃병","화분","유리병","물뿌리개","호루라기","풍선","리본","양초","성냥","라이터","자전거헬멧","안전모","보호대","운동복","수영복","한복","정장","코트","패딩","후드티","티셔츠","셔츠","니트","조끼","재킷","청바지","반바지","치마","원피스","운동화끈","단추","지퍼","벨트","반지","목걸이","팔찌","귀걸이","머리핀","머리띠","손거울","버스","택시","기차","지하철","전철","고속열차","비행기","헬리콥터","열기구","범선","요트","페리","잠수함","카누","뗏목","자동차","구급차","소방차","경찰차","트럭","덤프트럭","포클레인","지게차","불도저","오토바이","자전거","킥보드","전동킥보드","스쿠터","인라인스케이트","스케이트보드","케이블카","곤돌라","승강기","에스컬레이터","엘리베이터","정류장","역무실","공항","항구","선착장","터미널","횡단보도","신호등","건널목","육교","지하도","철길","터널","다리","고가도로","고속도로","주차장","주유소","휴게소","세차장","기차역","지하철역","도로표지판","운전면허","교통카드","안전벨트","핸들","타이어","와이퍼","브레이크","내비게이션","엔진","번호판","기름통","우체국","소방서","경찰서","구청","시청","동사무소","주민센터","법원","도서관","학교","유치원","어린이집","대학교","체육관","운동장","수영장","병원","약국","보건소","치과","은행","편의점","슈퍼마켓","백화점","마트","시장","빵집","카페","음식점","식당","분식집","횟집","보드게임카페","사진관","미용실","이발소","세탁소","목욕탕","찜질방","미술관","박물관","갤러리","영화관","공연장","콘서트장","놀이공원","동물원","수족관","식물원","공원","산책로","캠핑장","펜션","호텔","모텔","게스트하우스","정원","광장","분수대","전망대","놀이시설","롤러코스터","회전목마","관람차","범퍼카","바이킹","귀신의집","워터파크","스키장","볼링장","당구장","탁구장","축구장","야구장","농구장","테니스장","골프장","의사","간호사","치과의사","약사","수의사","간호조무사","경찰관","소방관","군인","해군","공군","구조대원","판사","검사","변호사","기자","아나운서","방송작가","감독","영화배우","배우","가수","래퍼","작곡가","피아니스트","바이올리니스트","지휘자","댄서","화가","조각가","디자이너","패션디자이너","건축가","사진작가","만화가","소설가","시인","번역가","통역사","성우","유튜버","스트리머","프로게이머","심판","축구선수","야구선수","농구선수","배구선수","테니스선수","수영선수","마라톤선수","스키선수","스케이트선수","코치","운동선수","마술사","광대","코미디언","모델","요리사","제빵사","바리스타","영양사","식당주인","농부","어부","양봉가","목수","정원사","미용사","이발사","재단사","수선사","보석세공사","청소부","택배기사","배달원","버스기사","택시기사","기관사","조종사","승무원","선장","항해사","잠수부","정비사","전기기사","용접공","건설노동자","연구원","과학자","천문학자","기상캐스터","교수","선생님","교장선생님","학생","대학생","사서","은행원","회계사","세무사","보험설계사","공무원","회사원","비서","경비원","안내원","가이드","호텔리어","상담사","프로그래머","개발자","게임기획자","엔지니어","로봇공학자","발명가","고고학자","탐정","우주비행사","축구","야구","농구","배구","족구","테니스","배드민턴","탁구","골프","볼링","당구","수영","다이빙","서핑","스키","스노보드","스케이트","피겨스케이팅","쇼트트랙","스피드스케이팅","아이스하키","컬링","하키","럭비","핸드볼","펜싱","태권도","유도","레슬링","복싱","검도","양궁","사격","승마","체조","리듬체조","육상","마라톤","높이뛰기","멀리뛰기","원반던지기","창던지기","철봉","평행봉","뜀틀","줄넘기","달리기","걷기","산책","조깅","등산","자전거타기","캠핑","낚시","요가","필라테스","플랭크","스쿼트","팔굽혀펴기","윗몸일으키기","턱걸이","덤벨","바벨","러닝머신","훌라후프","줄다리기","릴레이","계주","숨바꼭질","술래잡기","무궁화꽃이피었습니다","사방치기","공기놀이","딱지치기","팽이치기","구슬치기","고무줄놀이","윷놀이","제기차기","연날리기","종이접기","색칠하기","그림그리기","독서","글쓰기","일기쓰기","사진촬영","노래부르기","춤추기","악기연주","뜨개질","자수","바느질","요리","베이킹","정리정돈","설거지","청소","빨래","장보기","영화감상","관람","관측","수집","피크닉","산림욕","여행","드라이브","운동회","체육대회","학교축제","체험학습","졸업식","입학식","생일파티","소풍","결혼식","돌잔치","생일케이크","새해인사","크리스마스","어린이날","어버이날","추석","설날","할로윈","한라산","백두산","지리산","설악산","북한산","무등산","남산","에베레스트","알프스","로키산맥","후지산","태평양","대서양","인도양","북극","남극","제주도","울릉도","독도","한강","낙동강","영산강","금강","섬진강","백록담","경복궁","덕수궁","창덕궁","남산타워","광화문","광안대교","한강공원","해운대","광안리","남이섬","전주한옥마을","숭례문","석굴암","불국사","첨성대","독립기념관","에펠탑","개선문","루브르박물관","오페라하우스","피사의사탑","콜로세움","만리장성","자금성","타지마할","피라미드","스핑크스","자유의여신상","빅벤","타임스스퀘어","그랜드캐니언","나이아가라폭포","아마존","사하라사막","사막","오아시스","바닷가","해변","모래사장","바다","호수","계곡","폭포","연못","샘물","개울","밀림","정글","초원","평야","목장","농장","논밭","언덕","산꼭대기","동굴","반도","해협","항만","절벽","협곡","빙하","빙산","화산","분화구","사화산","온천","모래언덕","바위","돌멩이","자갈","모래","진흙","잔디","이끼","나뭇잎","나뭇가지","나무뿌리","솔방울","열매","천둥","번개","소나기","장마","태풍","폭우","폭설","우박","눈송이","안개","이슬","서리","구름","무지개","바람","돌풍","허리케인","회오리바람","햇빛","일출","일몰","노을","보름달","초승달","반달","별똥별","은하수","별자리","혜성","우주","블랙홀","천왕성","해왕성","토성","목성","화성","금성","수성","지구","태양","행성","인공위성","우주선","로켓","우주정거장","두통","감기","독감","치통","복통","멀미","코피","재채기","딸꾹질","하품","기침","콧물","열사병","상처","반창고","붕대","체온계","주사기","청진기","엑스레이","안대","마스크","체중계","소독약","비타민","건강검진","예방접종","양치질","세수","목욕","샤워","손씻기","가글","낮잠","잠꼬대","악몽","알람","기상","취침","기지개","숨쉬기","심장","박동","맥박","위장","소장","대장","간장","콩팥","갈비뼈","척추","무릎","발목","손목","팔꿈치","어깨","허리","목덜미","발가락","손가락","엄지","검지","중지","약지","새끼손가락","이마","눈썹","속눈썹","콧등","입술","앞니","송곳니","어금니","머리카락","손톱","발톱","주근깨","보조개","점퍼","여드름","눈물","웃음","미소","울음","분노","행복","슬픔","공포","질투","설렘","긴장","자신감","용기","우정","사랑","감사","약속","비밀","소원","희망","추억","기억","꿈나라","상상력","호기심","집중력","순발력","기억력","승리","패배","무승부","응원","박수","우승","은메달","금메달","동메달","트로피","상장","졸업장","기념사진","눈사람","눈싸움","눈썰매","얼음썰매","빙판","썰매","스노우볼","벚꽃놀이","단풍놀이","불꽃놀이","불꽃","별빛","달빛","햇살","나무그늘","그림자","오로라","유리창","유리구슬","비눗방울","비행기모형","종이비행기","종이배","종이학","종이인형","종이왕관","물총","물풍선","공기총","물레방아","풍차","풍향계","바람개비","종소리","초인종","문손잡이","창문","현관문","담벼락","벽돌","기와","지붕","다락방","지하실","거실","침실","욕실","화장실","부엌","주방","베란다","발코니","복도","계단","현관","현관등","식탁","조명등","전구","스탠드","전등","형광등","샹들리에","테이블","식물","화단","텐트","침낭","캠핑카","모닥불","바비큐","숯불","불판","캠프파이어","돗자리","피크닉바구니","아이스박스","해먹","등산복","등산화","등산스틱","낚싯대","낚싯바늘","낚시줄","어항","낚시터","뜰채","그물","물고기","거울방","도서카드","학생증","여권","신분증","자동차키","카드지갑","명함","지폐","동전","저금통","금고","봉투","편지","우표","엽서","택배","상자","포장지","선물상자","쇼핑백","비닐봉지","장바구니","바느질바늘","실타래","자석","초시계","저울","줄자","체력장","모래시계","숫자판","비밀번호","바코드","암호","열쇠고리","트램펄린","실내놀이터","색종이","악보","리코더","하모니카","오카리나","기타","전자기타","우쿨렐레","피아노","바이올린","첼로","콘트라베이스","트럼펫","트롬본","클라리넷","플루트","색소폰","장구","꽹과리","가야금","거문고","대금","단소","탬버린","캐스터네츠","실로폰","멜로디언","드럼","심벌즈","마림바","메트로놈","지휘봉","오케스트라","합창단","공연","무대","조명","음표","박자","멜로디","리듬","가사","악기","콘서트","축제","음악회","연극","뮤지컬","서커스","마임","인형극","그림자극","가면","가면무도회","연주회","예매","연습실","녹음실","수학","국어","영어","과학","사회","역사","지리","도덕","음악","미술","체육","기술가정","정보","한문","한국사","물리","화학","생물","지구과학","산수","구구단","덧셈","뺄셈","곱셈","나눗셈","분수","소수","원주율","사각형","삼각형","직사각형","정사각형","오각형","육각형","타원","원기둥","정육면체","각도기","컴퍼스","격자무늬","가로줄","세로줄","대각선","평행선","수직선","도형","그래프","좌표","정답지","오답노트","시험지","답안지","시험공부","숙제","과제","교과서","참고서","문제집","사전","백과사전","소설","동화","만화책","그림책","위인전","수필","시집","잡지","신문","도서대출","독후감","발표","토론","연설","말하기","읽기","듣기","쓰기","받아쓰기","단어장","암기","창작","과학실","미술실","음악실","교무실","교실","급식실","교장실","양호실","보건실","도서실","사물함","신발장","시간표","책가방","도시락","필통","연필깎이","책갈피","이름표","교복","체육복","급식","우유팩","방학","숙제장","개학","수업","종례","조회","쉬는시간","점심시간","교실청소","짝꿍","반장","부반장","학급회","동아리","동문회","수능","중간고사","기말고사","모의고사","학원","독서실","스터디카페","장학금","수료증","성적표","학교종","학교버스","체험활동","수련회","수학여행"]);

/* v9.2: Speed Quiz stage. The avatar renderer remains the same as the plaza. */
const sqDialog=$("#sqDialog"),sqBody=$("#sqBody"),sqStatus=$("#sqStatus");
const sqColors=["rose","blue","green","amber","violet"];
const sqLetters=["A","B","C","D","E"];
let sqRoomId=null,sqRoom=null,sqListOff=null,sqRoomOff=null,sqSecretOff=null,sqInputsOff=null,sqSecret=null,sqMatchId=null,sqView="",sqRenderKey="",sqEventSeq=0,sqPumpBusy=false,sqPumpAgain=false,sqSession=0,sqSending=false,sqPending=null,sqLogSign="",sqLastAck="";
const sqApi=()=>window.guildFirebase?.speedQuiz;
let sqTest=null,sqTestTimer=null;
const sqMe=()=>sqTest?TEST_UID:window.guildFirebase?.uid;
const sqKey=room=>Object.keys(room?.slots||{}).find(key=>room.slots[key]?.uid===sqMe());
const sqName=i=>sqLetters[i]+"팀";
const sqIndex=key=>Math.floor(Number(key.slice(1))/2);
const sqAmExplainer=room=>{const key=sqKey(room);return key&&Number(key.slice(1))%2===0;};
const sqStorage=()=> "gangminiSpeedQuizRoom:"+sqMe();
const sqText=t=>escapeHTML(t);
function sqNotice(t=""){sqStatus.textContent=t;}
function sqError(e){console.error("Speed Quiz:",e);sqNotice(/permission|denied/i.test(e?.code+" "+e?.message)?"접근 권한이 없어. Firebase에 v9.2 스피드퀴즈 전용 규칙을 추가했는지 확인해 줘.":e?.message||"연결에 실패했어. 다시 시도해 줘.");}

/* v9.3 waiting-room channels: stable chat element while seats/ready change. */
let sqChatState=null;
function sqDisposeWaitingChat(){
  const s=sqChatState;if(!s)return;sqChatState=null;
  Object.values(s.offs).forEach(off=>{try{off?.()}catch{}});
  s.el.remove();
}
function sqWaitingChatMount(room){
  const epoch=String(room.createdAt),key=room.roomId+":"+epoch;
  if(sqChatState?.key!==key)sqDisposeWaitingChat();
  let s=sqChatState;
  if(!s){
    const el=document.createElement("section");el.className="sq-wait-chat";
    el.innerHTML='<header><h3>💬 대기방 채팅</h3><div class="sq-chat-tabs" role="group" aria-label="채팅 채널"><button data-sq-channel="room" type="button">방 채팅</button><button data-sq-channel="lobby" type="button">길드 라운지</button><button data-sq-channel="whisper" type="button">귓속말</button></div></header><label class="sq-chat-target" hidden>받는 사람 <select aria-label="귓속말 상대"></select></label><div class="sq-wait-log" role="log" aria-live="polite"></div><form class="sq-wait-form"><input maxlength="300" autocomplete="off" placeholder="메시지를 입력해 줘." aria-label="채팅 메시지"><button type="submit">전송</button></form><p class="sq-wait-status" role="status"></p>';
    s=sqChatState={key,el,room,epoch,tab:"room",target:"",offs:{},messages:{},drafts:{},unread:{},sign:{},busy:false};
    el.querySelectorAll("[data-sq-channel]").forEach(b=>b.onclick=()=>sqChatSelect(s,b.dataset.sqChannel));
    el.querySelector("select").onchange=e=>{s.drafts[sqChatKey(s)]=el.querySelector("input").value;s.target=e.target.value;sqChatPaint(s,true);};
    el.querySelector("input").oninput=e=>{s.drafts[sqChatKey(s)]=e.target.value;};
    el.querySelector("form").onsubmit=e=>{e.preventDefault();sqChatSend(s);};
    sqChatWire(s,"room",(fn,err)=>sqApi().listenWaitingChat(room.roomId,epoch,fn,err));
    sqChatWire(s,"lobby",fn=>window.guildFirebase.listenLobbyChat(fn));
  }
  s.room=room;
  const select=s.el.querySelector("select"),members=Object.values(room.slots||{}).filter(p=>p.uid!==sqMe());
  const signature=JSON.stringify(members.map(p=>[p.uid,p.nickname]));
  if(signature!==s.memberSignature){
    s.memberSignature=signature;select.innerHTML=members.length?members.map(p=>'<option value="'+sqText(p.uid)+'">'+sqText(p.nickname)+'</option>').join(""):'<option value="">다른 참가자 없음</option>';
    if(!members.some(p=>p.uid===s.target))s.target=members[0]?.uid||"";
    select.value=s.target;
    for(const channel of Object.keys(s.offs)){if(channel.startsWith("w:")&&!members.some(p=>"w:"+p.uid===channel)){s.offs[channel]?.();delete s.offs[channel];delete s.messages[channel];}}
    for(const p of members)sqChatWire(s,"w:"+p.uid,fn=>window.guildFirebase.listenWhisper(p.uid,fn));
  }
  if(s.el.parentElement!==sqBody)sqBody.append(s.el);
  sqChatPaint(s,false);
}
function sqChatKey(s){return s.tab==="whisper"?"w:"+s.target:s.tab;}
function sqChatWire(s,key,listen){
  if(s.offs[key])return;
  s.offs[key]=listen(messages=>{
    if(sqChatState!==s)return;
    if(key==="lobby")messages=forestVisibleLobbyMessages(messages);
    const sign=JSON.stringify(messages||{});if(s.sign[key]===sign)return;
    const old=s.messages[key];s.messages[key]=messages||{};s.sign[key]=sign;
    if(old&&sqChatKey(s)!==key){const fresh=Object.keys(s.messages[key]).filter(k=>!(k in old)).length;s.unread[key]=(s.unread[key]||0)+fresh;}
    if(sqChatKey(s)===key)sqChatPaint(s,false);else sqChatTabs(s);
  },error=>{if(sqChatState===s){s.el.querySelector(".sq-wait-status").textContent="방 채팅 연결을 확인해 줘. Firebase v9.3 규칙이 필요해.";console.error(error);}});
}
function sqChatTabs(s){
  s.el.querySelectorAll("[data-sq-channel]").forEach(b=>{
    const channel=b.dataset.sqChannel,unread=channel==="whisper"?Object.entries(s.unread).filter(([k])=>k.startsWith("w:")).reduce((n,[,v])=>n+v,0):s.unread[channel]||0;
    b.setAttribute("aria-pressed",String(s.tab===channel));
    b.textContent=({room:"방 채팅",lobby:"길드 라운지",whisper:"귓속말"})[channel]+(unread?" ("+unread+")":"");
  });
}
function sqChatSelect(s,tab){
  if(sqChatState!==s)return;s.drafts[sqChatKey(s)]=s.el.querySelector("input").value;s.tab=tab;sqChatPaint(s,true);s.el.querySelector("input").focus();
}
function sqChatPaint(s,change){
  if(sqChatState!==s)return;
  const key=sqChatKey(s),el=s.el,log=el.querySelector(".sq-wait-log"),input=el.querySelector("input"),target=el.querySelector(".sq-chat-target"),msg=s.messages[key]||{};
  s.unread[key]=0;sqChatTabs(s);target.hidden=s.tab!=="whisper";
  const can=s.tab!=="whisper"||!!s.target;input.disabled=!can;el.querySelector('button[type="submit"]').disabled=!can||s.busy;
  if(change||s.lastKey!==key)input.value=s.drafts[key]||"";
  input.placeholder=s.tab==="room"?"대기방 참가자에게 메시지…":s.tab==="lobby"?"길드 라운지에 메시지…":"귓속말 보내기…";
  const signature=key+":"+(s.sign[key]||"");if(signature!==s.lastPaint||change){
    const follow=change||s.lastKey!==key||log.scrollHeight-log.scrollTop-log.clientHeight<45,top=log.scrollTop;
    renderMessages(log,msg);if(!follow)log.scrollTop=top;
    s.lastPaint=signature;
  }
  s.lastKey=key;
}
async function sqChatSend(s){
  if(sqChatState!==s||s.busy)return;
  const input=s.el.querySelector("input"),text=input.value.trim(),key=sqChatKey(s);if(!text)return;
  s.busy=true;sqChatPaint(s,false);const status=s.el.querySelector(".sq-wait-status");status.textContent="";
  try{
    if(s.tab==="room")await sqApi().sendWaitingChat(s.room.roomId,s.epoch,text);
    else if(s.tab==="lobby")await window.guildFirebase.sendLobbyMessage(text);
    else if(s.target)await window.guildFirebase.sendWhisper(s.target,text);
    else throw Error("귓속말 상대를 선택해 줘.");
    s.drafts[key]="";if(sqChatKey(s)===key&&input.value.trim()===text)input.value="";
  }catch(e){status.textContent=e?.message||"메시지를 보내지 못했어.";}
  finally{s.busy=false;if(sqChatState===s){sqChatPaint(s,false);if(!input.disabled)input.focus();}}
}

/* Quiz-specific short cues use the existing global sound volume and toggle. */
let sqPopupTimer=null,sqFinishTimer=null,sqLastTrayKey="",sqLastCorrectKey="",sqRewardBusy=new Set(),sqRewardResults=new Map(),sqRewardLastTry=new Map(),sqLastResultSound="";
let sqAudio=null;
function sqUnlockSound(){
  if(!sound)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  try{sqAudio??=new Audio();if(sqAudio.state==="suspended")sqAudio.resume().catch(()=>{});}catch{}
}
function sqPlay(kind){
  if(!sound)return;
  if(kind!=="quizTray"&&window.GangminiQuizSound?.play){window.GangminiQuizSound.play(kind);return;}
  const ctx=sqAudio;if(!ctx||ctx.state!=="running")return;
  const tone=(freq,end,duration,delay,volume,type="sine")=>{
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(45,end),t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+duration+.01);
  };
  // Original comic cues: one impact per question, not one loud sound per avatar.
  if(kind==="quizTray"){tone(290,90,.12,.32,.07,"triangle");tone(1220,560,.16,.32,.055,"square");tone(820,320,.20,.38,.025,"triangle");}
  else if(kind==="quizCorrect"){tone(650,830,.13,0,.065,"triangle");tone(1050,1250,.15,.13,.055,"triangle");}
  else if(kind==="quizPenalty"){tone(250,110,.17,0,.065,"triangle");}
  else if(kind==="quizWin"){tone(660,660,.19,0,.045);tone(880,880,.19,.12,.045);tone(1320,1320,.3,.24,.045);}
  else if(kind==="quizLose"){tone(320,180,.25,0,.045,"triangle");}
}
function sqCorrectPopup(m,finished=false){
  const e=m?.lastCorrect||((m?.event?.type==="correct")?m.event:null);if(!e)return;
  const key=m.id+":"+e.seq;if(key===sqLastCorrectKey)return;sqLastCorrectKey=key;
  if(Number(e.at)&&Date.now()-Number(e.at)>8000)return;
  const popup=$("#sqCorrectPopup");clearTimeout(sqPopupTimer);
  popup.hidden=false;popup.innerHTML='<span>🎉</span><strong>'+sqText(sqName(Number(e.team.slice(1))))+'이 맞혔습니다!</strong><small>정답: '+sqText(e.answer)+' · +1점</small>';
  if(!finished)sqPlay("quizCorrect");
  sqPopupTimer=setTimeout(()=>{popup.hidden=true;if(sqRoom?.status==="playing")sqRequestPump();},2000);
}
function sqRewardStorage(){return "gangminiSpeedQuizRewards:"+window.guildFirebase?.uid;}
function sqPendingRewards(){
  try{return JSON.parse(localStorage.getItem(sqRewardStorage())||"[]").filter(x=>/^[A-Z0-9]{6}$/.test(x.room)&&/^[A-Za-z0-9_-]{1,80}$/.test(x.match));}catch{return [];}
}
function sqRememberReward(room,m){
  if(room==="LOCAL"||!window.guildFirebase?.uid||!m?.id)return;
  try{const list=sqPendingRewards().filter(x=>x.match!==m.id);list.push({room,match:m.id,at:m.startedAt||Date.now()});localStorage.setItem(sqRewardStorage(),JSON.stringify(list.slice(-30)));}catch{}
}
function sqForgetReward(match){
  try{localStorage.setItem(sqRewardStorage(),JSON.stringify(sqPendingRewards().filter(x=>x.match!==match)));}catch{}
}
function sqRewardPaint(){
  const el=$("#sqRewardStatus");if(!el||sqRoom?.status!=="finished")return;
  const m=sqRoom.match,state=sqRewardResults.get(m.id),retry=$("#sqRewardRetry");
  el.textContent=state?.message||"🪙 코인 보상 지급 확인 중…";
  el.classList.toggle("paid",!!state?.done);if(retry)retry.hidden=!state?.error;
}
async function sqClaimReward(room,match,quiet=false){
  if(room==="LOCAL"||!sqApi()||sqRewardBusy.has(match)||sqRewardResults.get(match)?.done)return;
  sqRewardBusy.add(match);sqRewardLastTry.set(match,Date.now());if(!quiet){sqRewardResults.set(match,{message:"🪙 코인 보상 지급 중…"});sqRewardPaint();}
  try{
    const done=await sqApi().claimReward(room,match);
    sqRewardResults.set(match,{done:true,message:"🪙 +"+done.amount+" C · 지급 완료"});
    sqForgetReward(match);
  }catch(e){
    if(!quiet||sqRoom?.match?.id===match){sqRewardResults.set(match,{error:true,message:"코인 지급 확인 실패 · 규칙/연결 확인 후 다시 시도해 줘."});console.error("SpeedQuiz reward",e);}
  }finally{sqRewardBusy.delete(match);sqRewardPaint();}
}
async function sqRetryPastRewards(){
  if(!sqApi())return;for(const p of sqPendingRewards().sort((a,b)=>a.at-b.at))await sqClaimReward(p.room,p.match,true);
}

function sqStopMatch(){
  clearTimeout(sqFinishTimer);sqFinishTimer=null;
  sqSecretOff?.();sqInputsOff?.();sqSecretOff=sqInputsOff=null;
  sqMatchId=null;sqSecret=null;sqPending=null;sqEventSeq=0;sqLastAck="";sqLogSign="";
}
function sqStopAll(){
  clearTimeout(sqTestTimer);sqTestTimer=null;sqTest=null;
  sqDisposeWaitingChat();clearTimeout(sqPopupTimer);const pop=$("#sqCorrectPopup");if(pop)pop.hidden=true;
  sqSession++;sqListOff?.();sqRoomOff?.();sqListOff=sqRoomOff=null;sqStopMatch();
  sqRoomId=null;sqRoom=null;sqView="";sqRenderKey="";sqSending=false;sqPumpAgain=false;
}
function sqOpen(){
  sqUnlockSound();
  if(!sqDialog.open)sqDialog.showModal();
  if(sqTest)return;
  if(sqRoomId&&sqRoom){sqRenderRoom(sqRoom);return;}
  if(sqMe()){
    const saved=localStorage.getItem(sqStorage());
    if(saved&&/^[A-Z0-9]{6}$/.test(saved)){sqEnter(saved);return;}
  }
  sqHome();
}
function sqHome(){
  sqStopAll();sqNotice();sqView="home";
  sqBody.innerHTML='<div class="sq-home-banner"><div class="sq-logo-icon">⚡</div><div><h3>스피드퀴즈</h3><p>설명자와 정답자가 함께 15점을 모아 승리하세요!</p></div></div><section class="sq-test-card"><div><h3>혼자 테스트 게임</h3><p>봇과 실제 경기 화면에서 쟁반 낙하와 정답 연출을 체험해 봐. 코인과 랭킹에는 반영되지 않아.</p></div><button type="button" id="sqTestStart">🧪 테스트 게임</button></section><div class="sq-home-grid"><section class="sq-home-card"><h3>방 만들기</h3><label for="sqCapacity">참가 인원</label><select id="sqCapacity"><option value="4">4명 · 2팀</option><option value="6">6명 · 3팀</option><option value="8" selected>8명 · 4팀</option><option value="10">10명 · 5팀</option></select><button id="sqCreate" type="button">새로운 방 만들기</button></section><section class="sq-home-card"><h3>방 코드로 참가</h3><label for="sqJoinCode">6자리 방 코드</label><input id="sqJoinCode" maxlength="6" placeholder="예: AB3CDE" autocomplete="off" spellcheck="false"><button id="sqJoin" type="button">입장하기</button></section></div><div class="sq-home-card"><h3>대기 중인 방</h3><div id="sqRoomList"><p>방을 불러오는 중…</p></div></div>';
  const create=$("#sqCreate"),join=$("#sqJoin"),input=$("#sqJoinCode");
  $("#sqTestStart").onclick=()=>sqTestStart(Number($("#sqCapacity").value));
  input.oninput=()=>{input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,"");};
  create.onclick=()=>sqHomeAction(create,()=>sqApi().create(Number($("#sqCapacity").value)));
  join.onclick=()=>sqHomeAction(join,()=>sqApi().join(input.value));
  input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();join.click();}};
  if(!sqApi()){sqNotice("Firebase 연결 중… 잠시 뒤 다시 열어 줘.");create.disabled=join.disabled=true;return;}
  sqListOff=sqApi().listenRooms(rooms=>{
    const list=$("#sqRoomList");if(!list||sqView!=="home")return;
    const items=Object.values(rooms).filter(r=>r?.status==="waiting"&&r.roomId&&Date.now()-(r.updatedAt||0)<1800000).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    list.innerHTML=items.length?items.map(r=>'<div class="sq-list-room"><div><b>'+sqText(r.roomId)+'</b><small>'+sqText(Object.values(r.slots||{}).find(p=>p.uid===r.hostUid)?.nickname||"방장")+' · '+Object.keys(r.slots||{}).length+'/'+r.maxPlayers+'명</small></div><button type="button" data-sq-join="'+sqText(r.roomId)+'" '+(Object.keys(r.slots||{}).length>=r.maxPlayers?"disabled":"")+'>참가</button></div>').join(""):'<p class="sq-muted">대기 중인 방이 없어. 새 방을 만들어 보자!</p>';
    list.querySelectorAll("[data-sq-join]").forEach(b=>b.onclick=()=>sqHomeAction(b,()=>sqApi().join(b.dataset.sqJoin)));
  },sqError);
}
async function sqHomeAction(button,fn){
  if(!sqApi()){sqNotice("Firebase 연결 중이야.");return;}
  if(sqSending)return;sqSending=true;button.disabled=true;sqNotice();
  try{const id=await fn();if(sqDialog.open)sqEnter(id);}
  catch(e){sqError(e);}finally{sqSending=false;if(button.isConnected)button.disabled=false;}
}
function sqEnter(id){
  sqStopAll();sqRoomId=id;sqNotice("방에 연결 중…");sqBody.innerHTML='<p class="sq-muted">잠시 기다려 주세요.</p>';
  sqView="loading";const generation=sqSession;
  if(!sqApi()){sqHome();return;}
  sqRoomOff=sqApi().listenRoom(id,room=>{
    if(generation!==sqSession||sqRoomId!==id)return;
    if(!room||!sqKey(room)){localStorage.removeItem(sqStorage());sqHome();sqNotice("방이 삭제되었거나 이미 퇴장했어.");return;}
    sqRoom=room;localStorage.setItem(sqStorage(),id);
    if(sqStatus.textContent==="방에 연결 중…")sqNotice();
    sqRenderRoom(room);
    if(room.status==="playing"&&room.match?.refereeUid===sqMe())sqRequestPump();
  },e=>{sqError(e);sqBody.innerHTML='<button type="button" id="sqBackError">방 목록으로</button>';$("#sqBackError").onclick=()=>{localStorage.removeItem(sqStorage());sqHome();};});
}
function sqPlayerArt(p){
  if(!p)return '<div class="sq-empty-person">＋</div>';
  const av={...avatarDefaults,...(p.uid===sqMe()?avatar:sqTest?p.avatar:currentProfiles[p.uid]?.avatar)};
  return pixelCharacter(av).replace("<svg ",'<svg data-pet-user="'+escapeHTML(p.uid)+'" ');
}
function sqRoomHeader(r){
  if(r.testMode)return '<div class="sq-room-bar sq-test-bar"><div><b>🧪 테스트 게임</b><small>보상 없음 · 봇 경기</small></div><span>'+r.maxPlayers+'명 · 내가 A팀 정답자</span><button type="button" id="sqLeave">나가기</button></div>';
  return '<div class="sq-room-bar"><div><small>방 코드</small><b>'+sqText(r.roomId)+'</b><button type="button" id="sqCopyCode">복사</button></div><span>'+Object.keys(r.slots||{}).length+'/'+r.maxPlayers+'명</span><button type="button" id="sqLeave">나가기</button></div>';
}
function sqWireHeader(){
  const copy=$("#sqCopyCode");if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(sqRoomId);sqNotice("방 코드를 복사했어.");}catch{sqNotice("방 코드: "+sqRoomId);}};
  const leave=$("#sqLeave");if(leave)leave.onclick=sqLeave;
}
async function sqLeave(){
  if(sqTest){sqHome();return;}
  if(!sqRoomId){sqHome();return;}
  if(sqRoom?.status==="playing"&&!confirm("게임 중에 나가면 현재 경기가 종료돼. 나갈까?"))return;
  const id=sqRoomId;sqNotice("퇴장 중…");
  try{await sqApi().leave(id);localStorage.removeItem(sqStorage());sqHome();}
  catch(e){sqError(e);}
}
function sqRenderRoom(r){
  if(r.testMode)return; // Local matches are rendered only by the test controller.
  if(r.status==="waiting"){
    sqStopMatch();sqRenderWaiting(r);return;
  }
  if(r.status==="aborted"||r.status==="finished"){
    // Let the winning answer's impact finish on the last question as well.
    if(r.status==="finished"&&sqView==="playing"&&sqMatchId===r.match.id){
      if(!sqFinishTimer){
        sqUpdateArena(r);
        if(!sqRewardResults.get(r.match.id)?.done)sqRememberReward(r.roomId,r.match);sqClaimReward(r.roomId,r.match.id);
        const gen=sqSession,id=r.match.id;
        sqFinishTimer=setTimeout(()=>{sqFinishTimer=null;if(gen===sqSession&&sqRoom?.status==="finished"&&sqRoom.match.id===id)sqFinishRoom(sqRoom);},1400);
      }
      return;
    }
    sqFinishRoom(r);return;
  }
  if(r.status!=="playing"||!r.match)return;
  if(sqMatchId!==r.match.id){
    sqDisposeWaitingChat();sqRememberReward(r.roomId,r.match);sqStopMatch();sqMatchId=r.match.id;const m=sqMatchId,id=sqRoomId,gen=sqSession;
    if(sqAmExplainer(r))sqSecretOff=sqApi().listenSecret(id,m,p=>{if(gen===sqSession&&sqMatchId===m){sqSecret=p;sqUpdatePrompt();}},sqError);
    if(r.match.refereeUid===sqMe())sqInputsOff=sqApi().listenInputs(id,m,()=>sqRequestPump(),sqError);
  }
  if(sqView!=="playing")sqBuildArena(r);
  sqUpdateArena(r);
}
function sqFinishRoom(r){
  sqDisposeWaitingChat();sqStopMatch();sqRenderResult(r);
  if(r.status==="finished"){if(!sqRewardResults.get(r.match.id)?.done)sqRememberReward(r.roomId,r.match);sqClaimReward(r.roomId,r.match.id);sqCorrectPopup(r.match,true);}
  else sqForgetReward(r.match?.id);
}
function sqRenderWaiting(r){
  const signature=JSON.stringify([r.hostUid,r.maxPlayers,r.slots,Object.values(r.slots||{}).map(p=>currentProfiles[p.uid]?.avatar)]);if(sqView==="waiting"&&signature===sqRenderKey)return;
  sqView="waiting";sqRenderKey=signature;
  const chatInput=sqChatState?.el.querySelector("input"),chatFocus=chatInput===document.activeElement,chatSelection=chatFocus?[chatInput.selectionStart,chatInput.selectionEnd]:null;
  const current=sqKey(r),allReady=Array.from({length:r.maxPlayers},(_,i)=>r.slots?.["s"+i]?.ready).every(Boolean),host=r.hostUid===sqMe();
  sqBody.innerHTML=sqRoomHeader(r)+'<div class="sq-waiting-title"><h3>팀과 역할을 선택해 줘</h3><p>빈 자리를 눌러 이동할 수 있어. 게임 시작 후에는 역할이 고정돼.</p></div><div class="sq-wait-teams" style="--sq-teams:'+r.maxPlayers/2+'">'+Array.from({length:r.maxPlayers/2},(_,i)=>{
    return '<section class="sq-wait-team sq-'+sqColors[i]+'"><h4>'+sqName(i)+'</h4>'+[0,1].map(j=>{
      const key="s"+(i*2+j),p=r.slots?.[key],mine=p?.uid===sqMe();
      return '<button class="sq-seat'+(mine?' sq-mine':'')+'" type="button" data-sq-seat="'+key+'" '+(p&&!mine?'disabled':'')+'><span class="sq-role">'+(j===0?"설명자":"정답자")+'</span><span class="sq-wait-avatar">'+sqPlayerArt(p)+'</span><b>'+sqText(p?.nickname||"빈 자리")+'</b><small>'+(p?(p.ready?"✓ 준비 완료":"대기 중"):"선택하기")+(mine?" · 나":"")+'</small></button>';
    }).join("")+'</section>';
  }).join("")+'</div><div class="sq-wait-actions"><button id="sqReady" type="button" class="'+(r.slots[current]?.ready?"sq-active":"")+'">'+(r.slots[current]?.ready?"준비 취소":"준비 완료")+'</button>'+(host?'<button id="sqStart" type="button" '+(allReady?"":"disabled")+'>⚡ 게임 시작</button>':'<span>방장의 시작을 기다리는 중</span>')+'</div>';
  if(host&&Object.keys(r.slots||{}).length>=2){
    const options=Object.entries(r.slots).map(([key,p])=>'<option value="'+key+'">'+sqName(sqIndex(key))+' · '+(Number(key.slice(1))%2===0?"설명자":"정답자")+' · '+sqText(p.nickname)+'</option>').join("");
    const wrap=document.createElement("div");wrap.className="sq-swap";wrap.innerHTML='<label for="sqSwapA">방장 자리 교환</label><select id="sqSwapA">'+options+'</select><span>↔</span><select id="sqSwapB">'+options+'</select><button type="button" id="sqSwapConfirm">교환</button>';sqBody.querySelector(".sq-wait-actions").before(wrap);
    $("#sqSwapB").selectedIndex=1;$("#sqSwapConfirm").onclick=()=>sqAct(()=>sqApi().swap(sqRoomId,$("#sqSwapA").value,$("#sqSwapB").value));
  }
  sqWireHeader();
  sqBody.querySelectorAll("[data-sq-seat]").forEach(b=>b.onclick=()=>sqAct(()=>sqApi().select(sqRoomId,b.dataset.sqSeat)));
  $("#sqReady").onclick=()=>sqAct(()=>sqApi().ready(sqRoomId));
  if($("#sqStart"))$("#sqStart").onclick=()=>sqAct(()=>sqApi().start(sqRoomId));
  sqWaitingChatMount(r);if(chatFocus&&chatInput?.isConnected){chatInput.focus({preventScroll:true});if(chatSelection)chatInput.setSelectionRange(...chatSelection);}
}
async function sqAct(fn){if(sqSending)return;sqSending=true;sqNotice();try{await fn();}catch(e){sqError(e);}finally{sqSending=false;}}
function sqAvatarPose(container,p,sitting){
  if(!p)return;
  const av={...avatarDefaults,...(p.uid===sqMe()?avatar:sqTest?p.avatar:currentProfiles[p.uid]?.avatar)};
  forestAvatar(container,av);
  const rig=container._forestRig;if(!rig)return;
  // Reuse the plaza's component rig. Leg segments bend/inset, and the
  // whole torso drops toward the cushion or knees without discarding gear.
  rig.body.setAttribute("transform",sitting?"translate(0 140)":"translate(0 200)");
  if(rig.steps){
    rig.idle.setAttribute("display","none");rig.steps.removeAttribute("display");
    const sign=sitting?1:-1,scale=sitting?".60":".40",hip=rig.hip;
    rig.left.setAttribute("transform","translate(900 "+hip+") rotate("+(sign*27)+") scale(1 "+scale+") translate(-900 "+(-hip)+")");
    rig.right.setAttribute("transform","translate(1148 "+hip+") rotate("+(-sign*27)+") scale(1 "+scale+") translate(-1148 "+(-hip)+")");
  }else rig.body.setAttribute("transform","translate(0 190) translate(1024 1900) scale(1 .90) translate(-1024 -1900)");
}
const sqTrayArt='<span class="sq-tray-rig" aria-hidden="true"><i class="sq-tray-wire"></i><i class="sq-tray-metal"></i></span><span class="sq-tray-impact" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
function sqBuildArena(r){
  sqView="playing";sqRenderKey="";sqEventSeq=0;sqLogSign="";sqLastAck="";
  const explain=sqAmExplainer(r),myTeam=sqIndex(sqKey(r));
  sqBody.innerHTML=sqRoomHeader(r)+'<div class="sq-game-heading"><div><span id="sqRound" class="sq-round">1번째 문제</span><b id="sqRoleLabel">'+sqName(myTeam)+' · '+(explain?"설명자":"정답자")+'</b></div><span class="sq-target">15점 선취</span></div><div id="sqPrompt" class="sq-prompt"></div><div class="sq-arena-wrap"><div class="sq-arena" style="--sq-teams:'+r.maxPlayers/2+'">'+Array.from({length:r.maxPlayers/2},(_,i)=>{
    const a=r.slots["s"+(i*2)],b=r.slots["s"+(i*2+1)],mine=i===myTeam;
    return '<article class="sq-tower sq-'+sqColors[i]+(mine?" sq-my-tower":"")+'" data-tower="'+i+'"><div class="sq-bubble" data-sq-bubble="'+i+'">…</div><div class="sq-seat-name">'+sqText(a.nickname)+'</div><div class="sq-stage-avatar sq-explainer" data-sq-pose="s'+(i*2)+'"><div class="sq-sprite"></div><div class="sq-cushion"></div>'+sqTrayArt+'</div><div class="sq-pill"><div class="sq-pillar-segments">'+Array.from({length:15},(_,j)=>'<span data-segment="'+(15-j)+'"></span>').join("")+'</div><div class="sq-scorecard"><b>'+sqName(i)+'</b><strong data-sq-score="'+i+'">0</strong><small>/ 15</small><small data-sq-stat="'+i+'">정답 0 · 감점 0</small></div></div><span class="sq-correct-star" aria-hidden="true">★</span><div class="sq-stage-avatar sq-guesser" data-sq-pose="s'+(i*2+1)+'"><div class="sq-sprite"></div>'+sqTrayArt+'</div><div class="sq-seat-name">'+sqText(b.nickname)+'</div><small class="sq-guess-role">정답자'+(b.uid===sqMe()?" · 나":"")+'</small></article>';
  }).join("")+'</div></div><p id="sqRoundEvent" class="sq-event" role="status"></p><section class="sq-chatbox"><h3>💬 전체 경기 채팅</h3><div id="sqLog" class="sq-log" aria-live="polite"></div></section><form id="sqForm"><label for="sqInput">'+(explain?"설명 입력 · 모든 팀에게 공개":"정답 또는 자유 채팅 · 오답 감점 없음")+'</label><div><input id="sqInput" maxlength="120" autocomplete="off" placeholder="'+(explain?"제시어 글자를 쓰지 않고 설명해 줘!":"정답이나 하고 싶은 말을 입력해 줘!")+'"><button id="sqSend" type="submit">'+(explain?"설명 보내기":"보내기")+'</button></div></form><p id="sqFeedback" role="status" class="sq-feedback"></p>';
  if(r.testMode)sqTestMountControls();
  sqPlay("quizStart");sqBody.querySelectorAll("[data-sq-pose]").forEach(n=>sqAvatarPose(n,r.slots[n.dataset.sqPose],Number(n.dataset.sqPose.slice(1))%2===0));
  sqWireHeader();$("#sqForm").onsubmit=sqSubmit;
}
function sqUpdatePrompt(){
  if(sqView!=="playing"||!sqRoom?.match)return;
  const p=$("#sqPrompt"),m=sqRoom.match;
  let text,klass;
  if(!sqAmExplainer(sqRoom)){text=m.readyRound===m.round?"설명자들의 힌트를 보고 정답을 맞혀 줘! 자유 채팅도 가능해.":"다음 제시어 준비 중…";klass="sq-guess-prompt";}
  else if(sqSecret?.round===m.round&&m.readyRound===m.round){text='<span>나와 다른 설명자만 보는 제시어</span><strong>'+sqText(sqSecret.word)+'</strong><small>금지 글자: '+sqText([...new Set([...sqSecret.word.replace(/\s/g,"")])].join(" · "))+'</small>';klass="sq-explain-prompt";}
  else{text="제시어 준비 중…";klass="sq-guess-prompt";}
  if(p&&p.innerHTML!==text){p.innerHTML=text;p.className="sq-prompt "+klass;}
  sqUpdateInput();
}
function sqUpdateInput(){
  if(sqView!=="playing")return;
  const m=sqRoom?.match,valid=sqRoom?.status==="playing"&&m?.round===m?.readyRound&&(!sqAmExplainer(sqRoom)||sqSecret?.round===m?.round);
  const input=$("#sqInput"),send=$("#sqSend");if(!input||!send)return;
  input.disabled=!valid;send.disabled=!valid||sqSending||!!sqPending;
}
function sqUpdateArena(r){
  const m=r.match;$("#sqRound").textContent=m.round+"번째 문제";
  const ack=m.acks?.[sqMe()];
  if(ack&&ack.id!==sqLastAck){sqLastAck=ack.id;if(sqPending===ack.id)sqPending=null;const messages={hint:"설명을 보냈어!",correct:"정답! +1점",wrong:"메시지 전송",talk:"채팅을 보냈어!",forbidden:"금지 글자 사용! -1점 (설명은 공개하지 않았어.)",stale:"이미 다른 팀이 맞혔어. 새 문제를 풀어 줘.",invalid:"올바른 내용을 입력해 줘."};$("#sqFeedback").textContent=messages[ack.type]||"";}
  sqBody.querySelectorAll("[data-tower]").forEach(n=>{
    const i=Number(n.dataset.tower),team="t"+i,s=m.stats?.[team]||{score:0,correct:0,penalties:0},hint=m.hints?.[team];
    const bubble=n.querySelector(".sq-bubble"),text=hint?.round===m.round?hint.text:"…";
    if(bubble.textContent!==text)bubble.textContent=text;
    n.querySelector("[data-sq-score]").textContent=s.score;
    n.querySelector("[data-sq-stat]").textContent="정답 "+s.correct+" · 감점 "+s.penalties;
    n.querySelectorAll("[data-segment]").forEach(el=>el.classList.toggle("filled",Number(el.dataset.segment)<=s.score));
    n.classList.toggle("sq-matchpoint",s.score===14);
  });
  const e=m.event;
  if(e&&e.seq!==sqEventSeq){
    sqEventSeq=e.seq;const i=Number(e.team.slice(1)),n=sqBody.querySelector('[data-tower="'+i+'"]'),msg=$("#sqRoundEvent");
    if(e.type==="forbidden"){msg.textContent=sqName(i)+" 금지 글자 사용 · -1점";sqPlay("quizPenalty");sqAnimate(n,"sq-forbidden");}
  }
  sqCelebrateAnswer(m);
  sqCorrectPopup(m);
  const log=Object.values(m.log||{}).sort((a,b)=>a.seq-b.seq);
  const sign=JSON.stringify(log);if(sign!==sqLogSign){
    sqLogSign=sign;const node=$("#sqLog"),follow=node.scrollHeight-node.scrollTop-node.clientHeight<45,top=node.scrollTop;
    node.innerHTML=log.length?log.map(h=>'<div class="sq-log-line sq-'+sqColors[Number(h.team.slice(1))]+(h.type==="correct"?' sq-log-correct':'')+'"><b>'+sqName(Number(h.team.slice(1)))+'</b><small>'+h.round+'번 · '+(h.type==="correct"?"정답":h.type==="talk"?"정답자":"설명자")+'</small><span>'+(h.type==="correct"?"🎉 "+sqText(h.answer)+" · +1점":sqText(h.text))+'</span></div>').join(""):'<span class="sq-muted">첫 설명을 기다리는 중…</span>';node.scrollTop=follow?node.scrollHeight:top;
  }
  sqUpdatePrompt();
}
function sqCelebrateAnswer(m){
  const e=m.lastCorrect||(m.event?.type==="correct"?m.event:null);
  if(!e)return;
  const key=m.id+":"+e.seq;if(key===sqLastTrayKey)return;sqLastTrayKey=key;
  // Stale snapshots on re-entry must not replay an old impact.
  if(Number(e.at)&&Date.now()-Number(e.at)>8000)return;
  const winning=Number(e.team.slice(1)),towers=[...sqBody.querySelectorAll("[data-tower]")];
  if(!Number.isInteger(winning)||!towers.some(n=>Number(n.dataset.tower)===winning))return;
  const msg=$("#sqRoundEvent");msg.textContent=sqName(winning)+' 정답! "'+e.answer+'" · +1점';
  const input=$("#sqInput");if(input)input.value="";
  for(const tower of towers)sqAnimate(tower,Number(tower.dataset.tower)===winning?"sq-hit":"sq-tray-hit");
  sqPlay("quizTray");
}
function sqAnimate(n,c){
  if(!n)return;
  clearTimeout(n._sqFxTimer);n.classList.remove("sq-hit","sq-tray-hit","sq-miss","sq-forbidden");void n.offsetWidth;n.classList.add(c);
  n._sqFxTimer=setTimeout(()=>n.classList.remove(c),c==="sq-tray-hit"||c==="sq-hit"?1350:950);
}
async function sqSubmit(event){
  event.preventDefault();const r=sqRoom,m=r?.match,input=$("#sqInput");
  if(!m||!input||sqPending||sqSending||m.readyRound!==m.round)return;
  const text=input.value.trim();if(!text)return;
  if(sqTest){input.value="";sqTestSubmit("t0",text);if(!input.disabled)input.focus();return;}
  sqSending=true;sqUpdateInput();
  const round=m.round,id=sqRoomId;
  try{
    const cmd=await sqApi().submit(id,m.id,round,sqAmExplainer(r)?"explain":"guess",text);
    if(sqRoomId!==id||sqView!=="playing")return;
    // A fast referee may acknowledge before set() resolves.
    if(sqRoom.match?.acks?.[sqMe()]?.id!==cmd)sqPending=cmd;
    input.value="";if(sqPending)$("#sqFeedback").textContent="판정 중…";
  }catch(e){if(sqRoom?.match?.round!==round)sqNotice("다른 팀이 먼저 맞혔어. 다음 문제를 풀어 줘.");else sqError(e);}
  finally{sqSending=false;sqUpdateInput();if(input.isConnected&&!input.disabled)input.focus();}
}
function sqRequestPump(){
  if(sqTest||!sqRoomId||sqRoom?.status!=="playing"||sqRoom.match?.refereeUid!==sqMe())return;
  sqPumpAgain=true;if(sqPumpBusy)return;
  const id=sqRoomId,m=sqRoom.match.id,gen=sqSession;
  sqPumpBusy=true;
  (async()=>{while(sqPumpAgain&&gen===sqSession&&sqRoom?.status==="playing"){sqPumpAgain=false;await sqApi().process(id,m,sqWordPool);}})().catch(sqError).finally(()=>{sqPumpBusy=false;if(sqPumpAgain&&sqRoom?.status==="playing")setTimeout(sqRequestPump,100);});
}
/* v9.7: local bots use the real arena, scoring UI, tray effect and result page. */
function sqTestStart(count=8){
  if(sqSending)return;
  if(!sqDialog.open)sqDialog.showModal();
  sqStopAll();sqNotice();sqUnlockSound();
  sqTest=createTestGame(count,Date.now(),Math.random,player==="플레이어"?"나":player);
  sqRoom=sqTest.room;sqMatchId=sqRoom.match.id;
  prepareTestRound(sqTest);sqBuildArena(sqRoom);sqTestPaint();sqTestScheduleBot();
}
function sqTestMountControls(){
  const ctrl=document.createElement("section");ctrl.className="sq-test-controls";
  ctrl.innerHTML='<div><b>연출 테스트</b><small>직접 정답을 입력하거나 버튼을 눌러 즉시 확인해 봐.</small></div><div class="sq-test-buttons"><button type="button" id="sqTestMine">우리 팀 정답!</button><button type="button" id="sqTestOther">상대 팀 정답!</button><button type="button" id="sqTestFinal">14점으로</button></div>';
  sqBody.querySelector(".sq-game-heading").after(ctrl);
  $("#sqTestMine").onclick=()=>sqTestForce("t0");
  $("#sqTestOther").onclick=()=>sqTestForce(sqTestOtherTeam());
  $("#sqTestFinal").onclick=()=>{if(!sqTest||sqRoom.status!=="playing"||sqRoom.match.readyRound!==sqRoom.match.round)return;const t=sqRoom.match.stats.t0;t.score=t.correct=14;sqTestPaint();sqNotice("A팀 14점 · 다음 정답으로 최종 우승 연출을 확인해.");};
}
function sqTestOtherTeam(){return "t"+(1+Math.floor(Math.random()*(sqRoom.maxPlayers/2-1)));}
function sqTestPaint(){
  if(!sqTest)return;sqUpdateArena(sqRoom);
  const m=sqRoom.match,ready=sqRoom.status==="playing"&&m.readyRound===m.round;
  for(const id of ["#sqTestMine","#sqTestOther","#sqTestFinal"]){const el=$(id);if(el)el.disabled=!ready;}
  if($("#sqTestFinal")&&ready)$("#sqTestFinal").disabled=m.stats.t0.score>=14;
}
function sqTestScheduleBot(){
  clearTimeout(sqTestTimer);const t=sqTest;if(!t||t.room.status!=="playing")return;
  sqTestTimer=setTimeout(()=>{if(sqTest===t&&sqDialog.open)sqTestForce(sqTestOtherTeam());},14000+Math.random()*5000);
}
function sqTestForce(team){if(sqTest)sqTestSubmit(team,testWord(sqTest));}
function sqTestSubmit(team,text){
  if(!sqTest)return;const t=sqTest,result=testGuess(t,team,text);
  if(result==="stale"||result==="invalid")return;
  sqTestPaint();if(result!=="correct")return;
  clearTimeout(sqTestTimer);sqNotice();
  if(t.room.status==="finished"){
    sqTestTimer=setTimeout(()=>{if(sqTest===t&&sqDialog.open)sqRenderResult(t.room);},1400);
  }else{
    sqTestTimer=setTimeout(()=>{if(sqTest!==t||!sqDialog.open)return;prepareTestRound(t);sqTestPaint();sqTestScheduleBot();},2000);
  }
}
function sqRenderResult(r){
  const m=r.match,signature=JSON.stringify([r.status,r.slots,r.hostUid,m?.winner]);if(sqView==="result"&&signature===sqRenderKey)return;
  sqView="result";sqRenderKey=signature;
  if(r.status==="finished"&&sqLastResultSound!==m.id){sqLastResultSound=m.id;sqPlay("t"+sqIndex(sqKey(r))===m.winner?"quizWin":"quizLose");}
  const winner=m?.winner,st=Object.entries(m?.stats||{}).sort((a,b)=>b[1].score-a[1].score||b[1].correct-a[1].correct);
  const winningIndex=winner?Number(winner.slice(1)):-1;
  sqBody.innerHTML=sqRoomHeader(r)+'<div class="sq-result"><div class="sq-trophy">'+(r.status==="finished"?"🏆":"⏸")+'</div><h3>'+(r.status==="finished"?sqName(winningIndex)+" 우승!":"경기가 종료되었어.")+'</h3>'+(r.status==="finished"?'<p>15점을 가장 먼저 획득했어!</p><div class="sq-winners">'+[0,1].map(j=>{const key="s"+(winningIndex*2+j),p=r.slots[key];return '<div><div class="sq-win-avatar">'+sqPlayerArt(p)+'</div><b>'+sqText(p?.nickname||"길드원")+'</b></div>';}).join("")+'</div>':'<p>누군가 경기를 떠났어.</p>')+'<div class="sq-result-table">'+st.map(([k,v],rank)=>'<div><b>'+ (rank+1)+' · '+sqName(Number(k.slice(1)))+'</b><span>'+v.score+'점</span><small>정답 '+v.correct+' · 감점 '+v.penalties+'</small></div>').join("")+'</div><p class="sq-muted">플레이 시간 '+Math.max(0,Math.floor(((m?.endedAt||Date.now())-(m?.startedAt||Date.now()))/1000))+'초</p>'+(r.hostUid===sqMe()?'<button type="button" id="sqRematch">↻ 같은 팀으로 다시 하기</button>':'<p class="sq-muted">방장의 재경기를 기다리는 중</p>')+'</div>';
  if(r.status==="finished"&&!r.testMode){
    const panel=document.createElement("div");panel.className="sq-reward-panel";panel.innerHTML='<b id="sqRewardStatus" role="status"></b><button id="sqRewardRetry" type="button" hidden>지급 다시 확인</button>';sqBody.querySelector(".sq-result-table").after(panel);
    $("#sqRewardRetry").onclick=()=>sqClaimReward(r.roomId,r.match.id);sqRewardPaint();
  }
  if(r.testMode){const note=document.createElement("p");note.className="sq-test-result-note";note.textContent="테스트 게임 · 코인과 랭킹에 반영되지 않아.";sqBody.querySelector(".sq-result-table").after(note);}
  sqWireHeader();if($("#sqRematch"))$("#sqRematch").onclick=()=>r.testMode?sqTestStart(r.maxPlayers):sqAct(()=>sqApi().rematch(sqRoomId));
}
$("#sqClose").onclick=()=>{if(!sqTest&&sqRoom?.status==="playing"){sqNotice("게임이 진행 중이야. 창을 닫으려면 나가기를 눌러 줘.");return;}sqDialog.close();};
sqDialog.addEventListener("cancel",e=>{if(!sqTest&&sqRoom?.status==="playing"){e.preventDefault();sqNotice("게임 중에는 나가기로 종료해 줘.");}});
sqDialog.addEventListener("close",()=>sqStopAll());
sqDialog.addEventListener("pointerdown",sqUnlockSound,{passive:true});
sqDialog.addEventListener("keydown",sqUnlockSound,{passive:true});
window.addEventListener("guild-firebase-ready",()=>{if(sqDialog.open&&sqView==="home")sqOpen();sqRetryPastRewards();});
if(sqApi())sqRetryPastRewards();
setInterval(()=>{if(sqTest||!sqDialog.open||!sqRoom)return;if(sqRoom.status==="playing"&&sqRoom.match?.refereeUid===sqMe())sqRequestPump();if(sqRoom.status==="finished"&&sqRoom.match?.id&&!sqRewardResults.get(sqRoom.match.id)?.done&&Date.now()-(sqRewardLastTry.get(sqRoom.match.id)||0)>6000)sqClaimReward(sqRoom.roomId,sqRoom.match.id);},1800);

requestAnimationFrame(forestFrame);
if(window.guildFirebase)connectGuildFirebase();
if(new URLSearchParams(location.search).get("sqtest")==="1")queueMicrotask(()=>sqTestStart(8));
