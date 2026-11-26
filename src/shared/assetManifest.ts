import type { CardType, EmoteType, SfxType, ThemeType, VfxType } from './types';

export interface CardMetaInfo {
  title: string;
  subtitle: string;
  accentHex: string;
  isCat: boolean;
  canBeNoped: boolean;
  isPassive?: boolean;
  isBomb?: boolean;
}

export interface AvatarManifestItem {
  id: string;
  name: string;
  url: string;
  theme: ThemeType;
}

export interface ArmManifestItem {
  id: string;
  name: string;
  theme: ThemeType;
  objUrl: string;
  texUrl: string;
}

export interface EmoteManifestItem {
  type: EmoteType;
  label: string;
  emoji: string;
  url: string;
}

export const DEFAULT_PALETTE_URL = '/assets/textures/GE_ColourMap_Tex.png';

export const SCENE_MODELS = {
  roomShell: '/assets/models/Combined_Mesh_Root_Scene.obj',
  floor: '/assets/models/Floor.obj',
  bed: '/assets/models/GE_Frontend_Bed.obj',
  radio: '/assets/models/GE_Frontend_Radio.obj',
  smartCombine: '/assets/models/SmartCombine_10.obj',
  lightshaft: '/assets/models/ek_frontend_lightshaft.obj',
  catGhost: '/assets/models/catghost.obj',
  worm: '/assets/models/worm03.obj',
  explodometer: '/assets/models/GE_Explodometer.obj',
  explodometerGlow: '/assets/models/GE_Explodometer_Glow.obj',
  shockwave: '/assets/models/GE_FX_Shockwave.obj',
  themes: {
    GameNight: ['/assets/models/GN_Location_CatShadow.obj'],
    BeachDay: [
      '/assets/models/BD_Location_Ocean.obj',
      '/assets/models/BD_Location_Props_01.obj',
      '/assets/models/BD_Location_Props_02.obj',
      '/assets/models/BD_Location_Props_04.obj',
      '/assets/models/BD_Location_Props_05.obj',
    ],
    WinterHavoc: [
      '/assets/models/WH_Location_Props02.obj',
      '/assets/models/WH_Location_not_a_furby.obj',
      '/assets/models/WH_train_02.obj',
    ],
    KitchenChaos: [
      '/assets/models/KC_Bubbles.obj',
      '/assets/models/KC_TapWater.obj',
      '/assets/models/KC_WaterRipples.obj',
    ],
    SeanceSession: ['/assets/models/catghost.obj'],
  } as Record<ThemeType, string[]>,
} as const;

export const CARD_META: Record<CardType, CardMetaInfo> = {
  ExplodingKitten: {
    title: 'Mèo Nổ',
    subtitle: 'Dính là bay màu ngay nếu không có Gỡ Bom!',
    accentHex: '#eb3324',
    isCat: false,
    canBeNoped: false,
    isBomb: true,
  },
  Defuse: {
    title: 'Gỡ Bom',
    subtitle: 'Hóa giải Mèo Nổ và lén gài lại vào cọc bài',
    accentHex: '#3dcc4d',
    isCat: false,
    canBeNoped: false,
  },
  Nope: {
    title: 'Không! (Nope)',
    subtitle: 'Chặn đứng mọi lá hành động hoặc Combo vừa đánh',
    accentHex: '#e02438',
    isCat: false,
    canBeNoped: true,
  },
  Attack: {
    title: 'Tấn Công',
    subtitle: 'Kết thúc lượt không cần rút, ép người kế đi +2 lượt',
    accentHex: '#f5801f',
    isCat: false,
    canBeNoped: true,
  },
  Skip: {
    title: 'Bỏ Lượt',
    subtitle: 'Kết thúc ngay 1 lượt mà không cần rút bài',
    accentHex: '#2e8ff2',
    isCat: false,
    canBeNoped: true,
  },
  Favor: {
    title: 'Xin Xỏ',
    subtitle: 'Ép 1 người chơi khác phải tự chọn dâng 1 lá bài',
    accentHex: '#4b5669',
    isCat: false,
    canBeNoped: true,
  },
  Shuffle: {
    title: 'Xào Bài',
    subtitle: 'Xào trộn tung cọc bài rút ngẫu nhiên',
    accentHex: '#d6a64d',
    isCat: false,
    canBeNoped: true,
  },
  SeeTheFuture: {
    title: 'Xem Tương Lai',
    subtitle: 'Nhìn lén 3 lá đầu tiên trên đỉnh cọc bài',
    accentHex: '#e038ad',
    isCat: false,
    canBeNoped: true,
  },
  Tacocat: {
    title: 'Mèo Taco',
    subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ',
    accentHex: '#f2c22e',
    isCat: true,
    canBeNoped: true,
  },
  Cattermelon: {
    title: 'Mèo Dưa Hấu',
    subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ',
    accentHex: '#59c247',
    isCat: true,
    canBeNoped: true,
  },
  HairyPotatoCat: {
    title: 'Mèo Khoai Tây',
    subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ',
    accentHex: '#b88047',
    isCat: true,
    canBeNoped: true,
  },
  BeardCat: {
    title: 'Mèo Râu Xồm',
    subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ',
    accentHex: '#8f85a3',
    isCat: true,
    canBeNoped: true,
  },
  RainbowRalphingCat: {
    title: 'Mèo Cầu Vồng',
    subtitle: 'Ghép 2 hoặc 3 lá giống nhau để chôm bài đối thủ',
    accentHex: '#945ceb',
    isCat: true,
    canBeNoped: true,
  },
  FeralCat: {
    title: 'Mèo Hoang',
    subtitle: 'Lá đa năng ghép được với bất kỳ loài Mèo nào',
    accentHex: '#f57047',
    isCat: true,
    canBeNoped: true,
  },
  ImplodingKitten: {
    title: 'Mèo Sập Hầm',
    subtitle: 'Lần 1 lật ngửa nhét lại; lần 2 rút trúng nổ không thể gỡ!',
    accentHex: '#8a29e0',
    isCat: false,
    canBeNoped: false,
    isBomb: true,
  },
  Reverse: {
    title: 'Đảo Chiều',
    subtitle: 'Đổi ngược chiều vòng đánh và kết thúc 1 lượt',
    accentHex: '#33c2ad',
    isCat: false,
    canBeNoped: true,
  },
  DrawFromTheBottom: {
    title: 'Rút Đáy',
    subtitle: 'Rút lá dưới đáy cọc bài thay vì trên đỉnh',
    accentHex: '#ad57c7',
    isCat: false,
    canBeNoped: true,
  },
  TargetedAttack: {
    title: 'Chỉ Mặt Tấn Công',
    subtitle: 'Chỉ định thẳng bất kỳ ai trên bàn chịu +2 lượt',
    accentHex: '#fa5229',
    isCat: false,
    canBeNoped: true,
  },
  AlterTheFuture: {
    title: 'Sửa Tương Lai',
    subtitle: 'Xem 3 lá đầu và tự tay xếp lại thứ tự',
    accentHex: '#c23deb',
    isCat: false,
    canBeNoped: true,
  },
  StreakingKitten: {
    title: 'Mèo Ôm Bom',
    subtitle: 'Cầm trên tay giúp giữ ngầm 1 Mèo Nổ không bị nổ!',
    accentHex: '#fa9e24',
    isCat: false,
    canBeNoped: false,
    isPassive: true,
  },
  SuperSkip: {
    title: 'Siêu Bỏ Lượt',
    subtitle: 'Thoát sạch toàn bộ số lượt đang bị Tấn Công cộng dồn',
    accentHex: '#24b8fa',
    isCat: false,
    canBeNoped: true,
  },
  CatomicBomb: {
    title: 'Bom Hạt Nhân Mèo',
    subtitle: 'Gom sạch Mèo Nổ trong cọc bài dồn hết lên đỉnh!',
    accentHex: '#f2cc1f',
    isCat: false,
    canBeNoped: true,
  },
  SwapTopAndBottom: {
    title: 'Tráo Đầu Đuôi',
    subtitle: 'Đổi chỗ lá trên đỉnh và lá dưới đáy cọc bài',
    accentHex: '#61ad7a',
    isCat: false,
    canBeNoped: true,
  },
};

export const CARDBACK_SPRITES: Record<ThemeType, string> = {
  GameNight: '/assets/cards/CardBack_GameNight.png',
  BeachDay: '/assets/cards/CardBack_BeachDay.png',
  WinterHavoc: '/assets/cards/Cardback_WinterHavoc.png',
  KitchenChaos: '/assets/cards/CardBack_KitchenChaos.png',
  SeanceSession: '/assets/cards/CardBack_SeanceSession.png',
};

export const CARD_SPRITES: Record<CardType, string[]> = {
  ExplodingKitten: [
    '/assets/cards/DeckInfoCardPreview_ExplodingKitten01.png',
    '/assets/cards/DeckInfoCardPreview_ExplodingKitten02.png',
    '/assets/cards/DeckInfoCardPreview_ExplodingKitten03.png',
    '/assets/cards/DeckInfoCardPreview_ExplodingKitten04.png',
    '/assets/cards/DeckInfoCardPreview_ExplodingKitten05.png',
  ],
  Defuse: [
    '/assets/cards/DeckInfoCardPreview_Defuse01.png',
    '/assets/cards/DeckInfoCardPreview_Defuse02.png',
    '/assets/cards/DeckInfoCardPreview_Defuse03.png',
    '/assets/cards/DeckInfoCardPreview_Defuse04.png',
    '/assets/cards/DeckInfoCardPreview_Defuse05.png',
    '/assets/cards/DeckInfoCardPreview_Defuse06.png',
  ],
  Nope: [
    '/assets/cards/DeckInfoCardPreview_Nope01.png',
    '/assets/cards/DeckInfoCardPreview_Nope02.png',
    '/assets/cards/DeckInfoCardPreview_Nope03.png',
    '/assets/cards/DeckInfoCardPreview_Nope04.png',
    '/assets/cards/DeckInfoCardPreview_Nope05.png',
  ],
  Attack: [
    '/assets/cards/DeckInfoCardPreview_Attack01.png',
    '/assets/cards/DeckInfoCardPreview_Attack02.png',
    '/assets/cards/DeckInfoCardPreview_Attack03.png',
    '/assets/cards/DeckInfoCardPreview_Attack04.png',
  ],
  Skip: [
    '/assets/cards/DeckInfoCardPreview_Skip01.png',
    '/assets/cards/DeckInfoCardPreview_Skip02.png',
    '/assets/cards/DeckInfoCardPreview_Skip03.png',
    '/assets/cards/DeckInfoCardPreview_Skip04.png',
  ],
  Favor: [
    '/assets/cards/DeckInfoCardPreview_Favor01.png',
    '/assets/cards/DeckInfoCardPreview_Favor02.png',
    '/assets/cards/DeckInfoCardPreview_Favor03.png',
    '/assets/cards/DeckInfoCardPreview_Favor04.png',
  ],
  Shuffle: [
    '/assets/cards/DeckInfoCardPreview_Shuffle01.png',
    '/assets/cards/DeckInfoCardPreview_Shuffle02.png',
    '/assets/cards/DeckInfoCardPreview_Shuffle03.png',
    '/assets/cards/DeckInfoCardPreview_Shuffle04.png',
  ],
  SeeTheFuture: [
    '/assets/cards/DeckInfoCardPreview_SeeTheFuture01.png',
    '/assets/cards/DeckInfoCardPreview_SeeTheFuture02.png',
    '/assets/cards/DeckInfoCardPreview_SeeTheFuture03.png',
    '/assets/cards/DeckInfoCardPreview_SeeTheFuture04.png',
    '/assets/cards/DeckInfoCardPreview_SeeTheFuture05.png',
    '/assets/cards/DeckInfoCardPreview_SeeTheFuture06.png',
  ],
  Tacocat: ['/assets/cards/DeckInfoCardPreview_Tacocat01.png'],
  Cattermelon: ['/assets/cards/DeckInfoCardPreview_Cattermelon01.png'],
  HairyPotatoCat: ['/assets/cards/DeckInfoCardPreview_HairyPotatoCat01.png'],
  BeardCat: ['/assets/cards/DeckInfoCardPreview_BeardCat01.png'],
  RainbowRalphingCat: ['/assets/cards/DeckInfoCardPreview_RainbowRalphingCat01.png'],
  FeralCat: ['/assets/cards/DeckInfoCardPreview_FeralCat01.png'],
  ImplodingKitten: ['/assets/cards/DeckInfoCardPreview_ImplodingKitten01.png'],
  Reverse: [
    '/assets/cards/DeckInfoCardPreview_Reverse01.png',
    '/assets/cards/DeckInfoCardPreview_Reverse02.png',
    '/assets/cards/DeckInfoCardPreview_Reverse03.png',
    '/assets/cards/DeckInfoCardPreview_Reverse04.png',
  ],
  DrawFromTheBottom: [
    '/assets/cards/DeckInfoCardPreview_DrawFromTheBottom01.png',
    '/assets/cards/DeckInfoCardPreview_DrawFromTheBottom02.png',
    '/assets/cards/DeckInfoCardPreview_DrawFromTheBottom03.png',
    '/assets/cards/DeckInfoCardPreview_DrawFromTheBottom04.png',
  ],
  TargetedAttack: [
    '/assets/cards/DeckInfoCardPreview_TargetedAttack01.png',
    '/assets/cards/DeckInfoCardPreview_TargetedAttack02.png',
    '/assets/cards/DeckInfoCardPreview_TargetedAttack03.png',
  ],
  AlterTheFuture: [
    '/assets/cards/DeckInfoCardPreview_AlterTheFuture01.png',
    '/assets/cards/DeckInfoCardPreview_AlterTheFuture02.png',
    '/assets/cards/DeckInfoCardPreview_AlterTheFuture03.png',
    '/assets/cards/DeckInfoCardPreview_AlterTheFuture04.png',
  ],
  StreakingKitten: ['/assets/cards/DeckInfoCardPreview_StreakingKitten01.png'],
  SuperSkip: ['/assets/cards/DeckInfoCardPreview_SuperSkip01.png'],
  CatomicBomb: ['/assets/cards/DeckInfoCardPreview_CatomicBomb01.png'],
  SwapTopAndBottom: ['/assets/cards/DeckInfoCardPreview_SwapTopAndBottom01.png'],
};

export const AVATAR_LIST: readonly AvatarManifestItem[] = [
  { id: 'gn_cat', name: 'Hoàng Thượng Mập', url: '/assets/avatars/OutfitPickerOptionGameNightCat.png', theme: 'GameNight' },
  { id: 'gn_mvk', name: 'Chiến Binh Viking', url: '/assets/avatars/OutfitPickerOptionGameNightMVK.png', theme: 'GameNight' },
  { id: 'gn_chips', name: 'Mèo Nghiện Bim Bim', url: '/assets/avatars/OutfitPickerOptionGameNightChips.png', theme: 'GameNight' },
  { id: 'gn_dog', name: 'Cún Đội Lốt Mèo', url: '/assets/avatars/OutfitPickerOptionGameNightDog.png', theme: 'GameNight' },
  { id: 'gn_gameboy', name: 'Mèo Điện Tử 4 Nút', url: '/assets/avatars/OutfitPickerOptionGameNightGameBoy.png', theme: 'GameNight' },
  { id: 'gn_rolls', name: 'Mèo Bánh Cuộn', url: '/assets/avatars/OutfitPickerOptionGameNightRolls.png', theme: 'GameNight' },
  { id: 'gn_tp', name: 'Xác Ướp Giấy Cuộn', url: '/assets/avatars/OutfitPickerOptionGameNightToiletPaper.png', theme: 'GameNight' },
  { id: 'bd_coconut', name: 'Mèo Dừa Biển', url: '/assets/avatars/OutfitPickerOptionBeachDayCoconut.png', theme: 'BeachDay' },
  { id: 'bd_seagull', name: 'Hải Âu Đạo Chích', url: '/assets/avatars/OutfitPickerOptionBeachDaySeagull.png', theme: 'BeachDay' },
  { id: 'wh_present', name: 'Mèo Hộp Quà', url: '/assets/avatars/OutfitPickerOptionWinterHavocPresent.png', theme: 'WinterHavoc' },
  { id: 'wh_snowglobe', name: 'Mèo Cầu Tuyết', url: '/assets/avatars/OutfitPickerOptionWinterHavocSnowglobe.png', theme: 'WinterHavoc' },
  { id: 'kc_pizza', name: 'Mèo Đầu Bếp', url: '/assets/avatars/OutfitPickerOptionKitchenChaosPizza.png', theme: 'KitchenChaos' },
  { id: 'kc_sponge', name: 'Mèo Bọt Biển', url: '/assets/avatars/OutfitPickerOptionKitchenChaosSponge.png', theme: 'KitchenChaos' },
  { id: 'ss_cauldron', name: 'Mèo Phù Thủy', url: '/assets/avatars/OutfitPickerOptionSeanceSessionCauldron.png', theme: 'SeanceSession' },
  { id: 'ss_teller', name: 'Mèo Pháp Sư', url: '/assets/avatars/OutfitPickerOptionSeanceSessionTeller.png', theme: 'SeanceSession' },
];

export const ARM_LIST: readonly ArmManifestItem[] = [
  {
    id: 'gn_cat',
    name: 'Tay Mèo Cam',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_Cat.obj',
    texUrl: '/assets/textures/GN_Arm_Cat_Pattern_Tex.png',
  },
  {
    id: 'gn_chips',
    name: 'Tay Bốc Bim Bim',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_Chips.obj',
    texUrl: '/assets/textures/GN_Arm_Chips_Pattern_Tex.png',
  },
  {
    id: 'gn_dog',
    name: 'Tay Cún Bông',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_Dog.obj',
    texUrl: '/assets/textures/GN_Arm_Dog_Pattern_Tex.png',
  },
  {
    id: 'gn_gameboy',
    name: 'Tay Máy Gameboy',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_Gameboy.obj',
    texUrl: '/assets/textures/GE_ColourMap_Tex.png',
  },
  {
    id: 'gn_mvk',
    name: 'Tay Giáp Viking',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_MVK.obj',
    texUrl: '/assets/textures/GN_Arm_MVK_Pattern_Tex.png',
  },
  {
    id: 'gn_panda',
    name: 'Tay Gấu Trúc Game Thủ',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_NintendoPanda.obj',
    texUrl: '/assets/textures/GN_Arm_NintendoPanda_Pattern_Tex.png',
  },
  {
    id: 'gn_grumpy',
    name: 'Tay Mèo Quạu',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_PlaystationGrumpyCat.obj',
    texUrl: '/assets/textures/GN_Arm_PlaystationGrumpy_Pattern_Tex.png',
  },
  {
    id: 'gn_rolls',
    name: 'Tay Bánh Quế',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_Rolls.obj',
    texUrl: '/assets/textures/GN_Arm_Rolls_Pattern_Tex.png',
  },
  {
    id: 'gn_tp',
    name: 'Tay Quấn Giấy',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_ToiletPaper.obj',
    texUrl: '/assets/textures/GN_Arm_ToiletPaper_Pattern_Tex.png',
  },
  {
    id: 'gn_calico',
    name: 'Tay Mèo Tam Thể',
    theme: 'GameNight',
    objUrl: '/assets/models/GN_Arm_XboxCalicoCat.obj',
    texUrl: '/assets/textures/GN_Arm_XboxCalico_Pattern_Tex.png',
  },
  {
    id: 'bd_coconut',
    name: 'Tay Ly Dừa',
    theme: 'BeachDay',
    objUrl: '/assets/models/BD_Arm_CoconutDrink.obj',
    texUrl: '/assets/textures/BD_Arm_Coconut_Pattern_Tex.png',
  },
  {
    id: 'bd_seagull',
    name: 'Cánh Hải Âu Biển',
    theme: 'BeachDay',
    objUrl: '/assets/models/BD_Arm_Seagull.obj',
    texUrl: '/assets/textures/GE_ColourMap_Tex.png',
  },
  {
    id: 'wh_present',
    name: 'Tay Hộp Quà Tuyết',
    theme: 'WinterHavoc',
    objUrl: '/assets/models/WH_Arm_Present.obj',
    texUrl: '/assets/textures/WH_Arm_Present_Pattern_tex.png',
  },
  {
    id: 'wh_snowglobe',
    name: 'Tay Cầu Tuyết',
    theme: 'WinterHavoc',
    objUrl: '/assets/models/WH_Arm_SnowGlobe.obj',
    texUrl: '/assets/textures/GN_Arm_Cat_Pattern_Tex.png',
  },
  {
    id: 'kc_pizza',
    name: 'Tay Bánh Pizza',
    theme: 'KitchenChaos',
    objUrl: '/assets/models/KC_Arm_Pizza.obj',
    texUrl: '/assets/textures/KC_Arm_Pizza_Pattern_Tex.png',
  },
  {
    id: 'kc_sponge',
    name: 'Tay Miếng Rửa Chén',
    theme: 'KitchenChaos',
    objUrl: '/assets/models/KC_Arm_Sponge.obj',
    texUrl: '/assets/textures/KC_Arm_Sponge_Pattern_Tex.png',
  },
  {
    id: 'ss_fortune',
    name: 'Tay Bà Đồng',
    theme: 'SeanceSession',
    objUrl: '/assets/models/SS_Arm_Fortune.obj',
    texUrl: '/assets/textures/SS_Arm_Fortune.png',
  },
  {
    id: 'ss_goopy',
    name: 'Tay Chất Nhờn Ma Quái',
    theme: 'SeanceSession',
    objUrl: '/assets/models/SS_Arm_Goopy.obj',
    texUrl: '/assets/textures/SS_Arm_Goopy_Pattern_Tex.png',
  },
];

export const EMOTE_MAP: Record<EmoteType, EmoteManifestItem> = {
  Laugh: { type: 'Laugh', label: 'Haha', emoji: '😹', url: '/assets/emotes/cat_amused.png' },
  Sweat: { type: 'Sweat', label: 'Toát mồ hôi', emoji: '😰', url: '/assets/emotes/cat_nervous.png' },
  Rage: { type: 'Rage', label: 'Cay thế!', emoji: '😡', url: '/assets/emotes/candle_revenge.png' },
  Smug: { type: 'Smug', label: 'Nhờn!', emoji: '😎', url: '/assets/emotes/cat_cool.png' },
  Cry: { type: 'Cry', label: 'Khóc thét', emoji: '😿', url: '/assets/emotes/cat_sad.png' },
  Evil: { type: 'Evil', label: 'Gài kèo', emoji: '😈', url: '/assets/emotes/cat_revenge.png' },
};

export const VFX_ATLAS_MAP: Record<VfxType, string> = {
  CardPlayDust: '/assets/vfx/GE_FX_CardSparksFlipbook.png',
  Shuffle: '/assets/vfx/Shuffle_Abracrab.fla._Atlas_.png',
  SeeTheFuture: '/assets/vfx/STF_AnglerPig.fla._Atlas_.png',
  Attack: '/assets/vfx/Attack_BackHair.fla._Atlas_.png',
  Skip: '/assets/vfx/Skip_Bunnyraptor.fla._Atlas_.png',
  Favor: '/assets/vfx/Favor_HorseRide.fla._Atlas_.png',
  Nope: '/assets/vfx/Nope_Ninja.fla._Atlas_.png',
  Yup: '/assets/vfx/Nope_Jackanope.fla._Atlas_.png',
  CatCombo: '/assets/vfx/Cat_TacoCat.fla._Atlas_.png',
  BombSparks: '/assets/vfx/GE_FX_CardSparksFlipbook.png',
  BombExplosion: '/assets/vfx/ExpKitten_NuclearBomb.fla._Atlas_.png',
  DefuseHeal: '/assets/vfx/Defuse_Laser.fla._Atlas_.png',
  Implosion: '/assets/vfx/ImpKitten_Default.fla._Atlas_.png',
  Reverse: '/assets/vfx/GE_FX_ReverseSwirl.png',
  AlterTheFuture: '/assets/vfx/ATF_TimeTravel.fla._Atlas_.png',
  TargetedAttack: '/assets/vfx/TAttack_Hamster.fla._Atlas_.png',
  CatomicBomb: '/assets/vfx/CBomb_Nuclear.fla._Atlas_.png',
  SuperSkip: '/assets/vfx/SSKip_Science.fla._Atlas_.png',
};

export const SFX_URLS: Record<SfxType, string> = {
  CardDraw: '/assets/audio/SFX_CardDraw.ogg',
  CardPlay: '/assets/audio/SFX_CardPlay.ogg',
  CardHover: '/assets/audio/SFX_CardHover.ogg',
  Shuffle: '/assets/audio/SFX_Shuffle.ogg',
  Nope: '/assets/audio/SFX_Nope.ogg',
  Yup: '/assets/audio/SFX_Yup.ogg',
  BombTick: '/assets/audio/SFX_Countdown.ogg',
  BombExplode: '/assets/audio/SFX_ExplodingKittenExplosion.ogg',
  Defuse: '/assets/audio/SFX_ExplodingKittenDefuse.ogg',
  Attack: '/assets/audio/SFX_AttackStart.ogg',
  Skip: '/assets/audio/SFX_Skip.ogg',
  SeeFuture: '/assets/audio/SFX_SeeTheFuture.ogg',
  Steal: '/assets/audio/SFX_TwoOfAKind.ogg',
  TurnStart: '/assets/audio/SFX_PlayerTurnAnnouncement.ogg',
  Victory: '/assets/audio/SFX_ScoreWin.ogg',
  Defeat: '/assets/audio/SFX_ScoreLose.ogg',
  ButtonClick: '/assets/audio/Hub_Button_Positive.wav',
  ImplodingFaceDown: '/assets/audio/SFX_ImplodingKittenFaceDown.ogg',
  ImplodingImplode: '/assets/audio/SFX_ImplodingKittenImplosion.ogg',
  Reverse: '/assets/audio/SFX_Reverse.ogg',
  AlterFuture: '/assets/audio/SFX_AlterTheFuture.ogg',
  StreakingShield: '/assets/audio/SFX_StreakingKitten.ogg',
  CatomicBomb: '/assets/audio/SFX_CatomicBomb.ogg',
  EmotePop: '/assets/audio/SFX_Emoji.ogg',
};

export const MUSIC_URLS: {
  menu: string;
  themes: Record<ThemeType, string>;
} = {
  menu: '/assets/audio/Music_FrontEnd_Loop.ogg',
  themes: {
    GameNight: '/assets/audio/Music_Gameplay_A.ogg',
    BeachDay: '/assets/audio/Music_Gameplay_B.ogg',
    WinterHavoc: '/assets/audio/Music_Gameplay_C.ogg',
    KitchenChaos: '/assets/audio/Music_Gameplay_D.ogg',
    SeanceSession: '/assets/audio/Music_Gameplay_E.ogg',
  },
};

export function getCardSpriteUrl(type: CardType, variant = 0): string {
  const list = CARD_SPRITES[type] ?? CARD_SPRITES.Tacocat;
  return list[Math.abs(variant) % list.length];
}

export function getAvatarByIndex(index: number): AvatarManifestItem {
  return AVATAR_LIST[Math.abs(index) % AVATAR_LIST.length];
}

export function getArmByIndex(index: number): ArmManifestItem {
  return ARM_LIST[Math.abs(index) % ARM_LIST.length];
}
