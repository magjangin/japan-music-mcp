import { BgmSiteInfo } from "./types.js";

/**
 * 일본 보컬 BGM / 프리 BGM 대표 사이트 프리셋 카탈로그 (명소 및 인디 작곡가 사이트 대거 포함)
 */
export const JAPAN_VOCAL_BGM_SITES: BgmSiteInfo[] = [
  {
    name: "D-Elf (D-Sound / d-elf.com)",
    url: "https://www.d-elf.com",
    vocalCategoryUrl: "https://www.d-elf.com/free-bgm/vocaloid",
    vocalAvailable: true,
    vocalType: ["Vocaloid", "Human"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["하츠네미쿠", "보컬로이드", "EDM", "록", "IA", "상업이용무료", "사이버"],
    description: "작곡가 D-Elf가 운영하는 보컬로이드(하츠네 미쿠, IA 등) 프리 BGM의 전통 강자. 트랜스, EDM, 하드록, 피아노 멜로디 등 완성도 높은 보컬 트랙 다수 수록. 유튜브 및 상업 이용 무료 지원.",
    licenseGuideUrl: "https://www.d-elf.com/free-bgm",
    searchTips: "보컬로이드(https://www.d-elf.com/free-bgm/vocaloid) 및 일반 보컬(https://www.d-elf.com/free-bgm/free-bgm-vo) 카테고리에서 장르별 다운로드 가능."
  },
  {
    name: "こんとどぅふぇ (ConteDeFees)",
    url: "https://conte-de-fees.com",
    vocalCategoryUrl: "https://conte-de-fees.com/tracks?type=VOCAL",
    vocalAvailable: true,
    vocalType: ["Vocaloid", "Human", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["메르헨", "동화풍", "판타지", "귀여운보컬", "보컬로이드", "코러스"],
    description: "동화풍, 판타지, 메르헨, 아기자기한 감성의 오리지널 보컬곡 및 보컬로이드 프리 BGM 배포 사이트. 게임/영상 BGM으로 인기가 매우 높음.",
    licenseGuideUrl: "https://conte-de-fees.com/how-to-use"
  },
  {
    name: "Tomozo Music (ともぞーミュージック)",
    url: "https://tomozo-music.net",
    vocalCategoryUrl: "https://tomozo-music.net/vocaloid/",
    vocalAvailable: true,
    vocalType: ["Vocaloid"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["하츠네미쿠", "보컬로이드", "팝", "록", "감성곡", "상업이용무료"],
    description: "작곡가 Tomozo가 운영하는 보컬로이드(하츠네 미쿠, 카가미네 린 등) 전문 프리 BGM 사이트. 밝은 팝, 록, 발라드 계열의 보컬로이드 곡 및 인스트(오프보컬) 무료 제공.",
    licenseGuideUrl: "https://tomozo-music.net/profile/"
  },
  {
    name: "DOVA-SYNDROME / OpenTracks (歌もの素材)",
    url: "https://opentracks.com",
    vocalCategoryUrl: "https://opentracks.com/bgm?vocal=1",
    vocalAvailable: true,
    vocalType: ["Human", "Vocaloid", "AI/Synthesizer", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Optional",
    tags: ["프리BGM", "유튜브친화", "상업이용무료", "방대한음원", "인간보컬", "보컬로이드"],
    description: "일본 최대 프리 BGM 플랫폼(구 DOVA-SYNDROME → OpenTracks 이전). 유튜브 수익화 및 상업적 이용이 기본 무료이며 '歌もの素材' 카테고리에 여성보컬, 남성보컬, 보컬로이드 등 다양한 보컬곡 등록.",
    licenseGuideUrl: "https://opentracks.com/help/articles/license/"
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
    description: "크립톤 퓨처 미디어 공식 보컬로이드 CGM 플랫폼. 작곡가들이 직접 투고한 하츠네 미쿠 보컬곡 및 반주(오프보컬) 다운로드.",
    licenseGuideUrl: "https://piapro.jp/license/character_guideline"
  },
  {
    name: "ユーフルカ (YouFulca / Wingless Seraph)",
    url: "https://youfulca.com",
    vocalCategoryUrl: "https://youfulca.com/tag/vocaloid/",
    vocalAvailable: true,
    vocalType: ["Vocaloid", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["게임BGM", "다크판타지", "메탈", "보컬로이드", "배틀BGM"],
    description: "RPG 및 액션 게임에 최적화된 고품질 BGM 사이트. 보컬로이드 배틀곡, 메탈, 오케스트라 코러스 트랙 수록.",
    licenseGuideUrl: "https://youfulca.com/kiyaku_jp/"
  },
  {
    name: "Audiostock (オーディオストック)",
    url: "https://audiostock.jp",
    vocalCategoryUrl: "https://audiostock.jp/vocal",
    vocalAvailable: true,
    vocalType: ["Human", "Vocaloid", "Chorus"],
    commercialUse: "PaidOnly",
    creditRequirement: "NotRequired",
    tags: ["로열티프리", "프로퀄리티", "상업용보장", "저작권클레임없음", "유료구독/단품"],
    description: "일본 최대의 상업용 로열티 프리 마켓. 프로 뮤지션들의 고음질 보컬 BGM 및 하츠네 미쿠 공식 보컬 트랙 보유.",
    licenseGuideUrl: "https://audiostock.jp/help/terms_of_use"
  },
  {
    name: "魔王魂 (MaouDamashii - 歌もの)",
    url: "https://maou.audio",
    vocalCategoryUrl: "https://maou.audio/songs/",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["록", "팝", "게임BGM", "여성보컬", "상업이용무료", "크레딧필수"],
    description: "오리지널 가요/록/애니송 스타일 보컬곡(シャイニングスター 등) 다수 수록. 전곡 무료 상업 이용 가능.",
    licenseGuideUrl: "https://maou.audio/rule/"
  },
  {
    name: "PeriTune (ペリチューン)",
    url: "https://peritune.com",
    vocalCategoryUrl: "https://peritune.com/blog/category/songs/",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus", "Vocaloid"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["일본풍", "판타지", "오케스트라", "에스닉", "민속음악"],
    description: "일본풍(和風), 에스닉, 판타지 RPG 음악 전문 프리 BGM. 민속 보컬, 에스닉 코러스 트랙 수록.",
    licenseGuideUrl: "https://peritune.com/about/",
    searchTips: "歌もの 카테고리 외에 보컬 태그(https://peritune.com/blog/tag/%e3%83%9c%e3%83%bc%e3%82%ab%e3%83%ab/) 및 코러스 태그(https://peritune.com/blog/tag/%e3%82%b3%e3%83%bc%e3%83%a9%e3%82%b9/)로도 탐색 가능."
  },
  {
    name: "MusMus (ムズムズ)",
    url: "https://musmus.main.jp",
    vocalCategoryUrl: "https://musmus.main.jp/vocal.html",
    vocalAvailable: true,
    vocalType: ["Human", "Chorus"],
    commercialUse: "Allowed",
    creditRequirement: "Required",
    tags: ["재즈", "어쿠스틱", "감성BGM", "코러스", "크레딧필수"],
    description: "감성적인 어쿠스틱/재즈/일렉트로닉 BGM. 오리지널 보컬곡 및 코러스, 보컬 찹, 허밍 수록.",
    licenseGuideUrl: "https://musmus.main.jp/info.html"
  },
  {
    name: "おとのおと (Oto-Note)",
    url: "https://oto-note.net",
    vocalCategoryUrl: "https://oto-note.net/freemusic/all/",
    vocalAvailable: true,
    vocalType: ["Vocaloid"],
    commercialUse: "Allowed",
    creditRequirement: "Optional",
    tags: ["테크노", "보컬로이드", "감성", "상업이용무료"],
    description: "테크노, 팝, 보컬로이드 기반의 세련된 무료 BGM 배포 사이트.",
    licenseGuideUrl: "https://oto-note.net/freemusic/termsofservice/"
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
    description: "일본 인디 뮤지션들이 0원에 배포하는 다양한 보컬곡 및 보컬로이드 테마곡 직거래 플랫폼.",
    searchTips: "'フリーBGM ボーカル', 'フリーBGM 初音ミク' 검색 후 가격 0원 필터 적용."
  }
];
