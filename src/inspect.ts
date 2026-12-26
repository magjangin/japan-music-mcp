import axios from "axios";
import * as cheerio from "cheerio";
import iconv from "iconv-lite";
import { SiteInspectionResult } from "./types.js";

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const MAX_HTML_BYTES = 5 * 1024 * 1024;
const AUDIO_CONTENT_TYPE_REGEX = /^audio\/|^application\/octet-stream/i;
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a)(\?.*)?$/i;

function isPrivateIpv4(a: number, b: number): boolean {
  if (a === 127 || a === 10 || a === 0 || a >= 224) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "::1" || h === "::" || h === "0.0.0.0") {
    return true;
  }
  if (/^fc00:|^fd[0-9a-f]{2}:|^fe80:/i.test(h)) return true;

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or normalized ::ffff:7f00:1)
  if (h.startsWith("::ffff:")) {
    const mapped = h.slice(7);
    const mappedDotted = mapped.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (mappedDotted) {
      return isPrivateIpv4(Number(mappedDotted[1]), Number(mappedDotted[2]));
    }
    const mappedHex = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      return isPrivateIpv4((hi >> 8) & 0xff, hi & 0xff);
    }
  }

  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    return isPrivateIpv4(Number(ipv4[1]), Number(ipv4[2]));
  }
  return false;
}

export function assertPublicHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`유효하지 않은 URL입니다: ${rawUrl}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`허용되지 않는 URL 프로토콜입니다: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("자격 증명(user:pass@)이 포함된 URL은 허용되지 않습니다.");
  }
  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new Error(`로컬/사설 네트워크 주소는 검사할 수 없습니다: ${parsed.hostname}`);
  }
  return parsed;
}

function normalizeCharset(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^["']|["']$/g, "").toLowerCase();
  if (!cleaned) return null;
  if (cleaned === "shift_jis" || cleaned === "sjis" || cleaned === "x-sjis" || cleaned === "cp932" || cleaned === "windows-31j") {
    return "shift_jis";
  }
  if (cleaned === "euc-jp" || cleaned === "eucjp") {
    return "euc-jp";
  }
  if (cleaned === "iso-2022-jp") {
    return "iso-2022-jp";
  }
  if (cleaned === "utf8" || cleaned === "utf-8") {
    return "utf-8";
  }
  return iconv.encodingExists(cleaned) ? cleaned : null;
}

export function decodeHtmlBuffer(data: unknown, contentTypeHeader?: string): string {
  if (typeof data === "string") return data;
  const buf = Buffer.isBuffer(data)
    ? data
    : data instanceof ArrayBuffer
      ? Buffer.from(data)
      : ArrayBuffer.isView(data)
        ? Buffer.from(data.buffer, data.byteOffset, data.byteLength)
        : Buffer.from(String(data ?? ""), "utf-8");

  const headerMatch = contentTypeHeader?.match(/charset\s*=\s*([^\s;]+)/i);
  let charset = normalizeCharset(headerMatch?.[1]);

  if (!charset) {
    // HTML 앞부분(ASCII 범위)에서 meta charset 탐지
    const headAscii = buf.subarray(0, 4096).toString("latin1");
    const metaMatch = headAscii.match(/<meta[^>]+charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i);
    charset = normalizeCharset(metaMatch?.[1]);
  }

  try {
    return iconv.decode(buf, charset || "utf-8");
  } catch {
    return buf.toString("utf-8");
  }
}

/**
 * 특정 BGM 사이트 또는 상세 페이지 URL을 직접 크롤링하여
 * 보컬 유무, 상업적 이용 가능 여부, 크레딧 조건, 오디오 링크 등을 심층 분석
 */
export async function inspectBgmSite(targetUrl: string): Promise<SiteInspectionResult> {
  const result: SiteInspectionResult = {
    url: targetUrl,
    pageTitle: "",
    isLikelyVocalBgm: false,
    vocalClues: [],
    commercialUseClues: [],
    creditClues: [],
    audioLinks: [],
    summary: "",
    recommendation: ""
  };

  try {
    assertPublicHttpUrl(targetUrl);
  } catch (err: any) {
    result.error = err?.message || String(err);
    result.summary = `사이트 검사 차단: ${result.error}`;
    result.recommendation = "공개된 http/https 웹사이트 URL을 입력하세요.";
    return result;
  }

  try {
    const response = await axios.get(targetUrl, {
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        "Accept-Language": "ja,ko;q=0.9,en;q=0.8"
      },
      timeout: 10000,
      maxRedirects: 5,
      maxContentLength: MAX_HTML_BYTES,
      responseType: "arraybuffer",
      beforeRedirect: (options) => {
        const redirectHref = (options as { href?: string }).href;
        if (redirectHref) {
          assertPublicHttpUrl(redirectHref);
        } else {
          const targetHost = options.hostname || options.host;
          if (!targetHost) {
            throw new Error("리다이렉트 대상 호스트를 확인할 수 없습니다.");
          }
          const protocol = options.protocol || "https:";
          assertPublicHttpUrl(`${protocol}//${targetHost}${options.path || "/"}`);
        }
      }
    });

    const contentType = String(response.headers?.["content-type"] || "");
    if (AUDIO_CONTENT_TYPE_REGEX.test(contentType)) {
      result.pageTitle = targetUrl;
      result.audioLinks.push(targetUrl);
      result.summary = `직접 오디오 리소스(${contentType})로 확인되었습니다. HTML 페이지 분석은 건너뛰었습니다.`;
      result.recommendation = "곡 상세 페이지 URL을 입력하면 라이선스 및 크레딧 조건을 함께 분석할 수 있습니다.";
      return result;
    }

    const html = decodeHtmlBuffer(response.data, contentType);
    const $ = cheerio.load(html);
    $("script, style, noscript").remove();
    result.pageTitle = $("title").text().trim() || $("h1").first().text().trim();

    // 1. 오디오 링크 수집 (<audio src>, <source src>, a[href$=".mp3" / ".wav"])
    const seenAudioLinks = new Set<string>();
    $("audio, source, a").each((_, el) => {
      if (result.audioLinks.length >= 5) return false;
      const src = $(el).attr("src") || $(el).attr("href") || "";
      if (AUDIO_EXT_REGEX.test(src)) {
        try {
          const parsedAudio = new URL(src, targetUrl);
          if (parsedAudio.protocol !== "http:" && parsedAudio.protocol !== "https:") return;
          const absoluteUrl = parsedAudio.href;
          if (!seenAudioLinks.has(absoluteUrl)) {
            seenAudioLinks.add(absoluteUrl);
            result.audioLinks.push(absoluteUrl);
          }
        } catch {}
      }
    });

    const bodyText = $("body").text();

    // 2. 보컬 관련 단서 수집 (inst 단어 경계 정밀화, /g 플래그 제거)
    const vocalPatterns = [
      { pattern: /ボーカル|ヴォーカル/i, label: "보컬(ボーカル) 표기" },
      { pattern: /歌入り|歌もの/i, label: "노래 수록(歌入り/歌もの)" },
      { pattern: /初音ミク|ピアプロ|\bpiapro\b|ボカロ|\bvocaloid\b/i, label: "보컬로이드/하츠네 미쿠 연관" },
      { pattern: /コーラス|合唱|\bhumming\b/i, label: "코러스/합창 포함" },
      { pattern: /オフボーカル|\boff[\s_-]?vocal\b|\binst\.?\b|\binstrumental\b|カラオケ|伴奏/i, label: "인스트/오프보컬 제공" }
    ];

    for (const vp of vocalPatterns) {
      if (vp.pattern.test(bodyText)) {
        result.vocalClues.push(vp.label);
      }
    }
    result.isLikelyVocalBgm = result.vocalClues.length > 0;

    // 3. 상업적 이용 단서 수집 (금지·허용·안내 구분)
    const isProhibited = /商用利用不可|商用利用禁止|非営利のみ|非商用のみ|営利目的での使用(は)?禁止|営利利用禁止/i.test(bodyText);
    const isAllowed = /商用利用(可|可能|OK|無料)|商業利用(可|可能|OK)|営利利用(可|OK|可能)|商用OK/i.test(bodyText);
    if (isProhibited) {
      result.commercialUseClues.push("상업적 이용 불가/비영리 한정 명시");
    }
    if (isAllowed) {
      result.commercialUseClues.push("상업적 이용 허용(商用利用OK) 명시");
    } else if (!isProhibited && /商用利用について|商業利用について/i.test(bodyText)) {
      result.commercialUseClues.push("상업적 이용 안내 문구 발견(세부 조건 확인 필요)");
    }

    if (/audiostock/i.test(targetUrl)) {
      result.commercialUseClues.push("Audiostock: 라이선스 구매 시 완전한 상업 이용 가능 (저작권 침해 보장)");
    }
    if (/dova-s\.jp|opentracks\.com/i.test(targetUrl)) {
      result.commercialUseClues.push("DOVA-SYNDROME (OpenTracks): 유튜브 수익화 및 기본 상업 이용 무료 허용");
    }
    if (/piapro\.jp/i.test(targetUrl)) {
      result.commercialUseClues.push("piapro: PCL(피아프로 캐릭터 라이선스) 준수 및 작곡가의 상업 이용 허용 여부(営利/非営利) 개별 확인 필요");
    }

    // 4. 크레딧 표기 단서 수집
    if (/クレジット表記(は)?不要|クレジット不要|リンク不要|クレジット任意/i.test(bodyText)) {
      result.creditClues.push("크레딧 표기 불필요(任意/不要)");
    } else if (/クレジット(表記)?必須|表記が必要|クレジットを記載/i.test(bodyText)) {
      result.creditClues.push("크레딧 표기 필수");
    } else if (/クレジット表記/i.test(bodyText)) {
      result.creditClues.push("크레딧 표기 관련 규약 있음");
    }

    // 요약 & 추천 구성
    result.summary = `[${result.pageTitle}] 분석 결과: 보컬 단서 ${result.vocalClues.length}개 발견. ` +
      (result.isLikelyVocalBgm ? "보컬/노래/코러스가 포함된 음원 사이트/페이지로 확인됨." : "순수 배경음(BGM) 위주일 가능성이 높음.");

    if (result.isLikelyVocalBgm) {
      result.recommendation = "영상/게임 BGM으로 보컬 음원을 적용하기에 적합합니다. 다운로드 및 라이선스 조건을 확인하세요.";
    } else {
      result.recommendation = "보컬보다는 배경 악기 트랙 위주입니다. 다른 카테고리를 확인하거나 search_vocal_bgm_sites로 보컬 전용 쿼리를 다시 시도하세요.";
    }

  } catch (error: any) {
    const status = error?.response?.status;
    result.error = `사이트 접근 및 분석 중 오류 발생${status ? ` (HTTP ${status})` : ""}: ${error?.message || String(error)}`;
    result.summary = result.error;
    result.recommendation = "URL이 유효한지 또는 접속 제한이 있는지 확인하세요.";
  }

  return result;
}
