/* GANGMINI | aligned hair variants and color customization */
window.GangminiCharacter = (() => {
  const ROOT = new URL("./assets/characters/", document.currentScript?.src || document.baseURI).href;
  const VERSION = "?v=gangmini-expansion-6";
  const SIZE = 2048;
  const defaults = {
    hair: "short", hairColor: "#49305f", face: "smile",
    outfit: "hoodie", outfitColor: "#9b7cff",
    hat: "none", glasses: "none"
  };
  const options = {
    hair: ["short", "long", "curly", "crop", "bob", "pony", "twin", "wolf", "straight", "buns", "pomade", "afro", "beanie", "silver", "mohawk", "undercut", "braids", "locs"],
    face: ["smile", "cute", "calm", "focus", "shock", "rage", "ko", "glow", "wink", "sleepy", "teary", "tongue"],
    outfit: ["hoodie", "shirt", "sweater", "tee", "zip", "school", "robe", "armor", "leather", "track", "work", "suit", "dress", "trench", "sailor", "overalls", "astronaut"],
    hat: ["none", "cap", "crown", "cat", "beret", "witch", "rabbit", "headphones"],
    glasses: ["none", "round", "black"]
  };
  const expansion = window.GangminiExpansion;
  for (const item of expansion?.catalog || []) {
    if (options[item.slot] && !options[item.slot].includes(item.value)) options[item.slot].push(item.value);
  }
  const source = file => expansion?.png?.[file] ? "data:image/png;base64," + expansion.png[file] : ROOT + file + VERSION;
  const palettes = {hairColor:[["#49305f","딥 퍼플"],["#302c35","블랙"],["#d9a45b","골드"],["#e8d5b4","크림"],["#b56a82","로즈"],["#785039","초콜릿"],["#a66b47","체스트넛"],["#b8a192","애쉬 브라운"],["#cbccd5","실버"],["#728fbd","애쉬 블루"],["#253d63","네이비"],["#3c967e","민트"],["#5c8d49","올리브"],["#b7484d","체리"],["#cc7d4a","코퍼"],["#e498b8","솜사탕"],["#9365c7","라일락"],["#f3ece8","스노우"]],outfitColor:[["#9b7cff","라벤더 / 기본색"],["#4c9ed0","스카이"],["#e16c83","로즈"],["#62bd91","민트"],["#30394f","네이비"],["#e5ddd1","아이보리"],["#eae9ef","화이트"],["#34313b","차콜"],["#ad8664","카멜"],["#8c654e","브라운"],["#cfac59","머스타드"],["#8b9e59","올리브"],["#337c68","포레스트"],["#236b99","코발트"],["#c63e55","체리"],["#75365f","버건디"],["#ef985f","코랄"],["#b5a1df","라일락"]]};
  const hairColors = palettes.hairColor.map(([color])=>color);
  const outfitColors = palettes.outfitColor.map(([color])=>color);
  const images = new Map();
  const tints = new Map();
  const safeColor = (value, fallback, palette) => {
    const color = String(value || "").toLowerCase();
    return palette.includes(color) ? color : fallback;
  };
  const clamp = value => Math.max(0, Math.min(255, Math.round(value)));
  function loadImage(file) {
    if (!images.has(file)) {
      const promise = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = source(file);
      });
      images.set(file, promise);
      promise.catch(() => images.delete(file));
    }
    return images.get(file);
  }
  // Face-layer coordinates use the 512-unit reference grid. Move only the mouth,
  // retaining the original eye, cheek and other expression pixels.
  const mouthBoxes = Object.freeze({
    "belly_laugh": [236,208,36,36,4],
    "confused": [248,216,18,16,10],
    "deadpan": [244,224,28,4,8],
    "dizzy": [240,224,36,12,4],
    "embarrassed": [248,220,16,8,8],
    "exhausted": [245,204,26,23,18],
    "frustrated": [244,224,23,8,6],
    "grin_teeth": [232,200,48,24,24],
    "heart_eyes": [240,224,28,12,4],
    "mischief": [237,211,34,21,12],
    "nervous": [238,224,38,8,6],
    "nova01": [247,206,21,15,20],
    "nova02": [244,209,27,11,20],
    "nova03": [251,207,11,14,20],
    "nova04": [251,218,11,2,15],
    "nova05": [246,204,21,16,22],
    "nova06": [245,205,23,17,20],
    "nova07": [240,197,34,20,27],
    "nova08": [247,216,19,6,15],
    "nova09": [245,211,24,9,18],
    "nova10": [243,211,28,18,14],
    "nova11": [248,207,17,21,16],
    "nova13": [248,213,21,7,18],
    "nova14": [243,208,26,19,16],
    "nova15": [245,212,23,8,18],
    "nova16": [253,217,8,3,16],
    "nova17": [246,202,21,8,28],
    "nova18": [249,216,15,3,16],
    "nova19": [243,205,28,12,23],
    "nova20": [240,203,35,17,22],
    "nova21": [247,210,19,20,14],
    "nova22": [253,195,12,19,30],
    "nova23": [246,201,23,11,28],
    "nova24": [245,191,23,19,34],
    "nova25": [251,212,11,5,20],
    "nova26": [248,205,19,6,26],
    "nova27": [251,204,11,13,24],
    "nova28": [252,206,9,10,23],
    "nova29": [248,206,19,14,21],
    "nova30": [248,204,18,7,26],
    "nova31": [244,208,28,6,23],
    "nova32": [239,215,31,14,12],
    "nova33": [241,201,31,22,22],
    "nova34": [245,208,24,8,22],
    "nova35": [248,213,24,19,12],
    "nova36": [251,219,11,14,8],
    "nova37": [255,204,18,26,17],
    "nova38": [240,215,32,23,8],
    "nova39": [241,205,35,28,15],
    "nova40": [251,204,18,14,23],
    "nova41": [249,209,23,14,18],
    "nova42": [238,218,35,10,11],
    "nova43": [239,210,38,22,13],
    "nova44": [240,200,39,32,16],
    "nova45": [241,213,33,19,12],
    "nova46": [240,211,39,21,12],
    "nova47": [239,204,41,28,16],
    "nova48": [243,216,35,15,10],
    "nova49": [244,207,27,23,16],
    "nova50": [243,205,29,27,16],
    "nova51": [243,207,29,24,15],
    "nova52": [238,208,39,23,14],
    "nova53": [244,215,30,10,14],
    "nova54": [242,202,29,25,20],
    "nova55": [239,218,43,20,6],
    "nova56": [238,211,45,27,10],
    "nova57": [243,214,31,24,8],
    "nova58": [246,212,21,26,9],
    "nova59": [227,220,50,18,5],
    "nova60": [244,229,26,4,3],
    "nova61": [238,205,40,24,17],
    "nova62": [243,208,28,23,14],
    "nova63": [232,203,48,26,18],
    "nova64": [239,210,34,9,20],
    "nova65": [245,206,29,23,16],
    "nova66": [240,199,38,29,20],
    "nova67": [237,205,39,33,10],
    "nova68": [241,209,35,29,10],
    "nova69": [230,205,50,33,10],
    "nova70": [234,204,44,34,10],
    "nova71": [237,203,34,35,10],
    "nova72": [236,204,39,34,10],
    "pout": [244,224,28,12,4],
    "raised_brow": [237,214,38,18,11],
    "shiver": [236,224,40,8,8],
    "side_eye": [245,220,24,12,8],
    "smug": [246,220,27,12,8],
    "spiral": [240,212,36,20,12],
    "wink": [239,211,33,21,12],
    "smile": [230,225,52,22,5],
    "calm": [239,228,32,10,4],
    "glow": [232,224,48,22,5],
    "ko": [219,223,76,24,2],
    "rage": [225,222,59,25,2],
    "sleepy": [244,220,28,24,2],
    "teary": [236,220,44,16,6]
  });
  const adjustedFaces = new Map();
  const faceSources = new Map();
  function alignedFace(file) {
    const face = file.replace(/^face-/, "").replace(/\.png$/, "");
    const box = mouthBoxes[face];
    if (!box && face !== "nova12") return Promise.resolve(source(file));
    if (adjustedFaces.has(file)) return adjustedFaces.get(file);
    const promise = loadImage(file).then(img => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0);
      const scale = canvas.width / 512;
      if (box) {
        const [x,y,w,h,dy] = box.map(value => Math.round(value * scale));
        ctx.clearRect(x,y,w,h);
        ctx.drawImage(img,x,y,w,h,x,y+dy,w,h);
      } else {
        // The blush on nova12 crosses the center of the face. Retain it intact
        // and place a small shy smile below it.
        ctx.fillStyle = "#9b5a55";
        for (const [x,y,w,h] of [[249,231,3,2],[252,233,8,2],[260,231,3,2]]) {
          ctx.fillRect(Math.round(x*scale),Math.round(y*scale),Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
        }
      }
      const url = canvas.toDataURL("image/png");
      faceSources.set(file,url);
      return url;
    });
    adjustedFaces.set(file,promise);
    promise.catch(() => adjustedFaces.delete(file));
    return promise;
  }
  function alignMouths() {
    document.querySelectorAll("image[data-gm-face]").forEach(element => {
      if (element.dataset.gmFacePending) return;
      element.dataset.gmFacePending = "true";
      alignedFace(element.dataset.gmFace).then(url => {
        if (element.isConnected) element.setAttribute("href",url);
      }).catch(error => {
        delete element.dataset.gmFacePending;
        console.error("GANGMINI 표정 변경 오류:",error);
      });
    });
  }
  function recolor(file, color, type) {
    const key = file + ":" + color + ":" + type;
    if (tints.has(key)) return tints.get(key);
    const promise = loadImage(file).then(img => {
      const canvas = document.createElement("canvas");
      const bitmapSize = Math.min(1024, img.naturalWidth || SIZE);
      canvas.width = canvas.height = bitmapSize;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, bitmapSize, bitmapSize);
      const data = ctx.getImageData(0, 0, bitmapSize, bitmapSize);
      const px = data.data;
      const target = [1, 3, 5].map(i => parseInt(color.slice(i, i+2), 16));
      const full=type==="set";
      const style=file.replace(/^outfit-/,"").replace(/-set\.png$/,"");
      const silver=type==="silver";
      const fabricReference={school:76,suit:59,armor:80,dress:110,leather:65,track:92,robe:104,tee:232,zip:164,work:108,trench:157,sailor:68,overalls:113,astronaut:218};
      const luminance=([r,g,b])=>r*.299+g*.587+b*.114;
      const generatedFabric=full?expansion?.tint?.[style]:null;
      const newHair=type==="hair"&&Boolean(expansion?.png?.[file]);
      const refLight=generatedFabric?luminance(generatedFabric):0;
      const chroma=([r,g,b])=>{const total=Math.max(1,r+g+b);return [r/total,g/total,b/total];};
      const fabricChroma=generatedFabric?chroma(generatedFabric):null;
      const reference=generatedFabric?refLight:full?(fabricReference[style]||120):silver?170:newHair?88:type==="hair"?62:160;
      for (let i = 0; i < px.length; i += 4) {
        const [r, g, b, a] = [px[i], px[i+1], px[i+2], px[i+3]];
        if(!a)continue;
        const light=r*.299+g*.587+b*.114, y=Math.floor(i/4/bitmapSize)/bitmapSize;
        if(light<32)continue;
        let tint=b>=r+4&&b>=g+6;
        if(newHair)tint=light<170&&b>=g-7&&r>=g-7;
        if(silver)tint=Math.max(r,g,b)-Math.min(r,g,b)<45;
        if(full){
          // Preserve facial/hand skin, shoes, and dark outlines. Tint the main fabric only.
          if(y<.50||y>.885)continue;
          if(generatedFabric){
            // The generated garment's main fabric uses its own natural-color reference.
            // Keep trim, skin, embroidery and shoes intact as far as possible.
            const x=(i/4%bitmapSize)/bitmapSize;
            if(y>.765 || y<.535 || (y>.665&&(x<.375||x>.625)))continue;
            const c=chroma([r,g,b]);
            const distance=Math.sqrt(c.reduce((sum,v,j)=>sum+(v-fabricChroma[j])**2,0));
            tint=distance<.072&&light>Math.max(35,refLight*.48)&&light<Math.min(249,refLight*1.65);
          }else switch(style){
            case "tee": tint=y<.76&&light>95&&Math.max(r,g,b)-Math.min(r,g,b)<36;break;
            case "trench":tint=r>g+12&&g>b+12&&r-g<52&&g-b<55&&light<216;break;
            case "work":tint=(r>g+10&&g>=b&&r-g<52&&g-b<35&&light<170);break;
            case "astronaut":tint=light>120&&Math.max(r,g,b)-Math.min(r,g,b)<46;break;
            case "overalls":tint=b>r+15&&g>r+14;break;
            case "sailor":tint=b>r+9&&b>g+7;break;
            case "suit":case "leather":tint=b>=r&&b>=g&&light>35&&light<143;break;
            default:tint=b>=r+3&&b>=g+4;break;
          }
        }
        if(!tint)continue;
        for(let c=0;c<3;c++){
          px[i+c]=clamp(light<=reference?target[c]*light/reference:target[c]+(255-target[c])*Math.min(1,(light-reference)/(255-reference)));
        }
      }
      ctx.putImageData(data, 0, 0);
      return canvas.toDataURL("image/png");
    });
    tints.set(key, promise);
    if(tints.size>64)tints.delete(tints.keys().next().value);
    promise.catch(() => tints.delete(key));
    return promise;
  }
  function applyColors() {
    document.querySelectorAll("image[data-gm-color]").forEach(element => {
      if (element.dataset.gmProcessed === "true") return;
      element.dataset.gmProcessed = "true";
      recolor(element.dataset.gmFile, element.dataset.gmColor, element.dataset.gmType)
        .then(url => {
          if (element.isConnected) { element.setAttribute("href", url); element.dataset.gmTinted="true"; }
        })
        .catch(error => console.error("GANGMINI 색상 변경 오류:", error));
    });
  }
  const observer = new MutationObserver(() => { alignMouths(); applyColors(); alignDuckParts(); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  // Per-item fittings on the 512-unit avatar reference grid. The original
  // full-canvas sprites are retained, including their transparent margins.
  const hatFits = {
    frog_hood: [.90, 1.00, 0, 2],
    mushroom_cap: [.96, .95, 0, 6],
    bucket_hat: [.96, .96, 0, 5],
    knight_helm: [.95, .95, 0, 7],
    tricorn: [.97, .97, 0, 5],
    viking: [.97, .97, 0, 5],
    sunhat: [.97, .97, 0, 5]
  };
  // Raise only the garments whose neck openings sit unusually low.
  // Anchor the bottom of each sprite so shoes stay on the same baseline.
  const collarRaises = {
    nova03: 10, nova11: 7, nova15: 9, nova17: 12, nova24: 6,
    nova28: 4, nova29: 4, nova32: 4, nova34: 9, nova52: 7,
    nova71: 5, dress: 4, work: 3, zip: 3
  };
  function fitLayer(file) {
    const hat = file.match(/^hat-(.+)\.png$/)?.[1];
    if (hatFits[hat]) {
      const [sx,sy,dx,dy] = hatFits[hat];
      return [(256*(1-sx)+dx)*4,dy*4,SIZE*sx,SIZE*sy];
    }
    const outfit = file.match(/^outfit-(.+)-set\.png$/)?.[1];
    if (collarRaises[outfit]) {
      const anchor = outfit.startsWith("nova") ? 472 : 476;
      const sy = 1 + collarRaises[outfit]/(anchor-266);
      return [0, anchor*(1-sy)*4, SIZE, SIZE*sy];
    }
    return [0,0,SIZE,SIZE];
  }
  // The duck raincoat artwork has a complete hood drawn above its bow.
  // Separate the hood from the coat, fit the coat at the shoulders, and
  // wear the hood on the head only when no separate hat is equipped.
  const duckFile = "outfit-nova18-set.png";
  const duckCache = new Map(), duckSources = new Map();
  const duckMask = [[0,0],[512,0],[512,310],[330,310],[309,309],
    [306,300],[299,295],[266,295],[256,299],[246,295],[216,295],
    [210,300],[207,310],[180,310],[0,310]];
  function duckPart(part, color = "") {
    const key = part+":"+color;
    if (duckCache.has(key)) return duckCache.get(key);
    const promise = (color ? recolor(duckFile,color,"set").then(url => new Promise((resolve,reject)=>{
      const img = new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url;
    })) : loadImage(duckFile)).then(img => {
      const src = document.createElement("canvas");
      src.width=src.height=512;
      const sc=src.getContext("2d");sc.imageSmoothingEnabled=false;
      sc.drawImage(img,0,0,512,512);
      sc.globalCompositeOperation=part==="hood"?"destination-in":"destination-out";
      sc.beginPath();duckMask.forEach(([x,y],i)=>i?sc.lineTo(x,y):sc.moveTo(x,y));sc.closePath();sc.fill();
      const out=document.createElement("canvas");out.width=out.height=512;
      const ctx=out.getContext("2d");ctx.imageSmoothingEnabled=false;
      if(part==="hood") ctx.drawImage(src,0,0,512,512,256-256*1.53,20-252*1.53,512*1.53,512*1.53);
      else ctx.drawImage(src,0,0,512,512,0,472-472*1.22,512,512*1.22);
      const url=out.toDataURL("image/png");duckSources.set(key,url);return url;
    });
    duckCache.set(key,promise);promise.catch(()=>duckCache.delete(key));return promise;
  }
  function alignDuckParts() {
    document.querySelectorAll("image[data-gm-duck]").forEach(el=>{
      if(el.dataset.gmDuckPending)return;el.dataset.gmDuckPending="true";
      duckPart(el.dataset.gmDuck,el.dataset.gmDuckColor||"").then(url=>{
        if(el.isConnected)el.setAttribute("href",url);
      }).catch(error=>{delete el.dataset.gmDuckPending;console.error("GANGMINI duck fit:",error);});
    });
  }
  function getLayers(avatar) {
    const hair = options.hair.includes(avatar.hair) ? avatar.hair : defaults.hair;
    const face = options.face.includes(avatar.face) ? avatar.face : defaults.face;
    const outfit = options.outfit.includes(avatar.outfit) ? avatar.outfit : defaults.outfit;
    const hat = options.hat.includes(avatar.hat) ? avatar.hat : defaults.hat;
    const glasses = options.glasses.includes(avatar.glasses) ? avatar.glasses : defaults.glasses;
    const hc = safeColor(avatar.hairColor, defaults.hairColor, hairColors);
    const oc = safeColor(avatar.outfitColor, defaults.outfitColor, outfitColors);
    const fullOutfit = !["hoodie","shirt","sweater"].includes(outfit);
    const silver = hair === "silver";
    const hood = hat === "nurse_cap" || hat === "kabuto";
    const bucket = hat === "bucket_hat";
    const duck = outfit === "nova18";
    return [
      // Rear hair always goes behind body and clothing.
      ...(hood ? [] : [{ file: silver ? "hair-back-silver.png" : "hair-back-" + hair + "-purple.png", type: silver?"silver":"hair", color: hc !== defaults.hairColor ? hc : null }]),
      { file: fullOutfit ? "base-head.png" : "base.png" },
      ...(duck ? [{file:duckFile,duck:"coat",duckColor:oc!==defaults.outfitColor?oc:""}] : fullOutfit ? [{file:"outfit-"+outfit+"-set.png",type:"set",color:oc!==defaults.outfitColor?oc:null}] : [{file:"bottom.png"},{file:"outfit-"+outfit+"-lavender.png",type:"outfit",color:oc!==defaults.outfitColor?oc:null}]),
      { file: "face-" + face + ".png" },
      hood || bucket ? {file:hood?"hair-inside-purple.png":"hair-front-short-purple.png",type:"hair",color:hc!==defaults.hairColor?hc:null} : { file: silver ? "hair-front-silver.png" : "hair-front-" + hair + "-purple.png", type: silver?"silver":"hair", color: hc !== defaults.hairColor ? hc : null },
      ...(glasses === "none" ? [] : [{ file: "glasses-" + glasses + ".png" }]),
      ...(hat === "none" ? (duck ? [{file:duckFile,duck:"hood",duckColor:oc!==defaults.outfitColor?oc:""}] : []) : [{ file: "hat-" + hat + ".png" }]),
      ...(face === "ko" ? [{file:"effect-ko.png"}] : [])
    ];
  }
  function render(customAvatar = {}, className = "", previewSlot = "") {
    const avatar = { ...defaults, ...customAvatar };
    const safeClass = String(className).replace(/[^a-zA-Z0-9_\- ]/g, "");
    const layers = getLayers(avatar);
    const frame = (previewSlot==="hat" && ["nurse_cap","kabuto"].includes(avatar.hat) ? "288 0 1472 1472":null) || ({face:"384 0 1280 1280",hat:"320 0 1408 1408",hair:"192 0 1664 1664"})[previewSlot] || `0 0 ${SIZE} ${SIZE}`;
    return `
      <svg class="${safeClass}" viewBox="${frame}"
        xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"
        role="img" aria-label="GANGMINI 캐릭터"
        style="display:block;width:100%;height:100%;image-rendering:pixelated;">
        ${layers.map(layer => { const [x,y,w,h] = layer.duck ? [0,0,SIZE,SIZE] : fitLayer(layer.file); return `
          <image href="${layer.duck ? duckSources.get(layer.duck+":"+layer.duckColor) || "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" : faceSources.get(layer.file) || source(layer.file)}"
            x="${x}" y="${y}" width="${w}" height="${h}"
            preserveAspectRatio="none"
            style="image-rendering:pixelated;"
            ${layer.file.startsWith("face-") && (mouthBoxes[layer.file.slice(5,-4)] || layer.file === "face-nova12.png") ? `data-gm-face="${layer.file}"` : ""}
            ${layer.duck ? `data-gm-duck="${layer.duck}" data-gm-duck-color="${layer.duckColor}"` : ""}
            ${layer.color ? `data-gm-file="${layer.file}" data-gm-color="${layer.color}" data-gm-type="${layer.type}"` : ""}
          />
        `}).join("")}
      </svg>
    `;
  }
  return { render, defaults, options, palettes, alignedFace, duckPart };
})();
