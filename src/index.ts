#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { JAPAN_VOCAL_BGM_SITES } from "./catalog.js";
import { inspectBgmSite } from "./inspect.js";
import { searchVocalBgmSitesWithMeta } from "./search.js";

// MCP 서버 초기화
// 도구 인자는 z.strictObject로 받는다. 모르는 인자를 버리면 이름을 잘못 적은 조건(limit ↔ maxResults 등)이 빠진 채 검색해 맞는 답처럼 보인다.
const server = new McpServer({
  name: "japan-vocal-bgm-mcp",
  version: "1.2.19"
});

// 도구 1: 보컬 BGM 사이트 실시간 검색
server.registerTool(
  "search_vocal_bgm_sites",
  {
    description: "가장 먼저 로컬 보유 음원 폴더(기본: H:\\유튜브 곡 모음\\음악원본 저작권 X)를 스캔해 이미 다운받은 곡을 제외하고 관련 보유 곡 이름(libraryScan.excludedItems 및 libraryScan.relatedOwnedNames)을 함께 수집한 뒤, Yahoo! Japan + Piapro/OpenTracks(DOVA) 병렬 크롤링으로 일본 로열티 프리 보컬 BGM을 검색합니다. 에이전트는 응답 시 반드시 [이미 보유 중인 곡/앨범 (제외됨)] 목록을 먼저 표시한 뒤 신규 추천 목록을 안내해야 합니다.",
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: z.strictObject({
      query: z.string().trim().min(1).describe("검색할 키워드 (예: 'フリーBGM 初音ミク', 'audiostock ボーカル', 'フリーBGM 歌入り サイバーパンク', '和風 歌 BGM')"),
      maxResults: z.number().int().min(1).max(20).optional().default(6).describe("가져올 최대 결과 개수 (1~20, 기본값: 6)"),
      excludeOwned: z.boolean().optional().default(true).describe("로컬 보유 음원 폴더에 이미 있는 곡/앨범 제외 여부 (기본값: true)"),
      libraryDir: z.string().optional().describe("보유 음원 확인 폴더 경로 (생략 시 기본 H:\\유튜브 곡 모음\\음악원본 저작권 X)")
    })
  },
  async ({ query, maxResults, excludeOwned, libraryDir }) => {
    const { results, warnings, cached, libraryScan } = await searchVocalBgmSitesWithMeta(query, maxResults, excludeOwned, libraryDir);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            agentDisplayNotice: libraryScan?.displayInstruction || "사용자에게 안내할 때 반드시 [이미 보유 중인 곡/앨범 (제외됨)] 목록(excludedItems 및 relatedOwnedNames)을 먼저 나열한 뒤, [보유 곡 제외 신규 추천 목록]을 구분해 표시하세요.",
            query,
            excludeOwned,
            cached: !!cached,
            libraryScan,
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
server.registerTool(
  "inspect_bgm_site",
  {
    description: "특정 BGM 사이트나 음원 페이지 URL을 직접 크롤링하여 보컬(인간/보컬로이드/코러스) 유무, 상업적 이용 가능 여부, 크레딧 조건, 오디오 다운로드/미리듣기 링크를 정밀 분석합니다.",
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: z.strictObject({
      url: z.string().url().describe("분석할 일본 BGM 사이트 또는 곡 상세 페이지 URL")
    })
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
server.registerTool(
  "get_vocal_bgm_catalog",
  {
    description: "DOVA-SYNDROME, Audiostock, Piapro(하츠네 미쿠), 魔王魂 등 검증된 일본 보컬 BGM 사이트들의 카탈로그와 라이선스(상업적 이용, 크레딧 조건) 가이드를 반환합니다.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.strictObject({
      filter: z.enum(["all", "free_commercial", "vocaloid", "paid_commercial"]).optional().default("all")
        .describe("필터: 'all'(전체), 'free_commercial'(상업이용 무료), 'vocaloid'(하츠네 미쿠/보컬로이드), 'paid_commercial'(Audiostock 등 유료 고품질)")
    })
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
  process.stdout.on("error", (err: NodeJS.ErrnoException) => {
    if (err?.code === "EPIPE") process.exit(0);
    console.error("stdout error in japan-vocal-bgm-mcp:", err);
    process.exit(1);
  });
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error running japan-vocal-bgm-mcp server:", err);
  process.exit(1);
});
