import { FloorTile, ModProject } from "../types/mod";

export function createDefaultGroundTiles(): FloorTile[] {
  const tiles: FloorTile[] = [];
  const w = 16;
  const h = 14;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let kind: FloorTile["kind"] = y < 6 ? "floor_tile" : "floor_wood";
      let propertyNote: string | undefined;

      if (y === 0 || y === 1 || x === 0 || x === w - 1 || (y === h - 1 && x !== 7 && x !== 8)) {
        kind = "wall";
      } else if (y === h - 1 && (x === 7 || x === 8)) {
        kind = "door_exit";
        propertyNote = "Warp Town 42 58";
      } else if (y === 2 && x === 13) {
        kind = "stairs_up";
        propertyNote = "Warp {{ModId}}_UpperApartment 11 2";
      } else if (y === 2 && (x === 2 || x === 3)) {
        kind = "oven";
        propertyNote = "Forno de Pão Artesanal";
      } else if (y === 2 && (x === 4 || x === 5)) {
        kind = "stove";
        propertyNote = "Fogão da Confeitaria";
      } else if (y === 2 && x === 7) {
        kind = "fridge";
        propertyNote = "Geladeira de Ingredientes";
      } else if (y === 5 && x >= 2 && x <= 6) {
        kind = "counter";
        if (x === 4) {
          propertyNote = "Action Shop {{ModId}}_BakeryShop";
        }
      } else if (y === 5 && (x === 7 || x === 8)) {
        kind = "display_case";
        propertyNote = "Vitrine de Doces e Pães";
      } else if ((y === 9 && x === 3) || (y === 9 && x === 11) || (y === 11 && x === 3)) {
        kind = "table";
        propertyNote = "Mesa de Clientes";
      } else if ((y === 9 && x === 4) || (y === 9 && x === 10) || (y === 11 && x === 4)) {
        kind = "chair";
      } else if ((y === 3 && x === 14) || (y === 12 && x === 1)) {
        kind = "plant";
      } else if (y >= 8 && y <= 11 && x >= 6 && x <= 9) {
        kind = "carpet";
      }

      tiles.push({ x, y, kind, propertyNote });
    }
  }
  return tiles;
}

export function createDefaultUpperTiles(): FloorTile[] {
  const tiles: FloorTile[] = [];
  const w = 14;
  const h = 12;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let kind: FloorTile["kind"] = "floor_wood";
      let propertyNote: string | undefined;

      if (y === 0 || y === 1 || x === 0 || x === w - 1 || y === h - 1) {
        kind = "wall";
      } else if (y === 2 && x === 11) {
        kind = "stairs_down";
        propertyNote = "Warp {{ModId}}_GroundShop 13 3";
      } else if ((y === 3 || y === 4) && (x === 2 || x === 3)) {
        kind = "bed";
        propertyNote = "Cama da Personagem";
      } else if (y === 2 && (x === 5 || x === 6)) {
        kind = "bookshelf";
        propertyNote = "Estante de Livros de Receitas";
      } else if (y === 6 && (x === 2 || x === 3)) {
        kind = "desk";
        propertyNote = "Escrivaninha de Cadernos";
      } else if (y === 7 && x === 2) {
        kind = "chair";
      } else if (y >= 5 && y <= 8 && x >= 6 && x <= 9) {
        kind = "rug";
      } else if (y === 6 && x === 7) {
        kind = "table";
        propertyNote = "Mesa de Chá";
      } else if ((y === 2 && x === 1) || (y === 10 && x === 12)) {
        kind = "plant";
      }

      tiles.push({ x, y, kind, propertyNote });
    }
  }
  return tiles;
}

export const DEFAULT_MOD_PROJECT: ModProject = {
  targetGame: "stardew",
  characterOrigin: "original",
  aiConfig: {
    provider: "internal",
    ollamaUrl: "http://localhost:11434",
    ollamaModel: "llama3.2-vision",
  },
  modId: "ValeMod.ClaraConfeitaria",
  author: "Criador",
  version: "1.0.0",
  npcInternalName: "Clara",
  npcDisplayName: "Clara",
  role: "Chef Confeiteira",
  birthdaySeason: "spring",
  birthdayDay: 18,
  romanceable: true,
  personalityTraits: "Acolhedora, criativa, detalhista",
  bio: "Mudou-se para a Vila Pelicanos para abrir sua confeitaria de dois andares, servindo pães artesanais no térreo e testando novas receitas em seu apartamento no andar de cima.",
  lovedGifts: ["Morango (400)", "Café (395)", "Bolo Rosa (221)", "Farinha de Trigo (246)"],
  likedGifts: ["Leite (184)", "Ovo (176)", "Mel (340)", "Maçã (613)"],
  sourceImageUrl: "/src/assets/images/chef_clara_sample_1797080557059.jpg",
  referenceImages: [
    {
      id: "ref-1",
      label: "Referência 1 (Rosto / Busto)",
      url: "/src/assets/images/chef_clara_sample_1797080557059.jpg",
    },
    {
      id: "ref-2",
      label: "Referência 2 (Corpo Inteiro)",
      url: "/src/assets/images/chef_clara_fullbody_1797080557751.jpg",
    },
  ],
  suggestedAnimations: [
    {
      id: "anim-cook",
      name: "Mexendo Massa & Forno",
      description: "Braço direito gira em movimento circular segurando fouet, com vapor saindo da mistura.",
      previewStyle: "cook",
      stardewFrames: "16 17 18 19",
      mcJavaSnippet: "this.bipedRightArm.rotateAngleX = -0.95F + MathHelper.sin(ageInTicks * 0.25F) * 0.25F;",
      enabled: true,
    },
    {
      id: "anim-serve",
      name: "Atendendo no Balcão da Loja",
      description: "Ergue levemente a bandeja de doces e acena para o jogador ao se aproximar do balcão.",
      previewStyle: "serve",
      stardewFrames: "20 21 22 23",
      mcJavaSnippet: "this.bipedRightArm.rotateAngleZ = 0.35F + MathHelper.cos(ageInTicks * 0.15F) * 0.15F;",
      enabled: true,
    },
    {
      id: "anim-read",
      name: "Lendo Caderno de Receitas",
      description: "Segura o livro aberto com as duas mãos e inclina a cabeça suavemente no 2º andar.",
      previewStyle: "read",
      stardewFrames: "24 25 26 27",
      mcJavaSnippet: "this.bipedHead.rotateAngleX = 0.28F; this.bipedLeftArm.rotateAngleX = -0.85F;",
      enabled: true,
    },
    {
      id: "anim-wave",
      name: "Saudação Acolhedora",
      description: "Aceno amigável com inclinação leve de cabeça quando recebe ingredientes da fazenda.",
      previewStyle: "wave",
      stardewFrames: "20 21 20 21",
      mcJavaSnippet: "this.bipedRightArm.rotateAngleX = -2.1F; this.bipedRightArm.rotateAngleZ = MathHelper.sin(ageInTicks * 0.35F) * 0.3F;",
      enabled: true,
    },
  ],
  minecraft: {
    modPackage: "com.valemod.claraconfeitaria",
    entityRegistryName: "clara_chef",
    modelType: "slim_alex",
    hasChefHat3D: false,
    hasApronLayer: true,
    hasHairBack3D: true,
    heldItemType: "whisk",
    trades: [
      {
        id: "tr-1",
        buyItem: "minecraft:emerald",
        buyCount: 2,
        sellItem: "minecraft:bread",
        sellCount: 4,
      },
      {
        id: "tr-2",
        buyItem: "minecraft:emerald",
        buyCount: 5,
        sellItem: "minecraft:cake",
        sellCount: 1,
      },
      {
        id: "tr-3",
        buyItem: "minecraft:wheat",
        buyCount: 12,
        sellItem: "minecraft:cookie",
        sellCount: 8,
      },
    ],
    generatedModelJava: "",
    generatedEntityJava: "",
    generatedMainJava: "",
  },
  appearance: {
    hairColorHex: "#7C4527",
    hairShadowHex: "#4E2714",
    skinColorHex: "#F5C6A5",
    skinShadowHex: "#D69772",
    eyeColorHex: "#B45309",
    outfitPrimaryHex: "#F5EFE6",
    outfitSecondaryHex: "#4B3629",
    apronColorHex: "#6B8E67",
    accessoryHex: "#E8DEC5",
    hairStyle: "bun",
    hasApron: true,
    hasChefHat: false,
    hasRibbon: true,
    spriteMode: "stardew_chibi",
    cropZoom: 1.35,
    cropOffsetY: -6,
    cropOffsetX: 0,
    dithering: true,
    outlineStrength: 0.75,
    colorLevels: 12,
  },
  building: {
    shopName: "Fornada da Clara",
    openTime: 900,
    closeTime: 1700,
    closedDay: "Wed",
    groundWidth: 16,
    groundHeight: 14,
    upperWidth: 14,
    upperHeight: 12,
    groundTiles: createDefaultGroundTiles(),
    upperTiles: createDefaultUpperTiles(),
    shopItems: [
      {
        id: "item-1",
        itemId: "(O)216",
        name: "Pão Artesanal",
        price: 120,
        stock: -1,
        description: "Assado logo cedo no forno a lenha do térreo.",
      },
      {
        id: "item-2",
        itemId: "(O)221",
        name: "Bolo Rosa",
        price: 480,
        stock: 3,
        description: "Especialidade doce feita com melões frescos da estação.",
      },
      {
        id: "item-3",
        itemId: "(O)220",
        name: "Bolo de Chocolate",
        price: 350,
        stock: 5,
        description: "Camadas macias de cacau com cobertura cremosa.",
      },
      {
        id: "item-4",
        itemId: "(O)395",
        name: "Café da Manhã",
        price: 260,
        stock: -1,
        description: "Moído na hora para acompanhar os doces da vitrine.",
      },
      {
        id: "item-5",
        itemId: "(O)223",
        name: "Biscoitos da Casa",
        price: 190,
        stock: 8,
        description: "Crocantes por fora, com gotas de baunilha.",
      },
    ],
  },
  schedule: [
    {
      id: "sched-1",
      time: "610",
      location: "upper_apartment",
      x: 4,
      y: 4,
      direction: 2,
      animation: "clara_read",
      activity: "Acorda no 2º andar e revisa o caderno de receitas",
    },
    {
      id: "sched-2",
      time: "730",
      location: "ground_shop",
      x: 4,
      y: 3,
      direction: 0,
      animation: "clara_cook",
      activity: "Desce a escada para preparar os pães no fogão",
    },
    {
      id: "sched-3",
      time: "900",
      location: "ground_shop",
      x: 4,
      y: 4,
      direction: 2,
      animation: "clara_serve",
      activity: "Abre a loja no térreo e atende atrás do balcão",
    },
    {
      id: "sched-4",
      time: "1730",
      location: "Town",
      x: 45,
      y: 71,
      direction: 1,
      animation: "",
      activity: "Fecha a loja e visita o Saloon ou a praça da vila",
    },
    {
      id: "sched-5",
      time: "2100",
      location: "upper_apartment",
      x: 7,
      y: 5,
      direction: 2,
      animation: "clara_read",
      activity: "Sobe para o apartamento e descansa tomando chá",
    },
  ],
  dialogues: {
    Introduction:
      "Oi! Você deve ser o novo fazendeiro da cidade! Sou Clara, acabei de abrir a Fornada lá embaixo.#$b#Passe no térreo quando sentir cheiro de pão quentinho — e se eu sumir, provavelmente subi para descansar no meu apartamento!$h",
    Mon: "Segunda-feira é dia de separar a farinha da semana inteira. Se tiver ovos frescos na fazenda, eles fazem toda a diferença na massa!$b",
    Tue: "Você sabia que o Gus às vezes passa aqui para trocar segredos de tempero? Adoro aprender receitas tradicionais do vale.$h",
    Wed: "Hoje a loja está fechada para limpeza dos fornos, mas eu sempre acabo assando uns biscoitos lá em cima mesmo assim...$l",
    Thu: "O aroma de manteiga derretida sobe até meu quarto no segundo andar. É o melhor despertador do mundo!$h",
    Fri: "Sexta-feira a vitrine esvazia rápido! Todo mundo quer levar uma torta para o fim de semana no Saloon.$b",
    Sat: "Sábado é ótimo para experimentar glacês novos com frutas da estação. Qual é o seu sabor favorito, @?$h",
    Sun: "Domingo gosto de subir cedo para o meu apartamento, abrir a janela e anotar ideias no meu caderno de receitas.",
    Rainy_Day_1: "Dias de chuva combinam tanto com café passado na hora e pão de canela... Fique o tempo que quiser aqui dentro!$l",
    spring_1: "A primavera chegou! Mal posso esperar pelos morangos frescos para preparar as tortas desta estação!$h",
    summer_1: "Com o calor do verão, assar perto do forno fica intenso, então sirvo mais cafés gelados e bolos leves!",
    fall_1: "Outono é minha época preferida na cozinha: abóbora, especiarias e mel por toda parte.$h",
    winter_1: "No inverno, mantenho o forno da loja aceso o dia todo para aquecer quem passar pela porta.$l",
    Mon4: "Ei, @... Guardei uma fornada especial escondida atrás do balcão só para quando você passasse por aqui.$l",
    Sat8: "Sabe, antes de vir para cá eu achava que cozinhar era só técnica. Mas ver você e o pessoal da vila sorrindo mudou tudo.$l",
    AcceptGift_Positive: "Nossa, você trouxe isso para mim?! Os ingredientes da sua fazenda têm uma qualidade incrível, obrigada!$h",
    AcceptGift_Negative: "Ah... agradeço a intenção, mas acho que não consigo usar isso nas minhas receitas.$s",
    Marriage_Morning: "Bom dia, meu bem! Preparei panquecas douradas antes mesmo de você levantar. Cuide bem da fazenda hoje!$l",
  },
  heartEvents: [
    {
      id: "ev-2",
      hearts: 2,
      title: "O Segredo do Fermento",
      location: "ground_shop",
      timeWindow: "09:00 - 15:00",
      weather: "any",
      summary: "Você entra na loja no térreo e encontra Clara testando um novo pão que cresceu demais.",
      steps: [
        {
          id: "s-1",
          type: "emote",
          speaker: "Clara",
          expression: "surprised",
          emote: "exclamation",
          text: "Ah! @! Que bom que você entrou, o forno acabou de apitar e eu preciso de uma segunda opinião urgente!",
        },
        {
          id: "s-2",
          type: "speak",
          speaker: "Clara",
          expression: "special",
          text: "Tentei usar mel silvestre na massa hoje, mas acho que exagerei na fermentação... O cheiro está ótimo, mas olha o tamanho desse pão!",
        },
        {
          id: "s-3",
          type: "choice",
          speaker: "Clara",
          expression: "neutral",
          text: "Você teria coragem de provar uma fatia quente comigo?",
          choiceA: "Claro! Pão fofinho assim parece delicioso.",
          choiceAReply: "Sério?! Sabia que você entenderia! Toma a maior fatia — está crocante por fora e macio por dentro!$h",
          choiceAFriendship: 50,
          choiceB: "Parece um pouco assustador, melhor assar outro.",
          choiceBReply: "Haha, justo! Vou deixar esse para os pássaros e começar uma fornada mais comportada.$s",
          choiceBFriendship: -10,
        },
      ],
    },
    {
      id: "ev-4",
      hearts: 4,
      title: "Chuva na Escada do Segundo Andar",
      location: "upper_apartment",
      timeWindow: "18:00 - 22:00",
      weather: "rainy",
      summary: "Clara convida você para subir ao seu apartamento no 2º andar durante uma tempestade.",
      steps: [
        {
          id: "s-4-1",
          type: "speak",
          speaker: "Clara",
          expression: "happy",
          text: "Pode subir, @. A loja lá embaixo já fechou por hoje — aqui em cima dá para ouvir a chuva batendo no telhado bem melhor.",
        },
        {
          id: "s-4-2",
          type: "emote",
          speaker: "Clara",
          expression: "blush",
          emote: "heart",
          text: "Quase ninguém sobe até aqui. É onde eu guardo o caderno de receitas da minha avó e descanso depois do expediente.$l",
        },
      ],
    },
    {
      id: "ev-6",
      hearts: 6,
      title: "A Receita da Avó",
      location: "ground_shop",
      timeWindow: "10:00 - 16:00",
      weather: "sunny",
      summary: "Clara ensina uma receita exclusiva de família na cozinha do térreo.",
      rewardRecipe: "Croissant Dourado da Clara",
      steps: [
        {
          id: "s-6-1",
          type: "speak",
          speaker: "Clara",
          expression: "special",
          text: "Separei dois aventais hoje! Quero te ensinar a dobrar a massa folhada exatamente como aprendi antes de me mudar para o vale.",
        },
        {
          id: "s-6-2",
          type: "emote",
          speaker: "Clara",
          expression: "happy",
          emote: "music",
          text: "Você tem jeito para a confeitaria, @! Anotei os passos no papel — agora você já pode preparar na cozinha da sua fazenda.$h",
        },
      ],
    },
    {
      id: "ev-8",
      hearts: 8,
      title: "Luzes da Vila à Noite",
      location: "upper_apartment",
      timeWindow: "19:00 - 23:00",
      weather: "any",
      summary: "Na mesa de chá do apartamento, Clara revela por que escolheu a Vila Pelicanos.",
      steps: [
        {
          id: "s-8-1",
          type: "speak",
          speaker: "Clara",
          expression: "sad",
          text: "Na cidade grande eu cozinhava centenas de doces por dia sem saber o nome de ninguém que os comprava...$s",
        },
        {
          id: "s-8-2",
          type: "emote",
          speaker: "Clara",
          expression: "blush",
          emote: "heart",
          text: "Aqui embaixo cada cliente tem uma história. E ter você passando quase todo dia tornou este lugar meu lar de verdade.$l",
        },
      ],
    },
    {
      id: "ev-10",
      hearts: 10,
      title: "Sobremesa para Dois",
      location: "upper_apartment",
      timeWindow: "19:00 - 23:00",
      weather: "any",
      summary: "Um jantar especial preparado à luz de velas no segundo andar acima da loja.",
      steps: [
        {
          id: "s-10-1",
          type: "emote",
          speaker: "Clara",
          expression: "blush",
          emote: "heart",
          text: "Tranquei a porta da loja lá embaixo mais cedo hoje... Queria que esta noite fosse só nossa, sem relógio nem fornadas atrasadas.$l",
        },
        {
          id: "s-10-2",
          type: "speak",
          speaker: "Clara",
          expression: "happy",
          text: "Não importa quantas receitas eu crie no futuro, você sempre vai ser minha pessoa favorita para dividir a mesa, @.$h",
        },
      ],
    },
  ],
};
