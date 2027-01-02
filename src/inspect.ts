import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import axios from "axios";
import { loadHtml } from "./html.js";
import iconv from "iconv-lite";
import { SiteInspectionResult } from "./types.js";

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const MAX_HTML_BYTES = 5 * 1024 * 1024;
const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/;
const AUDIO_CONTENT_TYPE_REGEX = /^audio\/|^application\/octet-stream/i;
const NON_HTML_CONTENT_TYPE_REGEX = /^(?:image|video|font)\/|^application\/(?:pdf|zip|x-rar(?:-compressed)?|x-7z-compressed|gzip|x-tar|wasm)(?:$|[;\s])/i;
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a)(?:[?#].*)?$/i;
const WHITESPACE_REGEX = /\s+/g;

function isPrivateIpv4(a: number, b: number, c: number = 0, d: number = 0): boolean {
  if ([a, b, c, d].some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  if (a === 127 || a === 10 || a === 0 || a >= 224) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function parseDottedIpv4(addr: string): [number, number, number, number] | null {
  const m = addr.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts: [number, number, number, number] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  if (parts.some(n => n < 0 || n > 255)) return null;
  return parts;
}

function expandIpv6(addr: string): number[] | null {
  let working = addr;
  let embeddedIpv4: [number, number] | null = null;
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.includes(".")) {
    const tail = working.slice(lastColon + 1);
    const v4 = parseDottedIpv4(tail);
    if (!v4) return null;
    embeddedIpv4 = [(v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]];
    working = `${working.slice(0, lastColon + 1)}0:0`;
  }

  const halves = working.split("::");
  if (halves.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const out: number[] = [];
    for (const t of side.split(":")) {
      if (!/^[0-9a-f]{1,4}$/i.test(t)) return null;
      out.push(parseInt(t, 16));
    }
    return out;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;
  let groups: number[];
  if (halves.length === 2) {
    const right = parseSide(halves[1]);
    if (!right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...new Array<number>(missing).fill(0), ...right];
  } else {
    if (left.length !== 8) return null;
    groups = left;
  }

  if (embeddedIpv4) {
    groups[6] = embeddedIpv4[0];
    groups[7] = embeddedIpv4[1];
  }
  return groups;
}

function isEmbeddedIpv4Private(hi: number, lo: number): boolean {
  return isPrivateIpv4((hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff);
}

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!h || h.includes("%")) return true;
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "::1" ||
    h === "::" ||
    h === "0.0.0.0"
  ) {
    return true;
  }

  const ipv4 = parseDottedIpv4(h);
  if (ipv4) {
    return isPrivateIpv4(ipv4[0], ipv4[1], ipv4[2], ipv4[3]);
  }

  if (h.includes(":")) {
    const g = expandIpv6(h);
    if (!g) return true; // 비정상/모호한 IPv6 형식은 fail-closed 차단

    const firstSixZero = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0;
    if (firstSixZero && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    // IPv4-compatible (::/96)
    if (firstSixZero) return isEmbeddedIpv4Private(g[6], g[7]);
    // IPv4-mapped (::ffff:0:0/96)
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
      return isEmbeddedIpv4Private(g[6], g[7]);
    }
    // IPv4-translated (::ffff:0:0:0/96)
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0xffff && g[5] === 0) {
      return isEmbeddedIpv4Private(g[6], g[7]);
    }
    // NAT64 well-known (64:ff9b::/96) & local-use (64:ff9b:1::/48)
    if (g[0] === 0x0064 && g[1] === 0xff9b) {
      if (g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) return isEmbeddedIpv4Private(g[6], g[7]);
      if (g[2] === 0x0001) return true;
    }
    // ULA(fc00::/7), link-local(fe80::/10), multicast(ff00::/8)
    if ((g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xff00) === 0xff00) return true;
    // Discard-only (100::/64)
    if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
    // Teredo (2001:0000::/32) & Documentation (2001:db8::/32)
    if (g[0] === 0x2001 && (g[1] === 0x0000 || g[1] === 0x0db8)) return true;
    // 6to4 (2002::/16)
    if (g[0] === 0x2002) return isEmbeddedIpv4Private(g[1], g[2]);
  }
  return false;
}

export function assertPublicHttpUrl(rawUrl: string): URL {
  if (CONTROL_CHAR_REGEX.test(rawUrl)) {
    throw new Error("제어 문자가 포함된 URL은 허용되지 않습니다.");
  }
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

export function assertSafeRedirect(options: {
  href?: string;
  hostname?: string | null;
  host?: string | null;
  protocol?: string | null;
  port?: string | number | null;
  path?: string | null;
  auth?: string | null;
}): void {
  if (options.auth) {
    throw new Error("자격 증명(user:pass@)이 포함된 리다이렉트는 허용되지 않습니다.");
  }
  if (options.href) {
    assertPublicHttpUrl(options.href);
    return;
  }
  const targetHost = options.hostname || options.host;
  if (!targetHost) {
    throw new Error("리다이렉트 대상 호스트를 확인할 수 없습니다.");
  }
  const protocol = options.protocol || "https:";
  const formattedHost = targetHost.includes(":") && !targetHost.startsWith("[") ? `[${targetHost}]` : targetHost;
  const portSuffix = options.hostname && options.port ? `:${options.port}` : "";
  const rawPath = options.path || "/";
  const normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  assertPublicHttpUrl(`${protocol}//${formattedHost}${portSuffix}${normalizedPath}`);
}

function safeDnsLookup(
  hostname: string,
  options: dns.LookupOptions | number,
  callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void
): void {
  const opts: dns.LookupOptions = typeof options === "object" && options !== null
    ? options
    : { family: typeof options === "number" ? options : 0 };
  const wantsAll = Boolean(opts.all);
  if (isPrivateOrLoopbackHost(hostname)) {
    callback(new Error(`로컬/사설 네트워크 주소는 검사할 수 없습니다: ${hostname}`), wantsAll ? [] : "");
    return;
  }

  dns.lookup(hostname, { ...opts, all: true }, (err, addresses) => {
    if (err) {
      callback(err, wantsAll ? [] : "");
      return;
    }
    const list = Array.isArray(addresses) ? addresses : [];
    if (list.length === 0) {
      callback(new Error(`호스트 DNS 해석 결과가 비어 있습니다: ${hostname}`), wantsAll ? [] : "");
      return;
    }
    for (const entry of list) {
      if (isPrivateOrLoopbackHost(entry.address)) {
        callback(new Error(`로컬/사설 IP로 해석되는 호스트는 차단됩니다: ${hostname} (${entry.address})`), wantsAll ? [] : "");
        return;
      }
    }
    if (wantsAll) {
      callback(null, list);
    } else {
      callback(null, list[0].address, list[0].family);
    }
  });
}

export const safeHttpAgent = new http.Agent({ keepAlive: false, lookup: safeDnsLookup });
export const safeHttpsAgent = new https.Agent({ keepAlive: false, lookup: safeDnsLookup });

function normalizeCharset(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^["']|["']$/g, "").toLowerCase();
  if (!cleaned) return null;
  if (cleaned === "shift_jis" || cleaned === "shift-jis" || cleaned === "sjis" || cleaned === "x-sjis" || cleaned === "cp932" || cleaned === "ms932" || cleaned === "windows-31j") {
    return "shift_jis";
  }
  if (cleaned === "euc-jp" || cleaned === "euc_jp" || cleaned === "eucjp" || cleaned === "x-euc-jp") {
    return "euc-jp";
  }
  if (cleaned === "iso-2022-jp" || cleaned === "csiso2022jp") {
    return "iso-2022-jp";
  }
  if (cleaned === "utf8" || cleaned === "utf-8") {
    return "utf-8";
  }
  if (cleaned === "utf-16le" || cleaned === "utf16le") return "utf-16le";
  if (cleaned === "utf-16be" || cleaned === "utf16be") return "utf-16be";
  return iconv.encodingExists(cleaned) ? cleaned : null;
}

function detectBomCharset(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return "utf-8";
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return "utf-16le";
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) return "utf-16be";
  return null;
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
    charset = detectBomCharset(buf);
  }

  if (!charset) {
    // HTML 앞부분(ASCII 범위)에서 meta charset 탐지
    const headAscii = buf.subarray(0, 4096).toString("latin1");
    const metaMatch = headAscii.match(/<meta[^>]+charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i);
    charset = normalizeCharset(metaMatch?.[1]);
  }

  const resolvedCharset = charset || "utf-8";
  try {
    // iconv-lite는 iso-2022-jp를 지원하지 않으므로 Node 내장 TextDecoder를 사용한다.
    if (resolvedCharset === "iso-2022-jp") {
      return new TextDecoder("iso-2022-jp").decode(buf);
    }
    return iconv.decode(buf, resolvedCharset);
  } catch {
    return buf.toString("utf-8");
  }
}

const OFF_VOCAL_CLUE = "인스트/오프보컬 제공";
const PROHIBITED_CLUE = "상업적 이용 불가/비영리 한정 명시";

const VOCAL_PATTERNS = [
  { pattern: /ボーカル|ヴォーカル/i, label: "보컬(ボーカル) 표기" },
  { pattern: /歌入り|歌もの/i, label: "노래 수록(歌入り/歌もの)" },
  { pattern: /初音ミク|ピアプロ|\bpiapro\b|ボカロ|\bvocaloid\b/i, label: "보컬로이드/하츠네 미쿠 연관" },
  { pattern: /コーラス|合唱|\bhumming\b/i, label: "코러스/합창 포함" }
];
const OFF_VOCAL_REGEX = /(?:オフ|ノン|無)[\s・]?[ボヴ]ォ?ーカル|[ボヴ]ォ?ーカル(?:なし|無し|抜き)|\boff[\s_-]?vocal\b|\binst\.?\b|\binstrumental\b|カラオケ|伴奏/i;
const OFF_VOCAL_WORD_REGEX = /(?:オフ|ノン|無)[\s・]?[ボヴ]ォ?ーカル|[ボヴ]ォ?ーカル(?:なし|無し|抜き)/gi;
const COMMERCIAL_PROHIBITED_REGEX = /商[用業](?:利用)?(?:は|：|:|\s)*(?:不可|禁止|NG|できません|出来ません)|商[用業]利用(?:は)?可能では(?:ありません|ない)|非営利(?:のみ|限定)|非商用(?:のみ|限定)|営利(?:目的での使用|利用)(?:は|：|:|\s)*(?:禁止|不可|NG)|営利不可/i;
const COMMERCIAL_ALLOWED_REGEX = /(?:商用利用|商業利用|営利利用)(?:可能|可(?!能)|OK|無料)(?!では(?:ありません|ない))|商用OK(?!では(?:ありません|ない))/i;
const COMMERCIAL_INFO_REGEX = /商用利用について|商業利用について/i;
const CREDIT_REQUIRED_REGEX = /クレジット(表記)?必須|表記が必要|クレジットを記載/i;
const CREDIT_OPTIONAL_REGEX = /クレジット表記(は)?不要|クレジット不要|リンク不要|クレジット任意/i;
const CREDIT_MENTION_REGEX = /クレジット表記/i;

/** 음원 주소(<audio src>, <source src>, <a href="….mp3">)를 다섯 개까지. */
function collectAudioLinks($: ReturnType<typeof loadHtml>, baseUrl: string): string[] {
  const links = new Set<string>();
  $("audio, source, a").each((_, el) => {
    if (links.size >= 5) return false;
    const src = ($(el).attr("src") || $(el).attr("href") || "").trim();
    if (!AUDIO_EXT_REGEX.test(src)) return;
    try {
      const url = new URL(src, baseUrl);
      if (url.protocol === "http:" || url.protocol === "https:") links.add(url.href);
    } catch {}
  });
  return Array.from(links);
}

/** "オフボーカル"·"ノンボーカル"·"ボーカルなし"(보컬 없음)에 든 "ボーカル"를 보컬 표기로 세지 않는다. */
function collectVocalClues(bodyText: string): string[] {
  const withoutOffVocal = bodyText.replace(OFF_VOCAL_WORD_REGEX, " ");
  const clues = VOCAL_PATTERNS.filter(({ pattern }) => pattern.test(withoutOffVocal)).map(({ label }) => label);
  if (OFF_VOCAL_REGEX.test(bodyText)) clues.push(OFF_VOCAL_CLUE);
  return clues;
}

/** 상업 이용 단서(금지·허용·안내 구분)와 잘 알려진 사이트의 조건. */
function collectCommercialUseClues(bodyText: string, pageUrl: string): string[] {
  const clues: string[] = [];
  const isProhibited = COMMERCIAL_PROHIBITED_REGEX.test(bodyText);
  const isAllowed = COMMERCIAL_ALLOWED_REGEX.test(bodyText);
  if (isProhibited) clues.push(PROHIBITED_CLUE);
  if (isAllowed) {
    clues.push("상업적 이용 허용(商用利用OK) 명시");
  } else if (!isProhibited && COMMERCIAL_INFO_REGEX.test(bodyText)) {
    clues.push("상업적 이용 안내 문구 발견(세부 조건 확인 필요)");
  }

  let host = "";
  try {
    host = new URL(pageUrl).hostname.toLowerCase().replace(/\.+$/, "");
  } catch {}
  const isSite = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (isSite("audiostock.jp")) {
    clues.push("Audiostock: 라이선스 구매 시 완전한 상업 이용 가능 (저작권 침해 보장)");
  }
  if (isSite("dova-s.jp") || isSite("opentracks.com")) {
    clues.push("DOVA-SYNDROME (OpenTracks): 유튜브 수익화 및 기본 상업 이용 무료 허용");
  }
  if (isSite("piapro.jp")) {
    clues.push("piapro: PCL(피아프로 캐릭터 라이선스) 준수 및 작곡가의 상업 이용 허용 여부(営利/非営利) 개별 확인 필요");
  }
  return clues;
}

/** 크레딧 표기 단서. 필수와 불필요가 섞여 있으면 필수를 앞세운다. */
function collectCreditClues(bodyText: string): string[] {
  const required = CREDIT_REQUIRED_REGEX.test(bodyText);
  const optional = CREDIT_OPTIONAL_REGEX.test(bodyText);
  if (required) {
    return [optional ? "크레딧 표기 필수(일부 예외/불필요 문구 혼재 — 상세 규약 확인)" : "크레딧 표기 필수"];
  }
  if (optional) return ["크레딧 표기 불필요(任意/不要)"];
  return CREDIT_MENTION_REGEX.test(bodyText) ? ["크레딧 표기 관련 규약 있음"] : [];
}

function recommend(result: SiteInspectionResult): string {
  if (!result.isLikelyVocalBgm) {
    return "보컬보다는 배경 악기 트랙 위주입니다. 다른 카테고리를 확인하거나 search_vocal_bgm_sites로 보컬 전용 쿼리를 다시 시도하세요.";
  }
  return result.commercialUseClues.includes(PROHIBITED_CLUE)
    ? "보컬 음원이지만 상업 이용 금지 문구가 있습니다. 수익을 내는 영상이나 게임에 쓰기 전에 이용 규약을 직접 확인하세요."
    : "영상/게임 BGM으로 보컬 음원을 적용하기에 적합합니다. 다운로드 및 라이선스 조건을 확인하세요.";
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
      signal: AbortSignal.timeout(10000),
      maxRedirects: 5,
      maxContentLength: MAX_HTML_BYTES,
      maxBodyLength: MAX_HTML_BYTES,
      responseType: "arraybuffer",
      httpAgent: safeHttpAgent,
      httpsAgent: safeHttpsAgent,
      beforeRedirect: (options) => assertSafeRedirect(options as Parameters<typeof assertSafeRedirect>[0])
    });

    const finalUrl = (response.request as { res?: { responseUrl?: string } } | undefined)?.res?.responseUrl || targetUrl;
    const contentType = String(response.headers?.["content-type"] || "");
    if (AUDIO_CONTENT_TYPE_REGEX.test(contentType)) {
      result.pageTitle = finalUrl;
      result.audioLinks.push(finalUrl);
      result.summary = `직접 오디오 리소스(${contentType})로 확인되었습니다. HTML 페이지 분석은 건너뛰었습니다.`;
      result.recommendation = "곡 상세 페이지 URL을 입력하면 라이선스 및 크레딧 조건을 함께 분석할 수 있습니다.";
      return result;
    }
    if (NON_HTML_CONTENT_TYPE_REGEX.test(contentType)) {
      result.pageTitle = finalUrl;
      result.summary = `비HTML 바이너리 리소스(${contentType})로 확인되어 HTML 분석을 건너뛰었습니다.`;
      result.recommendation = "웹페이지(HTML) 형태의 곡 상세 페이지 또는 이용약관 URL을 입력하세요.";
      return result;
    }

    const html = decodeHtmlBuffer(response.data, contentType);
    const $ = loadHtml(html);
    $("script, style, noscript").remove();
    result.pageTitle = ($("title").first().text() || $("h1").first().text()).replace(WHITESPACE_REGEX, " ").trim();

    const bodyText = $("body").text();
    result.audioLinks = collectAudioLinks($, finalUrl);
    result.vocalClues = collectVocalClues(bodyText);
    result.isLikelyVocalBgm = result.vocalClues.some(clue => clue !== OFF_VOCAL_CLUE);
    result.commercialUseClues = collectCommercialUseClues(bodyText, finalUrl);
    result.creditClues = collectCreditClues(bodyText);

    result.summary = `[${result.pageTitle}] 분석 결과: 보컬 단서 ${result.vocalClues.length}개 발견. ` +
      (result.isLikelyVocalBgm ? "보컬/노래/코러스가 포함된 음원 사이트/페이지로 확인됨." : "순수 배경음(BGM) 위주일 가능성이 높음.");
    result.recommendation = recommend(result);
  } catch (error: any) {
    const status = error?.response?.status;
    result.error = `사이트 접근 및 분석 중 오류 발생${status ? ` (HTTP ${status})` : ""}: ${error?.message || String(error)}`;
    result.summary = result.error;
    result.recommendation = "URL이 유효한지 또는 접속 제한이 있는지 확인하세요.";
  }

  return result;
}
