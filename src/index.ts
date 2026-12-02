#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { JAPAN_VOCAL_BGM_SITES } from "./catalog.js";
import { inspectBgmSite } from "./inspect.js";
import { searchVocalBgmSitesWithMeta } from "./search.js";

// MCP 서버 초기화
const server = new McpServer({
  name: "japan-vocal-bgm-mcp",
  version: "1.1.0"
});

// 도구 1: 보컬 BGM 사이트 실시간 검색
server.tool(
  "search_vocal_bgm_sites",
  "Yahoo! Japan 웹 검색 + Piapro/OpenTracks(DOVA) 병렬 크롤링으로 보컬이 들어간 일본 로열티 프리 BGM, 하츠네 미쿠/보컬로이드 음원 사이트를 검색하고 추천합니다.",
  {
    query: z.string().min(1).describe("검색할 키워드 (예: 'フリーBGM 初音ミク', 'audiostock ボーカル', 'フリーBGM 歌入り サイバーパンク', '和風 歌 BGM')"),
    maxResults: z.number().int().min(1).max(20).optional().default(6).describe("가져올 최대 결과 개수 (1~20, 기본값: 6)")
  },
  async ({ query, maxResults }) => {
    const { results, warnings, cached } = await searchVocalBgmSitesWithMeta(query, maxResults);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            query,
            cached: !!cached,
            totalFound: results.length,
            ...(warnings.length > 0 ? { warnings } : {}),
            results: results.map(r => ({
              title: r.title,
              url: r.url,
              platform: r.detectedSite || "기타 BGM 웹사이트",
              matchedKeywords: r.vocalKeywordsMatched,
              snippet: r.snippet
            }))
          }, null, 2)
        }
      ]
    };
  }
);

// 도구 2: 특정 BGM 사이트/상세 페이지 정밀 검사
server.tool(
  "inspect_bgm_site",
  "특정 BGM 사이트나 음원 페이지 URL을 직접 크롤링하여 보컬(인간/보컬로이드/코러스) 유무, 상업적 이용 가능 여부, 크레딧 조건, 오디오 다운로드/미리듣기 링크를 정밀 분석합니다.",
  {
    url: z.string().url().describe("분석할 일본 BGM 사이트 또는 곡 상세 페이지 URL")
  },
  async ({ url }) => {
    const inspection = await inspectBgmSite(url);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(inspection, null, 2)
        }
      ],
      ...(inspection.error ? { isError: true } : {})
    };
  }
);

// 도구 3: 일본 보컬 BGM 대표 사이트 카탈로그 및 라이선스 가이드
server.tool(
  "get_vocal_bgm_catalog",
  "DOVA-SYNDROME, Audiostock, Piapro(하츠네 미쿠), 魔王魂 등 검증된 일본 보컬 BGM 사이트들의 카탈로그와 라이선스(상업적 이용, 크레딧 조건) 가이드를 반환합니다.",
  {
    filter: z.enum(["all", "free_commercial", "vocaloid", "paid_commercial"]).optional().default("all")
      .describe("필터: 'all'(전체), 'free_commercial'(상업이용 무료), 'vocaloid'(하츠네 미쿠/보컬로이드), 'paid_commercial'(Audiostock 등 유료 고품질)")
  },
  async ({ filter }) => {
    let filtered = JAPAN_VOCAL_BGM_SITES;

    if (filter === "free_commercial") {
      filtered = JAPAN_VOCAL_BGM_SITES.filter(s => s.commercialUse === "Allowed");
    } else if (filter === "vocaloid") {
      filtered = JAPAN_VOCAL_BGM_SITES.filter(s => s.vocalType.includes("Vocaloid"));
    } else if (filter === "paid_commercial") {
      filtered = JAPAN_VOCAL_BGM_SITES.filter(s => s.commercialUse === "PaidOnly");
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            filterApplied: filter,
            sites: filtered
          }, null, 2)
        }
      ]
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error running japan-vocal-bgm-mcp server:", err);
  process.exit(1);
});
