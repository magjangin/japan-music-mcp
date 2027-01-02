import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";
import iconv from "iconv-lite";
import { assertPublicHttpUrl, assertSafeRedirect, decodeHtmlBuffer, inspectBgmSite } from "../dist/inspect.js";
import { extractComparableKeys, findOwnedMatch, findRelatedOwnedEntries } from "../dist/localLibrary.js";
import { isIgnoredUrl, matchKnownPlatform } from "../dist/search.js";

test("assertPublicHttpUrl allows public http/https URLs", () => {
  assert.equal(assertPublicHttpUrl("https://opentracks.com/bgm?vocal=1").hostname, "opentracks.com");
  assert.equal(assertPublicHttpUrl("http://www.d-elf.com/free-bgm").hostname, "www.d-elf.com");
  assert.equal(assertPublicHttpUrl("https://[2606:4700:4700::1111]/").hostname, "[2606:4700:4700::1111]");
  assert.equal(assertPublicHttpUrl("http://[::ffff:8.8.8.8]/").hostname, "[::ffff:808:808]");
});

test("assertPublicHttpUrl blocks private, loopback, CGNAT, and IPv4-mapped IPv6 hosts", () => {
  const blocked = [
    "http://localhost:3000",
    "http://localhost./",
    "http://foo.localhost/",
    "http://foo.localhost./",
    "http://foo.local./",
    "http://127.0.0.1/admin",
    "http://127.1/",
    "http://10.0.0.5/",
    "http://172.16.10.1/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://[::1]/",
    "http://[fc01::1]/",
    "http://[fd12:3456::1]/",
    "http://[febf::1]/",
    "http://[ff02::1]/",
    "http://[64:ff9b:1::1]/",
    "http://[64:ff9b::127.0.0.1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:0:127.0.0.1]/",
    "http://[::ffff:10.0.0.1]/",
    "http://[::127.0.0.1]/",
    "http://[100::1]/",
    "http://[2001:0::1]/",
    "http://[2001:db8::1]/",
    "http://[2002:7f00:1::]/",
    "http://192.0.2.1/",
    "http://198.51.100.1/",
    "http://203.0.113.1/",
    "http://[2001:db8::1%25eth0]/",
    "http://224.0.0.1/",
    "http://user:pass@opentracks.com/",
    "https://opentracks.com/\r\nX-Injected: 1",
    "https://opentracks.com/\tfoo",
    "file:///C:/Windows/System32/drivers/etc/hosts"
  ];
  for (const url of blocked) {
    assert.throws(() => assertPublicHttpUrl(url), `should block ${url}`);
  }
});

test("assertSafeRedirect blocks auth, private targets, and unbracketed IPv6 loopback", () => {
  assert.throws(() => assertSafeRedirect({ href: "https://opentracks.com/", auth: "u:p" }));
  assert.throws(() => assertSafeRedirect({ hostname: "::1", protocol: "http:", path: "/" }));
  assert.throws(() => assertSafeRedirect({ hostname: "127.0.0.1", protocol: "http:", path: "/" }));
  assert.throws(() => assertSafeRedirect({ hostname: "localhost", port: 8080, protocol: "http:", path: "/" }));
  assert.throws(() => assertSafeRedirect({ hostname: "127.0.0.1", protocol: "http:", path: "admin" }));
  assert.throws(() => assertSafeRedirect({ href: "http://foo.localhost./admin" }));
  assert.doesNotThrow(() => assertSafeRedirect({ href: "https://opentracks.com/bgm?vocal=1" }));
  assert.doesNotThrow(() => assertSafeRedirect({ hostname: "opentracks.com", protocol: "https:", path: "bgm?vocal=1" }));
});

test("decodeHtmlBuffer decodes UTF-8, Shift_JIS header, and EUC-JP meta charset", () => {
  const utf8 = Buffer.from("<title>初音ミク BGM</title>", "utf-8");
  assert.equal(decodeHtmlBuffer(utf8, "text/html; charset=utf-8"), "<title>初音ミク BGM</title>");

  const sjis = iconv.encode("<title>ボーカル素材</title>", "shift_jis");
  assert.equal(decodeHtmlBuffer(sjis, "text/html; charset=Shift_JIS"), "<title>ボーカル素材</title>");

  const eucjp = iconv.encode('<meta charset="euc-jp"><title>歌もの</title>', "euc-jp");
  assert.match(decodeHtmlBuffer(eucjp, "text/html"), /歌もの/);

  const eucjpAlias = iconv.encode("<title>歌入り</title>", "euc-jp");
  assert.equal(decodeHtmlBuffer(eucjpAlias, "text/html; charset=x-euc-jp"), "<title>歌入り</title>");

  // ISO-2022-JP ("初音ミク" in JIS X 0208)
  const isoBytes = Buffer.from([
    ...Buffer.from("<title>", "ascii"),
    0x1b, 0x24, 0x42, 0x3d, 0x69, 0x32, 0x3b, 0x25, 0x5f, 0x25, 0x2f, 0x1b, 0x28, 0x42,
    ...Buffer.from("</title>", "ascii")
  ]);
  assert.equal(decodeHtmlBuffer(isoBytes, "text/html; charset=iso-2022-jp"), "<title>初音ミク</title>");
  assert.equal(decodeHtmlBuffer(isoBytes, "text/html; charset=csiso2022jp"), "<title>初音ミク</title>");

  // UTF-16LE / UTF-16BE BOM
  const utf16le = Buffer.concat([Buffer.from([0xff, 0xfe]), iconv.encode("<title>初音ミク</title>", "utf-16le")]);
  assert.equal(decodeHtmlBuffer(utf16le, "text/html"), "<title>初音ミク</title>");
  const utf16be = Buffer.concat([Buffer.from([0xfe, 0xff]), iconv.encode("<title>初音ミク</title>", "utf-16be")]);
  assert.equal(decodeHtmlBuffer(utf16be, "text/html"), "<title>初音ミク</title>");

  assert.equal(decodeHtmlBuffer(utf8, "text/html; charset=unknown-xyz"), "<title>初音ミク BGM</title>");
});

test("localLibrary key extraction and matching handle NFKC and noise", () => {
  const keys = extractComparableKeys("01. 「星屑シンフォニー」 (Off Vocal) [DL版]");
  assert.ok(keys.includes("星屑シンフォニー"));

  const entry = {
    rawName: "星屑シンフォニー",
    relativePath: "初音ミク/星屑シンフォニー.mp3",
    kind: "file",
    keys: ["星屑シンフォニー"]
  };
  const index = {
    directory: "H:\\dummy",
    scanned: true,
    ownedFoldersCount: 0,
    ownedAudioCount: 1,
    entries: [entry],
    exactKeyMap: new Map([["星屑シンフォニー", entry]]),
    searchableEntries: [{ key: "星屑シンフォニー", isCjk: true, entry }]
  };

  const hit = findOwnedMatch(index, "[Piapro 보컬로이드] 星屑シンフォニー (Vocal Ver.)");
  assert.equal(hit.matched, true);
  assert.equal(hit.matchedOwned, "初音ミク/星屑シンフォニー.mp3");

  const related = findRelatedOwnedEntries(index, "ｍｉｋｕ ＢＧＭ", 10);
  assert.equal(related.count, 1);
  assert.deepEqual(related.names, ["初音ミク/星屑シンフォニー.mp3"]);

  // NaN / Infinity / 음수 limit 방어
  assert.deepEqual(findRelatedOwnedEntries(index, "ｍｉｋｕ", Number.NaN).names, ["初音ミク/星屑シンフォニー.mp3"]);
  assert.deepEqual(findRelatedOwnedEntries(index, "ｍｉｋｕ", Number.POSITIVE_INFINITY).names, ["初音ミク/星屑シンフォニー.mp3"]);
  assert.deepEqual(findRelatedOwnedEntries(index, "ｍｉｋｕ", -5).names, []);
});

test("search host helpers match exact hostnames and strip trailing DNS dots", () => {
  assert.equal(matchKnownPlatform("https://www.d-elf.com/free-bgm")?.url, "https://www.d-elf.com");
  assert.equal(matchKnownPlatform("https://maou.audio./songs/")?.url, "https://maou.audio");
  assert.equal(matchKnownPlatform("https://evil.example/redirect?from=maou.audio"), undefined);
  assert.equal(matchKnownPlatform("https://notmaou.audio/songs"), undefined);

  assert.equal(isIgnoredUrl(new URL("https://yahoo.co.jp./search?p=bgm")), true);
  assert.equal(isIgnoredUrl(new URL("https://www.youtube.com/watch?v=abc")), true);
  assert.equal(isIgnoredUrl(new URL("https://evil.example/youtube.com/watch?v=abc")), false);
  assert.equal(isIgnoredUrl(new URL("https://opentracks.com/bgm?vocal=1")), false);
});

test("inspectBgmSite scopes platform clues to finalUrl hostname and prefers required credit", async () => {
  const prevAdapter = axios.defaults.adapter;
  try {
    axios.defaults.adapter = async config => ({
      data: Buffer.from("<html><title>Spoof</title><body>商用不可 クレジット必須 クレジット不要</body></html>", "utf8"),
      status: 200,
      statusText: "",
      headers: { "content-type": "text/html; charset=utf-8" },
      config,
      request: { res: { responseUrl: "https://evil.example/?ref=dova-s.jp" } }
    });
    const res = await inspectBgmSite("https://evil.example/?ref=dova-s.jp");
    assert.ok(!res.commercialUseClues.some(c => c.includes("DOVA-SYNDROME")));
    assert.ok(res.commercialUseClues.some(c => c.includes("불가")));
    assert.ok(res.creditClues.some(c => c.includes("필수")));
  } finally {
    axios.defaults.adapter = prevAdapter;
  }
});

test("반주만 있는 페이지를 보컬 곡이라 하지 않고, 상업 이용 금지면 그대로 권하지 않는다", async () => {
  const prevAdapter = axios.defaults.adapter;
  const inspect = async body => {
    axios.defaults.adapter = async config => ({
      data: Buffer.from(`<html><title>t</title><body>${body}</body></html>`, "utf8"),
      status: 200, statusText: "", headers: { "content-type": "text/html; charset=utf-8" }, config,
      request: { res: { responseUrl: "https://example.jp/" } }
    });
    return inspectBgmSite("https://example.jp/");
  };
  try {
    for (const body of ["伴奏とカラオケ音源", "オフボーカルのみ", "ボーカルなしのBGM", "ノンボーカル楽曲", "無ボーカル版"]) {
      const res = await inspect(body);
      assert.deepEqual([res.isLikelyVocalBgm, res.vocalClues], [false, ["인스트/오프보컬 제공"]], body);
      assert.match(res.recommendation, /배경 악기/);
    }
    const both = await inspect("女性ボーカル曲。オフボーカル版あり");
    assert.deepEqual([both.isLikelyVocalBgm, both.vocalClues.length], [true, 2]);
    assert.match((await inspect("女性ボーカル 商用不可")).recommendation, /상업 이용 금지/);
    assert.match((await inspect("女性ボーカル 商用利用は不可")).recommendation, /상업 이용 금지/);
    const negatedAllow = await inspect("女性ボーカル 商用利用可能ではありません");
    assert.ok(negatedAllow.commercialUseClues.some(c => c.includes("불가")));
    assert.ok(!negatedAllow.commercialUseClues.some(c => c.includes("허용")));
    assert.match((await inspect("女性ボーカル 商用OK")).recommendation, /적합합니다/);
    const audioRes = await inspect('<a href="  https://example.jp/track.mp3#t=10  ">listen</a>');
    assert.deepEqual(audioRes.audioLinks, ["https://example.jp/track.mp3#t=10"]);

    const svgTitleRes = await inspect('<svg><title>icon</title></svg>女性ボーカル');
    assert.equal(svgTitleRes.pageTitle, "t");

    const altProhibited = await inspect("女性ボーカル 商業利用不可");
    assert.ok(altProhibited.commercialUseClues.some(c => c.includes("불가")));
    assert.match(altProhibited.recommendation, /상업 이용 금지/);

    axios.defaults.adapter = async config => ({
      data: Buffer.from("%PDF-1.7 binary", "utf8"),
      status: 200, statusText: "", headers: { "content-type": "application/pdf" }, config,
      request: { res: { responseUrl: "https://example.jp/terms.pdf" } }
    });
    const pdfRes = await inspectBgmSite("https://example.jp/terms.pdf");
    assert.match(pdfRes.summary, /비HTML 바이너리 리소스/);
    assert.equal(pdfRes.isLikelyVocalBgm, false);
  } finally {
    axios.defaults.adapter = prevAdapter;
  }
});
