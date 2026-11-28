import axios from "axios";
import * as cheerio from "cheerio";
import { SiteInspectionResult } from "./types.js";

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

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
    const response = await axios.get(targetUrl, {
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        "Accept-Language": "ja,ko;q=0.9,en;q=0.8"
      },
      timeout: 10000,
      maxRedirects: 5
    });

    const $ = cheerio.load(response.data);
    result.pageTitle = $("title").text().trim() || $("h1").first().text().trim();

    // 1. 오디오 링크 수집 (<audio src>, <source src>, a[href$=".mp3" / ".wav"])
    $("audio, source, a").each((_, el) => {
      const src = $(el).attr("src") || $(el).attr("href") || "";
      if (src.match(/\.(mp3|wav|ogg|m4a)(\?.*)?$/i)) {
        try {
          const absoluteUrl = new URL(src, targetUrl).href;
          if (!result.audioLinks.includes(absoluteUrl) && result.audioLinks.length < 5) {
            result.audioLinks.push(absoluteUrl);
          }
        } catch {}
      }
    });

    const bodyText = $("body").text();

    // 2. 보컬 관련 단서 수집
    const vocalPatterns = [
      { pattern: /ボーカル|ヴォーカル/gi, label: "보컬(ボーカル) 표기" },
      { pattern: /歌入り|歌もの/gi, label: "노래 수록(歌入り/歌もの)" },
      { pattern: /初音ミク|ピアプロ|piapro|ボカロ|vocaloid/gi, label: "보컬로이드/하츠네 미쿠 연관" },
      { pattern: /コーラス|合唱|humming/gi, label: "코러스/합창 포함" },
      { pattern: /オフボーカル|inst|instrumental/gi, label: "인스트/오프보컬 제공" }
    ];

    for (const vp of vocalPatterns) {
      if (vp.pattern.test(bodyText)) {
        result.vocalClues.push(vp.label);
      }
    }
    result.isLikelyVocalBgm = result.vocalClues.length > 0;

    // 3. 상업적 이용 단서 수집
    if (/商用利用可能|商用可|商業利用|商用利用について/i.test(bodyText)) {
      result.commercialUseClues.push("상업적 이용 관련 안내 발견");
    }
    if (/商用利用不可|非営利のみ|営利目的での使用は禁止/i.test(bodyText)) {
      result.commercialUseClues.push("상업적 이용 불가/비영리 한정 명시");
    }
    if (/audiostock/i.test(targetUrl)) {
      result.commercialUseClues.push("Audiostock: 라이선스 구매 시 완전한 상업 이용 가능 (저작권 침해 보장)");
    }
    if (/dova-s\.jp/i.test(targetUrl)) {
      result.commercialUseClues.push("DOVA-SYNDROME (OpenTracks): 유튜브 수익화 및 기본 상업 이용 무료 허용");
    }
    if (/piapro\.jp/i.test(targetUrl)) {
      result.commercialUseClues.push("piapro: PCL(피아프로 캐릭터 라이선스) 준수 및 작곡가의 상업 이용 허용 여부(営利/非営利) 개별 확인 필요");
    }

    // 4. 크레딧 표기 단서 수집
    if (/クレジット表記|表記必須|クレジット不要|リンク不要/i.test(bodyText)) {
      if (/クレジット不要/i.test(bodyText)) {
        result.creditClues.push("크레딧 표기 불필요(任意/不要)");
      } else if (/クレジット表記必須|表記が必要/i.test(bodyText)) {
        result.creditClues.push("크레딧 표기 필수");
      } else {
        result.creditClues.push("크레딧 표기 관련 규약 있음");
      }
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
    result.summary = `사이트 접근 및 분석 중 오류 발생: ${error.message}`;
    result.recommendation = "URL이 유효한지 또는 접속 제한이 있는지 확인하세요.";
  }

  return result;
}
