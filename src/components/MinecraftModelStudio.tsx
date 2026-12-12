import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Download, Play, Pause, Plus, Trash2, Code2 } from "lucide-react";
import { MinecraftTrade, ModProject, SuggestedAnimation } from "../types/mod";
import {
  buildMcModInfo,
  buildMinecraftEntityJava,
  buildMinecraftMainJava,
  buildMinecraftModelJava,
  buildMinecraftRenderJava,
  buildMinecraftStructureJava,
  exportMinecraftModZip,
  generateMinecraftSkinCanvas,
} from "../utils/minecraftGenerator";

interface MinecraftModelStudioProps {
  project: ModProject;
  onUpdateProject: (updater: (prev: ModProject) => ModProject) => void;
  onSkinCanvasReady: (skinCanvas: HTMLCanvasElement) => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// Lightweight 3D Software Renderer for Minecraft 1.12.2 ModelBiped with real 64x64 Skin Texture sampling
function drawTexturedBox(
  ctx: CanvasRenderingContext2D,
  skinCtx: CanvasRenderingContext2D,
  center: Vec3,
  size: Vec3,
  pivot: Vec3,
  rotX: number,
  rotY: number,
  rotZ: number,
  camYaw: number,
  camPitch: number,
  scale: number,
  cx: number,
  cy: number,
  uvOffset: { u: number; v: number },
  facesOut: { depth: number; pts: { x: number; y: number }[]; color: string }[]
) {
  const { x: w, y: h, z: d } = size;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  const localVerts: Vec3[] = [
    { x: center.x - hw, y: center.y - hh, z: center.z - hd },
    { x: center.x + hw, y: center.y - hh, z: center.z - hd },
    { x: center.x + hw, y: center.y + hh, z: center.z - hd },
    { x: center.x - hw, y: center.y + hh, z: center.z - hd },
    { x: center.x - hw, y: center.y - hh, z: center.z + hd },
    { x: center.x + hw, y: center.y - hh, z: center.z + hd },
    { x: center.x + hw, y: center.y + hh, z: center.z + hd },
    { x: center.x - hw, y: center.y + hh, z: center.z + hd },
  ];

  const rotatePt = (v: Vec3): Vec3 => {
    let x = v.x - pivot.x;
    let y = v.y - pivot.y;
    let z = v.z - pivot.z;

    // Local X, Y, Z rotations (Minecraft bone rotation)
    if (rotX !== 0) {
      const c = Math.cos(rotX), s = Math.sin(rotX);
      const ny = y * c - z * s;
      const nz = y * s + z * c;
      y = ny; z = nz;
    }
    if (rotZ !== 0) {
      const c = Math.cos(rotZ), s = Math.sin(rotZ);
      const nx = x * c - y * s;
      const ny = x * s + y * c;
      x = nx; y = ny;
    }
    if (rotY !== 0) {
      const c = Math.cos(rotY), s = Math.sin(rotY);
      const nx = x * c + z * s;
      const nz = -x * s + z * c;
      x = nx; z = nz;
    }

    x += pivot.x;
    y += pivot.y;
    z += pivot.z;

    // Camera orbit rotation
    const cyaw = Math.cos(camYaw), syaw = Math.sin(camYaw);
    const rx = x * cyaw + z * syaw;
    const rz = -x * syaw + z * cyaw;

    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const ry = y * cp - rz * sp;
    const fz = y * sp + rz * cp;

    return { x: rx, y: ry, z: fz };
  };

  const transformed = localVerts.map(rotatePt);

  const sampleSkinColor = (u: number, v: number, shade: number) => {
    const px = Math.max(0, Math.min(63, Math.floor(u)));
    const py = Math.max(0, Math.min(63, Math.floor(v)));
    const d = skinCtx.getImageData(px, py, 1, 1).data;
    if (d[3] < 20) return null;
    const r = Math.round(d[0] * shade);
    const g = Math.round(d[1] * shade);
    const b = Math.round(d[2] * shade);
    return `rgb(${r},${g},${b})`;
  };

  const faces: { idx: number[]; u: number; v: number; shade: number }[] = [
    { idx: [4, 5, 6, 7], u: uvOffset.u + d + w / 2, v: uvOffset.v + d + h / 2, shade: 1.0 }, // Front (+Z)
    { idx: [1, 0, 3, 2], u: uvOffset.u + d + w + d + w / 2, v: uvOffset.v + d + h / 2, shade: 0.78 }, // Back (-Z)
    { idx: [0, 4, 7, 3], u: uvOffset.u + d / 2, v: uvOffset.v + d + h / 2, shade: 0.88 }, // Left (-X)
    { idx: [5, 1, 2, 6], u: uvOffset.u + d + w + d / 2, v: uvOffset.v + d + h / 2, shade: 0.92 }, // Right (+X)
    { idx: [0, 1, 5, 4], u: uvOffset.u + d + w / 2, v: uvOffset.v + d / 2, shade: 1.05 }, // Top (-Y)
    { idx: [3, 7, 6, 2], u: uvOffset.u + d + w + w / 2, v: uvOffset.v + d / 2, shade: 0.7 }, // Bottom (+Y)
  ];

  faces.forEach((f) => {
    const pts = f.idx.map((i) => transformed[i]);
    // Backface culling via 2D cross product
    const dx1 = pts[1].x - pts[0].x;
    const dy1 = pts[1].y - pts[0].y;
    const dx2 = pts[2].x - pts[0].x;
    const dy2 = pts[2].y - pts[0].y;
    if (dx1 * dy2 - dy1 * dx2 <= 0) return;

    const color = sampleSkinColor(f.u, f.v, f.shade);
    if (!color) return;

    const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4;
    facesOut.push({
      depth: avgZ,
      color,
      pts: pts.map((p) => ({
        x: cx + p.x * scale,
        y: cy + p.y * scale,
      })),
    });
  });
}

export const MinecraftModelStudio: React.FC<MinecraftModelStudioProps> = ({
  project,
  onUpdateProject,
  onSkinCanvasReady,
}) => {
  const [camYaw, setCamYaw] = useState(0.45);
  const [camPitch, setCamPitch] = useState(-0.12);
  const [dragging, setDragging] = useState(false);
  const lastMouse = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeAnimStyle, setActiveAnimStyle] = useState<SuggestedAnimation["previewStyle"]>("cook");
  const [playing, setPlaying] = useState(true);
  const [codeTab, setCodeTab] = useState<"model" | "entity" | "structure" | "main" | "mcmod">("model");

  const [buyItem, setBuyItem] = useState("minecraft:emerald");
  const [buyCount, setBuyCount] = useState("3");
  const [sellItem, setSellItem] = useState("minecraft:pumpkin_pie");
  const [sellCount, setSellCount] = useState("2");

  const skinCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const skinDisplayRef = useRef<HTMLCanvasElement | null>(null);
  const preview3dRef = useRef<HTMLCanvasElement | null>(null);

  // Generate 64x64 Minecraft Skin PNG
  useEffect(() => {
    const skin = generateMinecraftSkinCanvas(project);
    skinCanvasRef.current = skin;
    onSkinCanvasReady(skin);

    if (skinDisplayRef.current) {
      skinDisplayRef.current.width = 64;
      skinDisplayRef.current.height = 64;
      const ctx = skinDisplayRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, 64, 64);
        ctx.drawImage(skin, 0, 0);
      }
    }
  }, [project.appearance, project.minecraft.modelType, project.minecraft.hasChefHat3D, onSkinCanvasReady]);

  // 3D ModelBiped Animation Loop
  useEffect(() => {
    let raf = 0;
    let tick = 0;

    const render = () => {
      if (playing) tick += 0.08;
      const canvas = preview3dRef.current;
      const skin = skinCanvasRef.current;
      if (canvas && skin) {
        const ctx = canvas.getContext("2d");
        const skinCtx = skin.getContext("2d", { willReadFrequently: true });
        if (ctx && skinCtx) {
          canvas.width = 420;
          canvas.height = 360;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Compute bone rotations matching Java setRotationAngles
          let rArmX = 0, rArmZ = 0.05;
          let lArmX = 0, lArmZ = -0.05;
          let rLegX = 0, lLegX = 0;
          let headX = 0, headY = 0;

          if (activeAnimStyle === "cook") {
            rArmX = -0.95 + Math.sin(tick * 2.2) * 0.25;
            rArmZ = -0.15 + Math.cos(tick * 2.2) * 0.15;
            lArmX = -0.5;
            headX = 0.15;
          } else if (activeAnimStyle === "serve") {
            rArmX = -0.7;
            rArmZ = 0.25 + Math.cos(tick * 1.4) * 0.15;
            lArmX = -0.35;
          } else if (activeAnimStyle === "read") {
            headX = 0.32;
            rArmX = -0.85;
            lArmX = -0.85;
            rArmZ = -0.22;
            lArmZ = 0.22;
          } else if (activeAnimStyle === "wave") {
            rArmX = -2.2;
            rArmZ = 0.25 + Math.sin(tick * 3.0) * 0.32;
            headY = Math.sin(tick * 1.2) * 0.12;
          } else {
            // Walk swing
            rArmX = Math.sin(tick * 1.8) * 0.55;
            lArmX = -Math.sin(tick * 1.8) * 0.55;
            rLegX = -Math.sin(tick * 1.8) * 0.55;
            lLegX = Math.sin(tick * 1.8) * 0.55;
          }

          const isSlim = project.minecraft.modelType === "slim_alex";
          const armW = isSlim ? 3 : 4;
          const facesOut: { depth: number; pts: { x: number; y: number }[]; color: string }[] = [];
          const scale = 8.5;
          const cx = 210;
          const cy = 175;

          // Head (8x8x8)
          drawTexturedBox(ctx, skinCtx, { x: 0, y: -10, z: 0 }, { x: 8, y: 8, z: 8 }, { x: 0, y: -6, z: 0 }, headX, headY, 0, camYaw, camPitch, scale, cx, cy, { u: 0, v: 0 }, facesOut);

          // Optional 3D Chef Hat / Bun
          if (project.minecraft.hasChefHat3D || project.appearance.hairStyle === "bun") {
            drawTexturedBox(
              ctx,
              skinCtx,
              { x: 0, y: -15.5, z: project.minecraft.hasChefHat3D ? 0 : -1.5 },
              { x: project.minecraft.hasChefHat3D ? 6 : 4, y: 3, z: project.minecraft.hasChefHat3D ? 6 : 4 },
              { x: 0, y: -6, z: 0 },
              headX,
              headY,
              0,
              camYaw,
              camPitch,
              scale,
              cx,
              cy,
              { u: project.minecraft.hasChefHat3D ? 32 : 0, v: 0 },
              facesOut
            );
          }

          // Torso (8x12x4)
          drawTexturedBox(ctx, skinCtx, { x: 0, y: 0, z: 0 }, { x: 8, y: 12, z: 4 }, { x: 0, y: 0, z: 0 }, 0, 0, 0, camYaw, camPitch, scale, cx, cy, { u: 16, v: 16 }, facesOut);

          // Right Arm & Left Arm
          drawTexturedBox(ctx, skinCtx, { x: -(4 + armW / 2), y: 0, z: 0 }, { x: armW, y: 12, z: 4 }, { x: -(4 + armW / 2), y: -5, z: 0 }, rArmX, 0, rArmZ, camYaw, camPitch, scale, cx, cy, { u: 40, v: 16 }, facesOut);
          drawTexturedBox(ctx, skinCtx, { x: 4 + armW / 2, y: 0, z: 0 }, { x: armW, y: 12, z: 4 }, { x: 4 + armW / 2, y: -5, z: 0 }, lArmX, 0, lArmZ, camYaw, camPitch, scale, cx, cy, { u: 32, v: 48 }, facesOut);

          // Right Leg & Left Leg
          drawTexturedBox(ctx, skinCtx, { x: -2, y: 12, z: 0 }, { x: 4, y: 12, z: 4 }, { x: -2, y: 6, z: 0 }, rLegX, 0, 0, camYaw, camPitch, scale, cx, cy, { u: 0, v: 16 }, facesOut);
          drawTexturedBox(ctx, skinCtx, { x: 2, y: 12, z: 0 }, { x: 4, y: 12, z: 4 }, { x: 2, y: 6, z: 0 }, lLegX, 0, 0, camYaw, camPitch, scale, cx, cy, { u: 16, v: 48 }, facesOut);

          // Sort back-to-front (painter's algorithm)
          facesOut.sort((a, b) => a.depth - b.depth);
          facesOut.forEach((f) => {
            ctx.beginPath();
            ctx.moveTo(f.pts[0].x, f.pts[0].y);
            ctx.lineTo(f.pts[1].x, f.pts[1].y);
            ctx.lineTo(f.pts[2].x, f.pts[2].y);
            ctx.lineTo(f.pts[3].x, f.pts[3].y);
            ctx.closePath();
            ctx.fillStyle = f.color;
            ctx.fill();
            ctx.strokeStyle = "rgba(15, 23, 42, 0.18)";
            ctx.lineWidth = 0.8;
            ctx.stroke();
          });
        }
      }
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [playing, camYaw, camPitch, activeAnimStyle, project.minecraft, project.appearance]);

  const codeFiles = useMemo(
    () => ({
      model: { label: `Model${project.npcInternalName}.java`, code: buildMinecraftModelJava(project) },
      entity: { label: `Entity${project.npcInternalName}.java`, code: buildMinecraftEntityJava(project) },
      structure: {
        label: `Structure${project.npcInternalName}TwoStoryShop.java`,
        code: buildMinecraftStructureJava(project),
      },
      main: { label: `${project.npcInternalName}Mod.java`, code: buildMinecraftMainJava(project) },
      mcmod: { label: `Render${project.npcInternalName}.java + mcmod.info`, code: `${buildMinecraftRenderJava(project)}\n// --- mcmod.info ---\n${buildMcModInfo(project)}` },
    }),
    [project]
  );

  const addTrade = () => {
    if (!buyItem.trim() || !sellItem.trim()) return;
    const trade: MinecraftTrade = {
      id: `tr-${Date.now()}`,
      buyItem: buyItem.trim(),
      buyCount: Math.max(1, Number(buyCount) || 1),
      sellItem: sellItem.trim(),
      sellCount: Math.max(1, Number(sellCount) || 1),
    };
    onUpdateProject((prev) => ({
      ...prev,
      minecraft: { ...prev.minecraft, trades: [...prev.minecraft.trades, trade] },
    }));
  };

  const removeTrade = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      minecraft: {
        ...prev.minecraft,
        trades: prev.minecraft.trades.filter((t) => t.id !== id),
      },
    }));
  };

  const downloadSkin = () => {
    if (!skinCanvasRef.current) return;
    const a = document.createElement("a");
    a.href = skinCanvasRef.current.toDataURL("image/png");
    a.download = `${project.minecraft.entityRegistryName}_skin_64x64.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Estúdio 3D & Código Java — Minecraft 1.12.2 (Forge)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Visualize o modelo 3D (`ModelBiped`) com a textura 64×64 gerada das referências, teste as animações sugeridas e baixe o projeto Java 1.12.2 com a loja de 2 andares.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (skinCanvasRef.current) {
              exportMinecraftModZip(project, skinCanvasRef.current);
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Baixar Mod Minecraft 1.12.2 (.zip)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Interactive 3D Model Viewer & Skin 64x64 */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Box className="h-4 w-4 text-emerald-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Prévia 3D Interativa (ModelBiped)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setPlaying(!playing)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? "Pausar" : "Play"}
            </button>
          </div>

          <div
            onMouseDown={(e) => {
              setDragging(true);
              lastMouse.current = { x: e.clientX, y: e.clientY };
            }}
            onMouseMove={(e) => {
              if (!dragging) return;
              const dx = e.clientX - lastMouse.current.x;
              const dy = e.clientY - lastMouse.current.y;
              lastMouse.current = { x: e.clientX, y: e.clientY };
              setCamYaw((y) => y + dx * 0.012);
              setCamPitch((p) => Math.max(-0.8, Math.min(0.8, p + dy * 0.01)));
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
            className="relative flex cursor-grab flex-col items-center justify-center rounded-xl border border-slate-200 bg-gradient-to-b from-slate-100 to-slate-200 p-2 active:cursor-grabbing"
          >
            <canvas ref={preview3dRef} className="h-[320px] w-full max-w-[400px]" />
            <span className="text-[11px] text-slate-500">
              Arraste com o mouse para girar o modelo 3D em 360°
            </span>
          </div>

          {/* Animation Selector for 3D Model */}
          <div className="flex flex-wrap gap-1.5">
            {project.suggestedAnimations.map((anim) => (
              <button
                key={anim.id}
                type="button"
                onClick={() => setActiveAnimStyle(anim.previewStyle)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeAnimStyle === anim.previewStyle
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {anim.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveAnimStyle("idle")}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeAnimStyle === "idle"
                  ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Caminhando (Walk)
            </button>
          </div>

          {/* 3D Parts & Skin 64x64 */}
          <div className="grid grid-cols-12 gap-4 border-t border-slate-100 pt-4">
            <div className="col-span-5 flex flex-col items-center">
              <canvas
                ref={skinDisplayRef}
                className="pixelated h-28 w-28 rounded border border-slate-300 bg-slate-100"
              />
              <button
                type="button"
                onClick={downloadSkin}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
              >
                <Download className="h-3 w-3" />
                Skin 64×64 PNG
              </button>
            </div>
            <div className="col-span-7 space-y-2 text-xs">
              <label className="block font-medium text-slate-700">
                Proporção dos Braços
                <select
                  value={project.minecraft.modelType}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      minecraft: {
                        ...prev.minecraft,
                        modelType: e.target.value as "slim_alex" | "biped_custom",
                      },
                    }))
                  }
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1"
                >
                  <option value="slim_alex">Slim / Alex (3px)</option>
                  <option value="biped_custom">Clássico / Steve (4px)</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={project.minecraft.hasChefHat3D}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      minecraft: { ...prev.minecraft, hasChefHat3D: e.target.checked },
                    }))
                  }
                  className="accent-emerald-700"
                />
                Chapéu de Chef 3D (Head Child)
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={project.minecraft.hasApronLayer}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      minecraft: { ...prev.minecraft, hasApronLayer: e.target.checked },
                    }))
                  }
                  className="accent-emerald-700"
                />
                Camada 3D de Avental
              </label>
            </div>
          </div>
        </div>

        {/* Right: Trades & Java 1.12.2 Forge Code */}
        <div className="space-y-5 xl:col-span-7">
          {/* Villager / Shopkeeper Trades */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Trocas da Loja no Térreo (IMerchant 1.12.2)
            </h2>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {project.minecraft.trades.map((tr) => (
                <div key={tr.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div className="font-mono text-slate-800">
                    {tr.buyCount}× {tr.buyItem} → <strong>{tr.sellCount}× {tr.sellItem}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTrade(tr.id)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Remover troca"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-12 gap-2">
              <input
                type="text"
                value={buyItem}
                onChange={(e) => setBuyItem(e.target.value)}
                placeholder="minecraft:emerald"
                className="col-span-4 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
              />
              <input
                type="number"
                value={buyCount}
                onChange={(e) => setBuyCount(e.target.value)}
                className="col-span-1 rounded border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums"
              />
              <input
                type="text"
                value={sellItem}
                onChange={(e) => setSellItem(e.target.value)}
                placeholder="minecraft:cake"
                className="col-span-4 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
              />
              <input
                type="number"
                value={sellCount}
                onChange={(e) => setSellCount(e.target.value)}
                className="col-span-1 rounded border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums"
              />
              <button
                type="button"
                onClick={addTrade}
                className="col-span-2 inline-flex items-center justify-center rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-800"
                aria-label="Adicionar troca"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Generated Java 1.12.2 Code Inspector */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <Code2 className="mr-1 h-4 w-4 text-emerald-400 shrink-0" />
                {(
                  [
                    { key: "model" as const, label: "Model.java" },
                    { key: "entity" as const, label: "Entity.java" },
                    { key: "structure" as const, label: "Casa2Andares.java" },
                    { key: "main" as const, label: "MainMod.java" },
                    { key: "mcmod" as const, label: "Render + mcmod" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCodeTab(tab.key)}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      codeTab === tab.key
                        ? "bg-emerald-700 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-slate-400">Forge 1.12.2</span>
            </div>
            <pre className="max-h-[400px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
              {codeFiles[codeTab].code}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
