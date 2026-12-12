import JSZip from "jszip";
import { FloorTile, HeartEvent, ModProject } from "../types/mod";
import { canvasToBlob } from "./pixelConverter";

export function buildManifestJson(project: ModProject): string {
  const manifest = {
    Name: `[CP] ${project.npcDisplayName} - ${project.building.shopName}`,
    Author: project.author || "Criador",
    Version: project.version || "1.0.0",
    Description: project.bio,
    UniqueID: project.modId || `ValeMod.${project.npcInternalName}`,
    MinimumApiVersion: "4.0.0",
    UpdateKeys: [],
    ContentPackFor: {
      UniqueID: "Pathoschild.ContentPatcher",
      MinimumVersion: "2.0.0",
    },
  };
  return JSON.stringify(manifest, null, 2);
}

function expressionToToken(exp: string): string {
  switch (exp) {
    case "happy":
      return "$h";
    case "sad":
      return "$s";
    case "special":
      return "$b";
    case "blush":
      return "$l";
    case "surprised":
      return "$u";
    default:
      return "";
  }
}

function emoteToId(emote?: string): number {
  switch (emote) {
    case "heart":
      return 20;
    case "exclamation":
      return 16;
    case "happy":
      return 32;
    case "sad":
      return 28;
    case "question":
      return 8;
    case "music":
      return 56;
    default:
      return 32;
  }
}

export function buildEventScript(ev: HeartEvent, npcName: string): string {
  const startMusic = ev.weather === "rainy" ? "rain" : "jaunty";
  const parts: string[] = [
    `${startMusic}/6 6/farmer 6 10 0 ${npcName} 6 5 2/skippable`,
    `pause 500`,
  ];

  ev.steps.forEach((step, idx) => {
    const token = expressionToToken(step.expression);
    if (step.type === "emote" && step.emote) {
      parts.push(`emote ${npcName} ${emoteToId(step.emote)}`);
      parts.push(`pause 400`);
    }
    const cleanText = step.text.replace(/"/g, "'");
    if (step.type === "choice" && step.choiceA && step.choiceB) {
      parts.push(`speak ${npcName} "${cleanText}${token}"`);
      const forkKey = `fork_${ev.hearts}_${idx}`;
      parts.push(
        `question ${forkKey} "#${step.choiceA.replace(/"/g, "'")}#${step.choiceB.replace(/"/g, "'")}"`
      );
      const replyA = (step.choiceAReply || "Obrigada!").replace(/"/g, "'");
      const ptsA = step.choiceAFriendship ?? 50;
      parts.push(`friendship ${npcName} ${ptsA}`);
      parts.push(`speak ${npcName} "${replyA}"`);
    } else {
      parts.push(`speak ${npcName} "${cleanText}${token}"`);
    }
    parts.push(`pause 300`);
  });

  if (ev.rewardRecipe) {
    parts.push(`addCookingRecipe ${ev.rewardRecipe.replace(/\s+/g, "_")}`);
    parts.push(`message "Você aprendeu a receita: ${ev.rewardRecipe}!"`);
  }

  parts.push("end");
  return parts.join("/");
}

export function buildContentJson(project: ModProject): string {
  const npc = project.npcInternalName;
  const groundMapId = `Custom_${npc}_GroundShop`;
  const upperMapId = `Custom_${npc}_UpperApartment`;
  const shopId = `${project.modId}_Shop`;

  const scheduleObj: Record<string, string> = {};
  const defaultChain = project.schedule
    .map((s) => {
      const loc =
        s.location === "ground_shop"
          ? groundMapId
          : s.location === "upper_apartment"
          ? upperMapId
          : "Town";
      const animPart = s.animation ? ` ${s.animation}` : "";
      return `${s.time} ${loc} ${s.x} ${s.y} ${s.direction}${animPart}`;
    })
    .join("/");

  scheduleObj["spring"] = defaultChain;
  scheduleObj["summer"] = defaultChain;
  scheduleObj["fall"] = defaultChain;
  scheduleObj["winter"] = defaultChain;

  const groundEvents: Record<string, string> = {};
  const upperEvents: Record<string, string> = {};
  const townEvents: Record<string, string> = {};

  project.heartEvents.forEach((ev, index) => {
    const pts = ev.hearts * 250;
    const eventId = `${908100 + index * 10}/f ${npc} ${pts}`;
    const weatherCond = ev.weather === "any" ? "" : `/w ${ev.weather}`;
    const key = `${eventId}${weatherCond}`;
    const script = buildEventScript(ev, npc);

    if (ev.location === "ground_shop") {
      groundEvents[key] = script;
    } else if (ev.location === "upper_apartment") {
      upperEvents[key] = script;
    } else {
      townEvents[key] = script;
    }
  });

  const shopItems = project.building.shopItems.map((item) => ({
    Id: item.itemId,
    ItemId: item.itemId,
    Price: item.price,
    AvailableStock: item.stock,
    AvailableStockLimit: item.stock > 0 ? "Player" : "Global",
  }));

  const content = {
    Format: "2.0.0",
    Changes: [
      {
        LogName: `${npc} Character Data`,
        Action: "EditData",
        Target: "Data/Characters",
        Entries: {
          [npc]: {
            DisplayName: `{{i18n:${npc}.DisplayName}}`,
            BirthSeason: project.birthdaySeason,
            BirthDay: project.birthdayDay,
            HomeRegion: "Town",
            CanBeRomanced: project.romanceable,
            Gender: "Female",
            Age: "Adult",
            Manner: "Polite",
            SocialAnxiety: "Outgoing",
            Optimism: "Positive",
            Home: [
              {
                Id: "Default",
                Location: upperMapId,
                Tile: { X: 3, Y: 4 },
                Direction: "down",
              },
            ],
          },
        },
      },
      {
        LogName: `${npc} Sprites`,
        Action: "Load",
        Target: `Characters/${npc}`,
        FromFile: `assets/Characters/${npc}.png`,
      },
      {
        LogName: `${npc} Portraits`,
        Action: "Load",
        Target: `Portraits/${npc}`,
        FromFile: `assets/Portraits/${npc}.png`,
      },
      {
        LogName: `${npc} Custom Animations`,
        Action: "EditData",
        Target: "Data/animationDescriptions",
        Entries: {
          [`${npc.toLowerCase()}_cook`]: "16 17 18 19",
          [`${npc.toLowerCase()}_serve`]: "20 21 22 23",
          [`${npc.toLowerCase()}_read`]: "24 25 26 27",
        },
      },
      {
        LogName: `${npc} 2-Story Building Locations`,
        Action: "EditData",
        Target: "Data/Locations",
        Entries: {
          [groundMapId]: {
            DisplayName: project.building.shopName,
            DefaultArrivalTile: { X: 7, Y: 12 },
            CreateOnLoad: {
              MapPath: `Maps/${npc}_GroundShop`,
            },
          },
          [upperMapId]: {
            DisplayName: `Apartamento de ${project.npcDisplayName}`,
            DefaultArrivalTile: { X: 11, Y: 3 },
            CreateOnLoad: {
              MapPath: `Maps/${npc}_UpperApartment`,
            },
          },
        },
      },
      {
        LogName: `Load Floor 1 Map (Shop)`,
        Action: "Load",
        Target: `Maps/${npc}_GroundShop`,
        FromFile: `assets/Maps/${npc}_GroundShop.tmx`,
      },
      {
        LogName: `Load Floor 2 Map (Apartment)`,
        Action: "Load",
        Target: `Maps/${npc}_UpperApartment`,
        FromFile: `assets/Maps/${npc}_UpperApartment.tmx`,
      },
      {
        LogName: `${npc} Ground Floor Shop`,
        Action: "EditData",
        Target: "Data/Shops",
        Entries: {
          [shopId]: {
            Currency: 0,
            OpenSound: "dwop",
            Owners: [
              {
                Name: npc,
                Dialogues: [
                  {
                    Id: "Default",
                    Dialogue: `Bem-vindo à ${project.building.shopName}! Temos fornadas fresquinhas hoje.`,
                  },
                ],
                ClosedMessage: `A ${project.building.shopName} está fechada no momento. Voltamos às ${Math.floor(project.building.openTime / 100)}:00!`,
              },
            ],
            Items: shopItems,
          },
        },
      },
      {
        LogName: `${npc} Schedule`,
        Action: "EditData",
        Target: `Characters/schedules/${npc}`,
        Entries: scheduleObj,
      },
      {
        LogName: `${npc} Dialogues`,
        Action: "EditData",
        Target: `Characters/Dialogue/${npc}`,
        Entries: project.dialogues,
      },
      {
        LogName: `${npc} Ground Floor Heart Events`,
        Action: "EditData",
        Target: `Data/Events/${groundMapId}`,
        Entries: groundEvents,
      },
      {
        LogName: `${npc} Upper Apartment Heart Events`,
        Action: "EditData",
        Target: `Data/Events/${upperMapId}`,
        Entries: upperEvents,
      },
      ...(Object.keys(townEvents).length > 0
        ? [
            {
              LogName: `${npc} Town Heart Events`,
              Action: "EditData",
              Target: "Data/Events/Town",
              Entries: townEvents,
            },
          ]
        : []),
      {
        LogName: `${npc} Gift Tastes`,
        Action: "EditData",
        Target: "Data/NPCGiftTastes",
        Entries: {
          [npc]: `${project.dialogues.AcceptGift_Positive}/400 395 221 246/${project.dialogues.AcceptGift_Positive}/184 176 340 613/${project.dialogues.AcceptGift_Negative}/330 168//`,
        },
      },
    ],
  };

  return JSON.stringify(content, null, 2);
}

export function buildI18nJson(project: ModProject): string {
  return JSON.stringify(
    {
      [`${project.npcInternalName}.DisplayName`]: project.npcDisplayName,
      [`${project.npcInternalName}.ShopName`]: project.building.shopName,
    },
    null,
    2
  );
}

function tileKindToGid(kind: FloorTile["kind"]): { back: number; buildings: number; front: number } {
  switch (kind) {
    case "wall":
      return { back: 1, buildings: 14, front: 0 };
    case "floor_tile":
      return { back: 5, buildings: 0, front: 0 };
    case "carpet":
    case "rug":
      return { back: 9, buildings: 0, front: 0 };
    case "counter":
      return { back: 5, buildings: 34, front: 0 };
    case "oven":
      return { back: 5, buildings: 42, front: 0 };
    case "stove":
      return { back: 5, buildings: 43, front: 0 };
    case "fridge":
      return { back: 5, buildings: 44, front: 0 };
    case "display_case":
      return { back: 5, buildings: 35, front: 0 };
    case "table":
      return { back: 3, buildings: 52, front: 0 };
    case "chair":
      return { back: 3, buildings: 53, front: 0 };
    case "bed":
      return { back: 3, buildings: 62, front: 0 };
    case "bookshelf":
      return { back: 3, buildings: 64, front: 0 };
    case "desk":
      return { back: 3, buildings: 65, front: 0 };
    case "plant":
      return { back: 3, buildings: 70, front: 0 };
    case "stairs_up":
    case "stairs_down":
      return { back: 18, buildings: 0, front: 0 };
    case "door_exit":
      return { back: 20, buildings: 0, front: 0 };
    default:
      return { back: 3, buildings: 0, front: 0 };
  }
}

export function buildTmxMapXml(
  floor: "ground" | "upper",
  project: ModProject
): string {
  const isGround = floor === "ground";
  const width = isGround ? project.building.groundWidth : project.building.upperWidth;
  const height = isGround ? project.building.groundHeight : project.building.upperHeight;
  const tiles = isGround ? project.building.groundTiles : project.building.upperTiles;
  const npc = project.npcInternalName;
  const groundMapId = `Custom_${npc}_GroundShop`;
  const upperMapId = `Custom_${npc}_UpperApartment`;
  const shopId = `${project.modId}_Shop`;

  const backGrid: number[] = new Array(width * height).fill(3);
  const buildGrid: number[] = new Array(width * height).fill(0);
  const frontGrid: number[] = new Array(width * height).fill(0);
  const warps: string[] = [];
  const tileProperties: string[] = [];

  tiles.forEach((t) => {
    const idx = t.y * width + t.x;
    if (idx < 0 || idx >= width * height) return;
    const gids = tileKindToGid(t.kind);
    backGrid[idx] = gids.back;
    buildGrid[idx] = gids.buildings;
    frontGrid[idx] = gids.front;

    if (t.kind === "stairs_up") {
      warps.push(`${t.x} ${t.y} ${upperMapId} 11 3`);
    } else if (t.kind === "stairs_down") {
      warps.push(`${t.x} ${t.y} ${groundMapId} 13 3`);
    } else if (t.kind === "door_exit") {
      warps.push(`${t.x} ${t.y} Town 42 58`);
    } else if (t.kind === "counter" || t.kind === "display_case") {
      tileProperties.push(
        `      <object id="${idx + 1}" name="TileData" x="${t.x * 16}" y="${t.y * 16}" width="16" height="16">\n        <properties>\n          <property name="Action" value="Shop ${shopId}"/>\n        </properties>\n      </object>`
      );
    }
  });

  const formatCsv = (arr: number[]) => {
    const rows: string[] = [];
    for (let y = 0; y < height; y++) {
      rows.push(arr.slice(y * width, (y + 1) * width).join(","));
    }
    return rows.join(",\n");
  };

  return `<?xml version="1.0" encoding="UTF-8"?>
<map version="1.10" tiledversion="1.10.2" orientation="orthogonal" renderorder="right-down" width="${width}" height="${height}" tilewidth="16" tileheight="16" infinite="0">
  <properties>
    <property name="Warp" value="${warps.join(" ")}"/>
  </properties>
  <tileset firstgid="1" name="townInterior" tilewidth="16" tileheight="16" tilecount="2176" columns="32">
    <image source="townInterior.png" width="512" height="1088"/>
  </tileset>
  <layer id="1" name="Back" width="${width}" height="${height}">
    <data encoding="csv">
${formatCsv(backGrid)}
    </data>
  </layer>
  <layer id="2" name="Buildings" width="${width}" height="${height}">
    <data encoding="csv">
${formatCsv(buildGrid)}
    </data>
  </layer>
  <layer id="3" name="Front" width="${width}" height="${height}">
    <data encoding="csv">
${formatCsv(frontGrid)}
    </data>
  </layer>
  <objectgroup id="4" name="Buildings">
${tileProperties.join("\n")}
  </objectgroup>
</map>`;
}

export async function exportModZip(
  project: ModProject,
  spriteCanvas: HTMLCanvasElement,
  portraitCanvas: HTMLCanvasElement
): Promise<void> {
  const zip = new JSZip();
  const npc = project.npcInternalName;
  const folder = zip.folder(`[CP] ${npc} - ${project.building.shopName}`);
  if (!folder) return;

  folder.file("manifest.json", buildManifestJson(project));
  folder.file("content.json", buildContentJson(project));
  folder.file("i18n/default.json", buildI18nJson(project));
  folder.file("i18n/pt.json", buildI18nJson(project));

  const spriteBlob = await canvasToBlob(spriteCanvas);
  const portraitBlob = await canvasToBlob(portraitCanvas);

  folder.file(`assets/Characters/${npc}.png`, spriteBlob);
  folder.file(`assets/Portraits/${npc}.png`, portraitBlob);
  folder.file(`assets/Maps/${npc}_GroundShop.tmx`, buildTmxMapXml("ground", project));
  folder.file(`assets/Maps/${npc}_UpperApartment.tmx`, buildTmxMapXml("upper", project));

  folder.file(
    "LEIA-ME.txt",
    `=== ${project.npcDisplayName} (${project.building.shopName}) ===\n\n` +
      `1. Instale o SMAPI (smapi.io) e o mod Content Patcher.\n` +
      `2. Extraia esta pasta inteira para: Stardew Valley/Mods/\n` +
      `3. Execute o jogo pelo SMAPI!\n\n` +
      `Dica: Para posicionar a porta externa da loja na Vila Pelicanos, abra o arquivo content.json ou use Warp para Custom_${npc}_GroundShop.\n`
  );

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `[CP]_${npc}_StardewMod.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
