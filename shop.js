/* GANGMINI | Title shop, attendance, wallet and inventory */
(() => {
  "use strict";
  if (window.GangminiShop) return;
  const catalog = [
    {id:"ddong", name:"똥", rarity:"일반", price:100, color:"#c4c5ce"},
    {id:"eom", name:"엄", rarity:"고급", price:200, color:"#76d49b"},
    {id:"yareureong", name:"야르렁", rarity:"희귀", price:400, color:"#6baaff"},
    {id:"ppupputti", name:"뿌뿌띠", rarity:"희귀", price:400, color:"#6baaff"},
    {id:"minigame_master", name:"미니게임 강자", rarity:"영웅", price:800, color:"#c891ff"},
    {id:"legend_pending", name:"준비중...", rarity:"전설", price:null, color:"#ffcf63", locked:true}
  ];
  const avatarCatalog = [
  {
    "id": "hair_crop",
    "slot": "hair",
    "value": "crop",
    "name": "숏 크롭",
    "price": 150,
    "rarity": "일반",
    "color": "#c4c5ce",
    "type": "avatar"
  },
  {
    "id": "hair_bob",
    "slot": "hair",
    "value": "bob",
    "name": "보브 컷",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_pony",
    "slot": "hair",
    "value": "pony",
    "name": "하이 포니테일",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_twin",
    "slot": "hair",
    "value": "twin",
    "name": "트윈테일",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_wolf",
    "slot": "hair",
    "value": "wolf",
    "name": "울프 / 샤기 컷",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_straight",
    "slot": "hair",
    "value": "straight",
    "name": "롱 스트레이트",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_buns",
    "slot": "hair",
    "value": "buns",
    "name": "더블 번",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_pomade",
    "slot": "hair",
    "value": "pomade",
    "name": "업스타일 / 포마드",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_afro",
    "slot": "hair",
    "value": "afro",
    "name": "곱슬 / 아프로 펌",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_beanie",
    "slot": "hair",
    "value": "beanie",
    "name": "비니 덮개형",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_silver",
    "slot": "hair",
    "value": "silver",
    "name": "실버 레이어드",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_tee",
    "slot": "outfit",
    "value": "tee",
    "name": "베이직 티셔츠 & 청바지",
    "price": 150,
    "rarity": "일반",
    "color": "#c4c5ce",
    "type": "avatar"
  },
  {
    "id": "outfit_zip",
    "slot": "outfit",
    "value": "zip",
    "name": "후디 집업",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_school",
    "slot": "outfit",
    "value": "school",
    "name": "교복 / 블레이저 세트",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_robe",
    "slot": "outfit",
    "value": "robe",
    "name": "판타지 로브 / 튜닉",
    "price": 600,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "outfit_armor",
    "slot": "outfit",
    "value": "armor",
    "name": "경량 플레이트 아머",
    "price": 650,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "outfit_leather",
    "slot": "outfit",
    "value": "leather",
    "name": "레더 재킷 & 부츠",
    "price": 450,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_track",
    "slot": "outfit",
    "value": "track",
    "name": "트레이닝복 / 저지",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_work",
    "slot": "outfit",
    "value": "work",
    "name": "앞치마 / 워크웨어",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_suit",
    "slot": "outfit",
    "value": "suit",
    "name": "정장 / 수트",
    "price": 700,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "outfit_dress",
    "slot": "outfit",
    "value": "dress",
    "name": "원피스 / 드레스",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "face_focus",
    "slot": "face",
    "value": "focus",
    "name": "초집중 / 전투 눈빛",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_shock",
    "slot": "face",
    "value": "shock",
    "name": "당황 / 벙찜",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_rage",
    "slot": "face",
    "value": "rage",
    "name": "극대노 / 도발",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "face_ko",
    "slot": "face",
    "value": "ko",
    "name": "기절 / 탈진",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "face_glow",
    "slot": "face",
    "value": "glow",
    "name": "마력의 눈동자",
    "price": 600,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "hat_cat",
    "slot": "hat",
    "value": "cat",
    "name": "고양이 귀",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  }
];
  const allItems = [...catalog,...avatarCatalog];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const findTitle = id => catalog.find(t => t.id === id && !t.locked) || null;
  const findItem = id => allItems.find(i=>i.id===id && !i.locked);
  const isOwned = i=>i.type==="avatar" ? wallet?.ownedItems?.[i.id] === true : wallet?.ownedTitles?.[i.id]===true;
  const isEquipped = i=>i.type==="avatar" ? window.GangminiAvatarShop?.getAvatar()?.[i.slot]===i.value : wallet?.equippedTitle===i.id;
  const formatCoins = n => Number(n || 0).toLocaleString("ko-KR") + " C";
  const dayNow = () => Math.floor((Date.now() + 32400000) / 86400000);
  let wallet = null, busy = false, connected = false, initializing = false;
  let unsubscribe = null, tab = "shop", errorText = "", notice = "";
  let panel, dialog, observer;

  const css = `
    #gm-shop-panel,#gm-shop-dialog{font-family:inherit;color:#f6edf6;box-sizing:border-box}
    #gm-shop-panel *,#gm-shop-dialog *{box-sizing:border-box}
    #gm-shop-panel{margin:24px 0;border:1px solid #563854;border-radius:20px;padding:22px;background:linear-gradient(125deg,#22172b,#19121e 70%);box-shadow:0 14px 36px #09060b40}
    #gm-shop-panel .gm-panel-row{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap}
    #gm-shop-panel .gm-kicker{font-size:11px;letter-spacing:.13em;color:#bf9bdc;font-weight:800}
    #gm-shop-panel h2{font-size:24px;margin:6px 0 5px;line-height:1.25}
    #gm-shop-panel p{margin:0;color:#b8a8bd;font-size:13px;line-height:1.6}
    #gm-shop-panel .gm-balance{display:flex;align-items:center;gap:8px;font-size:26px;font-weight:900;color:#ffd284;white-space:nowrap}
    #gm-shop-panel .gm-balance-label{font-size:11px;color:#b8a8bd;margin-bottom:2px}
    .gm-coin{display:inline-grid;place-items:center;border-radius:50%;width:26px;height:26px;background:#efba58;color:#493018;font:900 15px sans-serif;border:2px solid #ffe0a6}
    .gm-shop-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
    #gm-shop-panel button,#gm-shop-dialog button{font:inherit;cursor:pointer;border:1px solid #563854;color:#f8effa;background:#392748;border-radius:10px;padding:10px 14px;transition:background .15s,border-color .15s;min-height:42px}
    #gm-shop-panel button:hover:not(:disabled),#gm-shop-dialog button:hover:not(:disabled){background:#523364;border-color:#9e75bd}
    #gm-shop-panel button.gm-primary,#gm-shop-dialog button.gm-primary{background:#895ac9;border-color:#a979ee;color:white;font-weight:850}
    #gm-shop-panel button:disabled,#gm-shop-dialog button:disabled{cursor:not-allowed;opacity:.52}
    #gm-shop-panel .gm-status,#gm-shop-dialog .gm-status{min-height:18px;margin:12px 0 0;font-size:13px;color:#c8aedb;line-height:1.5;overflow-wrap:anywhere}
    #gm-shop-panel .gm-status.gm-error,#gm-shop-dialog .gm-status.gm-error{color:#ff9caa}
    #gm-shop-panel .gm-equipped{margin-top:12px;display:flex;align-items:center;gap:8px;color:#b8a8bd;font-size:12px}
    .gm-title-badge{display:inline-block;color:var(--gm-title-color,#c4c5ce);font-size:11px;font-weight:900;line-height:1.4;overflow-wrap:anywhere}
    .gm-title-badge.gm-hero{text-shadow:0 0 9px #b680ed70}
    .profile-info .gm-title-badge{margin-top:4px}
    #gm-shop-dialog{border:1px solid #62466e;border-radius:22px;background:#1a1420;width:min(720px,calc(100% - 24px));max-height:calc(100dvh - 24px);padding:0;overflow:auto;color:#f6edf6;box-shadow:0 30px 100px #0009}
    #gm-shop-dialog::backdrop{background:#08050bd9}
    #gm-shop-dialog .gm-dialog-inner{padding:24px}
    #gm-shop-dialog .gm-dialog-head{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:18px}
    #gm-shop-dialog h2{font-size:25px;margin:0}
    #gm-shop-dialog .gm-close{font-size:24px;padding:3px 11px;min-height:36px;line-height:1;background:#2c2035}
    #gm-shop-dialog .gm-wallet{display:flex;align-items:center;gap:7px;color:#ffd284;font-weight:900}
    #gm-shop-dialog .gm-tabs{display:flex;gap:8px;flex-wrap:wrap;border-bottom:1px solid #432e4a;padding-bottom:13px;margin-bottom:16px}
    #gm-shop-dialog .gm-tabs button[aria-selected="true"]{background:#754ca8;border-color:#a979ee;font-weight:850}
    #gm-shop-dialog .gm-title-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    #gm-shop-dialog .gm-item{min-width:0;border:1px solid #47314f;border-top:2px solid var(--gm-title-color);border-radius:13px;background:linear-gradient(165deg,#2e2139,#22182a);padding:16px;display:flex;flex-direction:column;gap:11px}
    #gm-shop-dialog .gm-item-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
    #gm-shop-dialog .gm-rarity{font-size:11px;color:var(--gm-title-color);font-weight:800}
    #gm-shop-dialog .gm-owned{font-size:11px;color:#cbb6d7}
    #gm-shop-dialog .gm-item-name{font-size:21px;font-weight:900;color:var(--gm-title-color);overflow-wrap:anywhere}
    #gm-shop-dialog .gm-avatar-preview{height:130px;border-radius:9px;background:#18111f;display:grid;place-items:center;overflow:hidden}
    #gm-shop-dialog .gm-avatar-preview svg{max-height:130px;max-width:130px}
    #gm-shop-dialog .gm-item .gm-title-preview{font-size:12px;color:#a89ab3}
    #gm-shop-dialog .gm-item button{margin-top:auto;width:100%;font-weight:750}
    #gm-shop-dialog .gm-empty{padding:36px 20px;text-align:center;color:#baa9c3;border:1px dashed #583b63;border-radius:12px}
    #gm-shop-dialog .gm-inventory-foot{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
    @media(max-width:520px){#gm-shop-panel{padding:16px;margin:18px 0}#gm-shop-panel h2{font-size:21px}#gm-shop-dialog .gm-dialog-inner{padding:16px}#gm-shop-dialog .gm-item{padding:12px}#gm-shop-dialog .gm-item-name{font-size:17px}#gm-shop-dialog h2{font-size:21px}}
    @media(max-width:340px){#gm-shop-dialog .gm-title-grid{grid-template-columns:1fr}}
  `;

  function titleHTML(item) {
    return item ? `<span class="gm-title-badge ${item.rarity === "영웅" ? "gm-hero" : ""}" style="--gm-title-color:${item.color}">${esc(item.name)}</span>` : "";
  }

  function ensureMounted() {
    if (!document.body) return;
    if (!document.getElementById("gm-shop-style")) {
      const style = document.createElement("style");
      style.id = "gm-shop-style"; style.textContent = css;
      document.head.append(style);
    }
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "gm-shop-panel";
      panel.setAttribute("aria-label","GANGMINI 상점");
      panel.addEventListener("click", clickAction);
      const anchor = document.querySelector(".guild-dashboard") || document.querySelector(".stats");
      if (anchor) anchor.after(panel);
      else (document.querySelector("main") || document.body).append(panel);
    }
    // If the profile dashboard was inserted after this module, keep shop after it.
    const dashboard = document.querySelector(".guild-dashboard");
    if (dashboard && dashboard.nextElementSibling !== panel) dashboard.after(panel);
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "gm-shop-dialog";
      dialog.setAttribute("aria-label","GANGMINI 칭호 상점");
      dialog.addEventListener("click", clickAction);
      dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
      document.body.append(dialog);
    }
    updateProfileBadge();
  }

  function updateProfileBadge() {
    const info = document.querySelector(".guild-profile-card .profile-info");
    if (!info) return;
    const title = findTitle(wallet?.equippedTitle);
    const old = info.querySelector("[data-gm-own-title]");
    if (!title) { if (old) old.remove(); return; }
    if (old?.dataset.gmOwnTitle === title.id) return;
    const holder = old || document.createElement("span");
    holder.dataset.gmOwnTitle = title.id;
    holder.innerHTML = titleHTML(title);
    if (!old) info.append(holder);
  }

  function statusHTML() {
    return `<p class="gm-status${errorText ? " gm-error" : ""}" role="status" aria-live="polite">${esc(errorText || notice)}</p>`;
  }

  function renderPanel() {
    ensureMounted();
    if (!panel) return;
    const title = findTitle(wallet?.equippedTitle);
    const claimed = wallet && wallet.lastClaimDay >= dayNow();
    panel.innerHTML = `
      <div class="gm-panel-row">
        <div><span class="gm-kicker">GANGMINI SHOP</span>
          <h2>아바타 &amp; 칭호 상점</h2>
          <p>코인으로 캐릭터 파츠와 칭호를 영구 소유해 봐.</p>
        </div>
        <div><div class="gm-balance-label">보유 코인</div>
          <div class="gm-balance"><span class="gm-coin" aria-hidden="true">C</span>${wallet ? formatCoins(wallet.coins) : "—"}</div>
        </div>
      </div>
      <div class="gm-shop-actions">
        <button class="gm-primary" data-action="shop" ${wallet ? "" : "disabled"}>상점</button>
        <button data-action="inventory" ${wallet ? "" : "disabled"}>인벤토리</button>
        <button data-action="claim" ${!wallet || busy || claimed ? "disabled" : ""}>${claimed ? "✓ 오늘 출석 완료" : "출석 체크 +100 C"}</button>
        ${!wallet && errorText ? '<button data-action="retry">다시 연결</button>' : ""}
      </div>
      <div class="gm-equipped">장착 칭호: ${title ? titleHTML(title) : "없음"} <span>·</span> 연속 출석 ${wallet ? wallet.streak : 0}일</div>
      ${statusHTML()}`;
    updateProfileBadge();
  }

  function itemHTML(item) {
    const owned = isOwned(item);
    const equipped = isEquipped(item);
    const premium = item.type==="avatar";
    let action = "", label = "", disabled = busy || !wallet;
    if (item.locked) { label = "출시 예정"; disabled = true; }
    else if (equipped) { action = premium ? "unequip-avatar" : "unequip"; label = "장착 해제"; }
    else if (owned) { action = premium ? "equip-avatar" : "equip"; label = "장착하기"; }
    else { action = "buy"; label = formatCoins(item.price) + " 구매"; disabled ||= wallet.coins < item.price; if (wallet && wallet.coins < item.price) label = formatCoins(item.price) + " · 코인 부족"; }
    return `<article class="gm-item" style="--gm-title-color:${item.color}">
       <div class="gm-item-top"><span class="gm-rarity">${esc(item.rarity)}</span><span class="gm-owned">${equipped ? "장착 중" : owned ? "보유" : ""}</span></div>
       <div class="gm-item-name">${esc(item.name)}</div>
       ${premium && window.GangminiCharacter ? `<div class="gm-avatar-preview">${window.GangminiCharacter.render({...window.GangminiCharacter.defaults,...(window.GangminiAvatarShop?.getAvatar() || {}),[item.slot]:item.value})}</div>` : ""}
       <p class="gm-title-preview">${item.locked ? "준비 중인 칭호" : premium && (item.slot==="outfit" || item.value==="silver") ? "고정 팔레트 · 영구 소유" : "구매 후 영구 소유"}</p>
       <button data-action="${action}" data-id="${esc(item.id)}" ${disabled ? "disabled" : ""} class="${equipped || owned ? "" : "gm-primary"}">${esc(label)}</button>
      </article>`;
  }

  function renderDialog() {
    if (!dialog) return;
    const items = tab === "inventory" ? allItems.filter(isOwned) : tab === "shop" ? catalog : avatarCatalog.filter(i=>i.slot===tab);
    const labels = {shop:"칭호",hair:"헤어",outfit:"의상",face:"표정",hat:"모자",inventory:"인벤토리"};
    dialog.innerHTML = `<div class="gm-dialog-inner">
      <header class="gm-dialog-head"><div><h2>${tab === "inventory" ? "인벤토리" : labels[tab] + " 상점"}</h2><span class="gm-wallet"><span class="gm-coin" aria-hidden="true">C</span>${wallet ? formatCoins(wallet.coins) : "—"}</span></div><button class="gm-close" data-action="close" aria-label="닫기">×</button></header>
      <div class="gm-tabs" role="tablist" aria-label="상점 메뉴">
        ${Object.entries(labels).map(([key,label])=>`<button role="tab" aria-selected="${tab===key}" data-action="${key}">${label}</button>`).join("")}
      </div>
      ${items.length ? `<div class="gm-title-grid">${items.map(itemHTML).join("")}</div>` : '<div class="gm-empty">아직 보유한 아이템이 없어. 상점에서 첫 아이템을 구매해 봐!</div>'}
      ${wallet?.equippedTitle && wallet.equippedTitle !== "none" ? '<div class="gm-inventory-foot"><button data-action="unequip">현재 칭호 해제</button></div>' : ""}
      ${statusHTML()}
      </div>`;
  }

  function redraw() {
    renderPanel();
    if (dialog?.open) renderDialog();
  }

  function openTab(next) {
    tab = next;
    errorText = "";
    renderDialog();
    if (!dialog.open) dialog.showModal();
  }

  async function action(fn, successMessage) {
    if (busy || !wallet || !window.guildFirebase) return;
    busy = true; errorText = ""; notice = "처리 중…"; redraw();
    try {
      wallet = await fn();
      notice = successMessage;
    } catch (error) {
      console.error("GANGMINI shop:", error);
      errorText = error?.message || "처리하지 못했습니다. 다시 시도해 주세요.";
      notice = "";
    } finally {
      busy = false; redraw();
    }
  }

  function clickAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;
    const {action:name,id} = button.dataset;
    if (["shop","hair","outfit","face","hat","inventory"].includes(name)) return openTab(name);
    if (name === "close") return dialog.close();
    if (name === "retry") return connect();
    if (name === "claim") {
      return action(async () => {
        const updated = await window.guildFirebase.claimDailyCoins();
        return updated;
      }, "출석 보상을 받았어!");
    }
    const item = findItem(id);
    if (item?.type === "avatar") {
      if (name === "buy") {
        if (!confirm(`'${item.name}'을(를) ${formatCoins(item.price)}에 구매할까?`)) return;
        return action(()=>window.guildFirebase.buyAvatarItem(id),item.name+" 구매 완료!");
      }
      if (name === "equip-avatar" || name === "unequip-avatar") {
        return action(()=>window.GangminiAvatarShop.equipItem(id,name==="unequip-avatar"),item.name+(name==="equip-avatar"?" 장착 완료!":" 장착 해제"));
      }
    }
    const title = findTitle(id);
    if (name === "buy" && title) {
      if (!confirm(`'${title.name}' 칭호를 ${formatCoins(title.price)}에 구매할까?`)) return;
      return action(() => window.guildFirebase.buyTitle(id), `'${title.name}' 칭호 구매 완료!`);
    }
    if (name === "equip" && title)
      return action(() => window.guildFirebase.equipTitle(id), `'${title.name}' 칭호를 장착했어!`);
    if (name === "unequip")
      return action(() => window.guildFirebase.equipTitle("none"), "칭호를 해제했어.");
  }

  async function connect() {
    if (initializing || connected) return;
    const fb = window.guildFirebase;
    if (!fb) { notice = "Firebase 연결 대기 중…"; redraw(); return; }
    if (typeof fb.getMyEconomy !== "function" || typeof fb.buyAvatarItem !== "function") {
      errorText = "새 firebase.js 교체 후 배포 및 새로고침이 필요해.";
      notice = ""; redraw(); return;
    }
    initializing = true; errorText = ""; notice = "코인 지갑을 불러오는 중…"; redraw();
    try {
      wallet = await fb.getMyEconomy();
      if (unsubscribe) unsubscribe();
      unsubscribe = fb.listenMyEconomy(next => {
        if (next) wallet = next;
        redraw();
      }, error => {
        connected = false;
        errorText = "지갑 읽기 실패: " + (error?.message || "Firebase 규칙 확인");
        wallet = null; redraw();
      });
      connected = true; notice = ""; redraw();
    } catch (error) {
      wallet = null; connected = false;
      errorText = "지갑 연결 실패: " + (error?.message || "Firebase 규칙 확인");
      notice = ""; redraw();
    } finally { initializing = false; }
  }

  // Expose public title helper for the later app.js integration.
  window.GangminiShop = {
    catalog: allItems.map(item => ({...item})),
    titleHTML: id => titleHTML(findTitle(id)),
    open: () => { if (wallet) openTab("shop"); },
    getEquippedTitle: () => findTitle(wallet?.equippedTitle)
  };

  function init() {
    ensureMounted();
    renderPanel();
    observer = new MutationObserver(() => {
      ensureMounted(); // Re-add local title after app.js rebuilds its dashboard.
    });
    observer.observe(document.body, {childList:true,subtree:true});
    window.addEventListener("guild-firebase-ready", connect);
    if (window.guildFirebase) connect();
    else { notice = "Firebase 연결 대기 중…"; renderPanel(); }
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();
