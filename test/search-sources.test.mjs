import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";
import { searchVocalBgmSitesWithMeta } from "../dist/search.js";

const page = body => Buffer.from(`<html><head><meta charset="utf-8"></head><body>${body}</body></html>`, "utf8");
const YAHOO = `<div class="sw-CardBase"><a href="https://example.jp/bgm"><h3>夏のフリーBGM</h3></a><p class="sw-Card__summary">ボーカル</p></div>`;
const PIAPRO = `<h1>「夏祭り」の検索結果 1 件</h1><a href="/t/ja9O">「夏影恋」初音ミク</a>`;
const TRACKS = `<a href="/bgm/detail/24123">夏の歌</a>`;
let asked = [];
const serve = ({ yahoo = YAHOO, piapro = PIAPRO, tracks = TRACKS } = {}) => {
  asked = [];
  axios.defaults.adapter = async config => {
    asked.push(config.url);
    const body = config.url.includes("yahoo") ? yahoo : config.url.includes("piapro") ? piapro : tracks;
    if (body instanceof Error) throw body;
    return { data: page(body), status: 200, statusText: "", headers: { "content-type": "text/html" }, config };
  };
};
const search = query => searchVocalBgmSitesWithMeta(query, 20, false);

test("Piapro는 검색어가 먹는 주소로 묻는다", async () => {
  serve();
  const r = await search("夏祭り ミク");
  const url = new URL(asked.find(u => u.includes("piapro")));
  assert.equal(url.pathname, "/search/audio/");
  assert.equal(url.searchParams.get("kw"), "夏祭り ミク");
  assert.ok(r.results.some(x => x.url === "https://piapro.jp/t/ja9O"));
  assert.deepEqual(r.warnings, []);
});

test("검색 화면이 아닌 첫 화면의 곡을 검색 결과로 내놓지 않는다", async () => {
  serve({ piapro: `<h1>新着オンガク</h1><a href="/t/9667">ayes inst</a>` });
  const r = await search("첫 화면 ミク");
  assert.ok(!r.results.some(x => x.url.includes("/t/9667")));
  assert.match(r.warnings.join(), /Piapro 검색 실패/);
});

test("차단 화면과 정말 없는 결과를 가른다", async () => {
  serve({ yahoo: "アクセスが集中しています", tracks: "メンテナンス中" });
  const blocked = await search("차단 확인");
  assert.match(blocked.warnings.join(), /Yahoo! Japan 검색 실패/);
  assert.match(blocked.warnings.join(), /OpenTracks\(DOVA\) 검색 실패/);
  serve({ yahoo: "一致する情報は見つかりませんでした" });
  assert.deepEqual((await search("정말 없음")).warnings, []);
});

test("일시 실패는 담아 두지 않고, 온전한 결과만 담아 둔다", async () => {
  serve({ yahoo: new Error("socket hang up") });
  assert.equal((await search("일시 실패")).warnings.length, 1);
  serve();
  const again = await search("일시 실패");
  assert.equal(again.cached, false);
  assert.deepEqual(again.warnings, []);
  assert.equal((await search("일시 실패")).cached, true);
});

test("짧은 영문 태그 IA가 piano 같은 일반 영단어에 오탐 매칭되지 않는다", async () => {
  serve();
  const r = await search("piano");
  assert.ok(!r.results.some(x => x.title.includes("D-Elf")));
});

test("보유 음원 폴더 경고가 있으면 warnings에도 알리고, excludeOwned가 false면 스캔하지 않는다", async () => {
  serve();
  const warned = await searchVocalBgmSitesWithMeta("경고 전달", 10, true, "\\\\server\\share\\blocked");
  assert.match(warned.libraryScan?.warning || "", /차단/);
  assert.ok(warned.warnings.some(w => w.includes("차단")));

  const skipped = await searchVocalBgmSitesWithMeta("스캔 생략", 10, false, "\\\\server\\share\\blocked");
  assert.equal(skipped.libraryScan?.scanned, false);
  assert.equal(skipped.libraryScan?.warning, undefined);
  assert.deepEqual(skipped.warnings, []);
});

test("script 안의 결과 없음 문구로 차단 화면을 놓치지 않고, 전각 영문 검색어도 Piapro를 조회한다", async () => {
  serve({ yahoo: '<script>const empty = "見つかりませんでした";</script><div>アクセス制限</div>' });
  const blocked = await search("스크립트 오탐 확인");
  assert.match(blocked.warnings.join(), /Yahoo! Japan 검색 실패/);

  serve();
  const fw = await search("ｍｉｋｕ");
  assert.ok(asked.some(u => u.includes("piapro.jp/search/audio/?kw=miku")));
  assert.ok(fw.results.some(x => x.url === "https://piapro.jp/t/ja9O"));
});

test("소문자·전각 bgm 접두어 중복을 막고 카드 키워드·OpenTracks 제목 점수에 NFKC를 적용한다", async () => {
  serve({
    yahoo: `<div class="sw-CardBase"><a href="https://example.jp/fw"><h3>Ｖｏｃａｌ ＢＧＭ</h3></a><p class="sw-Card__summary">free</p></div>`,
    tracks: `<a href="/bgm/detail/1">普通の曲</a><a href="/bgm/detail/2">ＳＵＭＭＥＲ 歌</a>`
  });
  const r = await search("summer bgm");
  const yahooUrl = new URL(asked.find(u => u.includes("yahoo")));
  assert.equal(yahooUrl.searchParams.get("p"), "summer bgm");
  const yahooItem = r.results.find(x => x.url === "https://example.jp/fw");
  assert.ok(yahooItem?.vocalKeywordsMatched.includes("vocal"));
  const firstDova = r.results.find(x => x.url.includes("opentracks.com/bgm/detail/"));
  assert.equal(firstDova?.url, "https://opentracks.com/bgm/detail/2");
});
