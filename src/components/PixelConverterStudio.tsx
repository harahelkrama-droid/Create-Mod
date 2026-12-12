import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Upload,
  Play,
  Pause,
  Download,
  RefreshCw,
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Utensils,
  Store,
  BookOpen,
  Plus,
  Trash2,
  Cpu,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  CharacterAppearance,
  ExpressionToken,
  HairStyle,
  ModProject,
  ReferenceImage,
  SuggestedAnimation,
} from "../types/mod";
import {
  extractPaletteFromImageElement,
  generatePortraitSheetCanvas,
  generateSpriteSheetCanvas,
  loadImage,
  renderPortraitFrameToCanvas,
} from "../utils/pixelConverter";
import { analyzeMultiReferenceWithAi, listOllamaModels } from "../utils/aiClient";

interface PixelConverterStudioProps {
  project: ModProject;
  onUpdateProject: (updater: (prev: ModProject) => ModProject) => void;
  onCanvasesReady: (spriteCanvas: HTMLCanvasElement, portraitCanvas: HTMLCanvasElement) => void;
}

const ANIMATION_ROWS = [
  { row: 0, label: "Andando (Baixo)", key: "walk_down", icon: ArrowDown },
  { row: 1, label: "Andando (Direita)", key: "walk_right", icon: ArrowRight },
  { row: 2, label: "Andando (Cima)", key: "walk_up", icon: ArrowUp },
  { row: 3, label: "Andando (Esquerda)", key: "walk_left", icon: ArrowLeft },
  { row: 4, label: "Cozinhando", key: "cook", icon: Utensils },
  { row: 5, label: "Atendendo Loja", key: "serve", icon: Store },
  { row: 6, label: "Lendo Receitas", key: "read", icon: BookOpen },
];

const EXPRESSIONS: { id: ExpressionToken; label: string; token: string }[] = [
  { id: "neutral", label: "Neutro", token: "(padrão)" },
  { id: "happy", label: "Feliz", token: "$h" },
  { id: "sad", label: "Triste", token: "$s" },
  { id: "special", label: "Cozinhando", token: "$b" },
  { id: "blush", label: "Corado", token: "$l" },
  { id: "surprised", label: "Surpreso", token: "$u" },
];

export const PixelConverterStudio: React.FC<PixelConverterStudioProps> = ({
  project,
  onUpdateProject,
  onCanvasesReady,
}) => {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [loadingOllama, setLoadingOllama] = useState(false);

  const [selectedRow, setSelectedRow] = useState<number>(4);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animFrame, setAnimFrame] = useState<number>(0);
  const [fps, setFps] = useState<number>(6);
  const [zoom, setZoom] = useState<number>(6);
  const [selectedExp, setSelectedExp] = useState<ExpressionToken>("happy");

  const spriteSheetRef = useRef<HTMLCanvasElement | null>(null);
  const portraitSheetRef = useRef<HTMLCanvasElement | null>(null);
  const animPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const fullSpriteViewRef = useRef<HTMLCanvasElement | null>(null);
  const singlePortraitRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  useEffect(() => {
    let active = true;
    loadImage(project.sourceImageUrl)
      .then((img) => {
        if (active) setSourceImg(img);
      })
      .catch(() => {
        if (active) setSourceImg(null);
      });
    return () => {
      active = false;
    };
  }, [project.sourceImageUrl]);

  useEffect(() => {
    const spriteCanvas = generateSpriteSheetCanvas(project.appearance, sourceImg);
    const portraitCanvas = generatePortraitSheetCanvas(sourceImg, project.appearance);
    spriteSheetRef.current = spriteCanvas;
    portraitSheetRef.current = portraitCanvas;
    onCanvasesReady(spriteCanvas, portraitCanvas);

    if (fullSpriteViewRef.current) {
      const target = fullSpriteViewRef.current;
      target.width = spriteCanvas.width;
      target.height = spriteCanvas.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(spriteCanvas, 0, 0);
      }
    }

    EXPRESSIONS.forEach((exp) => {
      const c = singlePortraitRefs.current[exp.id];
      if (c) {
        renderPortraitFrameToCanvas(c, sourceImg, project.appearance, exp.id);
      }
    });
  }, [project.appearance, sourceImg, onCanvasesReady]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setAnimFrame((prev) => (prev + 1) % 4);
    }, Math.round(1000 / fps));
    return () => clearInterval(interval);
  }, [isPlaying, fps]);

  useEffect(() => {
    const preview = animPreviewRef.current;
    const sheet = spriteSheetRef.current;
    if (!preview || !sheet) return;
    const ctx = preview.getContext("2d");
    if (!ctx) return;

    preview.width = 16;
    preview.height = 32;
    ctx.clearRect(0, 0, 16, 32);
    ctx.drawImage(sheet, animFrame * 16, selectedRow * 32, 16, 32, 0, 0, 16, 32);
  }, [animFrame, selectedRow, project.appearance, sourceImg]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") setSelectedRow(0);
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") setSelectedRow(1);
      if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") setSelectedRow(2);
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") setSelectedRow(3);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const updateAppearance = (patch: Partial<CharacterAppearance>) => {
    onUpdateProject((prev) => ({
      ...prev,
      appearance: { ...prev.appearance, ...patch },
    }));
  };

  const handleAddReferenceFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target?.result as string;
        if (!dataUrl) return;
        try {
          const img = await loadImage(dataUrl);
          const extracted = idx === 0 ? extractPaletteFromImageElement(img) : {};
          const newRef: ReferenceImage = {
            id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: file.name.replace(/\.[^.]+$/, ""),
            url: dataUrl,
          };
          onUpdateProject((prev) => ({
            ...prev,
            sourceImageUrl: idx === 0 ? dataUrl : prev.sourceImageUrl,
            referenceImages: [...prev.referenceImages, newRef],
            appearance: {
              ...prev.appearance,
              ...extracted,
            },
          }));
          setAiError(null);
        } catch {
          setAiError("Não foi possível ler uma das imagens enviadas.");
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeReference = (id: string) => {
    onUpdateProject((prev) => {
      const next = prev.referenceImages.filter((r) => r.id !== id);
      return {
        ...prev,
        referenceImages: next,
        sourceImageUrl:
          prev.sourceImageUrl === prev.referenceImages.find((r) => r.id === id)?.url
            ? next[0]?.url || ""
            : prev.sourceImageUrl,
      };
    });
  };

  const handleFetchOllamaModels = async () => {
    setLoadingOllama(true);
    setAiError(null);
    try {
      const models = await listOllamaModels(project.aiConfig.ollamaUrl);
      setOllamaModels(models);
      if (models.length > 0 && !models.includes(project.aiConfig.ollamaModel)) {
        onUpdateProject((prev) => ({
          ...prev,
          aiConfig: { ...prev.aiConfig, ollamaModel: models[0] },
        }));
      }
      setAiMessage(
        models.length > 0
          ? `Ollama conectado! ${models.length} modelo(s) encontrado(s).`
          : "Ollama conectado, mas nenhum modelo instalado foi encontrado."
      );
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? `${err.message} (Dica: inicie o Ollama com OLLAMA_ORIGINS=* para permitir acesso do navegador)`
          : "Não foi possível conectar ao Ollama local."
      );
    } finally {
      setLoadingOllama(false);
    }
  };

  const minRequiredRefs = project.characterOrigin === "existing" ? 3 : 1;
  const hasEnoughRefs = project.referenceImages.length >= minRequiredRefs;

  const handleAnalyzeReferencesWithAi = async () => {
    if (!hasEnoughRefs) {
      setAiError(
        `Para personagem existente, envie pelo menos 3 imagens de referência (atualmente: ${project.referenceImages.length}/3).`
      );
      return;
    }

    setAnalyzing(true);
    setAiError(null);
    setAiMessage(null);

    try {
      const encodedImages: { base64: string; mimeType: string; label?: string }[] = [];

      for (const ref of project.referenceImages.slice(0, 5)) {
        const img = await loadImage(ref.url);
        const temp = document.createElement("canvas");
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        temp.width = Math.round(img.width * scale);
        temp.height = Math.round(img.height * scale);
        const ctx = temp.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, temp.width, temp.height);
          encodedImages.push({
            base64: temp.toDataURL("image/jpeg", 0.86),
            mimeType: "image/jpeg",
            label: ref.label,
          });
        }
      }

      const data = await analyzeMultiReferenceWithAi({
        aiConfig: project.aiConfig,
        images: encodedImages,
        targetGame: project.targetGame,
        characterOrigin: project.characterOrigin,
        currentName: project.npcDisplayName,
        currentRole: project.role,
      });

      onUpdateProject((prev) => ({
        ...prev,
        role: data.suggestedRole || prev.role,
        personalityTraits: data.personalityTraits || prev.personalityTraits,
        bio: data.bioSummary || prev.bio,
        building: {
          ...prev.building,
          shopName: data.suggestedShopName || prev.building.shopName,
        },
        minecraft: {
          ...prev.minecraft,
          modelType: data.modelType || prev.minecraft.modelType,
          heldItemType: data.heldItemType || prev.minecraft.heldItemType,
          hasChefHat3D:
            typeof data.hasChefHat === "boolean"
              ? data.hasChefHat
              : prev.minecraft.hasChefHat3D,
          hasApronLayer:
            typeof data.hasApron === "boolean" ? data.hasApron : prev.minecraft.hasApronLayer,
        },
        suggestedAnimations: data.suggestedAnimations || prev.suggestedAnimations,
        appearance: {
          ...prev.appearance,
          hairColorHex: data.hairColorHex || prev.appearance.hairColorHex,
          hairShadowHex: data.hairShadowHex || prev.appearance.hairShadowHex,
          skinColorHex: data.skinColorHex || prev.appearance.skinColorHex,
          skinShadowHex: data.skinShadowHex || prev.appearance.skinShadowHex,
          eyeColorHex: data.eyeColorHex || prev.appearance.eyeColorHex,
          outfitPrimaryHex: data.outfitPrimaryHex || prev.appearance.outfitPrimaryHex,
          outfitSecondaryHex: data.outfitSecondaryHex || prev.appearance.outfitSecondaryHex,
          apronColorHex: data.apronColorHex || prev.appearance.apronColorHex,
          accessoryHex: data.accessoryHex || prev.appearance.accessoryHex,
          hairStyle: data.hairStyle || prev.appearance.hairStyle,
          hasApron: typeof data.hasApron === "boolean" ? data.hasApron : prev.appearance.hasApron,
          hasChefHat:
            typeof data.hasChefHat === "boolean" ? data.hasChefHat : prev.appearance.hasChefHat,
          hasRibbon:
            typeof data.hasRibbon === "boolean" ? data.hasRibbon : prev.appearance.hasRibbon,
        },
      }));

      setAiMessage(
        `Modelo criado com ${encodedImages.length} referência(s) via ${
          project.aiConfig.provider === "ollama"
            ? `Ollama (${project.aiConfig.ollamaModel})`
            : "IA Interna"
        } e animações sugeridas para ${
          project.targetGame === "minecraft_1_12_2" ? "Minecraft 1.12.2" : "Stardew Valley"
        }!`
      );
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : "Erro ao processar referências com IA.");
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleSuggestedAnimation = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      suggestedAnimations: prev.suggestedAnimations.map((a) =>
        a.id === id ? { ...a, enabled: !a.enabled } : a
      ),
    }));
  };

  const previewSuggestedAnimation = (anim: SuggestedAnimation) => {
    if (anim.previewStyle === "cook") setSelectedRow(4);
    else if (anim.previewStyle === "serve" || anim.previewStyle === "wave") setSelectedRow(5);
    else if (anim.previewStyle === "read") setSelectedRow(6);
    else setSelectedRow(0);
  };

  const downloadPng = (canvas: HTMLCanvasElement | null, filename: string) => {
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary AI Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Referências da Personagem, IA & Conversor Pixel
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Escolha se a personagem é original ou existente (mínimo 3 referências), conecte à IA Interna ou Ollama local e gere o modelo + animações para{" "}
            <strong>
              {project.targetGame === "minecraft_1_12_2"
                ? "Minecraft Java 1.12.2"
                : "Stardew Valley"}
            </strong>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={handleAnalyzeReferencesWithAi}
          disabled={analyzing || !hasEnoughRefs}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {analyzing ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {analyzing
            ? "Gerando Modelo e Animações..."
            : `Criar Modelo com IA (${project.referenceImages.length} ref.)`}
        </button>
      </div>

      {/* Top Setup Bar: Character Origin (Original vs Existing 3+ Refs) + AI Engine (Internal vs Ollama) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Origin Mode & Reference Requirements */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              Tipo de Personagem & Referências
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({ ...prev, characterOrigin: "original" }))
                }
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  project.characterOrigin === "original"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Personagem Original (1+ ref)
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({ ...prev, characterOrigin: "existing" }))
                }
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  project.characterOrigin === "existing"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Personagem Existente (3+ refs)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">
              {project.characterOrigin === "existing"
                ? "Personagem existente requer pelo menos 3 imagens (frente, corpo inteiro, perfil/pose) para fidelidade do modelo."
                : "Envie 1 ou mais imagens conceituais da sua personagem."}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                hasEnoughRefs ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {hasEnoughRefs ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              {project.referenceImages.length}/{minRequiredRefs} refs
            </span>
          </div>

          {/* Multi-Reference Thumbnails Strip */}
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
            {project.referenceImages.map((ref) => {
              const isPrimary = project.sourceImageUrl === ref.url;
              return (
                <div
                  key={ref.id}
                  onClick={() =>
                    onUpdateProject((prev) => ({ ...prev, sourceImageUrl: ref.url }))
                  }
                  className={`group relative cursor-pointer overflow-hidden rounded-lg border bg-slate-100 ${
                    isPrimary ? "border-amber-600 ring-2 ring-amber-600/20" : "border-slate-200"
                  }`}
                >
                  <img
                    src={ref.url}
                    alt={ref.label}
                    referrerPolicy="no-referrer"
                    className="h-20 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeReference(ref.id);
                    }}
                    className="absolute right-1 top-1 hidden rounded bg-black/70 p-1 text-white group-hover:block"
                    aria-label="Remover referência"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                  <div className="truncate bg-white/95 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {ref.label}
                  </div>
                </div>
              );
            })}

            <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-600 transition-colors hover:border-amber-600 hover:bg-amber-50/40">
              <Plus className="h-4 w-4 text-amber-600" />
              <span className="mt-1 px-1 text-[11px] font-medium">Adicionar</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleAddReferenceFiles(e.target.files)}
              />
            </label>
          </div>
        </div>

        {/* AI Engine Selector: Internal AI vs Local Ollama */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Cpu className="h-4 w-4 text-amber-600" />
              Motor de IA para Modelos & Códigos
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    aiConfig: { ...prev.aiConfig, provider: "internal" },
                  }))
                }
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  project.aiConfig.provider === "internal"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                IA Interna (Pronta)
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    aiConfig: { ...prev.aiConfig, provider: "ollama" },
                  }))
                }
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  project.aiConfig.provider === "ollama"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Ollama Local / Outros
              </button>
            </div>
          </div>

          {project.aiConfig.provider === "internal" ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
              A <strong>IA Interna</strong> analisa suas imagens de referência simultaneamente, extrai a paleta, gera o código do mod e sugere as animações ideais automaticamente sem precisar instalar nada.
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <label className="block text-xs text-slate-600 sm:col-span-6">
                  URL do Ollama / API
                  <input
                    type="text"
                    value={project.aiConfig.ollamaUrl}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        aiConfig: { ...prev.aiConfig, ollamaUrl: e.target.value },
                      }))
                    }
                    placeholder="http://localhost:11434"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                  />
                </label>

                <label className="block text-xs text-slate-600 sm:col-span-4">
                  Modelo (Visão + Código)
                  {ollamaModels.length > 0 ? (
                    <select
                      value={project.aiConfig.ollamaModel}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          aiConfig: { ...prev.aiConfig, ollamaModel: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={project.aiConfig.ollamaModel}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          aiConfig: { ...prev.aiConfig, ollamaModel: e.target.value },
                        }))
                      }
                      placeholder="llama3.2-vision"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                    />
                  )}
                </label>

                <div className="flex items-end sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleFetchOllamaModels}
                    disabled={loadingOllama}
                    className="w-full rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 whitespace-nowrap"
                  >
                    {loadingOllama ? "..." : "Conectar"}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Execute o Ollama localmente com <code className="font-mono">OLLAMA_ORIGINS=*</code> e selecione modelos multimodais como <code className="font-mono">llama3.2-vision</code> ou <code className="font-mono">llava</code>.
              </p>
            </div>
          )}
        </div>
      </div>

      {aiError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {aiError}
        </div>
      )}
      {aiMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {aiMessage}
        </div>
      )}

      {/* AI Suggested In-Game Animations Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Animações Sugeridas pela IA para Dentro do Jogo
            </h2>
            <p className="text-xs text-slate-500">
              Baseadas nas suas imagens de referência e otimizadas para{" "}
              {project.targetGame === "minecraft_1_12_2" ? "Minecraft 1.12.2" : "Stardew Valley"}.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {project.suggestedAnimations.filter((a) => a.enabled).length} ativas no mod
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {project.suggestedAnimations.map((anim) => (
            <div
              key={anim.id}
              className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${
                anim.enabled
                  ? "border-amber-600/60 bg-amber-50/30"
                  : "border-slate-200 bg-slate-50 opacity-70"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{anim.name}</span>
                  <input
                    type="checkbox"
                    checked={anim.enabled}
                    onChange={() => toggleSuggestedAnimation(anim.id)}
                    className="mt-0.5 accent-amber-600"
                    aria-label={`Ativar ${anim.name}`}
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{anim.description}</p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px]">
                <span className="font-mono text-slate-500">
                  {project.targetGame === "minecraft_1_12_2"
                    ? "Java setRotationAngles"
                    : `Frames: ${anim.stardewFrames}`}
                </span>
                <button
                  type="button"
                  onClick={() => previewSuggestedAnimation(anim)}
                  className="font-medium text-amber-700 hover:underline"
                >
                  Pré-visualizar
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main 3-column pixel converter grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Column 1: Source Preview & Pixel Controls */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">1. Ajuste de Conversão Pixel</h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Enviar
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleAddReferenceFiles(e.target.files)}
              />
            </label>
          </div>

          <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {project.sourceImageUrl ? (
              <img
                src={project.sourceImageUrl}
                alt={project.npcDisplayName}
                referrerPolicy="no-referrer"
                className="h-56 w-full object-contain"
              />
            ) : (
              <div className="flex h-56 items-center justify-center text-xs text-slate-500">
                Envie uma imagem de referência acima
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Modo do Sprite 16×32</span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => updateAppearance({ spriteMode: "stardew_chibi" })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    project.appearance.spriteMode === "stardew_chibi"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  Stardew Automático
                </button>
                <button
                  type="button"
                  onClick={() => updateAppearance({ spriteMode: "direct_pixel" })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    project.appearance.spriteMode === "direct_pixel"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  Foto Direta
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-600">
                Zoom ({project.appearance.cropZoom.toFixed(2)}x)
                <input
                  type="range"
                  min={0.9}
                  max={2.4}
                  step={0.05}
                  value={project.appearance.cropZoom}
                  onChange={(e) => updateAppearance({ cropZoom: Number(e.target.value) })}
                  className="mt-1 w-full accent-amber-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Posição Y ({project.appearance.cropOffsetY}px)
                <input
                  type="range"
                  min={-24}
                  max={24}
                  step={1}
                  value={project.appearance.cropOffsetY}
                  onChange={(e) => updateAppearance({ cropOffsetY: Number(e.target.value) })}
                  className="mt-1 w-full accent-amber-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Cores ({project.appearance.colorLevels})
                <input
                  type="range"
                  min={4}
                  max={20}
                  step={1}
                  value={project.appearance.colorLevels}
                  onChange={(e) => updateAppearance({ colorLevels: Number(e.target.value) })}
                  className="mt-1 w-full accent-amber-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Contorno ({Math.round(project.appearance.outlineStrength * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={project.appearance.outlineStrength}
                  onChange={(e) => updateAppearance({ outlineStrength: Number(e.target.value) })}
                  className="mt-1 w-full accent-amber-600"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
              <label className="block text-xs text-slate-600">
                Estilo de Cabelo
                <select
                  value={project.appearance.hairStyle}
                  onChange={(e) => updateAppearance({ hairStyle: e.target.value as HairStyle })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="bun">Coque Preso</option>
                  <option value="long">Longo Solto</option>
                  <option value="ponytail">Rabo de Cavalo</option>
                  <option value="curly">Cacheado / Ondulado</option>
                  <option value="short">Curto</option>
                </select>
              </label>

              <div className="flex flex-col justify-end gap-1.5 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={project.appearance.hasApron}
                    onChange={(e) => updateAppearance({ hasApron: e.target.checked })}
                    className="accent-amber-600"
                  />
                  Avental de Cozinha
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={project.appearance.hasChefHat}
                    onChange={(e) => updateAppearance({ hasChefHat: e.target.checked })}
                    className="accent-amber-600"
                  />
                  Chapéu de Chef
                </label>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 text-xs font-medium text-slate-700">
                Paleta Extraída (clique para ajustar)
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[
                  { label: "Cabelo", key: "hairColorHex" as const },
                  { label: "Pele", key: "skinColorHex" as const },
                  { label: "Roupa", key: "outfitPrimaryHex" as const },
                  { label: "Avental", key: "apronColorHex" as const },
                  { label: "Olhos", key: "eyeColorHex" as const },
                ].map((c) => (
                  <label
                    key={c.key}
                    className="flex flex-col items-center gap-1 text-[11px] text-slate-600"
                  >
                    <input
                      type="color"
                      value={project.appearance[c.key]}
                      onChange={(e) => updateAppearance({ [c.key]: e.target.value })}
                      className="h-7 w-full cursor-pointer rounded border border-slate-200 bg-transparent p-0.5"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Animated Sprite Stage */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              2. Animações 16×32 (Stardew)
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? "Pausar" : "Play"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadPng(spriteSheetRef.current, `${project.npcInternalName}_SpriteSheet.png`)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
            </div>
          </div>

          <div className="relative flex h-56 flex-col items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[#e8d5b5]">
            <div
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #b68b59 1px, transparent 1px), linear-gradient(to bottom, #b68b59 1px, transparent 1px)",
                backgroundSize: "32px 32px",
              }}
            />
            <canvas
              ref={animPreviewRef}
              style={{ width: 16 * zoom, height: 32 * zoom }}
              className="pixelated relative z-10"
            />
            <div className="relative z-10 mt-3 text-xs font-medium text-amber-950/80 tabular-nums">
              {ANIMATION_ROWS[selectedRow]?.label} · Quadro {animFrame + 1}/4
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {ANIMATION_ROWS.map((anim) => {
              const Icon = anim.icon;
              const active = selectedRow === anim.row;
              return (
                <button
                  key={anim.key}
                  type="button"
                  onClick={() => setSelectedRow(anim.row)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-amber-600 bg-amber-50 text-amber-900"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{anim.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
            <label className="block text-xs text-slate-600 tabular-nums">
              Velocidade ({fps} FPS)
              <input
                type="range"
                min={2}
                max={12}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="mt-1 w-full accent-amber-600"
              />
            </label>
            <label className="block text-xs text-slate-600 tabular-nums">
              Zoom ({zoom}x)
              <input
                type="range"
                min={3}
                max={8}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="mt-1 w-full accent-amber-600"
              />
            </label>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
              <span>Folha Completa (64×224 px)</span>
              <span className="font-mono">7 fileiras × 4 quadros</span>
            </div>
            <div className="flex justify-center rounded-lg border border-slate-200 bg-slate-50 p-2">
              <canvas
                ref={fullSpriteViewRef}
                style={{ width: 128, height: 448 }}
                className="pixelated max-h-44 w-auto"
              />
            </div>
          </div>
        </div>

        {/* Column 3: 64x64 Portraits */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              3. Retratos 64×64 & Expressões
            </h2>
            <button
              type="button"
              onClick={() =>
                downloadPng(portraitSheetRef.current, `${project.npcInternalName}_Portraits.png`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {EXPRESSIONS.map((exp) => {
              const active = selectedExp === exp.id;
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => setSelectedExp(exp.id)}
                  className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                    active
                      ? "border-amber-600 bg-amber-50/70"
                      : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                  }`}
                >
                  <canvas
                    ref={(el) => {
                      singlePortraitRefs.current[exp.id] = el;
                    }}
                    className="pixelated h-20 w-20 rounded border border-amber-900/20 bg-[#f6e6c5]"
                  />
                  <span className="mt-1.5 text-xs font-medium text-slate-800">{exp.label}</span>
                  <span className="font-mono text-[11px] text-slate-500">{exp.token}</span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-medium text-slate-600">
              Prévia na Caixa de Diálogo
            </div>
            <div className="flex items-center gap-3 rounded-lg border-4 border-[#8b4513] bg-[#f8dfb6] p-3 shadow-inner">
              <div className="flex flex-1 flex-col justify-between self-stretch">
                <p className="text-sm leading-relaxed text-[#4b2710]">
                  {selectedExp === "happy" &&
                    `Bom dia! Acabei de tirar os pães artesanais do forno da ${project.building.shopName}!`}
                  {selectedExp === "neutral" &&
                    `Se precisar de ingredientes frescos ou uma fatia de torta, a loja no térreo está aberta.`}
                  {selectedExp === "sad" &&
                    `Hoje uma fornada passou do ponto... mas tudo bem, sempre dá para recomeçar.`}
                  {selectedExp === "special" &&
                    `O segredo da massa fofinha é descansar no andar de cima enquanto o fermento trabalha!`}
                  {selectedExp === "blush" &&
                    `Guardei o melhor croissant da vitrine especialmente para quando você passasse aqui.`}
                  {selectedExp === "surprised" &&
                    `Uau! Esses ingredientes da sua fazenda têm um aroma incrível!`}
                </p>
                <div className="mt-2 text-right text-xs font-semibold text-[#6f3711]">
                  — {project.npcDisplayName}
                </div>
              </div>
              <div className="shrink-0 rounded border-2 border-[#a85e24] bg-[#eec890] p-1">
                <canvas
                  width={64}
                  height={64}
                  ref={(el) => {
                    if (el) {
                      renderPortraitFrameToCanvas(
                        el,
                        sourceImg,
                        project.appearance,
                        selectedExp
                      );
                    }
                  }}
                  className="pixelated h-20 w-20"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
