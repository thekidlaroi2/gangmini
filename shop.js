/* GANGMINI | Shop v8 — extra avatars and responsive page navigation */
(() => {
  "use strict";
  if (window.GangminiShop) return;
  let honorState=null, honorBound=false;
  const equippedId=()=>honorState==="equipped" ? "honor2026" : wallet?.equippedTitle;
  const catalog = [
    ...(window.GangminiExpansion?.titles || []),
    {id:"ddong", name:"똥", rarity:"일반", price:100, color:"#c4c5ce"},
    {id:"eom", name:"엄", rarity:"고급", price:200, color:"#76d49b"},
    {id:"yareureong", name:"야르렁", rarity:"희귀", price:400, color:"#6baaff"},
    {id:"ppupputti", name:"뿌뿌띠", rarity:"희귀", price:400, color:"#6baaff"},
    {id:"minigame_master", name:"미니게임 강자", rarity:"영웅", price:800, color:"#c891ff"},
    {id:"legend_pending", name:"준비중...", rarity:"전설", price:null, color:"#ffcf63", locked:true}
  ];
  const expansionCatalog = window.GangminiExpansion?.catalog || [];
  const avatarCatalog = [...expansionCatalog,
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
  },
  {
    "id": "hair_mohawk",
    "slot": "hair",
    "value": "mohawk",
    "name": "스파이크 모히칸",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_undercut",
    "slot": "hair",
    "value": "undercut",
    "name": "비대칭 언더컷",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hair_braids",
    "slot": "hair",
    "value": "braids",
    "name": "더블 브레이드",
    "price": 450,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hair_locs",
    "slot": "hair",
    "value": "locs",
    "name": "비즈 드레드락",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_trench",
    "slot": "outfit",
    "value": "trench",
    "name": "클래식 트렌치코트",
    "price": 450,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_sailor",
    "slot": "outfit",
    "value": "sailor",
    "name": "마린 세일러 룩",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "outfit_overalls",
    "slot": "outfit",
    "value": "overalls",
    "name": "데님 멜빵바지",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "outfit_astronaut",
    "slot": "outfit",
    "value": "astronaut",
    "name": "우주 탐사복",
    "price": 650,
    "rarity": "영웅",
    "color": "#c891ff",
    "type": "avatar"
  },
  {
    "id": "face_wink",
    "slot": "face",
    "value": "wink",
    "name": "윙크",
    "price": 150,
    "rarity": "일반",
    "color": "#c4c5ce",
    "type": "avatar"
  },
  {
    "id": "face_sleepy",
    "slot": "face",
    "value": "sleepy",
    "name": "졸린 눈",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_teary",
    "slot": "face",
    "value": "teary",
    "name": "울먹이는 눈",
    "price": 300,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "face_tongue",
    "slot": "face",
    "value": "tongue",
    "name": "메롱",
    "price": 250,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hat_beret",
    "slot": "hat",
    "value": "beret",
    "name": "와인 베레모",
    "price": 200,
    "rarity": "고급",
    "color": "#76d49b",
    "type": "avatar"
  },
  {
    "id": "hat_witch",
    "slot": "hat",
    "value": "witch",
    "name": "별빛 마녀 모자",
    "price": 500,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hat_rabbit",
    "slot": "hat",
    "value": "rabbit",
    "name": "토끼 귀 머리띠",
    "price": 350,
    "rarity": "희귀",
    "color": "#6baaff",
    "type": "avatar"
  },
  {
    "id": "hat_headphones",
    "slot": "hat",
    "value": "headphones",
    "name": "레트로 헤드폰",
    "price": 400,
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
  const isOwned = i=>i.id==="honor2026" ? ["owned","equipped"].includes(honorState) : i.type==="avatar" ? i.id==="hat_choco"||wallet?.ownedItems?.[i.id] === true : wallet?.ownedTitles?.[i.id]===true;
  const isEquipped = i=>i.type==="avatar" ? window.GangminiAvatarShop?.getAvatar()?.[i.slot]===i.value : equippedId()===i.id;
  const formatCoins = n => Number(n || 0).toLocaleString("ko-KR") + " C";
  const dayNow = () => Math.floor((Date.now() + 32400000) / 86400000);
  let wallet = null, busy = false, connected = false, initializing = false;
  let unsubscribe = null, tab = "shop", errorText = "", notice = "";
  let panel, dialog, observer, ownedSignature=null;
  let page = 0, inventoryFilter = "all", lastLayout = "";
  const newIds = new Set(["hat_choco",...expansionCatalog.filter(t=>t.value.startsWith("nova")).map(item=>item.id),"hair_mohawk", "hair_undercut", "hair_braids", "hair_locs", "outfit_trench", "outfit_sailor", "outfit_overalls", "outfit_astronaut", "face_wink", "face_sleepy", "face_teary", "face_tongue", "hat_beret", "hat_witch", "hat_rabbit", "hat_headphones"]);
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    const cols = w >= 800 ? 4 : w >= 560 ? 3 : 2;
    const rows = h<675?1:h<995?2:3;
    return {cols, size:cols*rows};
  }
  function shopItems() {
    if (tab === "inventory") return allItems.filter(i=>isOwned(i) && (inventoryFilter==="all" || (inventoryFilter==="shop" ? i.type!=="avatar" : i.slot===inventoryFilter)));
    if (tab === "shop") return catalog.filter(i=>!i.award);
    const list=avatarCatalog.filter(i=>i.slot===tab && !i.award);
    return [...list.filter(i=>newIds.has(i.id)), ...list.filter(i=>!newIds.has(i.id))];
  }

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
    #gm-shop-dialog{border:1px solid #62466e;border-radius:22px;background:#1a1420;width:min(1060px,calc(100% - 24px));max-height:calc(100dvh - 24px);padding:0;overflow:auto;overscroll-behavior:contain;color:#f6edf6;box-shadow:0 30px 100px #0009}
    #gm-shop-dialog::backdrop{background:#08050bd9}
    #gm-shop-dialog .gm-dialog-inner{padding:18px 20px}
    #gm-shop-dialog .gm-dialog-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}
    #gm-shop-dialog h2{font-size:22px;margin:0;line-height:1.3}
    #gm-shop-dialog .gm-close{font-size:24px;padding:3px 11px;min-height:36px;line-height:1;background:#2c2035}
    #gm-shop-dialog .gm-wallet{display:flex;align-items:center;gap:7px;color:#ffd284;font-weight:900}
    #gm-shop-dialog .gm-tabs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;border-bottom:1px solid #432e4a;padding-bottom:10px;margin-bottom:10px}
    #gm-shop-dialog .gm-tabs button{padding:7px 5px;min-height:34px;font-size:13px;white-space:nowrap}
    #gm-shop-dialog .gm-tabs button[aria-selected="true"]{background:#754ca8;border-color:#a979ee;font-weight:850}
    #gm-shop-dialog .gm-title-grid{display:grid;grid-template-columns:repeat(var(--gm-cols,4),minmax(0,1fr));gap:9px}
    #gm-shop-dialog .gm-item{min-width:0;border:1px solid #47314f;border-top:2px solid var(--gm-title-color);border-radius:13px;background:linear-gradient(165deg,#2e2139,#22182a);padding:9px;display:flex;flex-direction:column;gap:5px}
    #gm-shop-dialog .gm-item-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
    #gm-shop-dialog .gm-rarity{font-size:11px;color:var(--gm-title-color);font-weight:800}
    #gm-shop-dialog .gm-owned{font-size:11px;color:#cbb6d7}
    #gm-shop-dialog .gm-item-name{font-size:14px;line-height:1.3;font-weight:850;color:var(--gm-title-color);overflow-wrap:anywhere;min-height:32px}
    #gm-shop-dialog .gm-new{font-size:9px;font-weight:900;color:#eccb91;background:#674b35;padding:2px 5px;border-radius:5px;white-space:nowrap}
    #gm-shop-dialog .gm-rarity-wrap{display:flex;align-items:center;gap:4px;min-width:0}
    #gm-shop-dialog .gm-avatar-preview{height:clamp(90px,16vh,140px);border-radius:8px;background:radial-gradient(ellipse at 50% 65%,#31253d,#18111f 75%);display:grid;place-items:center;overflow:hidden}
    #gm-shop-dialog .gm-avatar-preview svg{max-height:100%;max-width:160px}
    #gm-shop-dialog .gm-item .gm-title-preview{font-size:11px;color:#a89ab3;margin:0;line-height:1.35}
    #gm-shop-dialog .gm-item button{margin-top:auto;width:100%;font-weight:750;font-size:12px;padding:7px 4px;min-height:32px;line-height:1.2;white-space:normal}
    #gm-shop-dialog .gm-empty{padding:36px 20px;text-align:center;color:#baa9c3;border:1px dashed #583b63;border-radius:12px}
    #gm-shop-dialog .gm-inventory-foot{display:flex;gap:6px;margin-top:7px;flex-wrap:wrap}
    #gm-shop-dialog .gm-inventory-foot button{padding:5px 9px;font-size:12px;min-height:28px}
    #gm-shop-dialog .gm-pagebar select{border:1px solid #b79acb;border-radius:8px;background:#fff;color:#533469;padding:4px;font:inherit}#gm-shop-dialog .gm-pagebar{position:sticky;bottom:0;z-index:3;background:inherit;padding:7px;background-color:#f9f2ff;border-radius:12px;color:#533469;display:grid;grid-template-columns:86px 1fr 86px;align-items:center;gap:8px;margin-top:10px}
    #gm-shop-dialog .gm-pagebar button{font-size:12px;font-weight:750;min-height:33px;padding:6px 9px}
    #gm-shop-dialog .gm-page-count{color:#dbc9e7;text-align:center;font-size:13px;font-weight:800;font-variant-numeric:tabular-nums}
    #gm-shop-dialog .gm-inventory-filter{display:flex;gap:6px;align-items:center;margin:0 0 10px;font-size:12px;color:#c7b7d0}
    #gm-shop-dialog .gm-inventory-filter select{min-width:0;color:#fff;background:#392748;border:1px solid #563854;border-radius:7px;padding:5px 8px;font:inherit}
    #gm-shop-dialog .gm-status{margin:6px 0 0;font-size:12px;min-height:0}
    #gm-shop-dialog .gm-status:empty{display:none}
    #gm-shop-dialog .gm-wallet .gm-coin{width:22px;height:22px;font-size:12px}
    #gm-shop-dialog .gm-close{flex:none}
    @media(max-width:559px){
      #gm-shop-panel{padding:16px;margin:18px 0}#gm-shop-panel h2{font-size:21px}
      #gm-shop-dialog .gm-dialog-inner{padding:12px}
      #gm-shop-dialog .gm-item{padding:8px}
      #gm-shop-dialog .gm-item-name{font-size:13px;min-height:34px}
      #gm-shop-dialog .gm-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}
      #gm-shop-dialog h2{font-size:19px}
      #gm-shop-dialog .gm-avatar-preview{height:120px}
    }
    @media(max-height:480px){
      #gm-shop-dialog .gm-dialog-inner{padding:9px 13px}
      #gm-shop-dialog .gm-dialog-head{margin-bottom:5px}
      #gm-shop-dialog .gm-tabs{margin-bottom:6px;padding-bottom:6px}
      #gm-shop-dialog .gm-avatar-preview{height:65px}
      #gm-shop-dialog .gm-item-name{min-height:30px}
    }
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
      dialog.setAttribute("aria-label","GANGMINI 상점");
      dialog.addEventListener("click", clickAction);
      let start;
      dialog.addEventListener("touchstart",e=>{start=e.target.closest(".gm-title-grid")?e.touches[0]:null},{passive:true});
      dialog.addEventListener("touchend",e=>{
        if(!start)return;
        const t=e.changedTouches[0],dx=t.clientX-start.clientX,dy=t.clientY-start.clientY;
        start=null;
        if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(dy))dialog.querySelector(dx<0?'[data-action="page-next"]':'[data-action="page-prev"]')?.click();
      },{passive:true});
      dialog.addEventListener("keydown",e=>{
        if(e.target.matches("[data-jump]")&&e.key==="Enter")dialog.querySelector('[data-action="jumpInput"]').click();
        if(!e.target.closest("input,select")&&["ArrowLeft","ArrowRight"].includes(e.key))dialog.querySelector(e.key==="ArrowLeft"?'[data-action="page-prev"]':'[data-action="page-next"]')?.click();
      });
      dialog.addEventListener("change",e=>{
        
        if(e.target.matches("[data-inventory-filter]")){inventoryFilter=e.target.value;page=0;renderDialog();}
      });
      dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
      document.body.append(dialog);
    }
    updateProfileBadge();
  }

  function updateProfileBadge() {
    const info = document.querySelector(".guild-profile-card .profile-info");
    if (!info) return;
    const title = findTitle(equippedId());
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

  function publishOwnedItems(){
    const sig=JSON.stringify(wallet?avatarCatalog.filter(isOwned).map(item=>item.id):null);
    if(sig===ownedSignature)return;
    ownedSignature=sig;
    window.dispatchEvent(new Event("gm-avatar-inventory-changed"));
  }
  function renderPanel() {
    ensureMounted();
    if (!panel) return;
    const title = findTitle(equippedId());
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
    publishOwnedItems();
  }

  function itemHTML(item) {
    const owned = isOwned(item);
    const equipped = isEquipped(item);
    const premium = item.type==="avatar";
    let action = "", label = "", disabled = busy || !wallet;
    if (item.award && !owned) {label="시상식 한정"; disabled=true;}
    else if (item.locked) { label = "출시 예정"; disabled = true; }
    else if (equipped) { action = premium ? "unequip-avatar" : "unequip"; label = "장착 해제"; }
    else if (owned) { action = premium ? "equip-avatar" : "equip"; label = "장착하기"; }
    else { action = "buy"; label = formatCoins(item.price) + " 구매"; disabled ||= !wallet || wallet.coins < item.price; if (wallet && wallet.coins < item.price) label = formatCoins(item.price) + " · 코인 부족"; }
    return `<article class="gm-item" style="--gm-title-color:${item.color}">
       <div class="gm-item-top"><span class="gm-rarity-wrap"><span class="gm-rarity">${esc(item.rarity)}</span>${newIds.has(item.id)?'<span class="gm-new">NEW</span>':""}</span><span class="gm-owned">${equipped ? "장착 중" : owned ? "보유" : ""}</span></div>
       <div class="gm-item-name">${esc(item.name)}</div>
       ${premium && window.GangminiCharacter ? `<div class="gm-avatar-preview">${window.GangminiCharacter.render({...window.GangminiCharacter.defaults,...(window.GangminiAvatarShop?.getAvatar() || {}),...(item.slot==="hair"?{hat:"none"}:item.slot==="face"?{hat:"none",glasses:"none"}:{}),...(expansionCatalog.some(i=>i.id===item.id)?item.slot==="outfit"?{outfitColor:window.GangminiCharacter.defaults.outfitColor}:item.slot==="hair"?{hairColor:window.GangminiCharacter.defaults.hairColor}:{}:{}),[item.slot]:item.value},"",item.slot)}</div>` : ""}
       ${!premium ? `<p class="gm-title-preview">${item.locked?"출시 예정":"닉네임 칭호"}</p>` : ""}
       <button data-action="${action}" data-id="${esc(item.id)}" ${disabled ? "disabled" : ""} class="${equipped || owned ? "" : "gm-primary"}">${esc(label)}</button>
      </article>`;
  }

  function renderDialog() {
    if (!dialog) return;
    const items = shopItems();
    const {cols,size} = layout();
    const total = Math.max(1, Math.ceil(items.length/size));
    page = Math.max(0, Math.min(total-1,page));
    const visible = items.slice(page*size,(page+1)*size);
    lastLayout = cols + ":" + size;
    dialog.style.setProperty("--gm-cols",cols);
    const labels = {shop:"칭호",hair:"헤어",outfit:"의상",face:"표정",hat:"모자",inventory:"인벤토리"};
    dialog.innerHTML = `<div class="gm-dialog-inner">
      <header class="gm-dialog-head"><div><h2>${tab === "inventory" ? "인벤토리" : labels[tab] + " 상점"}</h2><span class="gm-wallet"><span class="gm-coin" aria-hidden="true">C</span>${wallet ? formatCoins(wallet.coins) : "—"}</span></div><button class="gm-close" data-action="close" aria-label="닫기">×</button></header>
      <div class="gm-tabs" role="tablist" aria-label="상점 메뉴">
        ${Object.entries(labels).map(([key,label])=>`<button role="tab" aria-selected="${tab===key}" data-action="${key}">${label}</button>`).join("")}
      </div>
      ${tab==="inventory"?`<label class="gm-inventory-filter">보유 아이템 보기 <select data-inventory-filter><option value="all">전체</option>${Object.entries(labels).filter(([k])=>k!=="inventory").map(([k,v])=>`<option value="${k}" ${inventoryFilter===k?"selected":""}>${v}</option>`).join("")}</select></label>`:""}
      ${visible.length ? `<div class="gm-title-grid">${visible.map(itemHTML).join("")}</div>` : '<div class="gm-empty">이 카테고리에 보유한 아이템이 없어.</div>'}
      ${items.length?`<nav class="gm-pagebar" aria-label="상점 페이지"><button data-action="page-prev" ${page===0?"disabled":""}>‹ 이전</button><span class="gm-page-count" aria-live="polite">${[page-1,page,page+1].filter(i=>i>=0&&i<total).map(i=>`<button data-action="jump" data-id="${i}" ${i===page?'aria-current="page"':''}>${i+1}</button>`).join("")}
      <input data-jump aria-label="페이지 번호" type="number" inputmode="numeric" min="1" max="${total}" value="${page+1}"> / ${total}<button data-action="jumpInput">이동</button></span><button data-action="page-next" ${page+1>=total?"disabled":""}>다음 ›</button></nav>`:""}
      ${statusHTML()}
      </div>`;
  }

  function redraw() {
    renderPanel();
    if (dialog?.open) renderDialog();
  }

  function openTab(next) {
    if (tab !== next || !dialog?.open) { page = 0; inventoryFilter="all"; }
    tab = next;
    errorText = ""; notice = wallet?"":"코인 지갑을 불러오는 중…";
    renderDialog();
    dialog.scrollTop=0; if (!dialog.open) dialog.showModal();
  }

  // Do the same thing as the small shop button, but scroll to its card first.
  function openFromNavigation(){
    ensureMounted();
    if(!panel||!dialog)return;
    if(location.hash!=="#gm-shop-panel")history.pushState(null,"","#gm-shop-panel");
    panel.scrollIntoView({behavior:"instant",block:"start"});
    openTab("shop");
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
    if(name==="jump"||name==="jumpInput"){
      const field=dialog.querySelector("[data-jump]");
      if(name==="jumpInput"&&(!field.value||!field.reportValidity()))return;
      page=name==="jump"?Number(id):field.valueAsNumber-1;
      renderDialog();dialog.scrollTop=0;return;
    }
    if (name === "page-prev" || name === "page-next") {
      page += name === "page-prev" ? -1 : 1;
      renderDialog(); dialog.scrollTop=0;
      dialog.querySelector(`[data-action="${name}"]:not(:disabled)`)?.focus({preventScroll:true});
      return;
    }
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

  function mountHonorMail(gift) {
    const mailbox=document.getElementById("petMail"), open=document.getElementById("mailOpen");
    if(!gift || honorBound || !mailbox || !open)return;
    honorBound=true;
    catalog.unshift(gift.title);
    allItems.unshift(gift.title);
    const card=document.createElement("section");
    card.style.cssText="margin:8px 0;padding:14px;background:#fff4d9;color:#724616;border:1px solid #eac275;border-radius:15px;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
    const message=document.createElement("strong"), claim=document.createElement("button");
    message.textContent="🏅 "+gift.title.name+" · 영구 칭호";
    claim.type="button";
    claim.style.marginLeft="auto";
    card.append(message,claim);
    mailbox.before(card);
    claim.disabled=true;claim.textContent="확인 중";
    claim.onclick=async()=>{
      claim.disabled=true;
      try {await gift.claim()}
      catch {claim.textContent="다시 받기";claim.disabled=false}
    };
    gift.listen(value=>{
      honorState=value;
      const received=isOwned(gift.title);
      claim.disabled=received;
      claim.textContent=received?"수령 완료":"받기";
      if(received) open.removeAttribute("data-honor-mail");
      else open.setAttribute("data-honor-mail","");
      message.textContent="🏅 "+gift.title.name+(received?" · 상점 → 인벤토리에서 장착":" · 영구 칭호");
      redraw();
    },()=>{claim.textContent="수령 정보 확인 실패"});
  }

  async function connect() {
    if (initializing || connected) return;
    const fb = window.guildFirebase;
    if (!fb) { notice = "Firebase 연결 대기 중…"; redraw(); return; }
    mountHonorMail(fb.honorMail);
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
    openFromNavigation,
    getOwnedAvatarItems: () => avatarCatalog.filter(isOwned).map(item=>({...item})),
    isInventoryReady: () => Boolean(wallet),
    getEquippedTitle: () => findTitle(equippedId())
  };

  function init() {
    ensureMounted();
    renderPanel();
    observer = new MutationObserver(() => {
      ensureMounted(); // Re-add local title after app.js rebuilds its dashboard.
    });
    observer.observe(document.body, {childList:true,subtree:true});
    window.addEventListener("guild-firebase-ready", connect);
    window.addEventListener("gm-avatar-changed",()=>{if(dialog?.open)renderDialog();});
    document.querySelector(".gm-nav-shop")?.addEventListener("click",event=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();openFromNavigation();
    });
    window.addEventListener("resize",()=>{
      if(!dialog?.open)return;
      const next=layout();
      if(lastLayout!==next.cols+":"+next.size){page=0;renderDialog();}
    });
    if (window.guildFirebase) connect();
    else { notice = "Firebase 연결 대기 중…"; renderPanel(); }
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();
