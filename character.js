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
  // Replacement artwork uploaded by the owner; retain original catalog IDs.
  const siteRoot = new URL("../../", ROOT).href;
  const replacement = {
    "face-smug.png":["mischief.png",544,480,960,640],
    "face-side_eye.png":["side_glance.png",544,480,960,640],
    "face-exhausted.png":["sleepy.png",544,480,960,640],
    "face-frustrated.png":["teary.png",544,480,960,640],
    "face-nervous.png":["nervous.png",544,480,960,640],
    "face-mischief.png":["mischief_wink.png",544,480,960,640],
    "face-raised_brow.png":["confident.png",544,480,960,640],
    "face-confused.png":["confused.png",544,480,960,640],
    "face-wink.png":["wink.png",544,480,960,640],
    "hat-bucket_hat.png":["strawberry_bucket.png",324,-120,1400,1400],
    "hat-nurse_cap.png":["pink_bonnet.png",280,-100,1488,1488],
    "hat-kabuto.png":["panda_hood.png",280,-100,1488,1488]
  };
  const layerRect = layer => {
    const r = replacement[layer.file];
    if(r) return r.slice(1);
    if(layer.file==="hair-back-low_side_pony-purple.png") return [48,0,SIZE,SIZE];
    if(layer.file==="hair-front-samurai_knot-purple.png") return [0,-24,SIZE,SIZE];
    return [0,0,SIZE,SIZE];
  };
  const source = file => replacement[file] ? siteRoot + replacement[file][0] + "?v=10.0" : expansion?.png?.[file] ? "data:image/png;base64," + expansion.png[file] : ROOT + file + VERSION;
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
          if (element.isConnected) element.setAttribute("href", url);
        })
        .catch(error => console.error("GANGMINI 색상 변경 오류:", error));
    });
  }
  const observer = new MutationObserver(applyColors);
  observer.observe(document.documentElement, { childList: true, subtree: true });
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
    const hood = ["nurse_cap","kabuto"].includes(hat);
    return [
      // Rear hair always goes behind body and clothing.
      { file: silver ? "hair-back-silver.png" : "hair-back-" + hair + "-purple.png", type: silver?"silver":"hair", color: hc !== defaults.hairColor ? hc : null },
      { file: fullOutfit ? "base-head.png" : "base.png" },
      ...(fullOutfit ? [{file:"outfit-"+outfit+"-set.png",type:"set",color:oc!==defaults.outfitColor?oc:null}] : [{file:"bottom.png"},{file:"outfit-"+outfit+"-lavender.png",type:"outfit",color:oc!==defaults.outfitColor?oc:null}]),
      { file: "face-" + face + ".png" },
      { file: silver ? "hair-front-silver.png" : "hair-front-" + hair + "-purple.png", type: silver?"silver":"hair", color: hc !== defaults.hairColor ? hc : null },
      ...(glasses === "none" ? [] : [{ file: "glasses-" + glasses + ".png" }]),
      ...(hat === "none" ? [] : [{ file: "hat-" + hat + ".png" }]),
      ...(face === "ko" ? [{file:"effect-ko.png"}] : [])
    ].filter(layer => !hood || !layer.file.startsWith("hair-"));
  }
  function render(customAvatar = {}, className = "", previewSlot = "") {
    const avatar = { ...defaults, ...customAvatar };
    const safeClass = String(className).replace(/[^a-zA-Z0-9_\- ]/g, "");
    const layers = getLayers(avatar);
    const frame = ({face:"384 0 1280 1280",hat:"320 0 1408 1408",hair:"192 0 1664 1664"})[previewSlot] || `0 0 ${SIZE} ${SIZE}`;
    return `
      <svg class="${safeClass}" viewBox="${frame}"
        xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"
        role="img" aria-label="GANGMINI 캐릭터"
        style="display:block;width:100%;height:100%;image-rendering:pixelated;">
        ${layers.map(layer => `
          <image href="${source(layer.file)}"
            x="${layerRect(layer)[0]}" y="${layerRect(layer)[1]}" width="${layerRect(layer)[2]}" height="${layerRect(layer)[3]}"
            preserveAspectRatio="xMidYMid meet"
            style="image-rendering:pixelated;"
            ${layer.color ? `data-gm-file="${layer.file}" data-gm-color="${layer.color}" data-gm-type="${layer.type}"` : ""}
          />
        `).join("")}
      </svg>
    `;
  }
  return { render, defaults, options, palettes };
})();
