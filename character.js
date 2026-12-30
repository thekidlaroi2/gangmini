
/* =========================================
   GANGMINI CHARACTER SYSTEM
   Modular Pixel Character Renderer
========================================= */

window.GangminiCharacter = (() => {
  const ROOT = "./assets/characters/";

  const defaults = {
    hair: "short",
    hairColor: "#49305f",
    face: "smile",
    outfit: "hoodie",
    outfitColor: "#9b7cff",
    hat: "none",
    glasses: "none"
  };

  const options = {
    hair: ["short", "long", "curly"],
    face: ["smile", "cute", "calm"],
    outfit: ["hoodie", "shirt", "sweater"],
    hat: ["none", "cap", "crown"],
    glasses: ["none", "round", "black"]
  };

  function safeOption(type, value) {
    return options[type].includes(value)
      ? value
      : defaults[type];
  }

  function safeColor(value, fallback) {
    return /^#[0-9a-f]{6}$/i.test(value || "")
      ? value.toLowerCase()
      : fallback;
  }

  function getLayers(avatar) {
    const hair = safeOption("hair", avatar.hair);
    const face = safeOption("face", avatar.face);
    const outfit = safeOption("outfit", avatar.outfit);

    return [
      { name: "base", file: "base.png" },
      { name: "hair-back", file: `hair-back-${hair}-purple.png` },
      { name: "bottom", file: "bottom.png" },
      { name: "outfit", file: `outfit-${outfit}-lavender.png` },
      { name: "face", file: `face-${face}.png` },
      { name: "hair-front", file: `hair-front-${hair}-purple.png` }
    ];
  }

  function render(customAvatar = {}, className = "") {
    const avatar = {
      ...defaults,
      ...customAvatar
    };

    const safeClass = String(className)
      .split(/\s+/)
      .map(name => name.replace(/[^a-zA-Z0-9_-]/g, ""))
      .filter(Boolean)
      .join(" ");

    const layers = getLayers(avatar);

    return `
      <div
        class="gangmini-sprite ${safeClass}"
        style="
          --character-hair-color: ${safeColor(avatar.hairColor, defaults.hairColor)};
          --character-outfit-color: ${safeColor(avatar.outfitColor, defaults.outfitColor)};
        "
      >
        ${layers.map(layer => `
          <img
            class="gangmini-sprite-layer layer-${layer.name}"
            src="${ROOT}${layer.file}"
            alt=""
            draggable="false"
            onerror="this.style.display='none'"
          >
        `).join("")}
      </div>
    `;
  }

  return {
    render,
    defaults,
    options
  };
})();
