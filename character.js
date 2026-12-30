
/* =========================================
   GANGMINI CHARACTER SYSTEM
   Complete Avatar Customize
========================================= */

window.GangminiCharacter = (() => {
  const ROOT = "./assets/characters/";
  const VERSION = "?v=gangmini-accessories-4";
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

  const images = new Map();
  const tints = new Map();

  function safeColor(value, fallback, palette) {
    const color = String(value || "").toLowerCase();

    return palette.includes(color)
      ? color
      : fallback;
  }

  const clamp = value =>
    Math.max(0, Math.min(255, Math.round(value)));

  /* =================================
     이미지 로딩
  ================================= */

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

  /* =================================
     컬러 변환
  ================================= */

  function recolor(file, color, type) {
    const key = file + ":" + color + ":" + type;

    if (tints.has(key)) {
      return tints.get(key);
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

      const data = ctx.getImageData(
        0, 0, SIZE, SIZE
      );

      const px = data.data;

      const target = [1, 3, 5].map(i =>
        parseInt(color.slice(i, i + 2), 16)
      );

      const reference = type === "hair"
        ? 62
        : 160;

      for (let i = 0; i < px.length; i += 4) {
        const r = px[i];
        const g = px[i + 1];
        const b = px[i + 2];
        const a = px[i + 3];

        if (!a) continue;

        // 피부색 유지
        if (b < r + 4 || b < g + 6) continue;

        const light =
          r * 0.299 +
          g * 0.587 +
          b * 0.114;

        // 외곽선 유지
        if (light < 32) continue;

        for (let c = 0; c < 3; c++) {
          px[i + c] = clamp(
            light <= reference
              ? target[c] * light / reference
              : target[c] +
                (255 - target[c]) *
                Math.min(
                  1,
                  (light - reference) /
                  (255 - reference)
                )
          );
        }
      }

      ctx.putImageData(data, 0, 0);

      return canvas.toDataURL("image/png");
    });

    tints.set(key, promise);

    promise.catch(() => tints.delete(key));

    return promise;
  }

  /* =================================
     컬러 적용
  ================================= */

  function applyColors() {
    document
      .querySelectorAll("image[data-gm-color]")
      .forEach(element => {
        if (
          element.dataset.gmProcessed === "true"
        ) return;

        element.dataset.gmProcessed = "true";

        recolor(
          element.dataset.gmFile,
          element.dataset.gmColor,
          element.dataset.gmType
        )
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

  const observer = new MutationObserver(
    applyColors
  );

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  /* =================================
     캐릭터 파츠 선택
  ================================= */

  function getLayers(avatar) {
    const hair = options.hair.includes(avatar.hair)
      ? avatar.hair
      : defaults.hair;

    const face = options.face.includes(avatar.face)
      ? avatar.face
      : defaults.face;

    const outfit = options.outfit.includes(avatar.outfit)
      ? avatar.outfit
      : defaults.outfit;

    const hat = options.hat.includes(avatar.hat)
      ? avatar.hat
      : defaults.hat;

    const glasses = options.glasses.includes(avatar.glasses)
      ? avatar.glasses
      : defaults.glasses;

    const hc = safeColor(
      avatar.hairColor,
      defaults.hairColor,
      hairColors
    );

    const oc = safeColor(
      avatar.outfitColor,
      defaults.outfitColor,
      outfitColors
    );

    const layers = [
      // 뒷머리
      {
        file: `hair-back-${hair}-purple.png`,
        type: "hair",
        color: hc !== defaults.hairColor
          ? hc
          : null
      },

      // 기본 몸
      {
        file: "base.png"
      },

      // 하의와 신발
      {
        file: "bottom.png"
      },

      // 상의
      {
        file: `outfit-${outfit}-lavender.png`,
        type: "outfit",
        color: oc !== defaults.outfitColor
          ? oc
          : null
      },

      // 표정
      {
        file: `face-${face}.png`
      },

      // 앞머리
      {
        file: `hair-front-${hair}-purple.png`,
        type: "hair",
        color: hc !== defaults.hairColor
          ? hc
          : null
      }
    ];

    // 안경 추가
    if (glasses !== "none") {
      layers.push({
        file: `glasses-${glasses}.png`
      });
    }

    // 모자 추가
    if (hat !== "none") {
      layers.push({
        file: `hat-${hat}.png`
      });
    }

    return layers;
  }

  /* =================================
     캐릭터 렌더링
  ================================= */

  function render(
    customAvatar = {},
    className = ""
  ) {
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
