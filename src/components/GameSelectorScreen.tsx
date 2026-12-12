import React from "react";
import { ArrowRight, Cpu, Layers, Sparkles, Users } from "lucide-react";
import { AiProviderMode, CharacterOriginMode, GameTarget, ModProject } from "../types/mod";

interface GameSelectorScreenProps {
  project: ModProject;
  onSelectGame: (game: GameTarget) => void;
  onUpdateOrigin: (origin: CharacterOriginMode) => void;
  onUpdateAiProvider: (provider: AiProviderMode) => void;
  onUpdateOllamaUrl: (url: string) => void;
  onUpdateOllamaModel: (model: string) => void;
}

export const GameSelectorScreen: React.FC<GameSelectorScreenProps> = ({
  project,
  onSelectGame,
  onUpdateOrigin,
  onUpdateAiProvider,
  onUpdateOllamaUrl,
  onUpdateOllamaModel,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            ValeMod Studio
          </span>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#escolher-jogo" className="text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Escolher Jogo
            </a>
            <a href="#configuracao-ia" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Motor de IA
            </a>
            <a href="#referencias" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Referências
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onSelectGame(project.targetGame)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Continuar Projeto
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Editorial Hero Header */}
        <section id="escolher-jogo" className="mx-auto max-w-3xl text-center">
          <div className="text-xs font-medium text-amber-700">
            Estúdio de Criação de Mods com IA · Multi-Plataforma
          </div>
          <h1
            className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl"
            style={{ textWrap: "balance" }}
          >
            Escolha o jogo para criar o seu mod
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Envie imagens de referência da sua personagem e gere automaticamente modelos, animações no jogo, casa de dois andares com loja no térreo e diálogos personalizados.
          </p>
        </section>

        {/* Two Equal-Height Game Selection Cards */}
        <section className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
          {/* Card 1: Stardew Valley */}
          <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-amber-500">
            <div className="aspect-video w-full overflow-hidden bg-slate-100">
              <img
                src="/src/assets/images/stardew_mod_cover_1797081420268.jpg"
                alt="Stardew Valley — Padaria de dois andares em pixel art"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>SMAPI 4.0+</span>
                  <span aria-hidden="true">·</span>
                  <span>Content Patcher 2.0</span>
                  <span aria-hidden="true">·</span>
                  <span>Pixel Art 2D</span>
                </div>

                <h2 className="mt-2 font-display text-2xl font-semibold text-slate-900">
                  Stardew Valley
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Converte imagens da personagem em folha de sprites animados 16×32 e retratos 64×64 com 6 expressões, mapas .tmx de dois andares, rotina, diálogos e eventos de coração.
                </p>

                <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Sprites e Retratos</dt>
                    <dd className="font-mono font-medium text-slate-900">16×32 px · 64×64 px</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Casa 2 Andares</dt>
                    <dd className="font-medium text-slate-900">Loja no térreo + Apartamento acima</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Pacote Exportado</dt>
                    <dd className="font-mono font-medium text-slate-900">.zip pronto para Mods/</dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={() => onSelectGame("stardew")}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-700"
              >
                Criar Mod para Stardew Valley
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </article>

          {/* Card 2: Minecraft Java 1.12.2 */}
          <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-emerald-600">
            <div className="aspect-video w-full overflow-hidden bg-slate-100">
              <img
                src="/src/assets/images/minecraft_mod_cover_1797081420841.jpg"
                alt="Minecraft Java 1.12.2 — Padaria de dois andares em blocos"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Forge 14.23.5</span>
                  <span aria-hidden="true">·</span>
                  <span>Java Edition 1.12.2</span>
                  <span aria-hidden="true">·</span>
                  <span>Modelo 3D</span>
                </div>

                <h2 className="mt-2 font-display text-2xl font-semibold text-slate-900">
                  Minecraft Java 1.12.2
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Gera modelo 3D articulado (ModelBiped), textura skin 64×64, animações Java em setRotationAngles, entidade comerciante (IMerchant) e estrutura de loja de 2 andares.
                </p>

                <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Modelo e Textura</dt>
                    <dd className="font-mono font-medium text-slate-900">ModelBiped · Skin 64×64</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Casa 2 Andares</dt>
                    <dd className="font-medium text-slate-900">Structure Java + Trocas térreo</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Pacote Exportado</dt>
                    <dd className="font-mono font-medium text-slate-900">.zip Forge MDK Java 8</dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={() => onSelectGame("minecraft_1_12_2")}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
              >
                Criar Mod para Minecraft 1.12.2
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </article>
        </section>

        {/* Clean Pre-Configuration Bar: Character Origin & AI Engine */}
        <section
          id="configuracao-ia"
          className="mt-10 grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2"
        >
          <div id="referencias" className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="h-4 w-4 text-amber-600" />
              Tipo de Personagem
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Se for uma personagem já existente, o estúdio solicitará pelo menos 3 imagens de referência para maior fidelidade na modelagem e nas animações.
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onUpdateOrigin("original")}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  project.characterOrigin === "original"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Personagem Original (1+ ref)
              </button>
              <button
                type="button"
                onClick={() => onUpdateOrigin("existing")}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  project.characterOrigin === "existing"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Personagem Existente (3+ refs)
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Cpu className="h-4 w-4 text-amber-600" />
              Motor de IA do Estúdio
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Use a IA Interna integrada ou conecte ao seu servidor local do Ollama (ex: llama3.2-vision, llava, qwen2.5-coder).
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onUpdateAiProvider("internal")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  project.aiConfig.provider === "internal"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                IA Interna
              </button>
              <button
                type="button"
                onClick={() => onUpdateAiProvider("ollama")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  project.aiConfig.provider === "ollama"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-slate-700" />
                Ollama Local
              </button>
            </div>

            {project.aiConfig.provider === "ollama" && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  type="text"
                  value={project.aiConfig.ollamaUrl}
                  onChange={(e) => onUpdateOllamaUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={project.aiConfig.ollamaModel}
                  onChange={(e) => onUpdateOllamaModel(e.target.value)}
                  placeholder="llama3.2-vision"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
