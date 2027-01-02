# 🌸 Japan Music MCP (`japan-music-mcp`)

[![License: MIT](https://img.shields.io/badge/License-MIT-pink.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![MCP](https://img.shields.io/badge/Model%20Context%20Protocol-SDK%201.25%2B-blue.svg)](https://modelcontextprotocol.io/)

일본의 대표적인 로열티 프리 / 무료 음원 사이트 중 **보컬(Vocal)이 들어간 BGM 및 노래, 하츠네 미쿠(初音ミク) 등 보컬로이드 트랙, 오프보컬 반주**를 실시간으로 검색하고 **상업적 이용 및 유튜브 수익화 라이선스 조건**을 정밀 분석해 주는 AI 에이전트용 **Model Context Protocol (MCP) 서버**입니다.

Yahoo! Japan 실시간 웹 크롤러를 내장하여, 대형 포털뿐만 아니라 **D-Elf, こんとどぅふぇ, Tomozo, Youfulca 등 숨겨진 일본 인디/개인 작곡가들의 프리 BGM 사이트까지 하나도 놓치지 않고 발굴**합니다.

---

## ✨ 핵심 기능

* 🔍 **Yahoo! Japan 실시간 검색 엔진 연동**: 글로벌 봇 차단 없이 일본 로컬 웹 전체를 샅샅이 검색하여 최신 인디 보컬로이드/프리 BGM 사이트 실시간 수집.
* 🎤 **보컬로이드 & 보컬 트랙 특화**: 인간 보컬 완곡, 하츠네 미쿠/보컬로이드 곡, 코러스/합창, 영상 제작용 **오프보컬(Off Vocal / Inst)** 제공 여부 자동 판별.
* ⚖️ **정밀 라이선스 인스펙터 (`inspect_bgm_site`)**: 특정 음원 상세 페이지의 본문과 약관을 크롤링하여 **유튜브 수익화 가능 여부(商用利用OK)**, **크레딧 표기 의무(クレジット表記)**, **PCL(피아프로 캐릭터 라이선스) 준수 요건**을 자동 분석.
* 📚 **일본 12대 정예 BGM 사이트 카탈로그 내장**: DOVA-SYNDROME, Piapro, Audiostock, D-Elf, こんとどぅふぇ, 魔王魂 등의 다이렉트 검색 프리셋과 라이선스 가이드 제공.

---

## 🛠️ 제공 도구 (Tools)

| Tool | Parameters | 설명 |
| :--- | :--- | :--- |
| `search_vocal_bgm_sites` | `query` (string)<br>`maxResults` (1~20, 기본: 6)<br>`excludeOwned` (boolean, 기본: true)<br>`libraryDir` (string, 옵션) | 가장 먼저 로컬 보유 음원(`H:\유튜브 곡 모음\음악원본 저작권 X`)을 조회해 보유 곡을 제외하고 관련 보유 곡 이름(`excludedItems`, `relatedOwnedNames`)을 선행 나열하도록 표시 지시(`agentDisplayNotice`, `displayInstruction`)와 함께 Yahoo! Japan 카드 + Piapro/OpenTracks 병렬 검색 (검색 5분·로컬 60초 캐시, 보유 폴더 누락/오류·소스 실패 시 `warnings` 경고 포함, 알 수 없는 인자는 `z.strictObject`로 거절) |
| `inspect_bgm_site` | `url` (string, 공개 http/https URL) | 특정 BGM 사이트나 음원 페이지를 직접 방문하여 보컬 유무, 상업적 이용 가능 여부, 크레딧 조건, 오디오 링크 정밀 분석 (사설 IP·리다이렉트·DNS 리바인딩 SSRF 차단, 깊은 중첩 HTML 방어, Shift_JIS/EUC-JP/ISO-2022-JP/UTF-16 BOM 자동 디코딩, 오디오·비HTML 바이너리 조기 반환) |
| `get_vocal_bgm_catalog` | `filter` ("all" \| "free_commercial" \| "vocaloid" \| "paid_commercial") | OpenTracks(DOVA-SYNDROME), Audiostock, D-Elf, ConteDeFees, Piapro 등 검증된 12대 BGM 사이트 목록 및 라이선스 가이드 조회 |

---

## 💡 지원하는 주요 사이트

* **D-Elf (`d-elf.com`)**: 트랜스, EDM, 락 스타일 하츠네 미쿠/IA 보컬로이드 프리 BGM의 전통 강자 (상업 무료)
* **こんとどぅふぇ (`conte-de-fees.com`)**: 동화풍, 메르헨, 아기자기한 감성의 보컬로이드 & 보컬 프리 BGM (상업 무료)
* **ともぞー保管庫 (`tomozo-music.net`)**: 밝은 팝, 록 스타일 하츠네 미쿠 mp3 BGM 및 반주 (상업 무료)
* **DOVA-SYNDROME / OpenTracks (`opentracks.com`)**: 일본 최대 프리 BGM 포털(구 `dova-s.jp` → `opentracks.com` 이전), 유튜브 수익화 기본 무료, '歌もの素材' 카테고리
* **ピアプロ (`piapro.jp`)**: 크립톤 공식 하츠네 미쿠/보컬로이드 보컬 및 오프보컬 플랫폼
* **Audiostock (`audiostock.jp`)**: 저작권 침해 100% 안전 보장 상업용 로열티 프리 보컬 BGM
* **魔王魂 (`maou.audio`)**: 퀄리티 높은 오리지널 가요/록/애니송 스타일 무료 보컬곡 다수 수록
* **ユーフルカ (`youfulca.com`)**: RPG 및 배틀에 최적화된 보컬로이드/메탈/오케스트라 BGM
* **PeriTune (`peritune.com`)**: 일본풍(和風), 판타지 민속 보컬 및 에스닉 코러스 BGM
* **MusMus (`musmus.main.jp`)**: 감성 어쿠스틱/재즈 보컬 찹 및 코러스
* **おとのおと (`oto-note.net`)**: 테크노, 일렉트로니카 보컬로이드 프리 BGM
* **BOOTH (`booth.pm`)**: 인디 동인 작곡가들의 0원 무료 배포 보컬로이드 싱글/앨범

---

## 🚀 빠른 시작

### 1. 클론 및 빌드
```bash
git clone https://github.com/magjangin/japan-music-mcp.git
cd japan-music-mcp
npm install
npm run build
npm test
```

### 2. Antigravity / Claude Code / Claude Desktop 연동

설정 파일(`config.json`의 `mcpServers` 블록)에 아래 구성을 추가합니다:

```json
{
  "mcpServers": {
    "japan-music": {
      "command": "node",
      "args": ["H:/source/repos/japan-vocal-bgm-mcp/dist/index.js"]
    }
  }
}
```

---

## 💬 에이전트 대화 예시

> 👤 **사용자**: "유튜브 영상 배경음으로 쓸만한 하츠네 미쿠나 보컬 들어간 일본 무료 BGM 사이트 좀 찾아줘."  
> 🤖 **에이전트 (`search_vocal_bgm_sites` 호출)**:  
> "Yahoo! Japan 실시간 검색 및 카탈로그에서 보컬로이드 프리 BGM 사이트들을 발굴했습니다:  
> 1. **D-Elf** (`https://www.d-elf.com/free-bgm/vocaloid`) - 하츠네 미쿠 EDM/락 프리 BGM (상업 무료, 크레딧 필수)  
> 2. **こんとどぅふぇ** (`https://conte-de-fees.com/`) - 메르헨/동화풍 보컬로이드 BGM (상업 무료)  
> 3. **OpenTracks (구 DOVA-SYNDROME) 歌もの** (`https://opentracks.com/bgm?vocal=1`) - 유튜브 수익화 무료 보컬 트랙  
> 각 사이트의 상세 이용 규약과 다운로드 가능 여부를 `inspect_bgm_site`로 확인해 드릴까요?"

---

## 📄 License
MIT License © 2026 [magjangin](https://github.com/magjangin)
