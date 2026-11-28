import axios from "axios";
import * as cheerio from "cheerio";
import { JAPAN_VOCAL_BGM_SITES } from "./catalog.js";
import { SearchSiteResult } from "./types.js";

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const VOCAL_KEYWORDS = [
  "ボーカル", "ヴォーカル", "歌入り", "歌もの", "初音ミク", "ボカロ",
  "vocal", "vocaloid", "piapro", "コーラス", "オフボーカル", "インスト",
  "d-elf", "conte-de-fees", "tomozo", "こんとどぅふぇ"
];

// 검색 결과에서 제외할 시스템/포털/광고 도메인
const IGNORED_DOMAINS = [
  "yahoo.co.jp", "yahoo-net.jp", "lycorp.co.jp", "support.yahoo",
  "youtube.com/watch", "google.com", "bing.com", "twitter.com", "x.com"
];

/**
 * Yahoo! Japan 실시간 웹 검색 엔진 크롤러
 * (일본 로컬의 개인/인디 보컬 BGM 작곡가 사이트, d-elf, conte-de-fees 등을 직접 웹에서 발굴)
 */
async function searchYahooJapan(query: string, limit: number = 10): Promise<SearchSiteResult[]> {
  const results: SearchSiteResult[] = [];
  
  let formattedQuery = query;
  if (!query.includes("BGM") && !query.includes("フリー")) {
    formattedQuery = `フリーBGM ${query}`;
  }

  try {
    const url = `https://search.yahoo.co.jp/search?p=${encodeURIComponent(formattedQuery)}`;
    const res = await axios.get(url, {
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        "Accept-Language": "ja-JP,ja;q=0.9,en;q=0.8"
      },
      timeout: 10000
    });

    const $ = cheerio.load(res.data);

    // 검색 결과 카드 링크 추출
    $("a").each((_, el) => {
      if (results.length >= limit) return false;

      const href = $(el).attr("href") || "";
      const rawText = $(el).text().trim();

      // 외부 웹사이트 링크 및 블랙리스트 도메인 필터링
      if (
        href.startsWith("http") &&
        !IGNORED_DOMAINS.some(d => href.includes(d)) &&
        rawText.length > 5
      ) {
        // 이미 추가된 URL 또는 서브패스 중복 방지
        const normalizedUrl = href.split("#")[0];
        if (results.some(r => r.url === normalizedUrl || r.url === href)) {
          return;
        }

        const fullText = `${rawText} ${href}`.toLowerCase();
        const matched = VOCAL_KEYWORDS.filter(kw => fullText.includes(kw.toLowerCase()));

        // 알려진 BGM 플랫폼 매칭
        const matchedPlatform = JAPAN_VOCAL_BGM_SITES.find(site => {
          try {
            const host = new URL(site.url).hostname.replace("www.", "");
            return href.includes(host);
          } catch {
            return false;
          }
        });

        // 제목 가공 (스니펫에 딸려오는 URL 부분 분리)
        const cleanTitle = rawText.split("https:")[0].split("http:")[0].trim() || rawText;

        results.push({
          title: cleanTitle,
          url: href,
          snippet: `웹 검색 발굴 사이트 [${matchedPlatform?.name || "일본 프리 BGM 사이트"}]. 보컬/보컬로이드 음원 및 BGM 제공 페이지.`,
          detectedSite: matchedPlatform?.name,
          vocalKeywordsMatched: matched.length > 0 ? matched : ["フリーBGM"]
        });
      }
    });
  } catch {}

  return results;
}

/**
 * Piapro (크립톤 공식 하츠네 미쿠/보컬로이드) 실시간 검색
 */
async function searchPiapro(keyword: string, limit: number = 3): Promise<SearchSiteResult[]> {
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
async function searchDova(keyword: string, limit: number = 3): Promise<SearchSiteResult[]> {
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
 * 통합 보컬 BGM 검색 엔진:
 * Yahoo! Japan 실시간 웹 크롤링 + Piapro/DOVA + 정예 사이트 카탈로그 통합
 */
export async function searchVocalBgmSites(query: string, maxResults: number = 10): Promise<SearchSiteResult[]> {
  const allResults: SearchSiteResult[] = [];
  const lowerQuery = query.toLowerCase();

  // 1. Yahoo! Japan 실시간 웹 검색 실행 (실제 웹상에 존재하는 모든 인디/개인 BGM 사이트 포착)
  const webResults = await searchYahooJapan(query, maxResults);
  allResults.push(...webResults);

  // 2. 카탈로그의 핵심 명소 사이트(D-Elf, ConteDeFees, Tomozo 등) 매칭 보강
  for (const site of JAPAN_VOCAL_BGM_SITES) {
    const isMatched = site.name.toLowerCase().includes(lowerQuery) ||
      site.url.toLowerCase().includes(lowerQuery) ||
      site.tags.some(t => lowerQuery.includes(t.toLowerCase())) ||
      (lowerQuery.includes("d-elf") && site.url.includes("d-elf")) ||
      (lowerQuery.includes("conte") && site.url.includes("conte-de-fees")) ||
      (lowerQuery.includes("tomozo") && site.url.includes("tomozo"));

    if (isMatched && !allResults.some(r => r.url.includes(site.url))) {
      allResults.push({
        title: `[명소 추천] ${site.name}`,
        url: site.vocalCategoryUrl || site.url,
        snippet: `${site.description} (상업이용: ${site.commercialUse}, 크레딧: ${site.creditRequirement})`,
        detectedSite: site.name,
        vocalKeywordsMatched: site.tags
      });
    }
  }

  // 3. Piapro 및 DOVA 실시간 플랫폼 검색 보강 (결과가 부족하거나 관련 키워드일 때)
  if (allResults.length < maxResults) {
    if (lowerQuery.includes("ミク") || lowerQuery.includes("ボカロ") || lowerQuery.includes("初音")) {
      const piaproResults = await searchPiapro("ミク", 3);
      allResults.push(...piaproResults);
    }
    const dovaResults = await searchDova(query, 3);
    allResults.push(...dovaResults);
  }

  // 중복 URL 필터링 후 반환
  const uniqueResults: SearchSiteResult[] = [];
  const seenUrls = new Set<string>();

  for (const item of allResults) {
    const cleanUrl = item.url.split("#")[0];
    if (!seenUrls.has(cleanUrl)) {
      seenUrls.add(cleanUrl);
      uniqueResults.push(item);
    }
  }

  return uniqueResults.slice(0, maxResults);
}
