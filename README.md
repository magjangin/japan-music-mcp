# Japan Vocal BGM MCP (japan-vocal-bgm-mcp)

일본의 로열티 프리 / 무료 음원 사이트 중 **보컬(Vocal)이 들어간 BGM 및 노래, 하츠네 미쿠(初音ミク) 등 보컬로이드 트랙, 오프보컬 반주**를 검색하고 라이선스 조건을 정밀 분석해 주는 **Model Context Protocol (MCP) 서버**입니다.

Claude, Antigravity, Cursor 등 MCP를 지원하는 모든 AI 에이전트 환경에서 자연어로 일본 보컬 음원을 탐색하고 라이선스 적합성을 즉시 확인할 수 있습니다.

---

## 🎯 주요 기능 및 제공 툴 (Tools)

### 1. `search_vocal_bgm_sites`
* 키워드를 기반으로 **Piapro(크립톤 공식 하츠네 미쿠 음원)**, **DOVA-SYNDROME / OpenTracks(보컬 BGM)**, **魔王魂(가요/애니송 보컬)**, **Audiostock**, **BOOTH** 등에서 보컬 트랙과 사이트를 실시간 검색합니다.
* 예시 쿼리:
  * `"フリーBGM 初音ミク"` (미쿠 보컬로이드 음원 탐색)
  * `"audiostock ボーカル"` (상업용 고품질 보컬 트랙)
  * `"フリーBGM 歌入り サイバーパンク"` (사이버펑크풍 보컬 BGM)
  * `"和風 歌 BGM"` (일본풍 민속 보컬/코러스 BGM)

### 2. `inspect_bgm_site`
* 특정 음원 상세 페이지나 사이트 URL을 직접 방문하여 다음 정보를 정밀 스크래핑 및 분석합니다:
  * **보컬 유무**: 인간 보컬, 보컬로이드, 합창/코러스, 오프보컬 단서 감지
  * **상업적 이용 가능 여부**: 유튜브 수익화 허용, 비영리 한정, 유료 라이선스 조건 등
  * **크레딧 표기 의무**: 필수(必須), 임의(任意), 불필요(不要)
  * **오디오 링크**: 페이지 내 샘플/다운로드 오디오 링크 추출

### 3. `get_vocal_bgm_catalog`
* 검증된 일본의 9대 보컬 프리 BGM 사이트 메타데이터와 라이선스 규약 가이드를 한 번에 조회합니다.
* 필터 옵션: `all`(전체), `free_commercial`(상업 무료), `vocaloid`(하츠네 미쿠/보컬로이드), `paid_commercial`(Audiostock 등 유료 보장)

---

## 🚀 빠른 시작 (설치 및 빌드)

```bash
# 1. 저장소 클론 및 디렉터리 이동
cd H:/source/repos/japan-vocal-bgm-mcp

# 2. 의존성 설치 및 빌드
npm install
npm run build
```

---

## ⚙️ AI 에이전트 연동 가이드

### 1. Antigravity / Claude Code / Claude Desktop 설정

설정 파일(`mcpServers` 블록)에 아래와 같이 추가합니다:

```json
{
  "mcpServers": {
    "japan-vocal-bgm": {
      "command": "node",
      "args": ["H:/source/repos/japan-vocal-bgm-mcp/dist/index.js"]
    }
  }
}
```

---

## 💡 지원하는 대표 사이트

1. **DOVA-SYNDROME / OpenTracks (`dova-s.jp`)** - 일본 최대 프리 BGM, 상업/유튜브 무료, '歌もの素材' 카테고리
2. **ピアプロ (piapro.jp)** - 크립톤 공식 하츠네 미쿠/보컬로이드 보컬 및 오프보컬 다운로드
3. **Audiostock (`audiostock.jp`)** - 저작권 침해 100% 안전 보장 상업용 로열티 프리 보컬 BGM
4. **魔王魂 (`maou.audio`)** - 오리지널 록/애니송 스타일 무료 보컬곡 다수 수록
5. **PeriTune (`peritune.com`)** - 일본풍(和風), 판타지 민속 보컬 및 에스닉 코러스
6. **MusMus (`musmus.main.jp`)** - 감성 어쿠스틱/재즈 보컬 찹 및 코러스
7. **甘茶の音楽工房 (`amachamusic.chagasi.com`)** - 오케스트라/힐링 합창 코러스
8. **OtoLogic (`otologic.jp`)** - 보컬 프레이즈/지글 (영상 편집용)
9. **BOOTH (`booth.pm`)** - 동인 및 인디 작곡가 0원 보컬/보컬로이드 음원

---

## 📄 라이선스
MIT License © 2026 Hwa-pyeong
