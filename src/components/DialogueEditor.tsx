import React, { useEffect, useRef, useState } from "react";
import { Sparkles, RefreshCw, MessageSquare } from "lucide-react";
import { DialogueMap, ExpressionToken, ModProject } from "../types/mod";
import { loadImage, renderPortraitFrameToCanvas } from "../utils/pixelConverter";
import { generateDialoguesWithAi } from "../utils/aiClient";

interface DialogueEditorProps {
  project: ModProject;
  onUpdateProject: (updater: (prev: ModProject) => ModProject) => void;
}

type DialogueGroup = "daily" | "seasonal" | "friendship" | "marriage";

const DIALOGUE_FIELDS: {
  key: keyof DialogueMap;
  label: string;
  group: DialogueGroup;
  hint: string;
}[] = [
  { key: "Introduction", label: "Primeiro Encontro", group: "daily", hint: "Fala inicial ao conhecer o jogador" },
  { key: "Mon", label: "Segunda-feira", group: "daily", hint: "Rotina de início de semana" },
  { key: "Tue", label: "Terça-feira", group: "daily", hint: "Fala comum de terça" },
  { key: "Wed", label: "Quarta-feira (Folga)", group: "daily", hint: "Dia de descanso ou limpeza" },
  { key: "Thu", label: "Quinta-feira", group: "daily", hint: "Fala comum de quinta" },
  { key: "Fri", label: "Sexta-feira", group: "daily", hint: "Véspera de fim de semana" },
  { key: "Sat", label: "Sábado", group: "daily", hint: "Dia movimentado na loja" },
  { key: "Sun", label: "Domingo", group: "daily", hint: "Dia calmo no 2º andar" },
  { key: "Rainy_Day_1", label: "Dia de Chuva", group: "seasonal", hint: "Quando estiver chovendo" },
  { key: "spring_1", label: "Primavera (Dia 1)", group: "seasonal", hint: "Chegada da primavera" },
  { key: "summer_1", label: "Verão (Dia 1)", group: "seasonal", hint: "Chegada do verão" },
  { key: "fall_1", label: "Outono (Dia 1)", group: "seasonal", hint: "Chegada do outono" },
  { key: "winter_1", label: "Inverno (Dia 1)", group: "seasonal", hint: "Chegada do inverno" },
  { key: "Mon4", label: "4+ Corações (Segunda)", group: "friendship", hint: "Fala mais próxima com 4 corações" },
  { key: "Sat8", label: "8+ Corações (Sábado)", group: "friendship", hint: "Fala especial com 8 corações" },
  { key: "AcceptGift_Positive", label: "Presente Amado / Gostado", group: "friendship", hint: "Reação ao ganhar item favorito" },
  { key: "AcceptGift_Negative", label: "Presente Não Gostado", group: "friendship", hint: "Reação educada ao recusar" },
  { key: "Marriage_Morning", label: "Pós-Casamento (Manhã)", group: "marriage", hint: "Se tornar a personagem casável" },
];

function detectExpressionFromLine(text: string): ExpressionToken {
  if (text.includes("$l")) return "blush";
  if (text.includes("$h")) return "happy";
  if (text.includes("$s")) return "sad";
  if (text.includes("$b")) return "special";
  if (text.includes("$u")) return "surprised";
  return "neutral";
}

function cleanDialogueForPreview(text: string): string {
  return text
    .replace(/\$[hslbuen]/g, "")
    .replace(/#\$b#/g, " ")
    .replace(/@/g, "Fazendeiro(a)");
}

export const DialogueEditor: React.FC<DialogueEditorProps> = ({ project, onUpdateProject }) => {
  const [group, setGroup] = useState<DialogueGroup>("daily");
  const [activeKey, setActiveKey] = useState<keyof DialogueMap>("Introduction");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    loadImage(project.sourceImageUrl)
      .then(setSourceImg)
      .catch(() => setSourceImg(null));
  }, [project.sourceImageUrl]);

  const activeText = project.dialogues[activeKey] || "";
  const detectedExp = detectExpressionFromLine(activeText);

  useEffect(() => {
    if (previewCanvasRef.current) {
      renderPortraitFrameToCanvas(
        previewCanvasRef.current,
        sourceImg,
        project.appearance,
        detectedExp
      );
    }
  }, [sourceImg, project.appearance, detectedExp]);

  const updateLine = (key: keyof DialogueMap, value: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      dialogues: { ...prev.dialogues, [key]: value },
    }));
  };

  const appendToken = (token: string) => {
    updateLine(activeKey, `${activeText}${token}`);
  };

  const handleGenerateAi = async () => {
    setGenerating(true);
    setError(null);
    try {
      const data = await generateDialoguesWithAi(project);
      onUpdateProject((prev) => ({
        ...prev,
        dialogues: {
          ...prev.dialogues,
          ...data,
        },
      }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Falha na geração com IA.");
    } finally {
      setGenerating(false);
    }
  };

  const visibleFields = DIALOGUE_FIELDS.filter((f) => f.group === group);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Sistema de Diálogos Personalizado
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Edite as falas semanais, sazonais, presentes e romance usando tokens oficiais de expressão (`$h`, `$l`, `$s`, `$b`, `$u`).
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerateAi}
          disabled={generating}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {generating ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {generating ? "Escrevendo falas..." : "Gerar Diálogos com IA"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Group Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {[
            { id: "daily" as const, label: "Rotina Semanal" },
            { id: "seasonal" as const, label: "Estações & Chuva" },
            { id: "friendship" as const, label: "Corações & Presentes" },
            { id: "marriage" as const, label: "Casamento" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setGroup(tab.id);
                const first = DIALOGUE_FIELDS.find((f) => f.group === tab.id);
                if (first) setActiveKey(first.key);
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                group === tab.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500">Inserir na fala selecionada:</span>
          {[
            { token: "$h", label: "Feliz" },
            { token: "$l", label: "Corado" },
            { token: "$b", label: "Cozinhando" },
            { token: "$s", label: "Triste" },
            { token: "$u", label: "Surpreso" },
            { token: "#$b#", label: "Nova Caixa" },
            { token: "@", label: "Nome Jogador" },
          ].map((t) => (
            <button
              key={t.token}
              type="button"
              onClick={() => appendToken(t.token)}
              className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {t.token} · {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Dialogue Fields */}
        <div className="space-y-3 xl:col-span-7">
          {visibleFields.map((field) => {
            const isSelected = activeKey === field.key;
            return (
              <div
                key={field.key}
                onClick={() => setActiveKey(field.key)}
                className={`rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? "border-amber-600 bg-white"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{field.label}</span>
                    <span className="font-mono text-xs text-slate-400">{field.key}</span>
                  </div>
                  <span className="text-xs text-slate-500">{field.hint}</span>
                </div>
                <textarea
                  rows={2}
                  value={project.dialogues[field.key]}
                  onFocus={() => setActiveKey(field.key)}
                  onChange={(e) => updateLine(field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-amber-600 focus:bg-white focus:outline-none"
                />
              </div>
            );
          })}
        </div>

        {/* Right: Live Stardew Valley Dialogue Box Simulator & Gift Tastes */}
        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-amber-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Prévia no Jogo ({activeKey})
              </h2>
            </div>

            <div className="flex items-center gap-3 rounded-lg border-4 border-[#8b4513] bg-[#f8dfb6] p-4 shadow-inner">
              <div className="flex flex-1 flex-col justify-between self-stretch">
                <p className="text-sm leading-relaxed text-[#4b2710]">
                  {cleanDialogueForPreview(activeText) || "Digite uma fala ao lado..."}
                </p>
                <div className="mt-3 text-right text-xs font-semibold text-[#6f3711]">
                  — {project.npcDisplayName}
                </div>
              </div>
              <div className="shrink-0 rounded border-2 border-[#a85e24] bg-[#eec890] p-1">
                <canvas ref={previewCanvasRef} className="pixelated h-24 w-24" />
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Expressão detectada pelo token:</span>
              <span className="font-mono font-medium text-slate-800">{detectedExp}</span>
            </div>
          </div>

          {/* Gift Tastes Configurator */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Presentes Favoritos (NPCGiftTastes)
            </h2>
            <label className="block text-xs font-medium text-slate-700">
              Presentes Amados (separados por vírgula)
              <input
                type="text"
                value={project.lovedGifts.join(", ")}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    lovedGifts: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Presentes Gostados (separados por vírgula)
              <input
                type="text"
                value={project.likedGifts.join(", ")}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    likedGifts: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
