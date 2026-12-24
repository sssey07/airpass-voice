# 시니어테이블 가족 — 가족 앱 · 어르신 화면 (v5.5.8)

시니어테이블 가족앱 **v5.5.8** — 알림·긴급 아코디언 · 대표 보호자(기기관리자) · 홈으로 돌아가기 → 마음On 시니어테이블 메인 UI(16:9 4카드) · 할머니비서 2/3 : 1/3 선택 화면 · 시니어용 TTS 톤(rate 0.86 · pitch 0.90).

- 테스트 페이지: https://sssey07.github.io/airpass-voice/family-test/
- 기존 할머니비서 화면(https://sssey07.github.io/airpass-voice/)은 그대로이며 이 페이지는 `family-test/` 하위에만 있습니다.
- 디자인: 지 다이내믹스 **‘레트로 퓨처리즘’** — 크림 · 세이지 그린 · 웜 브라운 · 앰버 · 긴급 레드

---

## v5.5.8 변경점 (핵심)

### 1. 관리 탭 `알림 · 긴급` 아코디언 (4번째 아코디언)
- 기존 3개 아코디언(`내 정보 · 보호자 등록`, `테이블 사용자 정보`, `매일 리포트 · 미활동 기준`)과 **100% 동일한 스타일·동작**으로 `알림 · 긴급`을 **기본 접힘** 아코디언으로 변경.
- 접힘 요약: **`알림 켜짐/꺼짐 · 방 gd-demo-01`**(권한 허용 시 `알림 켜짐`, 방 코드 변경 시 즉시 갱신) + `펼치기 ▾`.
- 헤더 탭 → 펼침(휴대폰 알림 받기 · 긴급 사이렌 테스트 · 가족방 코드) / 다시 탭 → 접힘. `어르신 화면 미리보기` 카드는 하단에 그대로 노출.

### 2. 대표 보호자(기기관리자) 이름 설정
- `관리 → 내 정보 · 보호자 등록`의 **등록된 보호자 목록 각 행에 `[대표 보호자]` 버튼**(지정되면 `★ 대표 보호자`)과 **`대표 보호자 이름` 직접 입력**([이 이름으로 대표 보호자 지정]) 추가.
- **미지정 시 첫 등록자**, 등록자가 없으면 **`가족`** 기본값.
- Firestore **`families/{roomId}/settings/profile`** 에 `primaryGuardianName` · `primaryGuardianId` 저장 · 실시간 동기화(`onSnapshot`).
- 예: `복지관 김선생님` 지정 → **`복지관 김선생님에게 한마디 전하기`** / `복지관 김선생님에게 말로 전하기`, 미지정/`가족` → **`가족에게 한마디 전하기`** / `가족에게 말로 전하기`.

### 3. `홈으로 돌아가기` → 마음On 시니어테이블 메인 UI(16:9) · 할머니비서 2/3 : 1/3 선택 화면
- 어르신 화면 `[홈으로 돌아가기]` → 토스트가 아니라 **`마음On 시니어 테이블` 메인 UI(16:9 가로 · 2×2 카드: 큰글씨 TV 리모컨 / 오늘의 건강체크 / 두뇌 튼튼 놀이 / 할머니비서 대화하기)** 로 이동.
- 메인 UI에서 **`할머니비서 대화하기`** → **2선택 화면**:
  - **위쪽 큰 카드(세로 2/3 ≈ 66.7%)**: `할머니비서와 대화하기` → 기존 할머니비서(`https://sssey07.github.io/airpass-voice/`)를 앱 내 모달(iframe)로 열기 · `새 창에서 열기`.
  - **아래쪽 작은 카드(세로 1/3 ≈ 33.3%)**: `{대표 보호자 이름}에게 한마디 전하기` → 탭 즉시 가족 말하기 화면(**자동 음성인식 시작**).
- **전역 답장 팝업**(`OOO님으로부터 안부연락이 왔습니다 [확인하기]`)은 메인 UI · 2:1 선택 화면 위에서도 즉시 표시.

### 4. 시니어용 TTS 톤 (읽어 주기)
- Web `SpeechSynthesis`: **`rate 0.86` · `pitch 0.90`** · 설치 음성 중 차분한 `ko-KR` 보이스 우선 선택(`Google 한국어` → `Samsung` → `Yuna` → `Sora` → `Heami` … 로컬 고품질).
- Android `FamilyTtsPlugin.kt`: **`setSpeechRate(0.86f)` · `setPitch(0.90f)`** · `applyCalmVoice()` 로 기기에 설치된 ko-KR 중 로컬·고품질 보이스 우선 선택, 없으면 기본 ko-KR에 0.86/0.90 적용.

### 5. 이전 버전(v0.2.1) 기능 유지
- STT 중복 폭주 수정 · 중립 ‘테이블 이용 기록’ 표현 · 최근 안부 오름차순 · 말로 전하기 자동 STT · 긴급연락 벨소리 모드 존중(`getRingerMode`, `senior_family_emergency_v2`) · 매일 리포트.

---

## 데이터 구조 (Cloud Firestore · 프로젝트 `seniortable-family` · 테스트 모드 2027-01-23까지)

| 경로 | 필드 |
| --- | --- |
| `families/{roomId}/messages/{id}` | `from`(`elder`/`family`), `text`, `targets`, `createdAt`, `readBy`, `senderName`, `senderRole`, `senderId`, `replyToId` |
| `families/{roomId}/members/{id}` | `id`, `rel`, `name`, `phone`, `active`, `order`, `createdAt`, `updatedAt` |
| `families/{roomId}/settings/profile` | `parentRole`, `parentPhone`, `reportTimes`, `inactiveHours`, `minUses`, **`primaryGuardianName`, `primaryGuardianId`**, `updatedAt` |
| `families/{roomId}/activity/{yyyy-mm-dd}` | `date`, `count`, `firstAt`, `lastAt`, `items` |
| `families/{roomId}/reports/{yyyy-mm-dd}` | `date`, `slot`, `count`, `firstAt`, `lastAt`, `summary`, `comment`, `generatedAt` |
| `families/{roomId}/emergencies/{id}` | `id`, `createdAt`, `status`, `ackBy`, `ackAt`, `senderName` |

- 공개 설정: `js/cloud-config.js` · SDK: Firebase compat 10.12.5 번들(`vendor/`).
- 로드 실패·오프라인·`?cloud=0` 이면 로컬 모드(localStorage + 데모 시드). `?room=<코드>`, `?mode=native`, `?view=elder|family|both`, `?estep=talk|home|choice`, `?embed=1`.

## 구조

| 경로 | 내용 |
| --- | --- |
| `index.html` | 단일 페이지(어르신 화면 + 메인 UI/2:1 선택 + 할머니비서 모달 + 가족 앱 + 긴급 사이렌/팝업) |
| `css/style.css` | 레트로 퓨처리즘 디자인 · 아코디언 4개 · 16:9 메인 UI · 2/3:1/3 선택 화면 · APK(native) 모드 |
| `js/app.js` | 3탭 · 대표 보호자 · 어르신 흐름(자동 STT · 중복 방지) · 메인 UI · 선택 화면 · TTS 톤 · 긴급 사이렌 · 매일 리포트 · Firestore 동기화 |
| `manifest.webmanifest`, `sw.js` | PWA 메타 · SW 캐시 `senior-family-test-v558` |
| `tools/verify_v558.py` | 로컬 Playwright 자동 검증(4뷰포트 · 아코디언 4개 · 대표 보호자 · 메인 UI 16:9 · 2:1 선택 · 전역 팝업 · TTS 톤 · APK 목) |
| `tools/e2e_firestore_v558.py` | 실제 Firestore E2E(임시 방 `gd-e2e-v558-…` · 시니어테이블 메인 실시간 라벨 포함 · 끝나면 문서 전부 삭제) |
| `tools/live_check_v558.py` | 라이브 배포 페이지 확인(자산 해시 · 루트 index 무변경 · 실시간 연결) |

Android 프로젝트: `work/android_build_family_v010/` (Capacitor 6 · `com.gdynamics.seniorfamily` · `시니어테이블 가족`)
네이티브 플러그인: `FamilyStt`(STT 전용 · 전체 문장 덮어쓰기), `FamilyNotify`(안부 알림 + 긴급연락 채널 `senior_family_emergency_v2` · getRingerMode), `FamilyTts`(v5.5.8 rate 0.86 / pitch 0.90 · 차분한 ko-KR 보이스), `FamilyShell`.
빌드 스크립트: `work/build_family_apk_v558.py` → `downloads/시니어테이블_가족앱_v5.5.8_20261224.apk`.

## 실행 · 검증

```bash
cd family-app-test-20261224
python3 -m http.server 8080            # http://localhost:8080/index.html
python3 tools/verify_v558.py           # 로컬 자동 검증 → screenshots/검증결과_v558.json
python3 tools/e2e_firestore_v558.py    # 실제 Firestore E2E(임시 방) → downloads/2026-12-24_가족앱_v558/Firestore_E2E_v558.json
python3 tools/live_check_v558.py       # 배포 후 라이브 확인
```

## 테스트 한계 · 실기기 확인 필요
- **앱 완전 종료 시 백그라운드 FCM 푸시 미연결** — 앱이 열려 있을 때만 수신·상단 알림·사이렌이 울립니다.
- **TTS 톤(rate 0.86 · pitch 0.90)**: 실제 음색은 기기에 설치된 TTS 엔진(삼성/구글 음성 등)과 보이스에 따라 달라집니다. 실기기에서 `[읽어 주기]`로 체감 확인이 필요합니다.
- **벨소리 모드 연동**(`getRingerMode`, `senior_family_emergency_v2`)은 실기기에서 진동/무음 모드로 확인이 필요합니다.
- **STT 중복 수정**은 Chrome Web Speech 이벤트 패턴 시뮬레이션으로 검증했습니다.
- **`tel:` 전환**은 APK 에서 `FamilyShell.openExternal` 로 시도합니다.
- Firestore 는 테스트 모드(2027-01-23까지).
