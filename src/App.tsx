import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, RotateCcw } from "lucide-react";
import { DEFAULT_MOD_PROJECT } from "./data/defaultMod";
import { GameTarget, ModProject } from "./types/mod";
import { GameSelectorScreen } from "./components/GameSelectorScreen";
import { PixelConverterStudio } from "./components/PixelConverterStudio";
import { BuildingDesigner } from "./components/BuildingDesigner";
import { DialogueEditor } from "./components/DialogueEditor";
import { HeartEventsEditor } from "./components/HeartEventsEditor";
import { MinecraftModelStudio } from "./components/MinecraftModelStudio";
import { ModExportPanel } from "./components/ModExportPanel";
import {
  generatePortraitSheetCanvas,
  generateSpriteSheetCanvas,
  loadImage,
} from "./utils/pixelConverter";
import { exportModZip } from "./utils/modExporter";
import {
  exportMinecraftModZip,
  generateMinecraftSkinCanvas,
} from "./utils/minecraftGenerator";

type StudioTab = "pixel" | "model3d" | "building" | "dialogues" | "events" | "export";

const STORAGE_KEY = "valemod_studio_project_v2";

export default function App() {
  const [showGameMenu, setShowGameMenu] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<StudioTab>("pixel");
  const [exporting, setExporting] = useState(false);

  const [project, setProject] = useState<ModProject>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_MOD_PROJECT, ...(JSON.parse(saved) as Partial<ModProject>) };
      }
    } catch {
      // Fallback
    }
    return DEFAULT_MOD_PROJECT;
  });

  const spriteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mcSkinCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore quota errors
    }
  }, [project]);

  useEffect(() => {
    let active = true;
    loadImage(project.sourceImageUrl)
      .then((img) => {
        if (!active) return;
        spriteCanvasRef.current = generateSpriteSheetCanvas(project.appearance, img);
        portraitCanvasRef.current = generatePortraitSheetCanvas(img, project.appearance);
      })
      .catch(() => {
        if (!active) return;
        spriteCanvasRef.current = generateSpriteSheetCanvas(project.appearance, null);
        portraitCanvasRef.current = generatePortraitSheetCanvas(null, project.appearance);
      });
    mcSkinCanvasRef.current = generateMinecraftSkinCanvas(project);
    return () => {
      active = false;
    };
  }, [
    project.appearance,
    project.sourceImageUrl,
    project.minecraft.modelType,
    project.minecraft.hasChefHat3D,
  ]);

  const handleCanvasesReady = useCallback(
    (spriteCanvas: HTMLCanvasElement, portraitCanvas: HTMLCanvasElement) => {
      spriteCanvasRef.current = spriteCanvas;
      portraitCanvasRef.current = portraitCanvas;
    },
    []
  );

  const handleSkinCanvasReady = useCallback((skinCanvas: HTMLCanvasElement) => {
    mcSkinCanvasRef.current = skinCanvas;
  }, []);

  const handleDownloadZip = async () => {
    setExporting(true);
    try {
      if (project.targetGame === "minecraft_1_12_2") {
        const skinCanvas = mcSkinCanvasRef.current || generateMinecraftSkinCanvas(project);
        await exportMinecraftModZip(project, skinCanvas);
      } else {
        const spriteCanvas =
          spriteCanvasRef.current || generateSpriteSheetCanvas(project.appearance, null);
        const portraitCanvas =
          portraitCanvasRef.current || generatePortraitSheetCanvas(null, project.appearance);
        await exportModZip(project, spriteCanvas, portraitCanvas);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleResetProject = () => {
    setProject(DEFAULT_MOD_PROJECT);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleSelectGameFromMenu = (game: GameTarget) => {
    setProject((prev) => ({ ...prev, targetGame: game }));
    setActiveTab("pixel");
    setShowGameMenu(false);
  };

  const handleSwitchGame = (game: GameTarget) => {
    setProject((prev) => ({ ...prev, targetGame: game }));
    if (game === "minecraft_1_12_2" && activeTab === "events") {
      setActiveTab("model3d");
    } else if (game === "stardew" && activeTab === "model3d") {
      setActiveTab("building");
    }
  };

  if (showGameMenu) {
    return (
      <GameSelectorScreen
        project={project}
        onSelectGame={handleSelectGameFromMenu}
        onUpdateOrigin={(characterOrigin) =>
          setProject((prev) => ({ ...prev, characterOrigin }))
        }
        onUpdateAiProvider={(provider) =>
          setProject((prev) => ({
            ...prev,
            aiConfig: { ...prev.aiConfig, provider },
          }))
        }
        onUpdateOllamaUrl={(ollamaUrl) =>
          setProject((prev) => ({
            ...prev,
            aiConfig: { ...prev.aiConfig, ollamaUrl },
          }))
        }
        onUpdateOllamaModel={(ollamaModel) =>
          setProject((prev) => ({
            ...prev,
            aiConfig: { ...prev.aiConfig, ollamaModel },
          }))
        }
      />
    );
  }

  const navItems: { id: StudioTab; label: string }[] =
    project.targetGame === "minecraft_1_12_2"
      ? [
          { id: "pixel", label: "Referências & IA" },
          { id: "model3d", label: "Modelo 3D & Java" },
          { id: "building", label: "Casa 2 Andares" },
          { id: "dialogues", label: "Diálogos" },
          { id: "export", label: "Exportar Mod" },
        ]
      : [
          { id: "pixel", label: "Referências & Pixel" },
          { id: "building", label: "Casa 2 Andares" },
          { id: "dialogues", label: "Diálogos" },
          { id: "events", label: "Eventos" },
          { id: "export", label: "Exportar Mod" },
        ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Zone 1 (Wordmark) - Zone 2 (5 Single-Line Nav Links) - Zone 3 (1 Primary Action) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#menu"
            onClick={(e) => {
              e.preventDefault();
              setShowGameMenu(true);
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ValeMod Studio
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-amber-600 text-slate-900"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting
                ? "Gerando..."
                : project.targetGame === "minecraft_1_12_2"
                ? "Baixar MC 1.12.2 (.zip)"
                : "Baixar Stardew (.zip)"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Shell */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        {/* Left Character & Game Target Inspector Rail */}
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3 lg:self-start">
          {/* Game Target Switcher & Return to Main Menu */}
          <div className="border-b border-slate-100 pb-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">Jogo Selecionado</span>
              <button
                type="button"
                onClick={() => setShowGameMenu(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
              >
                <ArrowLeft className="h-3 w-3" />
                Menu Inicial
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleSwitchGame("stardew")}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  project.targetGame === "stardew"
                    ? "bg-white text-amber-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Stardew Valley
              </button>
              <button
                type="button"
                onClick={() => handleSwitchGame("minecraft_1_12_2")}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  project.targetGame === "minecraft_1_12_2"
                    ? "bg-white text-emerald-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Minecraft 1.12.2
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Ficha da Personagem</h2>
            <button
              type="button"
              onClick={handleResetProject}
              title="Restaurar exemplo padrão"
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resetar
            </button>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-700">
              Nome Exibido no Jogo
              <input
                type="text"
                value={project.npcDisplayName}
                onChange={(e) => {
                  const val = e.target.value;
                  const cleanId = val.replace(/[^a-zA-Z0-9]/g, "") || "CustomNPC";
                  const slug = cleanId.toLowerCase();
                  setProject((prev) => ({
                    ...prev,
                    npcDisplayName: val,
                    npcInternalName: cleanId,
                    modId: `ValeMod.${cleanId}`,
                    minecraft: {
                      ...prev.minecraft,
                      entityRegistryName: `${slug}_npc`,
                      modPackage: `com.valemod.${slug}`,
                    },
                  }));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Profissão / Ocupação
              <input
                type="text"
                value={project.role}
                onChange={(e) => setProject((prev) => ({ ...prev, role: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium text-slate-700">
                Estação Aniv.
                <select
                  value={project.birthdaySeason}
                  onChange={(e) =>
                    setProject((prev) => ({
                      ...prev,
                      birthdaySeason: e.target.value as ModProject["birthdaySeason"],
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="spring">Primavera</option>
                  <option value="summer">Verão</option>
                  <option value="fall">Outono</option>
                  <option value="winter">Inverno</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Dia
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={project.birthdayDay}
                  onChange={(e) =>
                    setProject((prev) => ({
                      ...prev,
                      birthdayDay: Math.max(1, Math.min(28, Number(e.target.value) || 1)),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={project.romanceable}
                onChange={(e) =>
                  setProject((prev) => ({ ...prev, romanceable: e.target.checked }))
                }
                className="accent-amber-600"
              />
              Personagem Casável (Romance)
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Personalidade
              <input
                type="text"
                value={project.personalityTraits}
                onChange={(e) =>
                  setProject((prev) => ({ ...prev, personalityTraits: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Biografia Curta
              <textarea
                rows={3}
                value={project.bio}
                onChange={(e) => setProject((prev) => ({ ...prev, bio: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs leading-relaxed text-slate-800"
              />
            </label>
          </div>

          <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex items-center justify-between">
              <span>Motor IA:</span>
              <span className="font-mono text-slate-800">
                {project.aiConfig.provider === "ollama"
                  ? `Ollama (${project.aiConfig.ollamaModel})`
                  : "IA Interna"}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span>Referências:</span>
              <span className="font-mono tabular-nums text-slate-800">
                {project.referenceImages.length} imagem(ns)
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span>Animações ativas:</span>
              <span className="font-mono tabular-nums text-slate-800">
                {project.suggestedAnimations.filter((a) => a.enabled).length}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Workspace Viewport */}
        <main className="lg:col-span-9">
          {activeTab === "pixel" && (
            <PixelConverterStudio
              project={project}
              onUpdateProject={setProject}
              onCanvasesReady={handleCanvasesReady}
            />
          )}
          {activeTab === "model3d" && (
            <MinecraftModelStudio
              project={project}
              onUpdateProject={setProject}
              onSkinCanvasReady={handleSkinCanvasReady}
            />
          )}
          {activeTab === "building" && (
            <BuildingDesigner
              project={project}
              onUpdateProject={setProject}
              spriteCanvas={spriteCanvasRef.current}
            />
          )}
          {activeTab === "dialogues" && (
            <DialogueEditor project={project} onUpdateProject={setProject} />
          )}
          {activeTab === "events" && (
            <HeartEventsEditor project={project} onUpdateProject={setProject} />
          )}
          {activeTab === "export" && (
            <ModExportPanel
              project={project}
              onDownloadZip={handleDownloadZip}
              exporting={exporting}
            />
          )}
        </main>
      </div>
    </div>
  );
}
