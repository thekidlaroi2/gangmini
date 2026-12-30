/* GANGMINI | aligned hair variants and color customization */
window.GangminiCharacter = (() => {
  const ROOT = "./assets/characters/";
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
  const hairColors = ["#49305f", "#302c35", "#d9a45b", "#e8d5b4", "#b56a82"];
  const outfitColors = ["#9b7cff", "#4c9ed0", "#e16c83", "#62bd91", "#30394f"];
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
        img.src = ROOT + file + VERSION;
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
      const bitmapSize = Math.min(SIZE, img.naturalWidth || SIZE);
      canvas.width = canvas.height = bitmapSize;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, bitmapSize, bitmapSize);
      const data = ctx.getImageData(0, 0, bitmapSize, bitmapSize);
      const px = data.data;
      const target = [1, 3, 5].map(i => parseInt(color.slice(i, i+2), 16));
      const reference = type === "hair" ? 62 : 160;
      for (let i = 0; i < px.length; i += 4) {
        const [r, g, b, a] = [px[i], px[i+1], px[i+2], px[i+3]];
        if (!a || b < r + 4 || b < g + 6) continue;
        const light = r * .299 + g * .587 + b * .114;
        if (light < 32) continue;
        for (let c = 0; c < 3; c++) {
          px[i+c] = clamp(light <= reference
            ? target[c] * light / reference
            : target[c] + (255 - target[c]) * Math.min(1, (light - reference) / (255 - reference)));
        }
      }
      ctx.putImageData(data, 0, 0);
      return canvas.toDataURL("image/png");
    });
    tints.set(key, promise);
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
    return [
      // Rear hair always goes behind body and clothing.
      { file: silver ? "hair-back-silver.png" : "hair-back-" + hair + "-purple.png", type: "hair", color: !silver && hc !== defaults.hairColor ? hc : null },
      { file: fullOutfit ? "base-head.png" : "base.png" },
      ...(fullOutfit ? [{file:"outfit-"+outfit+"-set.png"}] : [{file:"bottom.png"},{file:"outfit-"+outfit+"-lavender.png",type:"outfit",color:oc!==defaults.outfitColor?oc:null}]),
      { file: "face-" + face + ".png" },
      { file: silver ? "hair-front-silver.png" : "hair-front-" + hair + "-purple.png", type: "hair", color: !silver && hc !== defaults.hairColor ? hc : null },
      ...(glasses === "none" ? [] : [{ file: "glasses-" + glasses + ".png" }]),
      ...(hat === "none" ? [] : [{ file: "hat-" + hat + ".png" }]),
      ...(face === "ko" ? [{file:"effect-ko.png"}] : [])
    ];
  }
  function render(customAvatar = {}, className = "") {
    const avatar = { ...defaults, ...customAvatar };
    const safeClass = String(className).replace(/[^a-zA-Z0-9_\- ]/g, "");
    const layers = getLayers(avatar);
    return `
      <svg class="${safeClass}" viewBox="0 0 ${SIZE} ${SIZE}"
        xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"
        role="img" aria-label="GANGMINI 캐릭터"
        style="display:block;width:100%;height:100%;image-rendering:pixelated;">
        ${layers.map(layer => `
          <image href="${ROOT}${layer.file}${VERSION}"
            x="0" y="0" width="${SIZE}" height="${SIZE}"
            preserveAspectRatio="xMidYMid meet"
            style="image-rendering:pixelated;"
            ${layer.color ? `data-gm-file="${layer.file}" data-gm-color="${layer.color}" data-gm-type="${layer.type}"` : ""}
          />
        `).join("")}
      </svg>
    `;
  }
  return { render, defaults, options };
})();
