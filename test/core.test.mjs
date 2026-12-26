import assert from "node:assert/strict";
import test from "node:test";
import iconv from "iconv-lite";
import { assertPublicHttpUrl, decodeHtmlBuffer } from "../dist/inspect.js";
import { extractComparableKeys, findOwnedMatch, findRelatedOwnedEntries, scanOwnedLibrary } from "../dist/localLibrary.js";

test("assertPublicHttpUrl allows public http/https URLs", () => {
  assert.equal(assertPublicHttpUrl("https://opentracks.com/bgm?vocal=1").hostname, "opentracks.com");
  assert.equal(assertPublicHttpUrl("http://www.d-elf.com/free-bgm").hostname, "www.d-elf.com");
});

test("assertPublicHttpUrl blocks private, loopback, CGNAT, and IPv4-mapped IPv6 hosts", () => {
  const blocked = [
    "http://localhost:3000",
    "http://localhost./",
    "http://foo.local./",
    "http://127.0.0.1/admin",
    "http://10.0.0.5/",
    "http://172.16.10.1/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:10.0.0.1]/",
    "http://224.0.0.1/",
    "http://user:pass@opentracks.com/",
    "file:///C:/Windows/System32/drivers/etc/hosts"
  ];
  for (const url of blocked) {
    assert.throws(() => assertPublicHttpUrl(url), `should block ${url}`);
  }
});

test("decodeHtmlBuffer decodes UTF-8, Shift_JIS header, and EUC-JP meta charset", () => {
  const utf8 = Buffer.from("<title>初音ミク BGM</title>", "utf-8");
  assert.equal(decodeHtmlBuffer(utf8, "text/html; charset=utf-8"), "<title>初音ミク BGM</title>");

  const sjis = iconv.encode("<title>ボーカル素材</title>", "shift_jis");
  assert.equal(decodeHtmlBuffer(sjis, "text/html; charset=Shift_JIS"), "<title>ボーカル素材</title>");

  const eucjp = iconv.encode('<meta charset="euc-jp"><title>歌もの</title>', "euc-jp");
  assert.match(decodeHtmlBuffer(eucjp, "text/html"), /歌もの/);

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
});

test("scanOwnedLibrary rejects UNC, device paths, null bytes, and Windows reserved names", () => {
  const unsafe = [
    "\\\\evil\\share\\music",
    "//evil/share",
    "\\\\?\\C:\\temp",
    "CON",
    "C:\\tmp\\NUL.txt",
    "C:\\bad\0dir"
  ];
  for (const dir of unsafe) {
    const res = scanOwnedLibrary(dir);
    assert.equal(res.scanned, false, `should reject ${dir}`);
  }
});
