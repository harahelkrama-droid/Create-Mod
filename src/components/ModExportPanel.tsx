import React, { useMemo, useState } from "react";
import { Check, Copy, Download, FileCode, FolderTree } from "lucide-react";
import { ModProject } from "../types/mod";
import {
  buildContentJson,
  buildI18nJson,
  buildManifestJson,
  buildTmxMapXml,
} from "../utils/modExporter";
import {
  buildMcModInfo,
  buildMinecraftEntityJava,
  buildMinecraftMainJava,
  buildMinecraftModelJava,
  buildMinecraftStructureJava,
} from "../utils/minecraftGenerator";

interface ModExportPanelProps {
  project: ModProject;
  onDownloadZip: () => void;
  exporting: boolean;
}

export const ModExportPanel: React.FC<ModExportPanelProps> = ({
  project,
  onDownloadZip,
  exporting,
}) => {
  const isMc = project.targetGame === "minecraft_1_12_2";
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const fileList = useMemo(() => {
    const npc = project.npcInternalName;
    if (isMc) {
      const pkgPath = project.minecraft.modPackage.replace(/\./g, "/");
      return [
        {
          path: `src/main/java/${pkgPath}/Model${npc}.java`,
          desc: "Modelo 3D ModelBiped + animações",
          content: buildMinecraftModelJava(project),
        },
        {
          path: `src/main/java/${pkgPath}/Entity${npc}.java`,
          desc: "NPC com trocas (IMerchant) e falas",
          content: buildMinecraftEntityJava(project),
        },
        {
          path: `src/main/java/${pkgPath}/Structure${npc}TwoStoryShop.java`,
          desc: "Casa 2 andares (Loja + Apartamento)",
          content: buildMinecraftStructureJava(project),
        },
        {
          path: `src/main/java/${pkgPath}/${npc}Mod.java`,
          desc: "Classe principal @Mod Forge 1.12.2",
          content: buildMinecraftMainJava(project),
        },
        {
          path: "src/main/resources/mcmod.info",
          desc: "Metadados do mod Forge",
          content: buildMcModInfo(project),
        },
      ];
    }

    return [
      {
        path: "content.json",
        desc: "NPC, Loja, Rotina e Eventos",
        content: buildContentJson(project),
      },
      {
        path: "manifest.json",
        desc: "Identidade SMAPI",
        content: buildManifestJson(project),
      },
      {
        path: "i18n/pt.json",
        desc: "Textos localizados",
        content: buildI18nJson(project),
      },
      {
        path: `assets/Maps/${npc}_GroundShop.tmx`,
        desc: "Mapa 1º Andar (Loja)",
        content: buildTmxMapXml("ground", project),
      },
      {
        path: `assets/Maps/${npc}_UpperApartment.tmx`,
        desc: "Mapa 2º Andar (Casa)",
        content: buildTmxMapXml("upper", project),
      },
    ];
  }, [project, isMc]);

  const activeFile = fileList[selectedIdx] || fileList[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isMc
              ? "Pacote Completo do Mod — Minecraft Java 1.12.2 (Forge)"
              : "Pacote Completo do Mod — Stardew Valley (Content Patcher 2.0)"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isMc
              ? "Inspecione as classes Java geradas (ModelBiped, Entity, Loja 2 Andares) e baixe o projeto .zip com a skin 64×64."
              : "Inspecione os arquivos JSON e mapas .tmx gerados ou baixe o pacote .zip pronto para colocar na pasta Mods/ do Stardew Valley."}
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={exporting}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          {exporting
            ? "Empacotando..."
            : isMc
            ? "Baixar Mod Forge 1.12.2 (.zip)"
            : "Baixar Mod Stardew (.zip)"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-amber-700">01. Requisitos</div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            {isMc ? "Minecraft 1.12.2 + Forge 14.23.5" : "SMAPI 4.0+ e Content Patcher"}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {isMc
              ? "Compatível com o MDK do Forge 1.12.2 (Java 8) para compilar seu arquivo .jar."
              : "Certifique-se de ter o SMAPI e o Content Patcher instalados na pasta Mods do jogo."}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-amber-700">02. Instalação / Build</div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            {isMc ? "Extraia e rode ./gradlew build" : "Extraia em Stardew Valley/Mods"}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {isMc
              ? "Copie a pasta src/ para seu workspace Forge 1.12.2 e gere o mod compilado."
              : "Descompacte a pasta inteira dentro de Mods/ mantendo os PNGs e mapas .tmx."}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-amber-700">03. No Jogo</div>
          <div className="mt-1 text-sm font-medium text-slate-900">
            Loja no Térreo + Casa no 2º Andar
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {isMc
              ? "A estrutura gera naturalmente no mundo com a NPC no térreo e quarto no 2º andar."
              : `Use debug warp Custom_${project.npcInternalName}_GroundShop no console do SMAPI.`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 xl:col-span-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FolderTree className="h-4 w-4 text-amber-600" />
            Estrutura do Pacote
          </div>

          {fileList.map((f, idx) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors ${
                selectedIdx === idx
                  ? "border-amber-600 bg-amber-50 text-amber-950"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="min-w-0">
                <div className="truncate font-mono text-xs font-medium">{f.path}</div>
                <div className="text-[11px] text-slate-500">{f.desc}</div>
              </div>
              <FileCode className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          ))}

          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            Arquivos de textura incluídos no `.zip`:
            <div className="mt-1 font-mono text-[11px] text-slate-800">
              {isMc
                ? `• assets/${project.minecraft.entityRegistryName}/textures/entity/${project.minecraft.entityRegistryName}.png (64×64)`
                : `• assets/Characters/${project.npcInternalName}.png (64×224)\n• assets/Portraits/${project.npcInternalName}.png (128×192)`}
            </div>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-900 xl:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
            <span className="font-mono text-xs text-slate-300">{activeFile.path}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <pre className="max-h-[460px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
            {activeFile.content}
          </pre>
        </div>
      </div>
    </div>
  );
};
