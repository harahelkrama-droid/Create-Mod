export type GameTarget = "stardew" | "minecraft_1_12_2";
export type CharacterOriginMode = "original" | "existing";
export type AiProviderMode = "internal" | "ollama";

export type HairStyle = "bun" | "long" | "short" | "ponytail" | "curly";
export type SpriteMode = "stardew_chibi" | "direct_pixel";

export interface ReferenceImage {
  id: string;
  label: string;
  url: string;
}

export interface AiEngineConfig {
  provider: AiProviderMode;
  ollamaUrl: string;
  ollamaModel: string;
}

export interface SuggestedAnimation {
  id: string;
  name: string;
  description: string;
  previewStyle: "cook" | "serve" | "read" | "wave" | "craft" | "idle";
  stardewFrames: string;
  mcJavaSnippet: string;
  enabled: boolean;
}

export interface MinecraftTrade {
  id: string;
  buyItem: string;
  buyCount: number;
  sellItem: string;
  sellCount: number;
}

export interface MinecraftConfig {
  modPackage: string;
  entityRegistryName: string;
  modelType: "biped_custom" | "slim_alex";
  hasChefHat3D: boolean;
  hasApronLayer: boolean;
  hasHairBack3D: boolean;
  heldItemType: "whisk" | "bread" | "book" | "none";
  trades: MinecraftTrade[];
  generatedModelJava: string;
  generatedEntityJava: string;
  generatedMainJava: string;
}

export interface CharacterAppearance {
  hairColorHex: string;
  hairShadowHex: string;
  skinColorHex: string;
  skinShadowHex: string;
  eyeColorHex: string;
  outfitPrimaryHex: string;
  outfitSecondaryHex: string;
  apronColorHex: string;
  accessoryHex: string;
  hairStyle: HairStyle;
  hasApron: boolean;
  hasChefHat: boolean;
  hasRibbon: boolean;
  spriteMode: SpriteMode;
  cropZoom: number;
  cropOffsetY: number;
  cropOffsetX: number;
  dithering: boolean;
  outlineStrength: number;
  colorLevels: number;
}

export interface ShopItem {
  id: string;
  itemId: string;
  name: string;
  price: number;
  stock: number;
  description: string;
}

export type TileKind =
  | "floor_wood"
  | "floor_tile"
  | "carpet"
  | "wall"
  | "counter"
  | "stove"
  | "oven"
  | "display_case"
  | "table"
  | "chair"
  | "stairs_up"
  | "stairs_down"
  | "door_exit"
  | "bed"
  | "bookshelf"
  | "desk"
  | "plant"
  | "fridge"
  | "rug";

export interface FloorTile {
  x: number;
  y: number;
  kind: TileKind;
  propertyNote?: string;
}

export interface BuildingConfig {
  shopName: string;
  openTime: number;
  closeTime: number;
  closedDay: string;
  groundWidth: number;
  groundHeight: number;
  upperWidth: number;
  upperHeight: number;
  groundTiles: FloorTile[];
  upperTiles: FloorTile[];
  shopItems: ShopItem[];
}

export interface ScheduleEntry {
  id: string;
  time: string;
  location: "ground_shop" | "upper_apartment" | "Town";
  x: number;
  y: number;
  direction: 0 | 1 | 2 | 3;
  animation: string;
  activity: string;
}

export type ExpressionToken = "neutral" | "happy" | "sad" | "special" | "blush" | "surprised";

export interface DialogueMap {
  Introduction: string;
  Mon: string;
  Tue: string;
  Wed: string;
  Thu: string;
  Fri: string;
  Sat: string;
  Sun: string;
  Rainy_Day_1: string;
  spring_1: string;
  summer_1: string;
  fall_1: string;
  winter_1: string;
  Mon4: string;
  Sat8: string;
  AcceptGift_Positive: string;
  AcceptGift_Negative: string;
  Marriage_Morning: string;
}

export interface HeartEventStep {
  id: string;
  type: "speak" | "emote" | "choice";
  speaker: string;
  expression: ExpressionToken;
  text: string;
  emote?: "heart" | "exclamation" | "happy" | "sad" | "question" | "music";
  choiceA?: string;
  choiceAReply?: string;
  choiceAFriendship?: number;
  choiceB?: string;
  choiceBReply?: string;
  choiceBFriendship?: number;
}

export interface HeartEvent {
  id: string;
  hearts: number;
  title: string;
  location: "ground_shop" | "upper_apartment" | "town";
  timeWindow: string;
  weather: "sunny" | "rainy" | "any";
  summary: string;
  rewardRecipe?: string;
  steps: HeartEventStep[];
}

export interface ModProject {
  targetGame: GameTarget;
  characterOrigin: CharacterOriginMode;
  aiConfig: AiEngineConfig;
  modId: string;
  author: string;
  version: string;
  npcInternalName: string;
  npcDisplayName: string;
  role: string;
  birthdaySeason: "spring" | "summer" | "fall" | "winter";
  birthdayDay: number;
  romanceable: boolean;
  personalityTraits: string;
  bio: string;
  lovedGifts: string[];
  likedGifts: string[];
  sourceImageUrl: string;
  referenceImages: ReferenceImage[];
  appearance: CharacterAppearance;
  suggestedAnimations: SuggestedAnimation[];
  minecraft: MinecraftConfig;
  building: BuildingConfig;
  schedule: ScheduleEntry[];
  dialogues: DialogueMap;
  heartEvents: HeartEvent[];
}
