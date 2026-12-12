import { CharacterAppearance, ExpressionToken } from "../types/mod";

interface RGB {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
  if (Number.isNaN(num)) return { r: 128, g: 128, b: 128 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function darkenHex(hex: string, factor = 0.72): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

export function lightenHex(hex: string, amount = 28): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

// Load an HTMLImageElement from URL or DataURL
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

// Fast local dominant palette extraction from uploaded character artwork
export function extractPaletteFromImageElement(img: HTMLImageElement): Partial<CharacterAppearance> {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (!ctx) return {};

  ctx.drawImage(img, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);

  const hairSamples: RGB[] = [];
  const skinSamples: RGB[] = [];
  const outfitSamples: RGB[] = [];

  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const idx = (y * 48 + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a < 180) continue;

      // Skip near-white or very light background
      if (r > 235 && g > 235 && b > 235) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;

      // Upper region: hair & skin
      if (y < 24 && x >= 10 && x <= 38) {
        // Warm light-medium skin heuristic
        if (r > 175 && g > 125 && b > 95 && r >= g && g >= b - 10 && sat < 0.45) {
          skinSamples.push({ r, g, b });
        } else if (max < 210) {
          hairSamples.push({ r, g, b });
        }
      } else if (y >= 24 && x >= 8 && x <= 40) {
        if (sat > 0.14 || max < 200) {
          outfitSamples.push({ r, g, b });
        }
      }
    }
  }

  const avg = (arr: RGB[], fallback: RGB): RGB => {
    if (arr.length === 0) return fallback;
    const sum = arr.reduce((acc, c) => ({ r: acc.r + c.r, g: acc.g + c.g, b: acc.b + c.b }), {
      r: 0,
      g: 0,
      b: 0,
    });
    return {
      r: sum.r / arr.length,
      g: sum.g / arr.length,
      b: sum.b / arr.length,
    };
  };

  const hairRgb = avg(hairSamples, { r: 124, g: 69, b: 39 });
  const skinRgb = avg(skinSamples, { r: 245, g: 198, b: 165 });
  const outfitRgb = avg(outfitSamples, { r: 107, g: 142, b: 103 });

  const hairHex = rgbToHex(hairRgb.r, hairRgb.g, hairRgb.b);
  const skinHex = rgbToHex(skinRgb.r, skinRgb.g, skinRgb.b);
  const outfitHex = rgbToHex(outfitRgb.r, outfitRgb.g, outfitRgb.b);

  return {
    hairColorHex: hairHex,
    hairShadowHex: darkenHex(hairHex, 0.65),
    skinColorHex: skinHex,
    skinShadowHex: darkenHex(skinHex, 0.82),
    apronColorHex: outfitHex,
    outfitSecondaryHex: darkenHex(outfitHex, 0.62),
  };
}

// Bayer 4x4 ordered dithering matrix normalized to [-0.5, 0.5]
const BAYER_4X4 = [
  [0 / 16 - 0.5, 8 / 16 - 0.5, 2 / 16 - 0.5, 10 / 16 - 0.5],
  [12 / 16 - 0.5, 4 / 16 - 0.5, 14 / 16 - 0.5, 6 / 16 - 0.5],
  [3 / 16 - 0.5, 11 / 16 - 0.5, 1 / 16 - 0.5, 9 / 16 - 0.5],
  [15 / 16 - 0.5, 7 / 16 - 0.5, 13 / 16 - 0.5, 5 / 16 - 0.5],
];

// Render a single 64x64 Stardew-style portrait frame from source artwork + expression overlay
export function renderPortraitFrameToCanvas(
  canvas: HTMLCanvasElement,
  sourceImg: HTMLImageElement | null,
  appearance: CharacterAppearance,
  expression: ExpressionToken
) {
  const size = 64;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;

  // Warm parchment background tint or clean transparent edge for portrait sheet
  // Stardew portraits actually have transparent backgrounds! Keep transparent outside character or subtle drop if photo has background
  if (sourceImg) {
    const aspect = sourceImg.width / sourceImg.height;
    const zoom = appearance.cropZoom;
    let drawW = size * zoom;
    let drawH = size * zoom;
    if (aspect > 1) {
      drawW = drawH * aspect;
    } else {
      drawH = drawW / aspect;
    }

    const dx = (size - drawW) / 2 + appearance.cropOffsetX;
    const dy = (size - drawH) * 0.25 + appearance.cropOffsetY;
    ctx.drawImage(sourceImg, dx, dy, drawW, drawH);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const orig = new Uint8ClampedArray(data);

    const levels = Math.max(4, Math.min(24, appearance.colorLevels));
    const step = 255 / (levels - 1);

    // 1. Pixel quantization + warm Stardew color grading + optional Bayer dithering
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        if (data[idx + 3] < 40) {
          data[idx + 3] = 0;
          continue;
        }

        const dither = appearance.dithering ? BAYER_4X4[y % 4][x % 4] * (step * 0.6) : 0;

        // Slight warm Stardew tint (+4R, +1G, -4B)
        let r = orig[idx] + 4 + dither;
        let g = orig[idx + 1] + 1 + dither;
        let b = orig[idx + 2] - 4 + dither;

        // Quantize
        r = Math.round(r / step) * step;
        g = Math.round(g / step) * step;
        b = Math.round(b / step) * step;

        data[idx] = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = Math.max(0, Math.min(255, b));
        data[idx + 3] = 255;
      }
    }

    // 2. Pixel-art dark brown outline enhancement (Sobel-like luminance edge detection)
    if (appearance.outlineStrength > 0.05) {
      const threshold = 95 - appearance.outlineStrength * 55;
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          const idx = (y * size + x) * 4;
          const lum = (px: number) =>
            orig[px] * 0.299 + orig[px + 1] * 0.587 + orig[px + 2] * 0.114;

          const lC = lum(idx);
          const lR = lum((y * size + (x + 1)) * 4);
          const lD = lum(((y + 1) * size + x) * 4);
          const diff = Math.max(Math.abs(lC - lR), Math.abs(lC - lD));

          if (diff > threshold && lC < 195) {
            data[idx] = Math.max(24, Math.round(data[idx] * 0.38));
            data[idx + 1] = Math.max(16, Math.round(data[idx + 1] * 0.32));
            data[idx + 2] = Math.max(12, Math.round(data[idx + 2] * 0.30));
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  } else {
    // Fallback procedural 64x64 pixel portrait if no image loaded
    drawProceduralPortrait(ctx, appearance);
  }

  // 3. Expression pixel overlays (Blush, Happy sparkles, Sad brow/tear, Cooking steam, Surprised)
  applyPortraitExpressionOverlay(ctx, expression);
}

function drawProceduralPortrait(ctx: CanvasRenderingContext2D, a: CharacterAppearance) {
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  px(0, 0, 64, 64, "#F5EFE6");
  // Shoulders
  px(14, 44, 36, 20, a.outfitPrimaryHex);
  if (a.hasApron) px(20, 46, 24, 18, a.apronColorHex);
  // Neck & Head
  px(27, 38, 10, 8, a.skinShadowHex);
  px(19, 14, 26, 26, a.skinColorHex);
  // Hair
  px(17, 10, 30, 10, a.hairColorHex);
  px(16, 16, 5, 22, a.hairShadowHex);
  px(43, 16, 5, 22, a.hairShadowHex);
  // Eyes
  px(24, 24, 3, 4, a.eyeColorHex);
  px(37, 24, 3, 4, a.eyeColorHex);
  // Mouth
  px(29, 34, 6, 2, "#A84A3A");
}

function applyPortraitExpressionOverlay(ctx: CanvasRenderingContext2D, exp: ExpressionToken) {
  if (exp === "neutral") return;

  if (exp === "blush" || exp === "happy") {
    ctx.fillStyle = "rgba(239, 108, 120, 0.55)";
    ctx.fillRect(19, 33, 5, 2);
    ctx.fillRect(40, 33, 5, 2);
  }

  if (exp === "happy") {
    // Tiny warm golden pixel sparkles in corners
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(8, 10, 1, 3);
    ctx.fillRect(7, 11, 3, 1);
    ctx.fillRect(54, 14, 1, 3);
    ctx.fillRect(53, 15, 3, 1);
  }

  if (exp === "blush") {
    // Tiny pixel heart badge at top right
    ctx.fillStyle = "#E11D48";
    ctx.fillRect(51, 9, 2, 2);
    ctx.fillRect(55, 9, 2, 2);
    ctx.fillRect(50, 11, 8, 2);
    ctx.fillRect(51, 13, 6, 2);
    ctx.fillRect(52, 15, 4, 1);
    ctx.fillRect(53, 16, 2, 1);
  }

  if (exp === "sad") {
    // Subtle cool blue tint & pixel teardrop
    ctx.fillStyle = "rgba(30, 58, 138, 0.12)";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#38BDF8";
    ctx.fillRect(22, 31, 2, 3);
    ctx.fillStyle = "#0284C7";
    ctx.fillRect(22, 34, 2, 1);
  }

  if (exp === "special") {
    // Cooking / steam pixels
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fillRect(9, 18, 2, 4);
    ctx.fillRect(11, 14, 2, 4);
    ctx.fillRect(52, 16, 2, 4);
    ctx.fillRect(54, 12, 2, 4);
  }

  if (exp === "surprised") {
    // Pixel exclamation mark
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(53, 8, 3, 7);
    ctx.fillRect(53, 17, 3, 3);
  }
}

// Generate full 128x192 (2x3 grid of 64x64) Stardew Valley Portrait Sheet
export function generatePortraitSheetCanvas(
  sourceImg: HTMLImageElement | null,
  appearance: CharacterAppearance
): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  sheet.width = 128;
  sheet.height = 192;
  const ctx = sheet.getContext("2d");
  if (!ctx) return sheet;

  const expressions: ExpressionToken[] = [
    "neutral",
    "happy",
    "sad",
    "special",
    "blush",
    "surprised",
  ];

  const temp = document.createElement("canvas");
  expressions.forEach((exp, index) => {
    renderPortraitFrameToCanvas(temp, sourceImg, appearance, exp);
    const col = index % 2;
    const row = Math.floor(index / 2);
    ctx.drawImage(temp, col * 64, row * 64);
  });

  return sheet;
}

// =====================================================================
// STARDEW VALLEY 16x32 ANIMATED CHARACTER SPRITE SHEET GENERATOR (64x224)
// 4 columns x 7 rows (Walk Down, Walk Right, Walk Up, Walk Left, Cook, Serve, Read)
// =====================================================================
export function generateSpriteSheetCanvas(
  appearance: CharacterAppearance,
  sourceImg: HTMLImageElement | null
): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  sheet.width = 64; // 4 frames * 16px
  sheet.height = 224; // 7 rows * 32px
  const ctx = sheet.getContext("2d");
  if (!ctx) return sheet;

  ctx.clearRect(0, 0, sheet.width, sheet.height);

  // If user selected direct_pixel and has a sourceImg, we still build crisp 16x32 frames
  // with direct silhouette sampling on idle + animated stride/cooking poses
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 4; col++) {
      const ox = col * 16;
      const oy = row * 32;
      if (appearance.spriteMode === "direct_pixel" && sourceImg && row < 4) {
        drawDirectPhotoSpriteFrame(ctx, ox, oy, sourceImg, row, col, appearance);
      } else {
        drawStardewChibiFrame(ctx, ox, oy, row, col, appearance);
      }
    }
  }

  return sheet;
}

function drawDirectPhotoSpriteFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  img: HTMLImageElement,
  row: number,
  col: number,
  appearance: CharacterAppearance
) {
  const off = document.createElement("canvas");
  off.width = 16;
  off.height = 32;
  const octx = off.getContext("2d", { willReadFrequently: true });
  if (!octx) return;

  octx.imageSmoothingEnabled = true;
  const aspect = img.width / img.height;
  let drawH = 30;
  let drawW = drawH * aspect;
  if (drawW > 16) {
    drawW = 16;
    drawH = drawW / aspect;
  }
  const dx = (16 - drawW) / 2;
  const bob = col % 2 === 1 ? -1 : 0;
  const dy = 32 - drawH - 1 + bob;

  if (row === 3) {
    octx.translate(16, 0);
    octx.scale(-1, 1);
  }

  octx.drawImage(img, dx, dy, drawW, drawH);

  const imgData = octx.getImageData(0, 0, 16, 32);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 120) {
      d[i + 3] = 0;
      continue;
    }
    // Remove near-white photo background automatically
    if (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232) {
      d[i + 3] = 0;
      continue;
    }
    const step = 255 / Math.max(4, appearance.colorLevels - 2);
    d[i] = Math.round(d[i] / step) * step;
    d[i + 1] = Math.round(d[i + 1] / step) * step;
    d[i + 2] = Math.round(d[i + 2] / step) * step;
    d[i + 3] = 255;
  }
  octx.putImageData(imgData, 0, 0);
  ctx.drawImage(off, ox, oy);
}

function drawStardewChibiFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  row: number,
  col: number,
  a: CharacterAppearance
) {
  const p = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x, oy + y, w, h);
  };

  const outline = "#241712";
  const pants = a.outfitSecondaryHex;
  const shirt = a.outfitPrimaryHex;
  const shirtShadow = darkenHex(shirt, 0.82);
  const apron = a.apronColorHex;
  const apronShadow = darkenHex(apron, 0.8);
  const boot = "#3E2723";

  // Walk cycle vertical bob (frames 1 & 3 lift 1px)
  const isWalkRow = row <= 3;
  const stepPhase = col; // 0: idle, 1: stepL, 2: idle, 3: stepR
  const bob = isWalkRow && (stepPhase === 1 || stepPhase === 3) ? -1 : 0;

  // Direction mapping: 0=down, 1=right, 2=up, 3=left, 4=cook, 5=serve, 6=read
  const facing: "down" | "right" | "up" | "left" =
    row === 1 ? "right" : row === 2 ? "up" : row === 3 ? "left" : "down";

  const headY = 4 + bob;
  const bodyY = 17 + bob;

  // --- GROUND SHADOW ---
  p(4, 30, 8, 1, "rgba(0,0,0,0.22)");

  // --- LEGS & BOOTS ---
  if (facing === "down" || facing === "up") {
    const leftLegY = stepPhase === 1 ? 26 : 27;
    const rightLegY = stepPhase === 3 ? 26 : 27;
    p(5, 25 + bob, 2, 3, pants);
    p(9, 25 + bob, 2, 3, pants);
    p(5, leftLegY, 2, 3, boot);
    p(9, rightLegY, 2, 3, boot);
  } else {
    // Side profile legs
    const stride = stepPhase === 1 ? -1 : stepPhase === 3 ? 1 : 0;
    p(6 + stride, 25 + bob, 3, 3, pants);
    p(6 - stride, 25 + bob, 3, 3, darkenHex(pants, 0.78));
    p(6 + stride, 28, 3, 2, boot);
    p(6 - stride, 28, 3, 2, boot);
  }

  // --- TORSO / SHIRT / APRON ---
  if (facing === "down" || facing === "up") {
    // Outline torso
    p(4, bodyY, 8, 8, outline);
    p(5, bodyY + 1, 6, 7, shirt);
    p(5, bodyY + 6, 6, 2, shirtShadow);

    if (a.hasApron) {
      if (facing === "down") {
        p(5, bodyY + 2, 6, 6, apron);
        p(5, bodyY + 7, 6, 1, apronShadow);
        p(6, bodyY + 1, 1, 2, apron);
        p(9, bodyY + 1, 1, 2, apron);
      } else {
        // Back apron tie
        p(5, bodyY + 4, 6, 1, apron);
        p(7, bodyY + 5, 2, 2, apronShadow);
      }
    }
  } else {
    // Side torso
    p(5, bodyY, 6, 8, outline);
    p(6, bodyY + 1, 4, 7, shirt);
    if (a.hasApron) {
      const frontX = facing === "right" ? 8 : 6;
      p(frontX, bodyY + 2, 2, 6, apron);
    }
  }

  // --- ARMS & SPECIAL ANIMATIONS ---
  if (row === 4) {
    // COOKING ANIMATION (Stirring pot / holding whisk)
    const stirShift = col % 2 === 0 ? 0 : 1;
    p(3, bodyY + 2, 2, 4, a.skinColorHex);
    p(11, bodyY + 1 + stirShift, 2, 4, a.skinColorHex);
    // Wooden spoon/whisk moving
    p(12 + stirShift, bodyY - 2 + stirShift, 1, 5, "#B45309");
    p(11 + stirShift, bodyY - 3 + stirShift, 3, 2, "#FDE68A");
    // Steam pixel above spoon
    if (col === 1 || col === 3) {
      p(12, bodyY - 6, 1, 2, "rgba(255,255,255,0.85)");
    }
  } else if (row === 5) {
    // SERVING AT COUNTER ANIMATION (Presenting pastry tray / waving)
    const lift = col === 1 || col === 2 ? -1 : 0;
    p(3, bodyY + 2 + lift, 2, 4, a.skinColorHex);
    p(11, bodyY + 1 + lift, 2, 4, a.skinColorHex);
    // Small croissant/pastry plate in hand
    p(10, bodyY + 3 + lift, 5, 1, "#CBD5E1");
    p(11, bodyY + 2 + lift, 3, 1, "#D97706");
  } else if (row === 6) {
    // READING RECIPE BOOK ANIMATION
    const nod = col === 2 ? 1 : 0;
    p(3, bodyY + 2, 2, 4, a.skinColorHex);
    p(11, bodyY + 2, 2, 4, a.skinColorHex);
    // Open cream book
    p(5, bodyY + 3 + nod, 6, 4, "#78350F");
    p(6, bodyY + 3 + nod, 2, 3, "#FEF3C7");
    p(8, bodyY + 3 + nod, 2, 3, "#FDE68A");
  } else if (facing === "down" || facing === "up") {
    const lArmY = stepPhase === 1 ? bodyY + 2 : stepPhase === 3 ? bodyY + 1 : bodyY + 1;
    const rArmY = stepPhase === 3 ? bodyY + 2 : stepPhase === 1 ? bodyY + 1 : bodyY + 1;
    p(3, lArmY, 2, 4, shirt);
    p(3, lArmY + 4, 2, 1, a.skinColorHex);
    p(11, rArmY, 2, 4, shirt);
    p(11, rArmY + 4, 2, 1, a.skinColorHex);
  } else {
    const armShift = stepPhase === 1 ? 1 : stepPhase === 3 ? -1 : 0;
    p(7 + armShift, bodyY + 1, 2, 4, shirtShadow);
    p(7 + armShift, bodyY + 5, 2, 1, a.skinColorHex);
  }

  // --- HEAD & FACE ---
  p(3, headY, 10, 12, outline);
  p(4, headY + 1, 8, 10, a.skinColorHex);
  // Chin shadow
  p(4, headY + 10, 8, 1, a.skinShadowHex);

  if (facing === "down") {
    // Eyes
    p(5, headY + 7, 1, 2, a.eyeColorHex);
    p(10, headY + 7, 1, 2, a.eyeColorHex);
    // Subtle cheek blush
    p(4, headY + 9, 1, 1, "#E8998D");
    p(11, headY + 9, 1, 1, "#E8998D");
  } else if (facing === "right") {
    p(10, headY + 7, 1, 2, a.eyeColorHex);
    p(9, headY + 9, 1, 1, "#E8998D");
  } else if (facing === "left") {
    p(5, headY + 7, 1, 2, a.eyeColorHex);
    p(6, headY + 9, 1, 1, "#E8998D");
  }

  // --- HAIR STYLES ---
  // Top hair crown
  p(3, headY, 10, 4, a.hairColorHex);
  p(4, headY + 1, 8, 2, a.hairColorHex);
  p(3, headY + 3, 10, 1, a.hairShadowHex);

  if (facing === "up") {
    // Full back hair covering head
    p(3, headY + 1, 10, 10, a.hairColorHex);
    p(4, headY + 8, 8, 3, a.hairShadowHex);
  } else if (facing === "down") {
    // Bangs
    p(4, headY + 3, 2, 2, a.hairColorHex);
    p(10, headY + 3, 2, 2, a.hairColorHex);
    p(3, headY + 4, 1, 5, a.hairShadowHex);
    p(12, headY + 4, 1, 5, a.hairShadowHex);
  } else if (facing === "right") {
    p(3, headY + 2, 5, 8, a.hairColorHex);
    p(3, headY + 6, 3, 4, a.hairShadowHex);
  } else {
    p(8, headY + 2, 5, 8, a.hairColorHex);
    p(10, headY + 6, 3, 4, a.hairShadowHex);
  }

  // Style variations
  if (a.hairStyle === "bun") {
    p(6, headY - 3, 4, 3, a.hairColorHex);
    p(6, headY - 1, 4, 1, a.hairShadowHex);
  } else if (a.hairStyle === "long") {
    if (facing === "down") {
      p(2, headY + 5, 2, 10, a.hairColorHex);
      p(12, headY + 5, 2, 10, a.hairColorHex);
    } else if (facing === "up") {
      p(3, headY + 10, 10, 6, a.hairColorHex);
    }
  } else if (a.hairStyle === "ponytail") {
    if (facing === "up") {
      p(6, headY + 9, 4, 6, a.hairShadowHex);
    } else if (facing === "right") {
      p(1, headY + 4, 3, 7, a.hairColorHex);
    } else if (facing === "left") {
      p(12, headY + 4, 3, 7, a.hairColorHex);
    }
  } else if (a.hairStyle === "curly") {
    p(2, headY + 2, 2, 7, a.hairColorHex);
    p(12, headY + 2, 2, 7, a.hairColorHex);
    p(3, headY - 1, 10, 2, a.hairColorHex);
  }

  // Accessories: Chef Hat or Ribbon
  if (a.hasChefHat) {
    p(4, headY - 4, 8, 4, "#FFFFFF");
    p(5, headY - 5, 6, 2, "#F1F5F9");
    p(4, headY, 8, 1, "#CBD5E1");
  } else if (a.hasRibbon) {
    p(5, headY - 1, 6, 2, a.accessoryHex);
    p(7, headY - 2, 2, 1, a.accessoryHex);
  }
}

export function canvasToDataUrl(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/png");
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Falha ao gerar PNG"));
    }, "image/png");
  });
}
