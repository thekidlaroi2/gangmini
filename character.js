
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

  const layers = [
    { name: "base", file: "base.png" },
    { name: "hairBack", file: "hair-back.png" },
    { name: "bottom", file: "bottom.png" },
    { name: "outfit", file: "outfit.png" },
    { name: "face", file: "face.png" },
    { name: "hairFront", file: "hair-front.png" }
  ];

  function render(customAvatar = {}, className = "") {
    const avatar = { ...defaults, ...customAvatar };

    return `
      <div class="gangmini-sprite ${className}">
        ${layers.map(layer => `
          <img
            class="gangmini-sprite-layer"
            data-layer="${layer.name}"
            src="${ROOT}${layer.file}"
            alt=""
            draggable="false"
          >
        `).join("")}
      </div>
    `;
  }

  return {
    render,
    defaults
  };
})();
