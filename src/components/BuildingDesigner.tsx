import React, { useEffect, useRef, useState } from "react";
import {
  Store,
  Home,
  Plus,
  Trash2,
  Clock,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { FloorTile, ModProject, ShopItem, TileKind } from "../types/mod";
import { createDefaultGroundTiles, createDefaultUpperTiles } from "../data/defaultMod";

interface BuildingDesignerProps {
  project: ModProject;
  onUpdateProject: (updater: (prev: ModProject) => ModProject) => void;
  spriteCanvas: HTMLCanvasElement | null;
}

const TILE_SIZE = 32;

const TILE_PALETTE: { kind: TileKind; label: string; color: string; floor: "both" | "ground" | "upper" }[] = [
  { kind: "floor_wood", label: "Piso Madeira", color: "#d8a878", floor: "both" },
  { kind: "floor_tile", label: "Piso Cozinha", color: "#ede6d6", floor: "both" },
  { kind: "carpet", label: "Tapete Loja", color: "#a5c4a1", floor: "ground" },
  { kind: "rug", label: "Tapete Quarto", color: "#c9968d", floor: "upper" },
  { kind: "wall", label: "Parede", color: "#734b32", floor: "both" },
  { kind: "counter", label: "Balcão (Loja)", color: "#8c5230", floor: "ground" },
  { kind: "display_case", label: "Vitrine Doces", color: "#eab308", floor: "ground" },
  { kind: "oven", label: "Forno de Pão", color: "#dc2626", floor: "ground" },
  { kind: "stove", label: "Fogão", color: "#475569", floor: "ground" },
  { kind: "fridge", label: "Geladeira", color: "#cbd5e1", floor: "ground" },
  { kind: "table", label: "Mesa", color: "#a16207", floor: "both" },
  { kind: "chair", label: "Cadeira", color: "#ca8a04", floor: "both" },
  { kind: "bed", label: "Cama", color: "#6366f1", floor: "upper" },
  { kind: "bookshelf", label: "Estante", color: "#78350f", floor: "upper" },
  { kind: "desk", label: "Escrivaninha", color: "#92400e", floor: "upper" },
  { kind: "plant", label: "Planta", color: "#16a34a", floor: "both" },
  { kind: "stairs_up", label: "Escada (Sobe)", color: "#0284c7", floor: "ground" },
  { kind: "stairs_down", label: "Escada (Desce)", color: "#0284c7", floor: "upper" },
];

export const BuildingDesigner: React.FC<BuildingDesignerProps> = ({
  project,
  onUpdateProject,
  spriteCanvas,
}) => {
  const [activeFloor, setActiveFloor] = useState<"ground" | "upper">("ground");
  const [selectedBrush, setSelectedBrush] = useState<TileKind>("counter");
  const [simHour, setSimHour] = useState<number>(900); // 09:00 default
  const [animTick, setAnimTick] = useState<number>(0);
  const [newItemName, setNewItemName] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("250");
  const [newItemId, setNewItemId] = useState("(O)222");

  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isGround = activeFloor === "ground";
  const width = isGround ? project.building.groundWidth : project.building.upperWidth;
  const height = isGround ? project.building.groundHeight : project.building.upperHeight;
  const tiles = isGround ? project.building.groundTiles : project.building.upperTiles;

  // Animation loop for live NPC inside map
  useEffect(() => {
    const id = setInterval(() => {
      setAnimTick((t) => (t + 1) % 4);
    }, 220);
    return () => clearInterval(id);
  }, []);

  // Determine active NPC schedule entry for simulated hour
  const activeSchedule = React.useMemo(() => {
    const sorted = [...project.schedule].sort((a, b) => Number(a.time) - Number(b.time));
    let current = sorted[0];
    for (const s of sorted) {
      if (Number(s.time) <= simHour) {
        current = s;
      }
    }
    return current;
  }, [project.schedule, simHour]);

  // Render map + NPC sprite onto canvas
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    canvas.width = width * TILE_SIZE;
    canvas.height = height * TILE_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    tiles.forEach((tile) => {
      const px = tile.x * TILE_SIZE;
      const py = tile.y * TILE_SIZE;
      drawTileGraphic(ctx, px, py, tile.kind);
    });

    // Subtle tile grid lines
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x++) {
      ctx.beginPath();
      ctx.moveTo(x * TILE_SIZE, 0);
      ctx.lineTo(x * TILE_SIZE, height * TILE_SIZE);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * TILE_SIZE);
      ctx.lineTo(width * TILE_SIZE, y * TILE_SIZE);
      ctx.stroke();
    }

    // Draw NPC sprite if on this floor!
    const expectedLoc = isGround ? "ground_shop" : "upper_apartment";
    if (activeSchedule && activeSchedule.location === expectedLoc && spriteCanvas) {
      let row = activeSchedule.direction === 0 ? 2 : activeSchedule.direction === 1 ? 1 : activeSchedule.direction === 3 ? 3 : 0;
      if (activeSchedule.animation.includes("cook")) row = 4;
      else if (activeSchedule.animation.includes("serve")) row = 5;
      else if (activeSchedule.animation.includes("read")) row = 6;

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        spriteCanvas,
        animTick * 16,
        row * 32,
        16,
        32,
        activeSchedule.x * TILE_SIZE,
        activeSchedule.y * TILE_SIZE - 20,
        32,
        64
      );
    }
  }, [tiles, width, height, isGround, activeSchedule, spriteCanvas, animTick]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const tx = Math.floor(((e.clientX - rect.left) * scaleX) / TILE_SIZE);
    const ty = Math.floor(((e.clientY - rect.top) * scaleY) / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return;

    onUpdateProject((prev) => {
      const updateList = (arr: FloorTile[]) =>
        arr.map((t) => (t.x === tx && t.y === ty ? { ...t, kind: selectedBrush } : t));
      return {
        ...prev,
        building: {
          ...prev.building,
          groundTiles: isGround ? updateList(prev.building.groundTiles) : prev.building.groundTiles,
          upperTiles: !isGround ? updateList(prev.building.upperTiles) : prev.building.upperTiles,
        },
      };
    });
  };

  const resetFloorLayout = () => {
    onUpdateProject((prev) => ({
      ...prev,
      building: {
        ...prev.building,
        groundTiles: isGround ? createDefaultGroundTiles() : prev.building.groundTiles,
        upperTiles: !isGround ? createDefaultUpperTiles() : prev.building.upperTiles,
      },
    }));
  };

  const addShopItem = () => {
    if (!newItemName.trim()) return;
    const item: ShopItem = {
      id: `item-${Date.now()}`,
      itemId: newItemId.trim() || "(O)216",
      name: newItemName.trim(),
      price: Math.max(10, Number(newItemPrice) || 100),
      stock: -1,
      description: `Produto artesanal preparado na ${project.building.shopName}.`,
    };
    onUpdateProject((prev) => ({
      ...prev,
      building: {
        ...prev.building,
        shopItems: [...prev.building.shopItems, item],
      },
    }));
    setNewItemName("");
  };

  const removeShopItem = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      building: {
        ...prev.building,
        shopItems: prev.building.shopItems.filter((i) => i.id !== id),
      },
    }));
  };

  const formatSimHour = (val: number) => {
    const h = Math.floor(val / 100);
    const m = val % 100;
    return `${String(h).padStart(2, "0")}:${String(m >= 60 ? 30 : m).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Casa de 2 Andares: Loja no Térreo & Apartamento Acima
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Personalize os mapas `.tmx` dos dois andares conectados por escada (`Warp`), os produtos da loja e a rotina diária da personagem.
          </p>
        </div>

        {/* Floor Switcher */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => {
              setActiveFloor("ground");
              setSelectedBrush("counter");
            }}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              isGround ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Store className="h-4 w-4 text-amber-600" />
            1º Andar: Loja & Cozinha
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveFloor("upper");
              setSelectedBrush("bed");
            }}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              !isGround ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Home className="h-4 w-4 text-emerald-700" />
            2º Andar: Casa da Personagem
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Interactive Map Canvas & Tile Brushes */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isGround
                  ? `Planta do Térreo — ${project.building.shopName} (${width}×${height})`
                  : `Planta do 2º Andar — Apartamento de ${project.npcDisplayName} (${width}×${height})`}
              </h2>
              <p className="text-xs text-slate-500">
                Clique em qualquer bloco do mapa para posicionar móveis ou pisos. A escada conecta os dois andares automaticamente.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFloorLayout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar Planta
            </button>
          </div>

          {/* Tile Brush Palette */}
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5">
            {TILE_PALETTE.filter((b) => b.floor === "both" || b.floor === activeFloor).map(
              (brush) => {
                const active = selectedBrush === brush.kind;
                return (
                  <button
                    key={brush.kind}
                    type="button"
                    onClick={() => setSelectedBrush(brush.kind)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "border-amber-600 bg-amber-50 text-amber-950"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm border border-black/20"
                      style={{ backgroundColor: brush.color }}
                    />
                    {brush.label}
                  </button>
                );
              }
            )}
          </div>

          {/* Interactive Canvas */}
          <div className="overflow-auto rounded-lg border border-slate-300 bg-slate-900/5 p-3">
            <canvas
              ref={mapCanvasRef}
              onClick={handleCanvasClick}
              className="pixelated mx-auto cursor-crosshair rounded border border-slate-400/50 shadow-sm"
              style={{ maxWidth: "100%", height: "auto" }}
            />
          </div>

          {/* Time Simulator Slider showing live NPC movement across floors */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-slate-800">
                <Clock className="h-4 w-4 text-amber-600" />
                <span>Simulador de Rotina no Prédio:</span>
                <span className="font-mono font-semibold text-amber-700 tabular-nums">
                  {formatSimHour(simHour)}
                </span>
              </div>
              <span className="text-slate-600">
                {activeSchedule
                  ? `${
                      activeSchedule.location === "ground_shop"
                        ? "No 1º Andar (Loja)"
                        : activeSchedule.location === "upper_apartment"
                        ? "No 2º Andar (Casa)"
                        : "Na Vila Pelicanos"
                    } — ${activeSchedule.activity}`
                  : "Sem atividade"}
              </span>
            </div>
            <input
              type="range"
              min={600}
              max={2200}
              step={30}
              value={simHour}
              onChange={(e) => {
                const raw = Number(e.target.value);
                const h = Math.floor(raw / 100);
                const rem = raw % 100;
                const clean = rem >= 50 ? (h + 1) * 100 : h * 100 + (rem >= 30 ? 30 : 0);
                setSimHour(clean);
                // Auto-switch floor when scrubbing if NPC moved floors
                const sched = [...project.schedule]
                  .sort((a, b) => Number(a.time) - Number(b.time))
                  .reverse()
                  .find((s) => Number(s.time) <= clean);
                if (sched?.location === "ground_shop") setActiveFloor("ground");
                if (sched?.location === "upper_apartment") setActiveFloor("upper");
              }}
              className="mt-2 w-full accent-amber-600"
            />
          </div>
        </div>

        {/* Right: Shop Catalog & 2-Floor Schedule */}
        <div className="space-y-5 xl:col-span-5">
          {/* Shop Configuration */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Configuração da Loja (Térreo)
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 block text-xs font-medium text-slate-700">
                Nome da Loja
                <input
                  type="text"
                  value={project.building.shopName}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      building: { ...prev.building, shopName: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Horário de Abertura
                <input
                  type="number"
                  step={100}
                  min={600}
                  max={1400}
                  value={project.building.openTime}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      building: { ...prev.building, openTime: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Horário de Fechamento
                <input
                  type="number"
                  step={100}
                  min={1500}
                  max={2400}
                  value={project.building.closeTime}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      building: { ...prev.building, closeTime: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 tabular-nums"
                />
              </label>
            </div>

            {/* Shop Items Table */}
            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 text-xs font-medium text-slate-700">
                Cardápio / Produtos Vendidos no Balcão ({project.building.shopItems.length})
              </div>
              <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {project.building.shopItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{item.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{item.itemId}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-semibold text-amber-700 tabular-nums">
                        {item.price}g
                      </span>
                      <button
                        type="button"
                        onClick={() => removeShopItem(item.id)}
                        className="text-slate-400 hover:text-red-600"
                        aria-label={`Remover ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Nome (ex: Torta)"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="ID (O)222"
                  value={newItemId}
                  onChange={(e) => setNewItemId(e.target.value)}
                  className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
                <input
                  type="number"
                  placeholder="Preço"
                  value={newItemPrice}
                  onChange={(e) => setNewItemPrice(e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={addShopItem}
                  className="col-span-2 inline-flex items-center justify-center rounded-lg bg-slate-900 px-2 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  aria-label="Adicionar item"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 2-Floor Schedule */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Rotina entre os 2 Andares
              </h2>
              <ArrowUpDown className="h-4 w-4 text-slate-400" />
            </div>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {project.schedule.map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => {
                    setSimHour(Number(entry.time));
                    if (entry.location === "ground_shop") setActiveFloor("ground");
                    if (entry.location === "upper_apartment") setActiveFloor("upper");
                  }}
                  className="flex cursor-pointer items-center gap-3 px-3 py-2 text-xs transition-colors hover:bg-amber-50/50"
                >
                  <span className="w-12 font-mono font-semibold text-amber-700 tabular-nums">
                    {formatSimHour(Number(entry.time))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-800">
                      {entry.location === "ground_shop"
                        ? "1º Andar (Loja/Cozinha)"
                        : entry.location === "upper_apartment"
                        ? "2º Andar (Apartamento)"
                        : "Vila Pelicanos"}
                    </div>
                    <div className="truncate text-slate-500">{entry.activity}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function drawTileGraphic(ctx: CanvasRenderingContext2D, px: number, py: number, kind: TileKind) {
  // Base wood/tile floor
  if (kind === "floor_tile" || kind === "oven" || kind === "stove" || kind === "fridge" || kind === "counter" || kind === "display_case") {
    ctx.fillStyle = "#efe9da";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#e1d7c2";
    ctx.fillRect(px, py, TILE_SIZE / 2, TILE_SIZE / 2);
    ctx.fillRect(px + TILE_SIZE / 2, py + TILE_SIZE / 2, TILE_SIZE / 2, TILE_SIZE / 2);
  } else {
    ctx.fillStyle = "#d9a975";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#c9955e";
    ctx.fillRect(px, py + 15, TILE_SIZE, 1);
    ctx.fillRect(px, py + 31, TILE_SIZE, 1);
  }

  switch (kind) {
    case "wall":
      ctx.fillStyle = "#7c4a2d";
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#5c341d";
      ctx.fillRect(px, py + 24, TILE_SIZE, 8);
      ctx.fillStyle = "#e8d5b7";
      ctx.fillRect(px, py + 6, TILE_SIZE, 16);
      break;
    case "carpet":
      ctx.fillStyle = "#7ca982";
      ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      ctx.fillStyle = "#95be9a";
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      break;
    case "rug":
      ctx.fillStyle = "#c07a70";
      ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      ctx.fillStyle = "#d6948a";
      ctx.fillRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
      break;
    case "counter":
      ctx.fillStyle = "#784421";
      ctx.fillRect(px, py + 4, TILE_SIZE, TILE_SIZE - 4);
      ctx.fillStyle = "#d99b52";
      ctx.fillRect(px, py + 2, TILE_SIZE, 10);
      break;
    case "display_case":
      ctx.fillStyle = "#784421";
      ctx.fillRect(px, py + 4, TILE_SIZE, TILE_SIZE - 4);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 14);
      ctx.fillStyle = "#d97706";
      ctx.fillRect(px + 6, py + 7, 8, 5);
      ctx.fillRect(px + 18, py + 7, 8, 5);
      break;
    case "oven":
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 2);
      ctx.fillStyle = "#fb923c";
      ctx.fillRect(px + 8, py + 14, TILE_SIZE - 16, 10);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(px + 11, py + 17, TILE_SIZE - 22, 5);
      break;
    case "stove":
      ctx.fillStyle = "#475569";
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 2);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(px + 6, py + 6, 8, 8);
      ctx.fillRect(px + 18, py + 6, 8, 8);
      break;
    case "fridge":
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(px + 3, py, TILE_SIZE - 6, TILE_SIZE);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(px + 3, py + 12, TILE_SIZE - 6, 2);
      break;
    case "table":
      ctx.fillStyle = "#92400e";
      ctx.fillRect(px + 3, py + 4, TILE_SIZE - 6, TILE_SIZE - 8);
      ctx.fillStyle = "#b45309";
      ctx.fillRect(px + 5, py + 6, TILE_SIZE - 10, TILE_SIZE - 14);
      break;
    case "chair":
      ctx.fillStyle = "#b45309";
      ctx.fillRect(px + 8, py + 8, TILE_SIZE - 16, TILE_SIZE - 14);
      break;
    case "bed":
      ctx.fillStyle = "#78350f";
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, 8);
      ctx.fillStyle = "#6366f1";
      ctx.fillRect(px + 4, py + 12, TILE_SIZE - 8, TILE_SIZE - 16);
      break;
    case "bookshelf":
      ctx.fillStyle = "#5c341d";
      ctx.fillRect(px + 2, py, TILE_SIZE - 4, TILE_SIZE);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(px + 5, py + 6, 5, 8);
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(px + 12, py + 6, 5, 8);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(px + 19, py + 6, 6, 8);
      break;
    case "desk":
      ctx.fillStyle = "#78350f";
      ctx.fillRect(px + 2, py + 4, TILE_SIZE - 4, TILE_SIZE - 8);
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(px + 10, py + 8, 12, 9);
      break;
    case "plant":
      ctx.fillStyle = "#b45309";
      ctx.fillRect(px + 10, py + 18, 12, 10);
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(px + 6, py + 6, 20, 14);
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(px + 10, py + 8, 8, 8);
      break;
    case "stairs_up":
    case "stairs_down":
      ctx.fillStyle = "#92400e";
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#d97706" : "#b45309";
        ctx.fillRect(px + 4, py + 4 + i * 6, TILE_SIZE - 8, 5);
      }
      break;
    case "door_exit":
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(px + 4, py + 8, TILE_SIZE - 8, TILE_SIZE - 10);
      ctx.fillStyle = "#78350f";
      ctx.fillRect(px + 8, py + 12, TILE_SIZE - 16, TILE_SIZE - 16);
      break;
  }
}
