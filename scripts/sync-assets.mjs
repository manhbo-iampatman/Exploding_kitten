import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const unityAssetsRoot = path.resolve(webRoot, '..', 'Assets', '_EK2', 'ImportedAssets');
const outRoot = path.resolve(webRoot, 'public', 'assets');

const FORBIDDEN = ['shadowcaster', 'balleffector', 'boxeffector'];
function isForbidden(name) {
  const low = name.toLowerCase();
  return FORBIDDEN.some((f) => low.includes(f));
}

const subDirs = ['cards', 'avatars', 'emotes', 'models', 'textures', 'vfx', 'audio'];
for (const d of subDirs) {
  fs.mkdirSync(path.join(outRoot, d), { recursive: true });
}

let copiedCount = 0;
let totalBytes = 0;

function copyAsset(srcCategory, srcFile, dstSubDir, dstFile = srcFile) {
  if (isForbidden(srcFile) || isForbidden(dstFile)) {
    throw new Error(`Refusing forbidden asset: ${srcFile}`);
  }
  const srcPath = path.join(unityAssetsRoot, srcCategory, srcFile);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing source asset: ${srcPath}`);
  }
  const dstPath = path.join(outRoot, dstSubDir, dstFile);
  fs.copyFileSync(srcPath, dstPath);
  copiedCount++;
  totalBytes += fs.statSync(dstPath).size;
}

// 1. Cards: all 5 themed card backs + all curated DeckInfoCardPreview_*.png faces
const cardFiles = [
  'CardBack_GameNight.png',
  'CardBack_BeachDay.png',
  'Cardback_WinterHavoc.png',
  'CardBack_KitchenChaos.png',
  'CardBack_SeanceSession.png',
  'DeckInfoCardPreview_ExplodingKitten01.png',
  'DeckInfoCardPreview_ExplodingKitten02.png',
  'DeckInfoCardPreview_ExplodingKitten03.png',
  'DeckInfoCardPreview_ExplodingKitten04.png',
  'DeckInfoCardPreview_ExplodingKitten05.png',
  'DeckInfoCardPreview_Defuse01.png',
  'DeckInfoCardPreview_Defuse02.png',
  'DeckInfoCardPreview_Defuse03.png',
  'DeckInfoCardPreview_Defuse04.png',
  'DeckInfoCardPreview_Defuse05.png',
  'DeckInfoCardPreview_Defuse06.png',
  'DeckInfoCardPreview_Nope01.png',
  'DeckInfoCardPreview_Nope02.png',
  'DeckInfoCardPreview_Nope03.png',
  'DeckInfoCardPreview_Nope04.png',
  'DeckInfoCardPreview_Nope05.png',
  'DeckInfoCardPreview_Attack01.png',
  'DeckInfoCardPreview_Attack02.png',
  'DeckInfoCardPreview_Attack03.png',
  'DeckInfoCardPreview_Attack04.png',
  'DeckInfoCardPreview_Skip01.png',
  'DeckInfoCardPreview_Skip02.png',
  'DeckInfoCardPreview_Skip03.png',
  'DeckInfoCardPreview_Skip04.png',
  'DeckInfoCardPreview_Favor01.png',
  'DeckInfoCardPreview_Favor02.png',
  'DeckInfoCardPreview_Favor03.png',
  'DeckInfoCardPreview_Favor04.png',
  'DeckInfoCardPreview_Shuffle01.png',
  'DeckInfoCardPreview_Shuffle02.png',
  'DeckInfoCardPreview_Shuffle03.png',
  'DeckInfoCardPreview_Shuffle04.png',
  'DeckInfoCardPreview_SeeTheFuture01.png',
  'DeckInfoCardPreview_SeeTheFuture02.png',
  'DeckInfoCardPreview_SeeTheFuture03.png',
  'DeckInfoCardPreview_SeeTheFuture04.png',
  'DeckInfoCardPreview_SeeTheFuture05.png',
  'DeckInfoCardPreview_SeeTheFuture06.png',
  'DeckInfoCardPreview_Tacocat01.png',
  'DeckInfoCardPreview_Cattermelon01.png',
  'DeckInfoCardPreview_HairyPotatoCat01.png',
  'DeckInfoCardPreview_BeardCat01.png',
  'DeckInfoCardPreview_RainbowRalphingCat01.png',
  'DeckInfoCardPreview_FeralCat01.png',
  'DeckInfoCardPreview_ImplodingKitten01.png',
  'DeckInfoCardPreview_Reverse01.png',
  'DeckInfoCardPreview_Reverse02.png',
  'DeckInfoCardPreview_Reverse03.png',
  'DeckInfoCardPreview_Reverse04.png',
  'DeckInfoCardPreview_DrawFromTheBottom01.png',
  'DeckInfoCardPreview_DrawFromTheBottom02.png',
  'DeckInfoCardPreview_DrawFromTheBottom03.png',
  'DeckInfoCardPreview_DrawFromTheBottom04.png',
  'DeckInfoCardPreview_TargetedAttack01.png',
  'DeckInfoCardPreview_TargetedAttack02.png',
  'DeckInfoCardPreview_TargetedAttack03.png',
  'DeckInfoCardPreview_AlterTheFuture01.png',
  'DeckInfoCardPreview_AlterTheFuture02.png',
  'DeckInfoCardPreview_AlterTheFuture03.png',
  'DeckInfoCardPreview_AlterTheFuture04.png',
  'DeckInfoCardPreview_StreakingKitten01.png',
  'DeckInfoCardPreview_SuperSkip01.png',
  'DeckInfoCardPreview_CatomicBomb01.png',
  'DeckInfoCardPreview_SwapTopAndBottom01.png',
];
for (const f of cardFiles) {
  copyAsset('Cards', f, 'cards');
}

// 2. Avatars: all 15 HD 280x280 cat character busts + frame highlights
const avatarFiles = [
  'OutfitPickerOptionGameNightCat.png',
  'OutfitPickerOptionGameNightChips.png',
  'OutfitPickerOptionGameNightDog.png',
  'OutfitPickerOptionGameNightGameBoy.png',
  'OutfitPickerOptionGameNightMVK.png',
  'OutfitPickerOptionGameNightRolls.png',
  'OutfitPickerOptionGameNightToiletPaper.png',
  'OutfitPickerOptionBeachDayCoconut.png',
  'OutfitPickerOptionBeachDaySeagull.png',
  'OutfitPickerOptionWinterHavocPresent.png',
  'OutfitPickerOptionWinterHavocSnowglobe.png',
  'OutfitPickerOptionKitchenChaosPizza.png',
  'OutfitPickerOptionKitchenChaosSponge.png',
  'OutfitPickerOptionSeanceSessionCauldron.png',
  'OutfitPickerOptionSeanceSessionTeller.png',
  'AvatarFrameBg.png',
  'AvatarFrameSelected.png',
  'AvatarTurnHighlight_Bg.png',
];
for (const f of avatarFiles) {
  copyAsset('Avatars', f, 'avatars');
}

// 3. Emotes: standalone HD single-frame cat/candle emojis + bubble
const emoteFiles = [
  'cat_amused.png',
  'cat_nervous.png',
  'candle_revenge.png',
  'cat_cool.png',
  'cat_sad.png',
  'cat_revenge.png',
  'cat_greatjob.png',
  'EmojiBubble.png',
  'BtnEmojiDefault.png',
];
for (const f of emoteFiles) {
  copyAsset('Avatars', f, 'emotes');
}

// 4. Models: lean .obj files ONLY for fast native Three.js OBJLoader
const modelEntries = [
  ['Combined Mesh (root_ scene).obj', 'Combined_Mesh_Root_Scene.obj'],
  ['Floor.obj', 'Floor.obj'],
  ['SmartCombine_10.obj', 'SmartCombine_10.obj'],
  ['GE_Frontend_Bed.obj', 'GE_Frontend_Bed.obj'],
  ['GE_Frontend_Radio.obj', 'GE_Frontend_Radio.obj'],
  ['ek_frontend_lightshaft.obj', 'ek_frontend_lightshaft.obj'],
  ['catghost.obj', 'catghost.obj'],
  ['worm03.obj', 'worm03.obj'],
  ['GE_Explodometer.obj', 'GE_Explodometer.obj'],
  ['GE_Explodometer_Glow.obj', 'GE_Explodometer_Glow.obj'],
  ['BD_Location_Ocean.obj', 'BD_Location_Ocean.obj'],
  ['BD_Location_Props_01.obj', 'BD_Location_Props_01.obj'],
  ['BD_Location_Props_02.obj', 'BD_Location_Props_02.obj'],
  ['BD_Location_Props_03.obj', 'BD_Location_Props_03.obj'],
  ['BD_Location_Props_04.obj', 'BD_Location_Props_04.obj'],
  ['BD_Location_Props_05.obj', 'BD_Location_Props_05.obj'],
  ['GN_Location_CatShadow.obj', 'GN_Location_CatShadow.obj'],
  ['WH_Location_Props02.obj', 'WH_Location_Props02.obj'],
  ['WH_Location_not_a_furby.obj', 'WH_Location_not_a_furby.obj'],
  ['WH_train_02.obj', 'WH_train_02.obj'],
  ['KC_Bubbles.obj', 'KC_Bubbles.obj'],
  ['KC_TapWater.obj', 'KC_TapWater.obj'],
  ['KC_WaterRipples.obj', 'KC_WaterRipples.obj'],
  ['card.obj', 'card.obj'],
  ['cardGlow.obj', 'cardGlow.obj'],
  ['GE_FX_Shockwave.obj', 'GE_FX_Shockwave.obj'],
  // All 18 3D Arm .obj meshes
  ['GN_Arm_Cat.obj', 'GN_Arm_Cat.obj'],
  ['GN_Arm_Chips.obj', 'GN_Arm_Chips.obj'],
  ['GN_Arm_Dog.obj', 'GN_Arm_Dog.obj'],
  ['GN_Arm_Gameboy.obj', 'GN_Arm_Gameboy.obj'],
  ['GN_Arm_MVK.obj', 'GN_Arm_MVK.obj'],
  ['GN_Arm_NintendoPanda.obj', 'GN_Arm_NintendoPanda.obj'],
  ['GN_Arm_PlaystationGrumpyCat.obj', 'GN_Arm_PlaystationGrumpyCat.obj'],
  ['GN_Arm_Rolls.obj', 'GN_Arm_Rolls.obj'],
  ['GN_Arm_ToiletPaper.obj', 'GN_Arm_ToiletPaper.obj'],
  ['GN_Arm_XboxCalicoCat.obj', 'GN_Arm_XboxCalicoCat.obj'],
  ['BD_Arm_CoconutDrink.obj', 'BD_Arm_CoconutDrink.obj'],
  ['BD_Arm_Seagull.obj', 'BD_Arm_Seagull.obj'],
  ['WH_Arm_Present.obj', 'WH_Arm_Present.obj'],
  ['WH_Arm_SnowGlobe.obj', 'WH_Arm_SnowGlobe.obj'],
  ['KC_Arm_Pizza.obj', 'KC_Arm_Pizza.obj'],
  ['KC_Arm_Sponge.obj', 'KC_Arm_Sponge.obj'],
  ['SS_Arm_Fortune.obj', 'SS_Arm_Fortune.obj'],
  ['SS_Arm_Goopy.obj', 'SS_Arm_Goopy.obj'],
];
for (const [srcName, dstName] of modelEntries) {
  copyAsset('Models', srcName, 'models', dstName);
}

// 5. Textures: palette + all 15 arm pattern textures + Explodometer & room accents
const textureFiles = [
  'GE_ColourMap_Tex.png',
  'GN_Arm_Cat_Pattern_Tex.png',
  'GN_Arm_Chips_Pattern_Tex.png',
  'GN_Arm_Dog_Pattern_Tex.png',
  'GN_Arm_MVK_Pattern_Tex.png',
  'GN_Arm_NintendoPanda_Pattern_Tex.png',
  'GN_Arm_PlaystationGrumpy_Pattern_Tex.png',
  'GN_Arm_Rolls_Pattern_Tex.png',
  'GN_Arm_ToiletPaper_Pattern_Tex.png',
  'GN_Arm_XboxCalico_Pattern_Tex.png',
  'BD_Arm_Coconut_Pattern_Tex.png',
  'WH_Arm_Present_Pattern_tex.png',
  'KC_Arm_Pizza_Pattern_Tex.png',
  'KC_Arm_Sponge_Pattern_Tex.png',
  'SS_Arm_Fortune.png',
  'SS_Arm_Goopy_Pattern_Tex.png',
  'GE_GlowGradient.png',
  'SS_FX_Ghost.png',
  'SS_FX_candleFlame.png',
  'ImgExplodometerBase.png',
  'ImgExplodometerPointer.png',
  'WH_Location_Props03_tex.png',
];
for (const f of textureFiles) {
  copyAsset('Textures', f, 'textures');
}

// 6. VFX: curated *.fla._Atlas_.png + flipbook sprite sheets for all 18 VfxTypes
const vfxFiles = [
  'GE_FX_CardSparksFlipbook.png',
  'GE_FX_CardDefuseFlipbook.png',
  'GE_FX_ReverseSwirl.png',
  'GE_FX_Shockwave_tex.png',
  'Shuffle_Abracrab.fla._Atlas_.png',
  'STF_AnglerPig.fla._Atlas_.png',
  'Attack_BackHair.fla._Atlas_.png',
  'Skip_Bunnyraptor.fla._Atlas_.png',
  'Favor_HorseRide.fla._Atlas_.png',
  'Nope_Ninja.fla._Atlas_.png',
  'Nope_Jackanope.fla._Atlas_.png',
  'Cat_TacoCat.fla._Atlas_.png',
  'ExpKitten_NuclearBomb.fla._Atlas_.png',
  'Defuse_Laser.fla._Atlas_.png',
  'ImpKitten_Default.fla._Atlas_.png',
  'ATF_TimeTravel.fla._Atlas_.png',
  'TAttack_Hamster.fla._Atlas_.png',
  'CBomb_Nuclear.fla._Atlas_.png',
  'SSKip_Science.fla._Atlas_.png',
];
for (const f of vfxFiles) {
  copyAsset('VFX', f, 'vfx');
}

// 7. Audio: all 24 SfxTypes + Menu & 5 Theme Music tracks
const audioFiles = [
  'Hub_Button_Positive.wav',
  'Hub_Button_Negative.wav',
  'SFX_CardDraw.ogg',
  'SFX_CardPlay.ogg',
  'SFX_CardHover.ogg',
  'SFX_Shuffle.ogg',
  'SFX_Nope.ogg',
  'SFX_Yup.ogg',
  'SFX_Countdown.ogg',
  'SFX_ExplodingKittenFuse.ogg',
  'SFX_ExplodingKittenExplosion.ogg',
  'SFX_ExplodingKittenDefuse.ogg',
  'SFX_AttackStart.ogg',
  'SFX_Skip.ogg',
  'SFX_SeeTheFuture.ogg',
  'SFX_TwoOfAKind.ogg',
  'SFX_PlayerTurnAnnouncement.ogg',
  'SFX_ScoreWin.ogg',
  'SFX_ScoreLose.ogg',
  'SFX_ImplodingKittenFaceDown.ogg',
  'SFX_ImplodingKittenImplosion.ogg',
  'SFX_Reverse.ogg',
  'SFX_AlterTheFuture.ogg',
  'SFX_StreakingKitten.ogg',
  'SFX_CatomicBomb.ogg',
  'SFX_Emoji.ogg',
  'SFX_SuperSkip.ogg',
  'SFX_SwapTopAndBottom.ogg',
  'Music_FrontEnd_Loop.ogg',
  'Music_Gameplay_A.ogg',
  'Music_Gameplay_B.ogg',
  'Music_Gameplay_C.ogg',
  'Music_Gameplay_D.ogg',
  'Music_Gameplay_E.ogg',
];
for (const f of audioFiles) {
  copyAsset('Audio', f, 'audio');
}

const mb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`Synced ${copiedCount} curated Web3D assets (${mb} MB) into public/assets/`);
