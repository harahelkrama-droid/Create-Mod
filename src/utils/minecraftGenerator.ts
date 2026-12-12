import JSZip from "jszip";
import { ModProject } from "../types/mod";
import { canvasToBlob, darkenHex, lightenHex } from "./pixelConverter";

// Generate official 64x64 Minecraft Java 1.12.2 Player/NPC Skin PNG
export function generateMinecraftSkinCanvas(project: ModProject): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const a = project.appearance;
  const isSlim = project.minecraft.modelType === "slim_alex";
  const armW = isSlim ? 3 : 4;

  const p = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  ctx.clearRect(0, 0, 64, 64);

  const skin = a.skinColorHex;
  const skinDark = a.skinShadowHex;
  const hair = a.hairColorHex;
  const hairDark = a.hairShadowHex;
  const shirt = a.outfitPrimaryHex;
  const shirtDark = darkenHex(shirt, 0.84);
  const pants = a.outfitSecondaryHex;
  const pantsDark = darkenHex(pants, 0.78);
  const apron = a.apronColorHex;
  const apronDark = darkenHex(apron, 0.82);
  const boot = "#3B261D";

  // 1. HEAD (base UV: 0..32, 0..16)
  // Top (8,0, 8x8), Bottom (16,0, 8x8), Right (0,8, 8x8), Front (8,8, 8x8), Left (16,8, 8x8), Back (24,8, 8x8)
  p(0, 8, 32, 8, skin);
  p(8, 0, 8, 8, hair);
  p(16, 0, 8, 8, skinDark);
  // Hair back, sides, top bangs
  p(24, 8, 8, 8, hair);
  p(24, 13, 8, 3, hairDark);
  p(0, 8, 8, 3, hair);
  p(16, 8, 8, 3, hair);
  p(8, 8, 8, 2, hair);
  p(8, 10, 1, 2, hairDark);
  p(15, 10, 1, 2, hairDark);
  // Eyes & Mouth on Front Face (8,8..16,16)
  p(9, 12, 2, 1, "#FFFFFF");
  p(10, 12, 1, 1, a.eyeColorHex);
  p(13, 12, 2, 1, "#FFFFFF");
  p(13, 12, 1, 1, a.eyeColorHex);
  // Rosy cheeks + smile
  p(9, 13, 1, 1, "#E5989B");
  p(14, 13, 1, 1, "#E5989B");
  p(11, 14, 2, 1, "#A85549");

  // 2. HEAD OVERLAY / HAT LAYER (32..64, 0..16)
  if (a.hasChefHat || project.minecraft.hasChefHat3D) {
    p(40, 0, 8, 8, "#FFFFFF");
    p(32, 8, 32, 4, "#F8FAFC");
    p(32, 11, 32, 1, "#CBD5E1");
  } else if (a.hasRibbon) {
    p(32, 8, 32, 2, a.accessoryHex);
  }
  if (a.hairStyle === "long" || a.hairStyle === "curly") {
    p(32, 11, 7, 5, hair);
    p(48, 11, 8, 5, hair);
    p(56, 11, 8, 5, hairDark);
  }

  // 3. TORSO (16..40, 16..32)
  p(16, 20, 24, 12, shirt);
  p(20, 16, 8, 4, shirt);
  p(28, 16, 8, 4, shirtDark);
  // Shirt collar
  p(22, 20, 4, 2, lightenHex(shirt, 15));
  // Apron on body front (20,20..28,32) and overlay (16..40, 32..48)
  if (a.hasApron) {
    p(21, 22, 6, 10, apron);
    p(21, 30, 6, 2, apronDark);
    p(22, 20, 1, 2, apron);
    p(25, 20, 1, 2, apron);
    // Body second layer (apron straps & pocket)
    p(21, 38, 6, 10, apron);
    p(22, 43, 4, 3, apronDark);
  }

  // 4. RIGHT LEG (0..16, 16..32) & LEFT LEG (16..32, 48..64)
  const drawLeg = (ox: number, oy: number) => {
    p(ox + 4, oy, 8, 4, pants);
    p(ox, oy + 4, 16, 8, pants);
    p(ox, oy + 12, 16, 4, boot);
    p(ox + 4, oy + 12, 4, 4, darkenHex(boot, 0.75));
  };
  drawLeg(0, 16);
  drawLeg(16, 48);

  // 5. RIGHT ARM (40..56, 16..32) & LEFT ARM (32..48, 48..64)
  const drawArm = (ox: number, oy: number) => {
    p(ox + 4, oy, armW * 2, 4, shirt);
    p(ox, oy + 4, armW * 2 + 8, 7, shirt);
    p(ox, oy + 11, armW * 2 + 8, 1, shirtDark);
    p(ox, oy + 12, armW * 2 + 8, 4, skin);
  };
  drawArm(40, 16);
  drawArm(32, 48);

  return canvas;
}

export function buildMinecraftMainJava(project: ModProject): string {
  const pkg = project.minecraft.modPackage;
  const npc = project.npcInternalName;
  const modId = project.minecraft.entityRegistryName;

  return `package ${pkg};

import net.minecraft.util.ResourceLocation;
import net.minecraftforge.fml.client.registry.RenderingRegistry;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.common.event.FMLInitializationEvent;
import net.minecraftforge.fml.common.event.FMLPreInitializationEvent;
import net.minecraftforge.fml.common.registry.EntityRegistry;
import net.minecraftforge.fml.common.registry.GameRegistry;
import net.minecraftforge.fml.relauncher.Side;
import net.minecraftforge.fml.relauncher.SideOnly;

@Mod(modid = ${npc}Mod.MODID, name = "${project.npcDisplayName} - ${project.building.shopName}", version = "${project.version}", acceptedMinecraftVersions = "[1.12.2]")
public class ${npc}Mod {
    public static final String MODID = "${modId}";

    @Mod.Instance(MODID)
    public static ${npc}Mod instance;

    @Mod.EventHandler
    public void preInit(FMLPreInitializationEvent event) {
        EntityRegistry.registerModEntity(
            new ResourceLocation(MODID, "${modId}"),
            Entity${npc}.class,
            "${npc}",
            1,
            this,
            64,
            3,
            true,
            0x${project.appearance.apronColorHex.replace("#", "")},
            0x${project.appearance.hairColorHex.replace("#", "")}
        );

        // Registra gerador da casa de 2 andares (Loja embaixo + Apartamento em cima)
        GameRegistry.registerWorldGenerator(new Structure${npc}TwoStoryShop(), 0);
    }

    @SideOnly(Side.CLIENT)
    @Mod.EventHandler
    public void initClient(FMLInitializationEvent event) {
        RenderingRegistry.registerEntityRenderingHandler(Entity${npc}.class, Render${npc}::new);
    }
}
`;
}

export function buildMinecraftModelJava(project: ModProject): string {
  const pkg = project.minecraft.modPackage;
  const npc = project.npcInternalName;
  const isSlim = project.minecraft.modelType === "slim_alex";

  const enabledAnims = project.suggestedAnimations.filter((a) => a.enabled);
  const animCases = enabledAnims
    .map(
      (anim, idx) => `            case ${idx + 1}: // ${anim.name}
                ${anim.mcJavaSnippet}
                break;`
    )
    .join("\n");

  return `package ${pkg};

import net.minecraft.client.model.ModelBiped;
import net.minecraft.client.model.ModelRenderer;
import net.minecraft.entity.Entity;
import net.minecraft.util.math.MathHelper;

/**
 * Modelo Forge 1.12.2 gerado automaticamente para ${project.npcDisplayName} (${project.role})
 * Inclui camadas 3D personalizadas e animações sugeridas pela IA.
 */
public class Model${npc} extends ModelBiped {
    public ModelRenderer hairAccessory;
    public ModelRenderer apronPocket;

    public Model${npc}() {
        super(0.0F, 0.0F, 64, 64);

        // Ajuste de braços (${isSlim ? "Slim / Alex 3px" : "Clássico 4px"})
        ${
          isSlim
            ? `this.bipedRightArm = new ModelRenderer(this, 40, 16);
        this.bipedRightArm.addBox(-2.0F, -2.0F, -2.0F, 3, 12, 4, 0.0F);
        this.bipedRightArm.setRotationPoint(-5.0F, 2.5F, 0.0F);
        this.bipedLeftArm = new ModelRenderer(this, 32, 48);
        this.bipedLeftArm.addBox(-1.0F, -2.0F, -2.0F, 3, 12, 4, 0.0F);
        this.bipedLeftArm.setRotationPoint(5.0F, 2.5F, 0.0F);`
            : `// Braços padrão 4px herdados de ModelBiped`
        }

        // Acessório 3D na cabeça (${project.minecraft.hasChefHat3D ? "Chapéu de Chef" : "Coque / Cabelo 3D"})
        this.hairAccessory = new ModelRenderer(this, 32, 0);
        this.hairAccessory.addBox(-2.5F, -11.0F, -2.0F, 5, 3, 4, 0.0F);
        this.bipedHead.addChild(this.hairAccessory);

        // Detalhe 3D do avental da loja
        ${
          project.minecraft.hasApronLayer
            ? `this.apronPocket = new ModelRenderer(this, 16, 32);
        this.apronPocket.addBox(-4.0F, 0.0F, -2.25F, 8, 12, 4, 0.25F);
        this.bipedBody.addChild(this.apronPocket);`
            : "// Sem camada extra de avental"
        }
    }

    @Override
    public void setRotationAngles(float limbSwing, float limbSwingAmount, float ageInTicks, float netHeadYaw, float headPitch, float scaleFactor, Entity entityIn) {
        super.setRotationAngles(limbSwing, limbSwingAmount, ageInTicks, netHeadYaw, headPitch, scaleFactor, entityIn);

        int animState = 0;
        if (entityIn instanceof Entity${npc}) {
            animState = ((Entity${npc}) entityIn).getActiveAnimationState();
        }

        // Respiração suave em repouso (Idle)
        this.bipedRightArm.rotateAngleZ += MathHelper.cos(ageInTicks * 0.09F) * 0.04F + 0.04F;
        this.bipedLeftArm.rotateAngleZ -= MathHelper.cos(ageInTicks * 0.09F) * 0.04F + 0.04F;

        switch (animState) {
${animCases || "            default: break;"}
        }
    }
}
`;
}

export function buildMinecraftEntityJava(project: ModProject): string {
  const pkg = project.minecraft.modPackage;
  const npc = project.npcInternalName;

  const tradesCode = project.minecraft.trades
    .map(
      (t) =>
        `        recipeList.add(new MerchantRecipe(new ItemStack(Item.getByNameOrId("${t.buyItem}"), ${t.buyCount}), new ItemStack(Item.getByNameOrId("${t.sellItem}"), ${t.sellCount})));`
    )
    .join("\n");

  const dialogueArray = [
    project.dialogues.Introduction,
    project.dialogues.Mon,
    project.dialogues.Sat,
    project.dialogues.Rainy_Day_1,
  ]
    .map((line) => `"${line.replace(/\$[hslbuen]/g, "").replace(/#\$b#/g, " ").replace(/"/g, '\\"')}"`)
    .join(",\n        ");

  return `package ${pkg};

import net.minecraft.entity.EntityCreature;
import net.minecraft.entity.IMerchant;
import net.minecraft.entity.SharedMonsterAttributes;
import net.minecraft.entity.ai.*;
import net.minecraft.entity.player.EntityPlayer;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.util.EnumHand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.text.TextComponentString;
import net.minecraft.village.MerchantRecipe;
import net.minecraft.village.MerchantRecipeList;
import net.minecraft.world.World;
import javax.annotation.Nullable;

public class Entity${npc} extends EntityCreature implements IMerchant {
    private EntityPlayer buyingPlayer;
    private MerchantRecipeList recipeList;
    private int animState = 1;

    private static final String[] DIALOGUES = new String[] {
        ${dialogueArray}
    };

    public Entity${npc}(World worldIn) {
        super(worldIn);
        this.setSize(0.6F, 1.8F);
        this.setCustomNameTag("${project.npcDisplayName}");
        this.setAlwaysRenderNameTag(true);
    }

    @Override
    protected void initEntityAI() {
        this.tasks.addTask(0, new EntityAISwimming(this));
        this.tasks.addTask(1, new EntityAIWatchClosest(this, EntityPlayer.class, 8.0F));
        this.tasks.addTask(2, new EntityAIWanderAvoidWater(this, 0.45D));
        this.tasks.addTask(3, new EntityAILookIdle(this));
    }

    @Override
    protected void applyEntityAttributes() {
        super.applyEntityAttributes();
        this.getEntityAttribute(SharedMonsterAttributes.MAX_HEALTH).setBaseValue(20.0D);
        this.getEntityAttribute(SharedMonsterAttributes.MOVEMENT_SPEED).setBaseValue(0.32D);
    }

    public int getActiveAnimationState() {
        long time = this.world.getWorldTime() % 24000L;
        if (time < 3000L) return 1; // Cozinhando de manhã
        if (time < 11000L) return 2; // Atendendo na loja do térreo
        return 3; // Lendo receitas no 2º andar à noite
    }

    @Override
    public boolean processInteract(EntityPlayer player, EnumHand hand) {
        if (!this.world.isRemote && hand == EnumHand.MAIN_HAND) {
            String line = DIALOGUES[this.rand.nextInt(DIALOGUES.length)];
            player.sendMessage(new TextComponentString("<${project.npcDisplayName}> " + line));
            this.setCustomer(player);
            player.displayVillagerTradeGui(this);
        }
        return true;
    }

    @Override
    public void setCustomer(@Nullable EntityPlayer player) {
        this.buyingPlayer = player;
    }

    @Nullable
    @Override
    public EntityPlayer getCustomer() {
        return this.buyingPlayer;
    }

    @Nullable
    @Override
    public MerchantRecipeList getRecipes(EntityPlayer player) {
        if (this.recipeList == null) {
            this.recipeList = new MerchantRecipeList();
${tradesCode}
        }
        return this.recipeList;
    }

    @Override
    public void setRecipes(@Nullable MerchantRecipeList recipeList) {
        this.recipeList = recipeList;
    }

    @Override
    public void useRecipe(MerchantRecipe recipe) {}

    @Override
    public void verifySellingItem(ItemStack stack) {}

    @Override
    public World getWorld() {
        return this.world;
    }

    @Override
    public BlockPos getPos() {
        return new BlockPos(this);
    }
}
`;
}

export function buildMinecraftStructureJava(project: ModProject): string {
  const pkg = project.minecraft.modPackage;
  const npc = project.npcInternalName;

  return `package ${pkg};

import net.minecraft.block.BlockStairs;
import net.minecraft.init.Blocks;
import net.minecraft.util.EnumFacing;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.World;
import net.minecraft.world.chunk.IChunkProvider;
import net.minecraft.world.gen.IChunkGenerator;
import net.minecraftforge.fml.common.IWorldGenerator;
import java.util.Random;

/**
 * Gera a casa de 2 andares de ${project.npcDisplayName}:
 * 1º Andar (y=0..4): Loja "${project.building.shopName}" com balcão, fornalhas e porta
 * 2º Andar (y=5..9): Apartamento privado com cama, estantes e escada conectando os andares
 */
public class Structure${npc}TwoStoryShop implements IWorldGenerator {
    @Override
    public void generate(Random random, int chunkX, int chunkZ, World world, IChunkGenerator chunkGenerator, IChunkProvider chunkProvider) {
        if (world.provider.getDimension() == 0 && random.nextInt(180) == 0) {
            int x = chunkX * 16 + 4;
            int z = chunkZ * 16 + 4;
            int y = world.getHeight(x, z);
            if (y > 60 && world.getBlockState(new BlockPos(x, y - 1, z)).isFullBlock()) {
                buildTwoStoryBuilding(world, new BlockPos(x, y, z));
            }
        }
    }

    public void buildTwoStoryBuilding(World world, BlockPos origin) {
        int width = 9;
        int depth = 9;

        // 1º Andar: Loja & Cozinha (y=0..4) + 2º Andar: Apartamento (y=5..9)
        for (int dy = 0; dy <= 9; dy++) {
            for (int dx = 0; dx < width; dx++) {
                for (int dz = 0; dz < depth; dz++) {
                    BlockPos pos = origin.add(dx, dy, dz);
                    boolean isWall = dx == 0 || dx == width - 1 || dz == 0 || dz == depth - 1;
                    if (dy == 0 || dy == 5) {
                        world.setBlockState(pos, Blocks.PLANKS.getDefaultState());
                    } else if (dy == 9) {
                        world.setBlockState(pos, Blocks.BRICK_BLOCK.getDefaultState());
                    } else if (isWall) {
                        world.setBlockState(pos, dy < 5 ? Blocks.STONEBRICK.getDefaultState() : Blocks.PLANKS.getDefaultState());
                    } else {
                        world.setBlockToAir(pos);
                    }
                }
            }
        }

        // Porta de entrada da loja no térreo + balcão + fornalha
        world.setBlockToAir(origin.add(4, 1, 0));
        world.setBlockToAir(origin.add(4, 2, 0));
        world.setBlockState(origin.add(2, 1, 5), Blocks.FURNACE.getDefaultState());
        world.setBlockState(origin.add(3, 1, 5), Blocks.CRAFTING_TABLE.getDefaultState());
        world.setBlockState(origin.add(4, 1, 4), Blocks.OAK_FENCE.getDefaultState());

        // Escada conectando o 1º andar ao 2º andar
        for (int i = 1; i <= 4; i++) {
            world.setBlockState(
                origin.add(7, i, 3 + i),
                Blocks.OAK_STAIRS.getDefaultState().withProperty(BlockStairs.FACING, EnumFacing.SOUTH)
            );
            world.setBlockToAir(origin.add(7, 5, 3 + i));
        }

        // Móveis do 2º andar (Apartamento)
        world.setBlockState(origin.add(2, 6, 6), Blocks.BOOKSHELF.getDefaultState());
        world.setBlockState(origin.add(3, 6, 6), Blocks.BOOKSHELF.getDefaultState());
        world.setBlockState(origin.add(5, 6, 6), Blocks.TORCH.getDefaultState());

        // Invoca a NPC dentro da loja no térreo
        Entity${npc} npc = new Entity${npc}(world);
        npc.setPosition(origin.getX() + 4.5, origin.getY() + 1.0, origin.getZ() + 3.5);
        world.spawnEntity(npc);
    }
}
`;
}

export function buildMinecraftRenderJava(project: ModProject): string {
  const pkg = project.minecraft.modPackage;
  const npc = project.npcInternalName;
  const modId = project.minecraft.entityRegistryName;

  return `package ${pkg};

import net.minecraft.client.renderer.entity.RenderBiped;
import net.minecraft.client.renderer.entity.RenderManager;
import net.minecraft.util.ResourceLocation;

public class Render${npc} extends RenderBiped<Entity${npc}> {
    private static final ResourceLocation TEXTURE = new ResourceLocation(${npc}Mod.MODID, "textures/entity/${modId}.png");

    public Render${npc}(RenderManager renderManagerIn) {
        super(renderManagerIn, new Model${npc}(), 0.5F);
    }

    @Override
    protected ResourceLocation getEntityTexture(Entity${npc} entity) {
        return TEXTURE;
    }
}
`;
}

export function buildMcModInfo(project: ModProject): string {
  return JSON.stringify(
    [
      {
        modid: project.minecraft.entityRegistryName,
        name: `${project.npcDisplayName} - ${project.building.shopName}`,
        description: project.bio,
        version: project.version,
        mcversion: "1.12.2",
        authorList: [project.author || "Criador"],
        credits: "Gerado automaticamente via ValeMod Studio",
      },
    ],
    null,
    2
  );
}

export async function exportMinecraftModZip(
  project: ModProject,
  skinCanvas: HTMLCanvasElement
): Promise<void> {
  const zip = new JSZip();
  const npc = project.npcInternalName;
  const modId = project.minecraft.entityRegistryName;
  const pkgPath = project.minecraft.modPackage.replace(/\./g, "/");
  const root = zip.folder(`[Forge-1.12.2]_${npc}_Mod`);
  if (!root) return;

  root.file(`src/main/java/${pkgPath}/${npc}Mod.java`, buildMinecraftMainJava(project));
  root.file(`src/main/java/${pkgPath}/Model${npc}.java`, buildMinecraftModelJava(project));
  root.file(`src/main/java/${pkgPath}/Entity${npc}.java`, buildMinecraftEntityJava(project));
  root.file(`src/main/java/${pkgPath}/Render${npc}.java`, buildMinecraftRenderJava(project));
  root.file(
    `src/main/java/${pkgPath}/Structure${npc}TwoStoryShop.java`,
    buildMinecraftStructureJava(project)
  );
  root.file("src/main/resources/mcmod.info", buildMcModInfo(project));

  const skinBlob = await canvasToBlob(skinCanvas);
  root.file(`src/main/resources/assets/${modId}/textures/entity/${modId}.png`, skinBlob);

  root.file(
    "LEIA-ME.txt",
    `=== Mod Minecraft Java 1.12.2 (Forge 14.23.5) — ${project.npcDisplayName} ===\n\n` +
      `Arquivos gerados:\n` +
      `- Modelo 3D Java (Model${npc}.java) com animações personalizadas\n` +
      `- Entidade com trocas da loja e falas (Entity${npc}.java)\n` +
      `- Estrutura Casa 2 Andares (Structure${npc}TwoStoryShop.java)\n` +
      `- Textura Skin 64x64 (${modId}.png)\n\n` +
      `Copie a pasta src/ para seu workspace ForgeGradle 1.12.2 e execute './gradlew build'.\n`
  );

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `[MC-1.12.2]_${npc}_Mod.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
