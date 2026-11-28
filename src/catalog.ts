import { BgmSiteInfo } from "./types.js";

/**
 * 일본 보컬 BGM / 프리 BGM 대표 사이트 프리셋 카탈로그 (최신 URL & 규약 반영)
 */
export const JAPAN_VOCAL_BGM_SITES: BgmSiteInfo[] = [
  {
    name: "DOVA-SYNDROME / OpenTracks (歌もの素材)",
    url: "https://dova-s.jp",
    vocalCategoryUrl: "https://dova-s.jp/bgm?vocal=1",
    vocalAvailable: true,
    vocalType: ["Human", "Vocaloid", "AI/Synthesizer", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Optional",
    tags: ["프리BGM", "유튜브친화", "상업이용무료", "방대한음원", "인간보컬", "보컬로이드"],
    description: "일본 최대 프리 BGM 플랫폼(OpenTracks로 개편). 유튜브 수익화 및 상업적 이용이 기본 무료이며 '歌もの素材' 카테고리에 여성보컬, 남성보컬, 보컬로이드 등 다양한 보컬곡 등록.",
    licenseGuideUrl: "https://dova-s.jp/help/articles/license/",
    searchTips: "https://dova-s.jp/bgm?vocal=1 에서 키워드 및 태그로 필터링 가능."
  },
  {
    name: "ピアプロ (piapro)",
    url: "https://piapro.jp",
    vocalCategoryUrl: "https://piapro.jp/music/",
    vocalAvailable: true,
    vocalType: ["Vocaloid"],
    commercialUse: "Conditional",
    creditRequirement: "Required",
    tags: ["하츠네미쿠", "보컬로이드", "오프보컬", "크립톤공식", "PCL"],
    description: "크립톤 퓨처 미디어 공식 보컬로이드 CGM 플랫폼. 작곡가들이 직접 투고한 하츠네 미쿠, 카가미네 린/렌, 메구리네 루카 등의 보컬곡 및 반주(오프보컬)를 실시간 다운로드 가능.",
    licenseGuideUrl: "https://piapro.jp/license/character_guideline",
    searchTips: "https://piapro.jp/content_list/?view=audio&keyword=... 키워드로 곡 검색. 각 작품의 PCL 및 작곡가 라이선스(非営利/営利可) 확인 필수."
  },
  {
    name: "Audiostock (オーディオストック)",
    url: "https://audiostock.jp",
    vocalCategoryUrl: "https://audiostock.jp/bgm?vocal=1",
    vocalAvailable: true,
    vocalType: ["Human", "Vocaloid", "Chorus"],
    commercialUse: "PaidOnly",
    creditRequirement: "NotRequired",
    tags: ["로열티프리", "프로퀄리티", "상업용보장", "저작권클레임없음", "유료구독/단품"],
    description: "일본 최대의 상업용 로열티 프리 마켓. 프로 뮤지션들의 고음질 보컬 BGM 및 하츠네 미쿠 공식 보컬 트랙 보유. 방송, 유튜브 Content ID 클레임 걱정 없는 안전한 라이선스.",
    licenseGuideUrl: "https://audiostock.jp/help/license",
    searchTips: "키워드 'ボーカル', '初音ミク'로 검색."
  },
  {
    name: "魔王魂 (MaouDamashii - 歌もの)",
    url: "https://maou.audio",
    vocalCategoryUrl: "https://maou.audio/category/song/",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["록", "팝", "게임BGM", "여성보컬", "상업이용무료", "크레딧필수"],
    description: "작곡가 모리타 유키 운영. 퀄리티 높은 오리지널 가요/록/애니송 스타일 보컬곡(シャイニングスター 등) 다수 수록. 전곡 무료 상업 이용 가능(크레딧 표기).",
    licenseGuideUrl: "https://maou.audio/rule/",
    searchTips: "'無料ボーカル楽曲' 카테고리에서 전곡 다운로드 가능."
  },
  {
    name: "MusMus (ムズムズ)",
    url: "https://musmus.main.jp",
    vocalCategoryUrl: "https://musmus.main.jp/music.html",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["재즈", "어쿠스틱", "감성BGM", "코러스", "크레딧필수"],
    description: "감성적인 어쿠스틱/재즈/일렉트로닉 BGM. 코러스, 보컬 찹, 허밍이 포함된 트랙 다수 수록.",
    licenseGuideUrl: "https://musmus.main.jp/info_terms.html"
  },
  {
    name: "PeriTune (ペリチューン)",
    url: "https://peritune.com",
    vocalCategoryUrl: "https://peritune.com/tag/vocal/",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus", "Vocaloid"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["일본풍", "판타지", "오케스트라", "에스닉", "민속음악"],
    description: "일본풍(和風), 에스닉, 판타지 RPG 음악 전문 프리 BGM. 민속 보컬, 에스닉 코러스, 보컬로이드 트랙 수록.",
    licenseGuideUrl: "https://peritune.com/freematerial_rules/"
  },
  {
    name: "甘茶の音楽工房 (Amacha Music)",
    url: "https://amachamusic.chagasi.com",
    vocalAvailable: true,
    vocalType: ["Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Optional",
    tags: ["오케스트라", "피아노", "힐링", "동화풍", "합창코러스"],
    description: "따뜻하고 서정적인 어쿠스틱/오케스트라 BGM. 보컬 멜로디와 합창 코러스가 들어간 힐링 트랙 제공.",
    licenseGuideUrl: "https://amachamusic.chagasi.com/terms.html"
  },
  {
    name: "OtoLogic (オトロジック)",
    url: "https://otologic.jp",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["효과음", "보컬프레이즈", "숏폼BGM", "CC BY 4.0"],
    description: "숏폼 및 영상 편집에 최적화된 효과음, 지글, 보컬 챈트/프레이즈 BGM 제공.",
    licenseGuideUrl: "https://otologic.jp/free/license.html"
  },
  {
    name: "BOOTH (フリーBGM ボーカル)",
    url: "https://booth.pm",
    vocalCategoryUrl: "https://booth.pm/ja/search/フリーBGM%20ボーカル?max_price=0",
    vocalAvailable: true,
    vocalType: ["Human", "Vocaloid", "AI/Synthesizer"],
    commercialUse: "Conditional",
    creditRequirement: "Required",
    tags: ["인디음악가", "버츄얼유튜버", "테마곡", "동인음원"],
    description: "일본 인디 뮤지션들이 0원에 배포하는 다양한 보컬곡 및 보컬로이드 테마곡을 직거래로 다운로드 가능.",
    searchTips: "'フリーBGM ボーカル', 'フリーBGM 初音ミク' 검색 후 가격 0원 필터 적용."
  }
];
