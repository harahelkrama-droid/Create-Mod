import {
  AiEngineConfig,
  CharacterOriginMode,
  DialogueMap,
  GameTarget,
  HairStyle,
  HeartEvent,
  MinecraftConfig,
  ModProject,
  SuggestedAnimation,
} from "../types/mod";

export interface MultiRefImagePayload {
  base64: string;
  mimeType: string;
  label?: string;
}

export interface MultiRefAnalysisResult {
  hairColorHex?: string;
  hairShadowHex?: string;
  skinColorHex?: string;
  skinShadowHex?: string;
  eyeColorHex?: string;
  outfitPrimaryHex?: string;
  outfitSecondaryHex?: string;
  apronColorHex?: string;
  accessoryHex?: string;
  hairStyle?: HairStyle;
  hasApron?: boolean;
  hasChefHat?: boolean;
  hasRibbon?: boolean;
  modelType?: MinecraftConfig["modelType"];
  heldItemType?: MinecraftConfig["heldItemType"];
  suggestedRole?: string;
  suggestedShopName?: string;
  personalityTraits?: string;
  bioSummary?: string;
  suggestedAnimations?: SuggestedAnimation[];
}

function cleanBase64(dataUrl: string): string {
  return dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
}

function normalizeOllamaBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export async function listOllamaModels(ollamaUrl: string): Promise<string[]> {
  const base = normalizeOllamaBaseUrl(ollamaUrl);
  const res = await fetch(`${base}/api/tags`);
  if (!res.ok) {
    throw new Error(`Ollama respondeu com status ${res.status}`);
  }
  const data = (await res.json()) as { models?: { name: string }[] };
  return (data.models ?? []).map((m) => m.name);
}

async function callOllamaJson<T>(
  aiConfig: AiEngineConfig,
  prompt: string,
  imagesBase64: string[] = []
): Promise<T> {
  const base = normalizeOllamaBaseUrl(aiConfig.ollamaUrl);
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: aiConfig.ollamaModel || "llama3.2-vision",
      stream: false,
      format: "json",
      messages: [
        {
          role: "user",
          content: prompt,
          ...(imagesBase64.length > 0 ? { images: imagesBase64 } : {}),
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Erro ao conectar ao Ollama (${res.status}): ${errText || "Verifique se OLLAMA_ORIGINS=* está ativo."}`
    );
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const raw = (data.message?.content ?? "{}").trim();
  return JSON.parse(raw) as T;
}

export async function analyzeMultiReferenceWithAi(params: {
  aiConfig: AiEngineConfig;
  images: MultiRefImagePayload[];
  targetGame: GameTarget;
  characterOrigin: CharacterOriginMode;
  currentName: string;
  currentRole: string;
}): Promise<MultiRefAnalysisResult> {
  const { aiConfig, images, targetGame, characterOrigin, currentName, currentRole } = params;

  if (aiConfig.provider === "ollama") {
    const gameDesc =
      targetGame === "minecraft_1_12_2"
        ? "Minecraft Java Edition 1.12.2 (Forge ModelBiped + skin 64x64 + animações setRotationAngles)"
        : "Stardew Valley (sprite 16x32 + retrato 64x64 + animationDescriptions)";

    const prompt = `Analise estas ${images.length} imagens de referência de uma personagem (${
      characterOrigin === "existing" ? "personagem existente" : "personagem original"
    }) chamada "${currentName}" (${currentRole}) para criar um mod de ${gameDesc}.
Retorne APENAS um JSON válido com estas chaves:
{
  "hairColorHex": "#RRGGBB",
  "hairShadowHex": "#RRGGBB",
  "skinColorHex": "#RRGGBB",
  "skinShadowHex": "#RRGGBB",
  "eyeColorHex": "#RRGGBB",
  "outfitPrimaryHex": "#RRGGBB",
  "outfitSecondaryHex": "#RRGGBB",
  "apronColorHex": "#RRGGBB",
  "accessoryHex": "#RRGGBB",
  "hairStyle": "bun" | "long" | "short" | "ponytail" | "curly",
  "hasApron": boolean,
  "hasChefHat": boolean,
  "hasRibbon": boolean,
  "modelType": "biped_custom" | "slim_alex",
  "heldItemType": "whisk" | "bread" | "book" | "none",
  "suggestedRole": "string em português",
  "suggestedShopName": "string em português",
  "personalityTraits": "3 adjetivos em português",
  "bioSummary": "resumo curto em português",
  "suggestedAnimations": [
    {
      "name": "nome curto",
      "description": "descrição da animação no jogo",
      "previewStyle": "cook" | "serve" | "read" | "wave" | "craft" | "idle",
      "stardewFrames": "16 17 18 19",
      "mcJavaSnippet": "this.bipedRightArm.rotateAngleX = -0.9F + MathHelper.sin(ageInTicks * 0.25F) * 0.2F;"
    }
  ]
}`;

    const raw = await callOllamaJson<Record<string, unknown>>(
      aiConfig,
      prompt,
      images.map((i) => cleanBase64(i.base64))
    );
    return normalizeAnalysisResponse(raw);
  }

  // Internal AI (server-side gemini-4-hydrogen)
  const res = await fetch("/api/analyze-multi-reference", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      images,
      targetGame,
      characterOrigin,
      currentName,
      currentRole,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Erro ao analisar imagens com IA Interna.");
  }
  return normalizeAnalysisResponse(data);
}

function normalizeAnalysisResponse(data: Record<string, unknown>): MultiRefAnalysisResult {
  const validStyles: HairStyle[] = ["bun", "long", "short", "ponytail", "curly"];
  const hairStyle = validStyles.includes(data.hairStyle as HairStyle)
    ? (data.hairStyle as HairStyle)
    : "bun";

  const animsRaw = Array.isArray(data.suggestedAnimations) ? data.suggestedAnimations : [];
  const validPreview: SuggestedAnimation["previewStyle"][] = [
    "cook",
    "serve",
    "read",
    "wave",
    "craft",
    "idle",
  ];

  const suggestedAnimations: SuggestedAnimation[] = animsRaw.map(
    (a: Record<string, unknown>, idx: number) => ({
      id: `anim-ai-${Date.now()}-${idx}`,
      name: String(a.name || `Animação ${idx + 1}`),
      description: String(a.description || ""),
      previewStyle: validPreview.includes(a.previewStyle as SuggestedAnimation["previewStyle"])
        ? (a.previewStyle as SuggestedAnimation["previewStyle"])
        : "cook",
      stardewFrames: String(a.stardewFrames || "16 17 18 19"),
      mcJavaSnippet: String(
        a.mcJavaSnippet ||
          "this.bipedRightArm.rotateAngleX = -0.8F + MathHelper.sin(ageInTicks * 0.2F) * 0.2F;"
      ),
      enabled: true,
    })
  );

  return {
    hairColorHex: typeof data.hairColorHex === "string" ? data.hairColorHex : undefined,
    hairShadowHex: typeof data.hairShadowHex === "string" ? data.hairShadowHex : undefined,
    skinColorHex: typeof data.skinColorHex === "string" ? data.skinColorHex : undefined,
    skinShadowHex: typeof data.skinShadowHex === "string" ? data.skinShadowHex : undefined,
    eyeColorHex: typeof data.eyeColorHex === "string" ? data.eyeColorHex : undefined,
    outfitPrimaryHex: typeof data.outfitPrimaryHex === "string" ? data.outfitPrimaryHex : undefined,
    outfitSecondaryHex:
      typeof data.outfitSecondaryHex === "string" ? data.outfitSecondaryHex : undefined,
    apronColorHex: typeof data.apronColorHex === "string" ? data.apronColorHex : undefined,
    accessoryHex: typeof data.accessoryHex === "string" ? data.accessoryHex : undefined,
    hairStyle,
    hasApron: typeof data.hasApron === "boolean" ? data.hasApron : undefined,
    hasChefHat: typeof data.hasChefHat === "boolean" ? data.hasChefHat : undefined,
    hasRibbon: typeof data.hasRibbon === "boolean" ? data.hasRibbon : undefined,
    modelType: data.modelType === "biped_custom" ? "biped_custom" : "slim_alex",
    heldItemType:
      data.heldItemType === "bread" || data.heldItemType === "book" || data.heldItemType === "none"
        ? data.heldItemType
        : "whisk",
    suggestedRole: typeof data.suggestedRole === "string" ? data.suggestedRole : undefined,
    suggestedShopName:
      typeof data.suggestedShopName === "string" ? data.suggestedShopName : undefined,
    personalityTraits:
      typeof data.personalityTraits === "string" ? data.personalityTraits : undefined,
    bioSummary: typeof data.bioSummary === "string" ? data.bioSummary : undefined,
    suggestedAnimations: suggestedAnimations.length > 0 ? suggestedAnimations : undefined,
  };
}

export async function generateDialoguesWithAi(project: ModProject): Promise<Partial<DialogueMap>> {
  if (project.aiConfig.provider === "ollama") {
    const prompt = `Crie um JSON com diálogos em Português do Brasil para a NPC "${project.npcDisplayName}" (${project.role}, dona de "${project.building.shopName}", personalidade: ${project.personalityTraits}) para ${
      project.targetGame === "minecraft_1_12_2" ? "Minecraft 1.12.2" : "Stardew Valley"
    }. Chaves obrigatórias: Introduction, Mon, Tue, Wed, Thu, Fri, Sat, Sun, Rainy_Day_1, spring_1, summer_1, fall_1, winter_1, Mon4, Sat8, AcceptGift_Positive, AcceptGift_Negative, Marriage_Morning.`;
    return callOllamaJson<Partial<DialogueMap>>(project.aiConfig, prompt);
  }

  const res = await fetch("/api/generate-dialogues", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      npcName: project.npcDisplayName,
      role: project.role,
      shopName: project.building.shopName,
      personality: project.personalityTraits,
      bio: project.bio,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao gerar diálogos.");
  return data;
}

export async function generateHeartEventsWithAi(project: ModProject): Promise<HeartEvent[]> {
  if (project.aiConfig.provider === "ollama") {
    const prompt = `Crie um JSON com uma chave "events" contendo um array de 5 eventos de coração (2, 4, 6, 8 e 10 corações) em Português do Brasil para "${project.npcDisplayName}" (${project.role}, loja "${project.building.shopName}"). Cada evento tem: hearts, title, location ("ground_shop" | "upper_apartment" | "town"), timeWindow, weather ("any" | "sunny" | "rainy"), summary, rewardRecipe, steps (array com type "speak"|"emote"|"choice", speaker, expression "happy"|"blush"|"sad"|"special"|"surprised"|"neutral", text, choiceA, choiceAReply, choiceAFriendship, choiceB, choiceBReply, choiceBFriendship).`;
    const res = await callOllamaJson<{ events?: HeartEvent[] }>(project.aiConfig, prompt);
    return res.events ?? [];
  }

  const res = await fetch("/api/generate-heart-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      npcName: project.npcDisplayName,
      role: project.role,
      shopName: project.building.shopName,
      personality: project.personalityTraits,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao gerar eventos.");
  return data;
}
