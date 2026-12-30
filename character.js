
/* =========================================
   GANGMINI CHARACTER SYSTEM
   Fixed Coordinate + Color Customize
========================================= */

window.GangminiCharacter = (() => {
  const ROOT = "./assets/characters/";
  const VERSION = "?v=gangmini-color-1";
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

  const hairColors = [
    "#49305f",
    "#302c35",
    "#d9a45b",
    "#e8d5b4",
    "#b56a82"
  ];

  const outfitColors = [
    "#9b7cff",
    "#4c9ed0",
    "#e16c83",
    "#62bd91",
    "#30394f"
  ];

  const imageCache = new Map();
  const colorCache = new Map();

  function safeColor(value, fallback, palette) {
    const color = String(value || "").toLowerCase();
    return palette.includes(color) ? color : fallback;
  }

  function hexToRGB(hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16)
    };
  }

  function clamp(value) {
    return Math.max(0, Math.min(255, Math.round(value)));
  }

  function brightness(r, g, b) {
    return r * 0.299 + g * 0.587 + b * 0.114;
  }

  function loadImage(file) {
    if (imageCache.has(file)) {
      return imageCache.get(file);
    }

    const promise = new Promise((resolve, reject) => {
      const img = new Image();

      img.onload = () => resolve(img);
      img.onerror = reject;

      img.src = ROOT + file + VERSION;
    });

    imageCache.set(file, promise);

    promise.catch(() => imageCache.delete(file));

    return promise;
  }

  function recolorImage(file, color, type) {
    const key = `${file}:${color}:${type}`;

    if (colorCache.has(key)) {
      return colorCache.get(key);
    }

    const promise = loadImage(file).then(img => {
      const canvas = document.createElement("canvas");

      canvas.width = SIZE;
      canvas.height = SIZE;

      const ctx = canvas.getContext("2d", {
        willReadFrequently: true
      });

      ctx.imageSmoothingEnabled = false;

      ctx.drawImage(img, 0, 0, SIZE, SIZE);

      const imageData = ctx.getImageData(
        0, 0, SIZE, SIZE
      );

      const pixels = imageData.data;
      const target = hexToRGB(color);

      const reference = type === "hair"
        ? 62
        : 160;

      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const a = pixels[i + 3];

        if (a === 0) continue;

        // 보라색 계열만 변경한다.
        // 피부색과 다른 색상의 디테일은 유지한다.
        const isPurple =
          b >= r + 4 &&
          b >= g + 6;

        if (!isPurple) continue;

        const light = brightness(r, g, b);

        // 어두운 외곽선은 유지
        if (light < 32) continue;

        if (light <= reference) {
          const shade = light / reference;

          pixels[i] = clamp(target.r * shade);
          pixels[i + 1] = clamp(target.g * shade);
          pixels[i + 2] = clamp(target.b * shade);
        } else {
          const highlight = Math.min(
            1,
            (light - reference) / (255 - reference)
          );

          pixels[i] = clamp(
            target.r + (255 - target.r) * highlight
          );

          pixels[i + 1] = clamp(
            target.g + (255 - target.g) * highlight
          );

          pixels[i + 2] = clamp(
            target.b + (255 - target.b) * highlight
          );
        }
      }

      ctx.putImageData(imageData, 0, 0);

      return canvas.toDataURL("image/png");
    });

    colorCache.set(key, promise);

    promise.catch(() => colorCache.delete(key));

    return promise;
  }

  function applyColors() {
    document
      .querySelectorAll("image[data-gm-color]")
      .forEach(element => {
        if (element.dataset.gmProcessed === "true") {
          return;
        }

        element.dataset.gmProcessed = "true";

        const file = element.dataset.gmFile;
        const color = element.dataset.gmColor;
        const type = element.dataset.gmType;

        recolorImage(file, color, type)
          .then(url => {
            if (element.isConnected) {
              element.setAttribute("href", url);
            }
          })
          .catch(error => {
            console.error(
              "GANGMINI 색상 변경 오류:",
              error
            );
          });
      });
  }

  const observer = new MutationObserver(() => {
    applyColors();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  function getLayers(avatar) {
    const hairColor = safeColor(
      avatar.hairColor,
      defaults.hairColor,
      hairColors
    );

    const outfitColor = safeColor(
      avatar.outfitColor,
      defaults.outfitColor,
      outfitColors
    );

    return [
      {
        file: "base.png"
      },
      {
        file: "hair-back-short-purple.png",
        type: "hair",
        color: hairColor !== defaults.hairColor
          ? hairColor
          : null
      },
      {
        file: "bottom.png"
      },
      {
        file: "outfit-hoodie-lavender.png",
        type: "outfit",
        color: outfitColor !== defaults.outfitColor
          ? outfitColor
          : null
      },
      {
        file: "face-smile.png"
      },
      {
        file: "hair-front-short-purple.png",
        type: "hair",
        color: hairColor !== defaults.hairColor
          ? hairColor
          : null
      }
    ];
  }

  function render(customAvatar = {}, className = "") {
    const avatar = {
      ...defaults,
      ...customAvatar
    };

    const safeClass = String(className)
      .replace(/[^a-zA-Z0-9_\- ]/g, "");

    const layers = getLayers(avatar);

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
        ${layers.map(layer => `
          <image
            href="${ROOT}${layer.file}${VERSION}"
            x="0"
            y="0"
            width="${SIZE}"
            height="${SIZE}"
            preserveAspectRatio="xMidYMid meet"
            style="image-rendering: pixelated;"
            ${layer.color ? `
              data-gm-file="${layer.file}"
              data-gm-color="${layer.color}"
              data-gm-type="${layer.type}"
            ` : ""}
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
