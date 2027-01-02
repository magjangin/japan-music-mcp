# japan-vocal-bgm-mcp — 에이전트 진입점 (AGENTS.md)

> 최종 갱신: 2027-01-02 (v1.2.18) | MCP 서버명: `japan-music-mcp`
> 일본 보컬·보컬로이드 프리 BGM 사이트 검색(Yahoo! Japan + Piapro + OpenTracks 병렬) 및 라이선스·오디오 링크 분석 MCP 서버. 게임 모드가 아니므로 Build ID/DepotDownloader/`.acf`/Mono·Il2Cpp 백엔드는 해당 없음.

## 핵심 스택 및 빌드
- **런타임:** TypeScript + Node.js ESM (`@modelcontextprotocol/sdk`, `axios`, `cheerio`, `iconv-lite`, `zod`).
- **외부 API / HTTP:** 공식 유료 API 없이 `search.ts`·`inspect.ts`에서 `axios`로 Yahoo! Japan, Piapro, OpenTracks 검색 및 대상 BGM 사이트 HTML을 직접 조회·파싱한다. (`iconv-lite` 기반 Shift_JIS/EUC-JP/ISO-2022-JP 자동 디코딩 지원)
- **빌드 명령:** `npm run build` (`tsc` 뒤 `scripts/bundle.mjs`가 의존성까지 묶어 `dist/index.js` 하나로 만든다. 묶지 않으면 H 드라이브에서 처음 켤 때 40초가 걸려 연결 제한 시간을 넘긴다). Antigravity/Claude Code는 `dist/index.js`를 실행하므로 `src/` 수정 후 반드시 빌드해야 한다.

## 상시 불변식 & 설계 의도
1. **SSRF 방어 (`assertPublicHttpUrl`, `assertSafeRedirect`, `safeDnsLookup`):** `inspect_bgm_site`는 `http(s)` 공개 주소만 허용하며 제어 문자·`localhost`/`*.localhost`, 끝 점(`.`), 루프백(`127.*`/`::1`/`::`), 사설·멀티캐스트·링크로컬·문서/예약 대역(`10.*`, `172.16-31.*`, `192.168.*`, `169.254.*`, `100.64-127.*`, `192.0.0/24`, `192.0.2/24`, `198.18-19.*`, `198.51.100/24`, `203.0.113/24`, `224+`, `fc00::/7`, `fe80::/10`, `ff00::/8`, `100::/64`, `2001:0::/32`, `2001:db8::/32`, `2002::/16`, `64:ff9b:1::/48`), IPv4-compatible/mapped/translated/NAT64 IPv6(`::/96`, `::ffff:*`, `::ffff:0:*`, `64:ff9b::*`), 자격증명 URL(`user:pass@`)을 차단하고, `beforeRedirect` 훅(`auth`·`port` 필드 포함)과 `http/https.Agent` 커스텀 DNS `lookup`으로 `inspect.ts`·`search.ts` 모두 리다이렉트·DNS 리바인딩까지 재검증한다(`keepAlive: false`).
2. **인코딩·용량 방어 & 오탐 방지 (`inspect.ts`):** `responseType: "arraybuffer"` + `maxContentLength`/`maxBodyLength`(5MB) 및 `audio/*` 바이너리 조기 반환을 적용하고, `decodeHtmlBuffer`로 `Content-Type`/`<meta charset>` 기반 `iconv-lite` 디코딩을 수행한다. `$("script, style, noscript").remove()` 후 분석하며, `inst`는 단어 경계(`\binst\.?\b`)로 검사해 `instagram`/`install` 등 영단어 오탐을 방지한다. 플랫폼 안내 문구(Audiostock/DOVA/Piapro)는 `finalUrl`의 정확한 호스트명으로만 판정하며, 크레딧 규약 혼재 시 필수를 우선한다. `オフボーカル`·`ノンボーカル`·`無ボーカル`·`伴奏`만 있는 페이지는 보컬 곡으로 보지 않고, `商用利用可能ではありません`·`商用利用は不可` 같은 부정 문구를 금지로 판정한다(2027-01-02). 오디오 링크는 앞뒤 공백을 정리하고 `#fragment`가 붙은 주소도 인식하며, `assertSafeRedirect`는 선행 `/`가 없는 `path`도 보정한다.
3. **병렬 검색 & 캐시 (`search.ts`):** Yahoo! Japan(`.sw-CardBase` 카드 파싱으로 실제 제목·스니펫 추출), Piapro(`piapro.jp/search/audio/?kw=`), OpenTracks(`opentracks.com`)를 `Promise.allSettled`로 병렬 실행하고 실패 소스는 `warnings`에 노출한다(5분 TTL, 최대 50건 캐시, NFC 정규화 캐시 키, 검색 HTML 최대 3MB, `AbortSignal.timeout` 전체 요청 수명 제한, 리다이렉트 `assertSafeRedirect` + `safeHttpAgent`/`safeHttpsAgent` 가드). 파싱 직후 `script`/`style`/`noscript`를 제거해 스크립트 내 문자열에 의한 차단 화면 오탐을 막고, 전각 검색어(예: `ｍｉｋｕ`)는 `NFKC` 정규화로 Piapro/카탈로그/OpenTracks 매칭에 사용한다. 경고가 하나라도 있으면 담아 두지 않는다. **사이트가 주소를 바꿔도 200과 첫 화면을 준다:** Piapro의 옛 주소(`content_list/?keyword=`)는 검색어를 버리고 늘 같은 첫 화면 곡을 돌려줘, 2026-12-28까지 상관없는 곡을 검색 결과로 내놓았다. 새 출처를 넣거나 점검할 때는 **있을 수 없는 낱말로도 검색해 결과가 0건인지** 볼 것. 카탈로그의 짧은 영문 태그(`IA` 등)는 단어 경계로 매칭해 `piano` 같은 오탐을 막는다. `PLATFORM_HOSTS`·`CATALOG_MATCHERS`·`IGNORED_DOMAIN_RULES`·`VOCAL_KEYWORDS_LOWER`는 모듈 로드 시 사전 계산하며 호스트명 정확 일치(끝 점 정규화 포함)로 오탐을 방지한다.
4. **로컬 보유 음원 선조회 & 자동 제외 (`src/localLibrary.ts`, `excludeOwned: true` 기본값):** 검색 전 `excludeOwned: true`일 때만 `ROYALTY_FREE_LIBRARY_DIR`(기본 `H:\유튜브 곡 모음\음악원본 저작권 X`)를 `path.resolve` 정규화 키 기반 60초 TTL·최대 16건 캐시로 1회 스캔(`preScannedIndex` 재사용)해 보유 곡/앨범을 제외한 결과와 `libraryScan`(`excludedItems`, NFKC 정규화 및 한/일/영 별칭 확장 기반 `relatedOwnedCount`/`relatedOwnedNames` 최대 30건, `displayInstruction`, 선택적 `warning` — `warnings` 배열에도 함께 포함) 및 최상단 `agentDisplayNotice`를 반환한다(`excludeOwned: false`면 `filterOwnedItems`에서도 경로 검증·스캔을 건너뜀. UNC·`\??\`·`..` 순회·제어 문자·ADS 콜론·`CONIN$`/`CONOUT$` 및 끝 점/공백 포함 Windows 예약 장치명 차단, 심볼릭 링크 건너뜀, 깊이 상한 20·항목 상한 200,000, 스캔 시 `haystack` 사전 정규화). 파일 경로도 검색어처럼 `NFKC`로 맞춘 뒤 비교한다(맥에서 만든 이름은 "が"가 か+゛로 풀려 있어, 맞추지 않으면 이미 가진 곡을 못 찾는다. 2026-12-31). **폴더가 없거나 읽지 못하면 결과에 경고를 단다(2027-01-01).** 조용히 빈 목록으로 넘기면 이미 가진 곡을 새 곡으로 추천한다. **이 파일과 `test/local-library.test.mjs`는 booth·japan·western 세 레포가 같은 파일을 쓴다(2027-01-02).** 고치면 세 곳에 모두 복사한다. 읽지 못한 폴더가 있으면 `warning`에 몇 곳인지 적는다(예전에는 건너뛰고 다 확인했다고 답했다). 흔한 말뿐인 이름(`フリーBGM`, `オリジナル曲`)은 비교하지 않는다(`isGenericName`, 2027-01-02): 제목이 `フリーBGM｜…｜사이트 이름`인 처음 보는 사이트가 보유 곡으로 빠지던 것을 막는다.
5. **모르는 인자는 거절한다(`z.strictObject`, 2026-12-27).** 버리고 실행하면 `limit`와 `maxResults`처럼 이름을 잘못 적은 조건이 빠진 채 검색해 맞는 답처럼 보인다. 새 도구도 `server.registerTool`과 `z.strictObject`로 등록한다.
6. **도구 표시(`annotations`, 2026-12-30):** 조회 도구는 `readOnlyHint: true`, 나머지는 `destructiveHint`·`idempotentHint`를 사실대로 적는다. 앱이 조회와 변경을 구분해 묻고, 조회는 함께 부를 수 있다. 새 도구를 넣을 때도 빼먹지 않는다.

## 검증 명령
```powershell
npm run build
npm test
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | node "H:\source\repos\japan-vocal-bgm-mcp\dist\index.js"
```

## 남아 있는 `npm audit` 경고 (2026-12-29)
- `parse5` 계열 세 개는 `package.json`의 `overrides`로 고친 판(8.1.1)을 쓴다. 실제 화면 15개와 일부러 망가뜨린 180개에서 글자·링크·속성이 예전 판과 같았다. 다른 점은 `$.html()`이 속성 안의 `<`·`>`를 `&lt;`·`&gt;`로 적는 것 하나이고, 이 서버는 `$.html()`을 쓰지 않는다. 10만 겹으로 중첩된 화면이 40초 넘게 걸리던 것은 약 5초 만에 오류로 끝난다.
- `npm audit`에 남는 6건은 `cheerio` 1.2.0(최신)이 끌어오는 `domutils`·`css-what`이다. `domutils` 4를 `overrides`로 올리면 `adapter.isTag is not a function`으로 검색이 깨지고, `css-select` 7은 묶기(`npm run build`)부터 실패한다(2026-12-29 확인). `css-what`은 우리가 코드에 적어 둔 선택자만 읽으므로 밖에서 건드릴 수 없다. `cheerio` 새 버전이 나오면 `overrides`를 지우고 `npm audit fix`로 올린다.
- **깊은 화면은 입구에서 막는다(`src/html.ts`의 `loadHtml`, 2026-12-30).** 위 6건 가운데 밖에서 건드릴 수 있는 것은 태그를 아주 깊게 중첩한 화면이다. 1만 겹이면 글자를 뽑다 스택이 넘치고, 겹이 늘수록 선택자마다 느려진다. 1,000겹을 넘으면 읽지 않고 오류로 알린다(브라우저도 512겹까지만 만든다). `cheerio.load`를 직접 부르지 말고 `loadHtml`을 쓴다(`test/html.test.mjs`).
