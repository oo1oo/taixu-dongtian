export interface SageArtwork {
  id: string;
  title: string;
  subtitle: string;
  sageId: string;
  scenarioId: string;
  darkSrc: string;
  lightSrc: string;
  focalPos: string;
  colophon: string;
}

export const GALLERY_ARTWORKS: SageArtwork[] = [
  {
    id: 'laozi',
    title: '紫气东来 · 老子出关',
    subtitle: '先秦 · 函谷关青牛西行',
    sageId: 'laozi',
    scenarioId: 'pre-qin-hangu',
    darkSrc: '/art/laozi-dark.jpg',
    lightSrc: '/art/laozi-light.jpg',
    focalPos: '38% 40%',
    colophon: '紫气东来三千里，青牛徐步出函谷。五千玄言留世间，上善若水自澄明。',
  },
  {
    id: 'zhuangzi',
    title: '庄周梦蝶 · 逍遥游',
    subtitle: '战国 · 碧竹太湖石畔',
    sageId: 'zhuangzi',
    scenarioId: 'song-chibi',
    darkSrc: '/art/zhuangzi-dark.jpg',
    lightSrc: '/art/zhuangzi-light.jpg',
    focalPos: '44% 40%',
    colophon: '不知周之梦为胡蝶与，胡蝶之梦为周与？天地有大美而不言，自在游无穷。',
  },
  {
    id: 'huineng',
    title: '曹溪明镜 · 六祖禅坐',
    subtitle: '盛唐 · 荷池古刹静观',
    sageId: 'huineng',
    scenarioId: 'tang-changan',
    darkSrc: '/art/huineng-dark.jpg',
    lightSrc: '/art/huineng-light.jpg',
    focalPos: '38% 36%',
    colophon: '菩提本无树，明镜亦非台。本来无一物，何处惹尘埃。',
  },
  {
    id: 'confucius',
    title: '春风杏坛 · 弦歌论道',
    subtitle: '春秋 · 杏花抚琴授业',
    sageId: 'confucius',
    scenarioId: 'pre-qin-hangu',
    darkSrc: '/art/confucius-dark.jpg',
    lightSrc: '/art/confucius-light.jpg',
    focalPos: '46% 42%',
    colophon: '杏坛春色暖群贤，一曲焦尾寄仁心。知者不惑，仁者不忧，勇者不惧。',
  },
  {
    id: 'wangyangming',
    title: '龙场破晓 · 此心光明',
    subtitle: '大明 · 绝谷惊雷悟道',
    sageId: 'wangyangming',
    scenarioId: 'ming-longchang',
    darkSrc: '/art/wangyangming-dark.jpg',
    lightSrc: '/art/wangyangming-light.jpg',
    focalPos: '48% 38%',
    colophon: '万山瘴雾开一线，金辉破云照石洞。圣人之道吾性自足，此心光明亦复何言。',
  },
];

export function getArtworkForSage(sageId: string): SageArtwork {
  const exact = GALLERY_ARTWORKS.find((a) => a.sageId === sageId);
  if (exact) return exact;
  if (sageId === 'xuanzang') {
    return {
      ...GALLERY_ARTWORKS[2],
      id: 'xuanzang',
      title: '长安译经 · 远山古刹',
      subtitle: '盛唐 · 孤愿求法与禅境',
      sageId: 'xuanzang',
    };
  }
  return GALLERY_ARTWORKS[0];
}

export function getArtworkForScenario(scenarioId: string): SageArtwork {
  switch (scenarioId) {
    case 'pre-qin-hangu':
      return GALLERY_ARTWORKS[0];
    case 'tang-changan':
      return GALLERY_ARTWORKS[2];
    case 'song-chibi':
      return GALLERY_ARTWORKS[1];
    case 'ming-longchang':
      return GALLERY_ARTWORKS[4];
    default:
      return GALLERY_ARTWORKS[0];
  }
}
