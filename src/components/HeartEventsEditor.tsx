import React, { useEffect, useRef, useState } from "react";
import { Heart, Play, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { ExpressionToken, HeartEvent, HeartEventStep, ModProject } from "../types/mod";
import { loadImage, renderPortraitFrameToCanvas } from "../utils/pixelConverter";
import { generateHeartEventsWithAi } from "../utils/aiClient";

interface HeartEventsEditorProps {
  project: ModProject;
  onUpdateProject: (updater: (prev: ModProject) => ModProject) => void;
}

export const HeartEventsEditor: React.FC<HeartEventsEditorProps> = ({
  project,
  onUpdateProject,
}) => {
  const [selectedEventId, setSelectedEventId] = useState<string>(
    project.heartEvents[0]?.id || "ev-2"
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cutscene Simulator State
  const [playingStepIdx, setPlayingStepIdx] = useState<number>(0);
  const [choiceFeedback, setChoiceFeedback] = useState<string | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    loadImage(project.sourceImageUrl)
      .then(setSourceImg)
      .catch(() => setSourceImg(null));
  }, [project.sourceImageUrl]);

  const activeEvent =
    project.heartEvents.find((e) => e.id === selectedEventId) || project.heartEvents[0];

  const currentStep = activeEvent?.steps[playingStepIdx] || activeEvent?.steps[0];

  useEffect(() => {
    if (portraitRef.current && currentStep) {
      renderPortraitFrameToCanvas(
        portraitRef.current,
        sourceImg,
        project.appearance,
        currentStep.expression
      );
    }
  }, [sourceImg, project.appearance, currentStep]);

  const updateEvent = (patch: Partial<HeartEvent>) => {
    if (!activeEvent) return;
    onUpdateProject((prev) => ({
      ...prev,
      heartEvents: prev.heartEvents.map((ev) =>
        ev.id === activeEvent.id ? { ...ev, ...patch } : ev
      ),
    }));
  };

  const updateStep = (stepId: string, patch: Partial<HeartEventStep>) => {
    if (!activeEvent) return;
    updateEvent({
      steps: activeEvent.steps.map((st) => (st.id === stepId ? { ...st, ...patch } : st)),
    });
  };

  const addStep = () => {
    if (!activeEvent) return;
    const newStep: HeartEventStep = {
      id: `step-${Date.now()}`,
      type: "speak",
      speaker: project.npcDisplayName,
      expression: "happy",
      text: "Que bom que você veio até aqui hoje, @!",
    };
    updateEvent({ steps: [...activeEvent.steps, newStep] });
  };

  const removeStep = (stepId: string) => {
    if (!activeEvent || activeEvent.steps.length <= 1) return;
    updateEvent({ steps: activeEvent.steps.filter((s) => s.id !== stepId) });
    setPlayingStepIdx(0);
  };

  const handleGenerateAi = async () => {
    setGenerating(true);
    setError(null);
    try {
      const data = await generateHeartEventsWithAi(project);

      if (Array.isArray(data) && data.length > 0) {
        const mapped: HeartEvent[] = data.map((ev, idx: number) => ({
          id: `ev-ai-${Date.now()}-${idx}`,
          hearts: Number(ev.hearts) || (idx + 1) * 2,
          title: String(ev.title || `Evento de ${(idx + 1) * 2} Corações`),
          location:
            ev.location === "upper_apartment"
              ? "upper_apartment"
              : ev.location === "town"
              ? "town"
              : "ground_shop",
          timeWindow: String(ev.timeWindow || "10:00 - 18:00"),
          weather:
            ev.weather === "rainy" ? "rainy" : ev.weather === "sunny" ? "sunny" : "any",
          summary: String(ev.summary || ""),
          rewardRecipe: ev.rewardRecipe ? String(ev.rewardRecipe) : undefined,
          steps: Array.isArray(ev.steps)
            ? ev.steps.map((s, sIdx: number) => ({
                id: `st-${idx}-${sIdx}`,
                type:
                  s.type === "choice" ? "choice" : s.type === "emote" ? "emote" : "speak",
                speaker: String(s.speaker || project.npcDisplayName),
                expression: (["neutral", "happy", "sad", "special", "blush", "surprised"].includes(
                  String(s.expression)
                )
                  ? String(s.expression)
                  : "happy") as ExpressionToken,
                text: String(s.text || "..."),
                emote: s.emote ? (String(s.emote) as HeartEventStep["emote"]) : undefined,
                choiceA: s.choiceA ? String(s.choiceA) : undefined,
                choiceAReply: s.choiceAReply ? String(s.choiceAReply) : undefined,
                choiceAFriendship: Number(s.choiceAFriendship) || 50,
                choiceB: s.choiceB ? String(s.choiceB) : undefined,
                choiceBReply: s.choiceBReply ? String(s.choiceBReply) : undefined,
                choiceBFriendship: Number(s.choiceBFriendship) || -10,
              }))
            : [],
        }));

        onUpdateProject((prev) => ({ ...prev, heartEvents: mapped }));
        setSelectedEventId(mapped[0].id);
        setPlayingStepIdx(0);
        setChoiceFeedback(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Falha na geração com IA.");
    } finally {
      setGenerating(false);
    }
  };

  if (!activeEvent) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Eventos de Coração Únicos (2 a 10 Corações)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Crie cenas interativas exclusivas que acontecem na loja do térreo, no apartamento do 2º andar ou na Vila Pelicanos.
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
          {generating ? "Criando eventos..." : "Gerar 5 Eventos com IA"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Heart Level Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {project.heartEvents.map((ev) => {
          const active = ev.id === activeEvent.id;
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                setSelectedEventId(ev.id);
                setPlayingStepIdx(0);
                setChoiceFeedback(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? "border-rose-500 bg-rose-50 text-rose-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Heart
                className={`h-4 w-4 ${active ? "fill-rose-500 text-rose-500" : "text-slate-400"}`}
              />
              <span className="tabular-nums">{ev.hearts} Corações</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Event Conditions & Script Steps */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
              Título do Evento
              <input
                type="text"
                value={activeEvent.title}
                onChange={(e) => updateEvent({ title: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Local da Cena
              <select
                value={activeEvent.location}
                onChange={(e) =>
                  updateEvent({
                    location: e.target.value as HeartEvent["location"],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
              >
                <option value="ground_shop">1º Andar: Loja & Cozinha</option>
                <option value="upper_apartment">2º Andar: Apartamento Privado</option>
                <option value="town">Vila Pelicanos (Praça)</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Clima Exigido
              <select
                value={activeEvent.weather}
                onChange={(e) =>
                  updateEvent({
                    weather: e.target.value as HeartEvent["weather"],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
              >
                <option value="any">Qualquer Clima</option>
                <option value="sunny">Dia Ensolarado</option>
                <option value="rainy">Dia Chuvoso</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Janela de Horário
              <input
                type="text"
                value={activeEvent.timeWindow}
                onChange={(e) => updateEvent({ timeWindow: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-800"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Receita Recompensa (opcional)
              <input
                type="text"
                placeholder="Ex: Croissant Dourado"
                value={activeEvent.rewardRecipe || ""}
                onChange={(e) => updateEvent({ rewardRecipe: e.target.value || undefined })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
              />
            </label>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Roteiro da Cena ({activeEvent.steps.length} passos)
              </h3>
              <button
                type="button"
                onClick={addStep}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Fala
              </button>
            </div>

            <div className="space-y-3">
              {activeEvent.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className={`rounded-lg border p-3.5 ${
                    playingStepIdx === idx
                      ? "border-amber-600 bg-amber-50/40"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        Passo {idx + 1}
                      </span>
                      <select
                        value={step.type}
                        onChange={(e) =>
                          updateStep(step.id, {
                            type: e.target.value as HeartEventStep["type"],
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="speak">Diálogo</option>
                        <option value="emote">Emote + Diálogo</option>
                        <option value="choice">Escolha do Jogador</option>
                      </select>
                      <select
                        value={step.expression}
                        onChange={(e) =>
                          updateStep(step.id, {
                            expression: e.target.value as ExpressionToken,
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="neutral">Neutro</option>
                        <option value="happy">Feliz</option>
                        <option value="blush">Corado</option>
                        <option value="special">Cozinhando</option>
                        <option value="sad">Triste</option>
                        <option value="surprised">Surpreso</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPlayingStepIdx(idx);
                          setChoiceFeedback(null);
                        }}
                        className="text-xs font-medium text-amber-700 hover:underline"
                      >
                        Visualizar
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(step.id)}
                        className="text-slate-400 hover:text-red-600"
                        aria-label="Remover passo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={step.text}
                    onChange={(e) => updateStep(step.id, { text: e.target.value })}
                    className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800"
                  />

                  {step.type === "choice" && (
                    <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-200 pt-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <input
                          type="text"
                          placeholder="Opção A (+50)"
                          value={step.choiceA || ""}
                          onChange={(e) => updateStep(step.id, { choiceA: e.target.value })}
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Resposta da Opção A"
                          value={step.choiceAReply || ""}
                          onChange={(e) => updateStep(step.id, { choiceAReply: e.target.value })}
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <input
                          type="text"
                          placeholder="Opção B (-10)"
                          value={step.choiceB || ""}
                          onChange={(e) => updateStep(step.id, { choiceB: e.target.value })}
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Resposta da Opção B"
                          value={step.choiceBReply || ""}
                          onChange={(e) => updateStep(step.id, { choiceBReply: e.target.value })}
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Interactive Cutscene Player */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Simulador de Cutscene ({activeEvent.hearts} ♥)
            </h2>
            <button
              type="button"
              onClick={() => {
                setPlayingStepIdx(0);
                setChoiceFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              Reiniciar Cena
            </button>
          </div>

          {/* Scene Stage */}
          <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-xl border border-slate-300 bg-gradient-to-b from-[#3f2c20] to-[#5e402b] p-4">
            <div className="flex items-center justify-between text-xs text-amber-100/90">
              <span>
                {activeEvent.location === "ground_shop"
                  ? `1º Andar · ${project.building.shopName}`
                  : activeEvent.location === "upper_apartment"
                  ? `2º Andar · Apartamento de ${project.npcDisplayName}`
                  : "Vila Pelicanos"}
              </span>
              <span className="font-mono tabular-nums">
                {activeEvent.timeWindow} · {activeEvent.weather === "rainy" ? "Chuva" : "Normal"}
              </span>
            </div>

            {currentStep?.emote && (
              <div className="my-2 text-center text-xs font-semibold text-amber-200">
                [ Emote na cena: {currentStep.emote.toUpperCase()} ]
              </div>
            )}

            {/* Choice Buttons if active step is choice */}
            {currentStep?.type === "choice" && !choiceFeedback && (
              <div className="my-3 space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setChoiceFeedback(
                      `${currentStep.choiceAReply || "Obrigada!"} (+${
                        currentStep.choiceAFriendship ?? 50
                      } amizade)`
                    )
                  }
                  className="w-full rounded-lg border-2 border-[#a85e24] bg-[#f8dfb6] px-3 py-2 text-left text-xs font-medium text-[#4b2710] hover:bg-[#fcebd0]"
                >
                  1. {currentStep.choiceA || "Apoiar"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setChoiceFeedback(
                      `${currentStep.choiceBReply || "Entendo..."} (${
                        currentStep.choiceBFriendship ?? -10
                      } amizade)`
                    )
                  }
                  className="w-full rounded-lg border-2 border-[#a85e24] bg-[#f8dfb6] px-3 py-2 text-left text-xs font-medium text-[#4b2710] hover:bg-[#fcebd0]"
                >
                  2. {currentStep.choiceB || "Recusar"}
                </button>
              </div>
            )}

            {/* Authentic Dialogue Box */}
            <div className="flex items-center gap-3 rounded-lg border-4 border-[#8b4513] bg-[#f8dfb6] p-3">
              <div className="flex flex-1 flex-col justify-between self-stretch">
                <p className="text-sm leading-relaxed text-[#4b2710]">
                  {(choiceFeedback || currentStep?.text || "")
                    .replace(/\$[hslbuen]/g, "")
                    .replace(/@/g, "Fazendeiro(a)")}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-[#6f3711]">
                  <span className="font-semibold">{currentStep?.speaker}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setChoiceFeedback(null);
                      setPlayingStepIdx((prev) =>
                        prev + 1 < activeEvent.steps.length ? prev + 1 : 0
                      );
                    }}
                    className="rounded bg-[#8b4513] px-2.5 py-1 font-medium text-white hover:bg-[#6f3711]"
                  >
                    {playingStepIdx + 1 < activeEvent.steps.length ? "Próximo ›" : "Fim (Repetir)"}
                  </button>
                </div>
              </div>
              <div className="shrink-0 rounded border-2 border-[#a85e24] bg-[#eec890] p-1">
                <canvas ref={portraitRef} className="pixelated h-20 w-20" />
              </div>
            </div>
          </div>

          {activeEvent.rewardRecipe && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              Recompensa desbloqueada ao concluir o evento: <strong>{activeEvent.rewardRecipe}</strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
