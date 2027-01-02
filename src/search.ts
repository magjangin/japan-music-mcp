import axios from "axios";
import { loadHtml } from "./html.js";
import { JAPAN_VOCAL_BGM_SITES } from "./catalog.js";
import { assertSafeRedirect, decodeHtmlBuffer, safeHttpAgent, safeHttpsAgent } from "./inspect.js";
import { filterOwnedItems, scanOwnedLibrary } from "./localLibrary.js";
import { SearchSiteResult, SearchVocalResponse } from "./types.js";

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const MAX_SEARCH_HTML_BYTES = 3 * 1024 * 1024;

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 50;
const searchCache = new Map<string, { fetchedAt: number; data: SearchVocalResponse }>();

const PLATFORM_HOSTS = JAPAN_VOCAL_BGM_SITES.flatMap(site => {
  try {
    return [{ host: new URL(site.url).hostname.toLowerCase().replace(/^www\./, ""), site }];
  } catch {
    return [];
  }
});

function setBoundedCache(key: string, value: SearchVocalResponse) {
  if (searchCache.has(key)) {
    searchCache.delete(key);
  } else if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
  }
  searchCache.set(key, { fetchedAt: Date.now(), data: value });
}

const VOCAL_KEYWORDS = [
  "ボーカル", "ヴォーカル", "歌入り", "歌もの", "初音ミク", "ボカロ",
  "vocal", "vocaloid", "piapro", "コーラス", "オフボーカル", "インスト",
  "d-elf", "conte-de-fees", "tomozo", "こんとどぅふぇ"
];
const VOCAL_KEYWORDS_LOWER = VOCAL_KEYWORDS.map(kw => [kw, kw.toLowerCase()] as const);

// 검색 결과에서 제외할 시스템/포털/광고 도메인
const IGNORED_DOMAINS = [
  "yahoo.co.jp", "yahoo-net.jp", "lycorp.co.jp", "support.yahoo",
  "youtube.com/watch", "google.com", "bing.com", "twitter.com", "x.com"
];
const IGNORED_DOMAIN_RULES = IGNORED_DOMAINS.map(d => {
  const slashIdx = d.indexOf("/");
  return slashIdx !== -1
    ? { host: d.slice(0, slashIdx), path: d.slice(slashIdx) }
    : { host: d, path: "" };
});

const CATALOG_MATCHERS = JAPAN_VOCAL_BGM_SITES.map(site => ({
  site,
  nameLower: site.name.toLowerCase(),
  urlLower: site.url.toLowerCase(),
  tagMatchers: site.tags.map(tag => {
    const lowerTag = tag.toLowerCase();
    return /^[a-z0-9]{1,3}$/.test(lowerTag)
      ? new RegExp(`(?<![a-z0-9])${lowerTag}(?![a-z0-9])`, "i")
      : lowerTag;
  })
}));

function normalizeUrlKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.split("#")[0]);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const path = u.pathname.replace(/\/+$/, "") || "/";
    return `${u.protocol}//${host}${path}${u.search}`;
  } catch {
    return rawUrl.split("#")[0].replace(/\/+$/, "");
  }
}

export function matchKnownPlatform(href: string) {
  try {
    const parsedHost = new URL(href).hostname.toLowerCase().replace(/^www\./, "").replace(/\.+$/, "");
    return PLATFORM_HOSTS.find(({ host }) => parsedHost === host || parsedHost.endsWith(`.${host}`))?.site;
  } catch {
    return undefined;
  }
}

export function isIgnoredUrl(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  const path = parsed.pathname.toLowerCase();
  return IGNORED_DOMAIN_RULES.some(rule => {
    const hostMatch = host === rule.host || host.endsWith(`.${rule.host}`);
    return rule.path ? hostMatch && path.startsWith(rule.path) : hostMatch;
  });
}

const PIAPRO_TRIGGER_REGEX = /ミク|ボカロ|初音|vocaloid|\bmiku\b|piapro|보컬로이드|미쿠/i;
const PIAPRO_STRIP_REGEX = /フリーBGM|フリー音楽|BGM|無料|商用利用可?|ボーカル|歌入り|歌もの/gi;
const YAHOO_BGM_PRESENT_REGEX = /bgm|フリー/i;
const YAHOO_NO_RESULTS_REGEX = /見つかりませんでした/;
const PIAPRO_RESULT_HEADER_REGEX = /検索結果/;
const WHITESPACE_REGEX = /\s+/g;

function extractPiaproKeyword(query: string): string {
  const cleaned = query
    .replace(PIAPRO_STRIP_REGEX, " ")
    .replace(WHITESPACE_REGEX, " ")
    .trim();
  return cleaned || "ミク";
}

/**
 * Yahoo! Japan 실시간 웹 검색 엔진 크롤러
 */
async function searchYahooJapan(query: string, limit: number = 10): Promise<SearchSiteResult[]> {
  const results: SearchSiteResult[] = [];
  const seenKeys = new Set<string>();

  let formattedQuery = query;
  if (!YAHOO_BGM_PRESENT_REGEX.test(query.normalize("NFKC"))) {
    formattedQuery = `フリーBGM ${query}`;
  }

  const url = `https://search.yahoo.co.jp/search?p=${encodeURIComponent(formattedQuery)}`;
  const res = await axios.get(url, {
    headers: {
      "User-Agent": DEFAULT_USER_AGENT,
      "Accept-Language": "ja-JP,ja;q=0.9,en;q=0.8"
    },
    timeout: 10000,
    signal: AbortSignal.timeout(10000),
    maxRedirects: 5,
    maxContentLength: MAX_SEARCH_HTML_BYTES,
    maxBodyLength: MAX_SEARCH_HTML_BYTES,
    responseType: "arraybuffer",
    httpAgent: safeHttpAgent,
    httpsAgent: safeHttpsAgent,
    beforeRedirect: (options) => assertSafeRedirect(options as Parameters<typeof assertSafeRedirect>[0])
  });

  const html = decodeHtmlBuffer(res.data, String(res.headers?.["content-type"] || ""));
  const $ = loadHtml(html);
  $("script, style, noscript").remove();

  const pushCard = (href: string, titleText: string, snippetText: string) => {
    if (results.length >= limit) return;
    let parsed: URL;
    try {
      parsed = new URL(href);
    } catch {
      return;
    }
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || isIgnoredUrl(parsed)) return;
    const cleanTitle = titleText.split("https:")[0].split("http:")[0].replace(/\s+/g, " ").trim();
    if (cleanTitle.length <= 3) return;

    const key = normalizeUrlKey(href);
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    const fullText = `${cleanTitle} ${snippetText} ${href}`.normalize("NFKC").toLowerCase();
    const matched = VOCAL_KEYWORDS_LOWER.filter(([, lower]) => fullText.includes(lower)).map(([kw]) => kw);
    const matchedPlatform = matchKnownPlatform(href);

    results.push({
      title: cleanTitle,
      url: href,
      snippet: snippetText || `웹 검색 발굴 사이트 [${matchedPlatform?.name || "일본 프리 BGM 사이트"}].`,
      detectedSite: matchedPlatform?.name,
      vocalKeywordsMatched: matched.length > 0 ? matched : ["フリーBGM"]
    });
  };

  // 1차: Yahoo 검색 결과 카드(.sw-CardBase) 정밀 파싱
  $(".sw-CardBase").each((_, card) => {
    if (results.length >= limit) return false;
    const link = $(card).find("a[href^='http']").first();
    const href = link.attr("href") || "";
    const h3Title = $(card).find("h3").first().text().trim() || link.text().trim();
    const summary = $(card).find(".sw-Card__summary").first().text().replace(/\s+/g, " ").trim();
    pushCard(href, h3Title, summary);
  });

  // 2차 폴백: 카드 셀렉터가 비어 있을 때만 일반 링크 스캔
  if (results.length === 0) {
    $("a").each((_, el) => {
      if (results.length >= limit) return false;
      const href = $(el).attr("href") || "";
      const rawText = $(el).text().trim();
      if (rawText.length > 5) {
        pushCard(href, rawText, "");
      }
    });
  }

  // 차단·점검 화면도 200으로 온다. 결과가 정말 없다는 문구가 없으면 "없음"이 아니라 실패로 알린다.
  if (results.length === 0 && $(".sw-CardBase").length === 0 && !YAHOO_NO_RESULTS_REGEX.test($("body").text())) {
    throw new Error("검색 결과 대신 다른 화면이 돌아왔습니다(일시 차단이나 화면 변경일 수 있음)");
  }
  return results;
}

/**
 * Piapro (크립톤 공식 하츠네 미쿠/보컬로이드) 실시간 검색
 */
async function searchPiapro(keyword: string, limit: number = 3): Promise<SearchSiteResult[]> {
  const results: SearchSiteResult[] = [];
  const seenUrls = new Set<string>();
  // 옛 주소(content_list/?keyword=)는 검색어를 버리고 음악 첫 화면으로 보낸다(2026-12-28 확인).
  const url = `https://piapro.jp/search/audio/?kw=${encodeURIComponent(keyword)}`;
  const res = await axios.get(url, {
    headers: { "User-Agent": DEFAULT_USER_AGENT },
    timeout: 8000,
    signal: AbortSignal.timeout(8000),
    maxRedirects: 5,
    maxContentLength: MAX_SEARCH_HTML_BYTES,
    maxBodyLength: MAX_SEARCH_HTML_BYTES,
    responseType: "arraybuffer",
    httpAgent: safeHttpAgent,
    httpsAgent: safeHttpsAgent,
    beforeRedirect: (options) => assertSafeRedirect(options as Parameters<typeof assertSafeRedirect>[0])
  });
  const html = decodeHtmlBuffer(res.data, String(res.headers?.["content-type"] || ""));
  const $ = loadHtml(html);
  $("script, style, noscript").remove();

  if (!PIAPRO_RESULT_HEADER_REGEX.test($("body").text())) {
    throw new Error("검색 결과 대신 다른 화면이 돌아왔습니다(주소나 화면이 바뀌었을 수 있음)");
  }
  $("a[href*='/t/']").each((_, el) => {
    if (results.length >= limit) return false;
    const title = $(el).text().replace(/\s+/g, " ").trim();
    const href = $(el).attr("href");
    if (title && href) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(href, "https://piapro.jp");
      } catch {
        return;
      }
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") return;
      const fullUrl = parsedUrl.href;
      if (!seenUrls.has(fullUrl)) {
        seenUrls.add(fullUrl);
        results.push({
          title: `[Piapro 보컬로이드] ${title}`,
          url: fullUrl,
          snippet: `크립톤 piapro 공식 플랫폼 음원('${keyword}' 검색). 하츠네 미쿠/보컬로이드 보컬 또는 오프보컬 트랙.`,
          detectedSite: "ピアプロ (piapro)",
          vocalKeywordsMatched: ["初音ミク", "ボカロ", "piapro", "vocaloid"]
        });
      }
    }
  });
  return results;
}

/**
 * DOVA-SYNDROME / OpenTracks 실시간 歌もの(보컬 BGM) 검색
 */
async function searchDova(keyword: string, limit: number = 3): Promise<SearchSiteResult[]> {
  const collected: Array<SearchSiteResult & { score: number }> = [];
  const seenUrls = new Set<string>();
  const tokens = keyword.normalize("NFKC").toLowerCase().split(/\s+/).filter(t => t.length >= 2);
  const url = `https://opentracks.com/bgm?vocal=1`;
  const res = await axios.get(url, {
    headers: { "User-Agent": DEFAULT_USER_AGENT },
    timeout: 8000,
    signal: AbortSignal.timeout(8000),
    maxRedirects: 5,
    maxContentLength: MAX_SEARCH_HTML_BYTES,
    maxBodyLength: MAX_SEARCH_HTML_BYTES,
    responseType: "arraybuffer",
    httpAgent: safeHttpAgent,
    httpsAgent: safeHttpsAgent,
    beforeRedirect: (options) => assertSafeRedirect(options as Parameters<typeof assertSafeRedirect>[0])
  });
  const html = decodeHtmlBuffer(res.data, String(res.headers?.["content-type"] || ""));
  const $ = loadHtml(html);
  $("script, style, noscript").remove();

  $("a[href*='/bgm/detail/']").each((_, el) => {
    const title = $(el).text().replace(/\s+/g, " ").trim();
    const href = $(el).attr("href");
    if (title && href) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(href, "https://opentracks.com");
      } catch {
        return;
      }
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") return;
      const fullUrl = parsedUrl.href;
      if (!seenUrls.has(fullUrl)) {
        seenUrls.add(fullUrl);
        const lower = title.normalize("NFKC").toLowerCase();
        const score = tokens.reduce((acc, tk) => acc + (lower.includes(tk) ? 1 : 0), 0);
        collected.push({
          title: `[OpenTracks/DOVA 歌もの] ${title}`,
          url: fullUrl,
          snippet: `상업적 이용 및 유튜브 무료 지원. OpenTracks(구 DOVA-SYNDROME) 공식 보컬 BGM 트랙.`,
          detectedSite: "DOVA-SYNDROME / OpenTracks (歌もの素材)",
          vocalKeywordsMatched: ["ボーカル", "歌もの", "フリーBGM", "商用利用無料"],
          score
        });
      }
    }
  });

  // 보컬 곡 목록은 검색어와 상관없이 늘 차 있다. 비어 있으면 화면이 바뀐 것이다.
  if (collected.length === 0) throw new Error("보컬 곡 목록을 찾지 못했습니다(화면이 바뀌었을 수 있음)");
  collected.sort((a, b) => b.score - a.score);
  return collected.slice(0, limit).map(({ score: _score, ...rest }) => rest);
}

/**
 * 통합 보컬 BGM 검색 엔진 (로컬 보유 음원 선조회·제외, 경고 및 캐시 메타 포함)
 */
export async function searchVocalBgmSitesWithMeta(
  query: string,
  maxResults: number = 10,
  excludeOwned: boolean = true,
  libraryDir?: string
): Promise<SearchVocalResponse> {
  const cleanLimit = Number.isFinite(maxResults) ? Math.max(1, Math.min(Math.trunc(maxResults) || 10, 20)) : 10;
  const cleanQuery = String(query || "").trim();

  if (!cleanQuery) {
    return {
      results: [],
      warnings: ["검색 키워드가 비어 있습니다."],
      cached: false
    };
  }

  const preScannedIndex = excludeOwned ? scanOwnedLibrary(libraryDir) : undefined;

  const applyPostFilter = (rawPool: SearchSiteResult[], warnings: string[], cached: boolean): SearchVocalResponse => {
    const { kept, libraryScan } = filterOwnedItems(rawPool, r => r.url, {
      excludeOwned,
      libraryDir,
      query: cleanQuery,
      preScannedIndex
    });
    const combinedWarnings = libraryScan.warning
      ? [...warnings, libraryScan.warning]
      : warnings;
    return {
      results: kept.slice(0, cleanLimit),
      warnings: combinedWarnings,
      cached,
      libraryScan
    };
  };

  const cacheKey = `${cleanQuery.normalize("NFC").toLowerCase()}::${cleanLimit}`;

  const cached = searchCache.get(cacheKey);
  if (cached) {
    if (Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return applyPostFilter(cached.data.results, cached.data.warnings, true);
    }
    searchCache.delete(cacheKey);
  }

  const normalizedQuery = cleanQuery.normalize("NFKC");
  const lowerQuery = normalizedQuery.toLowerCase();
  const warnings: string[] = [];
  const allResults: SearchSiteResult[] = [];
  const fetchCount = Math.min(20, cleanLimit + 6);

  const shouldSearchPiapro = PIAPRO_TRIGGER_REGEX.test(normalizedQuery);
  const piaproKw = extractPiaproKeyword(normalizedQuery);

  const [yahooRes, piaproRes, dovaRes] = await Promise.allSettled([
    searchYahooJapan(cleanQuery, fetchCount),
    shouldSearchPiapro ? searchPiapro(piaproKw, 5) : Promise.resolve([] as SearchSiteResult[]),
    searchDova(normalizedQuery, 5)
  ]);

  if (yahooRes.status === "fulfilled") {
    allResults.push(...yahooRes.value);
  } else {
    warnings.push(`Yahoo! Japan 검색 실패: ${yahooRes.reason?.message || String(yahooRes.reason)}`);
  }

  // 카탈로그의 핵심 명소 사이트 매칭 보강
  for (const { site, nameLower, urlLower, tagMatchers } of CATALOG_MATCHERS) {
    const isMatched = nameLower.includes(lowerQuery) ||
      urlLower.includes(lowerQuery) ||
      tagMatchers.some(matcher => typeof matcher === "string" ? lowerQuery.includes(matcher) : matcher.test(lowerQuery)) ||
      (lowerQuery.includes("d-elf") && urlLower.includes("d-elf")) ||
      (lowerQuery.includes("conte") && urlLower.includes("conte-de-fees")) ||
      (lowerQuery.includes("tomozo") && urlLower.includes("tomozo"));

    if (isMatched) {
      allResults.push({
        title: `[명소 추천] ${site.name}`,
        url: site.vocalCategoryUrl || site.url,
        snippet: `${site.description} (상업이용: ${site.commercialUse}, 크레딧: ${site.creditRequirement})`,
        detectedSite: site.name,
        vocalKeywordsMatched: site.tags
      });
    }
  }

  if (piaproRes.status === "fulfilled") {
    allResults.push(...piaproRes.value);
  } else if (shouldSearchPiapro) {
    warnings.push(`Piapro 검색 실패: ${piaproRes.reason?.message || String(piaproRes.reason)}`);
  }

  if (dovaRes.status === "fulfilled") {
    allResults.push(...dovaRes.value);
  } else {
    warnings.push(`OpenTracks(DOVA) 검색 실패: ${dovaRes.reason?.message || String(dovaRes.reason)}`);
  }

  // URL 정규화 기준 중복 제거
  const uniqueResults: SearchSiteResult[] = [];
  const seenKeys = new Set<string>();

  for (const item of allResults) {
    const key = normalizeUrlKey(item.url);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueResults.push(item);
    }
  }

  const responseData: SearchVocalResponse = {
    results: uniqueResults,
    warnings,
    cached: false
  };

  // 일시 실패를 담아 두면 5분 동안 다시 물어도 같은 실패가 나온다.
  if (uniqueResults.length > 0 && warnings.length === 0) {
    setBoundedCache(cacheKey, responseData);
  }
  return applyPostFilter(uniqueResults, warnings, false);
}
