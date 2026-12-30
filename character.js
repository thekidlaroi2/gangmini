
/* =========================================
   GANGMINI CHARACTER SYSTEM
   Fixed Coordinate Renderer
========================================= */

window.GangminiCharacter = (() => {
  const ROOT = "./assets/characters/";
  const VERSION = "?v=aligned-3";
  const SIZE = 2048;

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

  const layers = [
    "base.png",
    "hair-back-short-purple.png",
    "bottom.png",
    "outfit-hoodie-lavender.png",
    "face-smile.png",
    "hair-front-short-purple.png"
  ];

  function render(customAvatar = {}, className = "") {
    const safeClass = String(className)
      .replace(/[^a-zA-Z0-9_\- ]/g, "");

    return `
      <svg
        class="${safeClass}"
        viewBox="0 0 ${SIZE} ${SIZE}"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="GANGMINI 캐릭터"
        style="
          display: block;
          width: 100%;
          height: 100%;
          image-rendering: pixelated;
        "
      >
        ${layers.map(file => `
          <image
            href="${ROOT}${file}${VERSION}"
            x="0"
            y="0"
            width="${SIZE}"
            height="${SIZE}"
            preserveAspectRatio="xMidYMid meet"
            style="image-rendering: pixelated;"
          />
        `).join("")}
      </svg>
    `;
  }

  return {
    render,
    defaults,
    options
  };
})();
