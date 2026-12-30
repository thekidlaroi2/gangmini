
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

  // 사용할 수 있는 디자인 종류
  const options = {
    hair: ["short", "long", "curly"],
    face: ["smile", "cute", "calm"],
    outfit: ["hoodie", "shirt", "sweater"],
    hat: ["none", "cap", "crown"],
    glasses: ["none", "round", "black"]
  };

  // 색상 이름 변환
  const colors = {
    "#49305f": "purple",
    "#9b7cff": "lavender",
    "#222222": "black",
    "#ffffff": "white",
    "#8b5e3c": "brown",
    "#d9a066": "tan",
    "#e85d75": "pink",
    "#4b9b75": "green",
    "#5277c9": "blue"
  };

  function safeOption(type, value) {
    return options[type].includes(value)
      ? value
      : defaults[type];
  }

  function safeColor(value, fallback) {
    return /^#[0-9a-fA-F]{6}$/.test(value)
      ? value.toLowerCase()
      : fallback;
  }

  function getColorName(value) {
    return colors[value] || "custom";
  }

  function getLayers(avatar) {
    const hair = safeOption("hair", avatar.hair);
    const face = safeOption("face", avatar.face);
    const outfit = safeOption("outfit", avatar.outfit);
    const hat = safeOption("hat", avatar.hat);
    const glasses = safeOption("glasses", avatar.glasses);

    const hairColor = getColorName(
      safeColor(avatar.hairColor, defaults.hairColor)
    );

    const outfitColor = getColorName(
      safeColor(avatar.outfitColor, defaults.outfitColor)
    );

    const layers = [
      {
        name: "base",
        file: "base.png"
      },
      {
        name: "hair-back",
        file: `hair-back-${hair}-${hairColor}.png`
      },
      {
        name: "bottom",
        file: "bottom.png"
      },
      {
        name: "outfit",
        file: `outfit-${outfit}-${outfitColor}.png`
      },
      {
        name: "face",
        file: `face-${face}.png`
      },
      {
        name: "hair-front",
        file: `hair-front-${hair}-${hairColor}.png`
      }
    ];

    if (hat !== "none") {
      layers.push({
        name: "hat",
        file: `hat-${hat}.png`
      });
    }

    if (glasses !== "none") {
      layers.push({
        name: "glasses",
        file: `glasses-${glasses}.png`
      });
    }

    return layers;
  }

  function render(customAvatar = {}, className = "") {
    const avatar = {
      ...defaults,
      ...customAvatar
    };

    const safeClass = String(className)
      .replace(/[^a-zA-Z0-9_-]/g, "");

    const layers = getLayers(avatar);

    return `
      <div
        class="gangmini-sprite ${safeClass}"
        style="
          --character-hair-color: ${safeColor(avatar.hairColor, defaults.hairColor)};
          --character-outfit-color: ${safeColor(avatar.outfitColor, defaults.outfitColor)};
        "
        data-hair="${safeOption("hair", avatar.hair)}"
        data-outfit="${safeOption("outfit", avatar.outfit)}"
      >
        ${layers.map(layer => `
          <img
            class="gangmini-sprite-layer layer-${layer.name}"
            data-layer="${layer.name}"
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
