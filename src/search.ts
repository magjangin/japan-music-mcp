import axios from "axios";
import * as cheerio from "cheerio";
import { JAPAN_VOCAL_BGM_SITES } from "./catalog.js";
import { SearchSiteResult } from "./types.js";

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/**
 * Piapro (크립톤 공식 하츠네 미쿠/보컬로이드) 실시간 검색
 */
async function searchPiapro(keyword: string, limit: number = 4): Promise<SearchSiteResult[]> {
  const results: SearchSiteResult[] = [];
  try {
    const url = `https://piapro.jp/content_list/?view=audio&keyword=${encodeURIComponent(keyword)}`;
    const res = await axios.get(url, {
      headers: { "User-Agent": DEFAULT_USER_AGENT },
      timeout: 8000
    });
    const $ = cheerio.load(res.data);

    $("a[href*='/t/']").each((_, el) => {
      if (results.length >= limit) return false;
      const title = $(el).text().trim();
      const href = $(el).attr("href");
      if (title && href && !results.some(r => r.url.endsWith(href))) {
        results.push({
          title: `[Piapro 보컬로이드] ${title}`,
          url: `https://piapro.jp${href}`,
          snippet: `크립톤 piapro 공식 플랫폼 음원. 하츠네 미쿠/보컬로이드 보컬 또는 오프보컬 트랙.`,
          detectedSite: "ピアプロ (piapro)",
          vocalKeywordsMatched: ["初音ミク", "ボカロ", "piapro", "vocaloid"]
        });
      }
    });
  } catch {}
  return results;
}

/**
 * DOVA-SYNDROME / OpenTracks 실시간 歌もの(보컬 BGM) 검색
 */
async function searchDova(keyword: string, limit: number = 4): Promise<SearchSiteResult[]> {
  const results: SearchSiteResult[] = [];
  try {
    const url = `https://dova-s.jp/bgm?vocal=1`;
    const res = await axios.get(url, {
      headers: { "User-Agent": DEFAULT_USER_AGENT },
      timeout: 8000
    });
    const $ = cheerio.load(res.data);

    $("a[href*='/bgm/detail/']").each((_, el) => {
      if (results.length >= limit) return false;
      const title = $(el).text().trim();
      const href = $(el).attr("href");
      if (title && href && !results.some(r => r.url.endsWith(href))) {
        results.push({
          title: `[DOVA-SYNDROME 歌もの] ${title}`,
          url: `https://dova-s.jp${href}`,
          snippet: `상업적 이용 및 유튜브 무료 지원. DOVA-SYNDROME(OpenTracks) 공식 보컬 BGM 트랙.`,
          detectedSite: "DOVA-SYNDROME / OpenTracks (歌もの素材)",
          vocalKeywordsMatched: ["ボーカル", "歌もの", "フリーBGM", "商用利用無料"]
        });
      }
    });
  } catch {}
  return results;
}

/**
 * 魔王魂 (MaouDamashii) 보컬 곡 리스트 크롤링
 */
async function searchMaouDamashii(limit: number = 3): Promise<SearchSiteResult[]> {
  const results: SearchSiteResult[] = [];
  try {
    const url = `https://maou.audio/category/song/`;
    const res = await axios.get(url, {
      headers: { "User-Agent": DEFAULT_USER_AGENT },
      timeout: 8000
    });
    const $ = cheerio.load(res.data);

    $("a[href*='/song_']").each((_, el) => {
      if (results.length >= limit) return false;
      const title = $(el).text().trim();
      const href = $(el).attr("href");
      if (title && href && !results.some(r => r.url === href)) {
        results.push({
          title: `[魔王魂 보컬송] ${title}`,
          url: href.startsWith("http") ? href : `https://maou.audio${href}`,
          snippet: `마왕혼(魔王魂) 고음질 록/애니송 오리지널 보컬곡. 크레딧 표기 시 상업 무료.`,
          detectedSite: "魔王魂 (MaouDamashii - 歌もの)",
          vocalKeywordsMatched: ["ボーカル", "歌入り", "ゲームBGM"]
        });
      }
    });
  } catch {}
  return results;
}

/**
 * 통합 보컬 BGM 검색 엔진
 */
export async function searchVocalBgmSites(query: string, maxResults: number = 8): Promise<SearchSiteResult[]> {
  const allResults: SearchSiteResult[] = [];
  const lowerQuery = query.toLowerCase();

  // 1. 키워드에 따라 전문 플랫폼 실시간 타깃 검색 병렬 실행
  const promises: Promise<SearchSiteResult[]>[] = [];

  // 하츠네 미쿠/보컬로이드 관련 검색 시 Piapro 우선 검색
  if (lowerQuery.includes("初音ミク") || lowerQuery.includes("ミク") || lowerQuery.includes("ボカロ") || lowerQuery.includes("vocaloid") || lowerQuery.includes("piapro")) {
    promises.push(searchPiapro("ミク", 4));
  } else {
    promises.push(searchPiapro(query, 2));
  }

  // DOVA-SYNDROME (OpenTracks) 보컬 트랙 수집
  promises.push(searchDova(query, 4));

  // 마왕혼 보컬 수집
  if (lowerQuery.includes("魔王魂") || lowerQuery.includes("ロック") || lowerQuery.includes("ゲーム") || lowerQuery.includes("歌")) {
    promises.push(searchMaouDamashii(2));
  }

  const fetchedGroups = await Promise.all(promises);
  for (const group of fetchedGroups) {
    allResults.push(...group);
  }

  // 2. 카탈로그 사이트 중 연관 플랫폼 링크 추천 추가
  for (const site of JAPAN_VOCAL_BGM_SITES) {
    const isMatched = site.name.toLowerCase().includes(lowerQuery) ||
      site.tags.some(t => lowerQuery.includes(t.toLowerCase())) ||
      (lowerQuery.includes("audiostock") && site.name.includes("Audiostock")) ||
      (lowerQuery.includes("booth") && site.name.includes("BOOTH"));

    if (isMatched && !allResults.some(r => r.url === site.url)) {
      allResults.push({
        title: `[추천 사이트] ${site.name}`,
        url: site.vocalCategoryUrl || site.url,
        snippet: `${site.description} (라이선스: 상업이용 ${site.commercialUse}, 크레딧 ${site.creditRequirement})`,
        detectedSite: site.name,
        vocalKeywordsMatched: site.tags
      });
    }
  }

  return allResults.slice(0, maxResults);
}
