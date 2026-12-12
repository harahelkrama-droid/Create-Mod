import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Endpoint 1: Analyze uploaded character image to extract pixel-art palette, traits & persona
  app.post("/api/analyze-character", async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Chave da API Gemini não configurada no ambiente do servidor.",
        });
      }

      const { imageBase64, mimeType, currentName, currentRole } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        currentName?: string;
        currentRole?: string;
      };

      if (!imageBase64 || !mimeType) {
        return res.status(400).json({ error: "Imagem não enviada." });
      }

      const cleanBase64 = imageBase64.includes(",")
        ? imageBase64.split(",")[1]
        : imageBase64;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: `Analise esta imagem de personagem para convertê-la em um mod NPC de Stardew Valley (nome atual: "${currentName || "Clara"}", profissão atual: "${currentRole || "Cozinheira & Confeiteira"}").
Extraia exatamente as cores dominantes em formato hexadecimal (#RRGGBB) adequadas para pixel art 16x32 e retrato 64x64:
- hairColorHex e hairShadowHex (tom mais escuro do cabelo)
- skinColorHex e skinShadowHex (tom de pele e sombra)
- eyeColorHex (cor dos olhos)
- outfitPrimaryHex e outfitSecondaryHex (cores principais da roupa)
- apronColorHex (cor do avental ou camada externa)
- accessoryHex (laço, chapéu, faixa ou detalhe)
- hairStyle: escolha entre "bun", "long", "short", "ponytail", "curly"
- hasApron: booleano se usa avental ou roupa de trabalho
- hasChefHat: booleano se usa chapéu de chef/boina
- hasRibbon: booleano se usa laço/tiara/faixa
- suggestedRole: profissão curta em português (ex: "Chef Confeiteira", "Padeira Artesanal", "Botânica")
- suggestedShopName: nome acolhedor para a loja no térreo (ex: "Fornada da Clara")
- personalityTraits: 3 adjetivos em português separados por vírgula
- bioSummary: resumo curto (1-2 frases) em português descrevendo a personagem para o mod.`,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hairColorHex: { type: Type.STRING },
              hairShadowHex: { type: Type.STRING },
              skinColorHex: { type: Type.STRING },
              skinShadowHex: { type: Type.STRING },
              eyeColorHex: { type: Type.STRING },
              outfitPrimaryHex: { type: Type.STRING },
              outfitSecondaryHex: { type: Type.STRING },
              apronColorHex: { type: Type.STRING },
              accessoryHex: { type: Type.STRING },
              hairStyle: { type: Type.STRING },
              hasApron: { type: Type.BOOLEAN },
              hasChefHat: { type: Type.BOOLEAN },
              hasRibbon: { type: Type.BOOLEAN },
              suggestedRole: { type: Type.STRING },
              suggestedShopName: { type: Type.STRING },
              personalityTraits: { type: Type.STRING },
              bioSummary: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao analisar imagem.";
      res.status(500).json({ error: message });
    }
  });

  // Endpoint 1B: Multi-reference analysis (3+ images for existing characters, or 1+ for original)
  app.post("/api/analyze-multi-reference", async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Chave da API Gemini não configurada no ambiente do servidor.",
        });
      }

      const { images, targetGame, characterOrigin, currentName, currentRole } = req.body as {
        images?: { base64: string; mimeType: string; label?: string }[];
        targetGame?: "stardew" | "minecraft_1_12_2";
        characterOrigin?: "original" | "existing";
        currentName?: string;
        currentRole?: string;
      };

      if (!images || images.length === 0) {
        return res.status(400).json({ error: "Envie pelo menos uma imagem de referência." });
      }

      const imageParts = images.map((img) => ({
        inlineData: {
          mimeType: img.mimeType || "image/jpeg",
          data: img.base64.includes(",") ? img.base64.split(",")[1] : img.base64,
        },
      }));

      const gameLabel =
        targetGame === "minecraft_1_12_2"
          ? "Minecraft Java Edition 1.12.2 (Forge ModelBiped + skin 64x64 + animações setRotationAngles)"
          : "Stardew Valley (sprite 16x32 + retrato 64x64 + animationDescriptions)";

      const promptText = `Você recebeu ${images.length} imagem(ns) de referência de uma personagem (${
        characterOrigin === "existing" ? "personagem existente" : "personagem original"
      }).
Nome atual: "${currentName || "Clara"}", Profissão atual: "${currentRole || "Chef Confeiteira"}".
Jogo alvo selecionado: ${gameLabel}.

Analise TODAS as imagens de referência em conjunto para criar o modelo da personagem com precisão e sugerir 4 animações dentro do jogo que mais combinam com ela!
Para cada animação sugerida, forneça:
- name: nome curto em português (ex: "Mexendo Massa", "Saudação no Balcão")
- description: o que a personagem faz na animação e onde ela acontece (loja no térreo ou apartamento acima)
- previewStyle: um entre "cook", "serve", "read", "wave", "craft", "idle"
- stardewFrames: 4 índices de quadro para Stardew Valley (ex: "16 17 18 19")
- mcJavaSnippet: linha(s) reais em Java para Minecraft 1.12.2 ModelBase.setRotationAngles usando this.bipedRightArm, this.bipedLeftArm, this.bipedHead, MathHelper.sin(ageInTicks * ...)

E extraia a paleta em hexadecimal (#RRGGBB) e traços:
hairColorHex, hairShadowHex, skinColorHex, skinShadowHex, eyeColorHex, outfitPrimaryHex, outfitSecondaryHex, apronColorHex, accessoryHex, hairStyle ("bun" | "long" | "short" | "ponytail" | "curly"), hasApron, hasChefHat, hasRibbon, modelType ("biped_custom" | "slim_alex"), heldItemType ("whisk" | "bread" | "book" | "none"), suggestedRole, suggestedShopName, personalityTraits, bioSummary.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [...imageParts, { text: promptText }],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hairColorHex: { type: Type.STRING },
              hairShadowHex: { type: Type.STRING },
              skinColorHex: { type: Type.STRING },
              skinShadowHex: { type: Type.STRING },
              eyeColorHex: { type: Type.STRING },
              outfitPrimaryHex: { type: Type.STRING },
              outfitSecondaryHex: { type: Type.STRING },
              apronColorHex: { type: Type.STRING },
              accessoryHex: { type: Type.STRING },
              hairStyle: { type: Type.STRING },
              hasApron: { type: Type.BOOLEAN },
              hasChefHat: { type: Type.BOOLEAN },
              hasRibbon: { type: Type.BOOLEAN },
              modelType: { type: Type.STRING },
              heldItemType: { type: Type.STRING },
              suggestedRole: { type: Type.STRING },
              suggestedShopName: { type: Type.STRING },
              personalityTraits: { type: Type.STRING },
              bioSummary: { type: Type.STRING },
              suggestedAnimations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    previewStyle: { type: Type.STRING },
                    stardewFrames: { type: Type.STRING },
                    mcJavaSnippet: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao analisar referências.";
      res.status(500).json({ error: message });
    }
  });

  // Endpoint 2: Generate personalized Stardew Valley dialogues in PT-BR
  app.post("/api/generate-dialogues", async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Chave da API Gemini não configurada no ambiente do servidor.",
        });
      }

      const { npcName, role, shopName, personality, bio } = req.body as {
        npcName: string;
        role: string;
        shopName: string;
        personality: string;
        bio: string;
      };

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Crie um conjunto completo de diálogos em Português do Brasil para uma NPC customizada de Stardew Valley.
Nome: ${npcName}
Profissão: ${role}
Loja no Térreo: ${shopName}
Personalidade: ${personality}
Biografia: ${bio}

Use tokens autênticos de expressão de retrato do Stardew Valley no final de cada fala quando apropriado:
- $h (feliz)
- $s (triste)
- $l (corado/carinhoso)
- $u (surpreso/especial)
- $b (empolgado/cozinhando)
- $e (fim de caixa, use #$b# para quebrar em duas caixas de diálogo ou @ para o nome do jogador).
Mencione naturalmente a Vila Pelicanos, a loja "${shopName}" no térreo e o apartamento no andar de cima, o Saloon do Gus ou ingredientes da fazenda.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              Introduction: { type: Type.STRING },
              Mon: { type: Type.STRING },
              Tue: { type: Type.STRING },
              Wed: { type: Type.STRING },
              Thu: { type: Type.STRING },
              Fri: { type: Type.STRING },
              Sat: { type: Type.STRING },
              Sun: { type: Type.STRING },
              Rainy_Day_1: { type: Type.STRING },
              spring_1: { type: Type.STRING },
              summer_1: { type: Type.STRING },
              fall_1: { type: Type.STRING },
              winter_1: { type: Type.STRING },
              Mon4: { type: Type.STRING },
              Sat8: { type: Type.STRING },
              AcceptGift_Positive: { type: Type.STRING },
              AcceptGift_Negative: { type: Type.STRING },
              Marriage_Morning: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao gerar diálogos.";
      res.status(500).json({ error: message });
    }
  });

  // Endpoint 3: Generate unique Heart Events (2, 4, 6, 8, 10 hearts)
  app.post("/api/generate-heart-events", async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Chave da API Gemini não configurada no ambiente do servidor.",
        });
      }

      const { npcName, role, shopName, personality } = req.body as {
        npcName: string;
        role: string;
        shopName: string;
        personality: string;
      };

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Crie 5 eventos de coração únicos (2, 4, 6, 8 e 10 corações) em Português do Brasil para a NPC "${npcName}" (${role}), dona da loja "${shopName}" (térreo) com apartamento privado no 2º andar em Stardew Valley.
Personalidade: ${personality}.

Cada evento deve acontecer em "ground_shop" (loja/cozinha no térreo) ou "upper_apartment" (apartamento privado no 2º andar) ou "town" (Vila Pelicanos), ter título envolvente, condição de horário, e passos de cena (diálogo com expressão, emoção/emote e uma escolha do jogador com resposta e pontos de amizade, e eventualmente uma receita secreta de presente no evento de 6 ou 8 corações).`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                hearts: { type: Type.INTEGER },
                title: { type: Type.STRING },
                location: { type: Type.STRING },
                timeWindow: { type: Type.STRING },
                weather: { type: Type.STRING },
                summary: { type: Type.STRING },
                rewardRecipe: { type: Type.STRING },
                steps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      type: { type: Type.STRING },
                      speaker: { type: Type.STRING },
                      expression: { type: Type.STRING },
                      text: { type: Type.STRING },
                      emote: { type: Type.STRING },
                      choiceA: { type: Type.STRING },
                      choiceAReply: { type: Type.STRING },
                      choiceAFriendship: { type: Type.INTEGER },
                      choiceB: { type: Type.STRING },
                      choiceBReply: { type: Type.STRING },
                      choiceBFriendship: { type: Type.INTEGER },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "[]").trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao gerar eventos.";
      res.status(500).json({ error: message });
    }
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ValeMod Studio server listening on http://localhost:${PORT}`);
  });
}

startServer();
