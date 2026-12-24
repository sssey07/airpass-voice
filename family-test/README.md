# 시니어테이블 가족 — 가족 앱 · 어르신 화면 테스트 (v0.1.3)

할머니비서(AIRPASS) 가족 앱 테스트 페이지입니다. **어르신 화면(단계별 흐름)** 과 **가족 앱 화면**을
한 페이지에서 나란히 보거나 각각 크게 보며 체험할 수 있고, 같은 웹 소스를 Android APK(Capacitor)로도 감쌉니다.

- 테스트 페이지: https://sssey07.github.io/airpass-voice/family-test/
- 기존 할머니비서 화면(https://sssey07.github.io/airpass-voice/)은 그대로 두었습니다. 이 테스트 페이지는 `family-test/` 하위에만 있습니다.
- 디자인 모토: 지 다이내믹스 **‘레트로 퓨처리즘’** — 따뜻한 원목 · 크림 · 세이지그린 · 황동 포인트
- 개인정보·API 키·웹훅 없음. 모든 내용은 **가상의 샘플 데이터**이며 지금은 **기기 안 시뮬레이션(localStorage)** 으로만 동작합니다.

---

## 1. 화면 흐름

### 어르신 화면 (5단계)
| 단계 | 내용 |
| --- | --- |
| 1. 첫 선택 | 큰 버튼 2개 — **[할머니비서와 대화하기]** (기존 사이트를 앱 안에서 열기 / 새 창 링크), **[등록된 가족에게 말로 전하기]** |
| 2. 말하기 | 화면에 들어오면 TTS *"보내실 말씀을 편하게 해 주세요"* 안내가 끝난 뒤(네이티브 `FamilyTts` 완료 resolve / 웹 `onend`, 늦어도 3.5초 안전 타임아웃) **300ms 뒤 자동으로 실시간 음성인식(STT)과 목소리 녹음을 동시에 시작**합니다(버튼 클릭 0회, 안내 중 "잠시만요, 안내가 끝나면 바로 들을게요"). 듣는 동안 화면에 **`녹음이 되고 있습니다.`** + 은은한 녹음 점 + 경과 시간(`00:04`)이 보이고, 변환되는 글자는 아래 입력창에 실시간으로 채워집니다. 버튼은 **[눌러서 말하기]** / **`듣는 중… (누르면 멈춤)`** 하나만 있고 별도 **녹음 모드 토글·녹음 시작하기 버튼은 없습니다**. 웹은 `SpeechRecognition` + `MediaRecorder`(`getUserMedia`) 동시 실행, APK 는 네이티브 `FamilyStt`(`SpeechRecognizer`) + `FamilyStt.startRecording`(`MediaRecorder` AAC/MP4) 병행 시도 — OS 가 동시 마이크를 막아 녹음이 실패해도 STT 는 계속 동작하고, 녹음이 성공한 경우에만 목소리가 함께 전송됩니다. `< 처음으로`·화면 전환·전송으로 나가면 예약 타이머와 STT·녹음을 취소. STT 미지원 환경은 자동 시작을 건너뛰고 안내 문구 + **[녹음으로 보내기] / [직접 입력]** 폴백(눌러서 녹음만 가능). |
| 3. 보내는 방법 | 글자(또는 녹음)가 있으면 **[전송하기]** → 큰 버튼 2개 선택 화면 — **`내 목소리 같이 보내기`**(글자 + 녹음 파일; 녹음이 600KB를 넘거나 캡처되지 않았으면 글자만 보내고 안내 토스트) / **`글로만 보내기`**(녹음 빼고 글자만). 위 [다시 말하기] 는 1단계로, [취소하고 처음으로] 는 첫 화면으로 돌아갑니다. |
| 4. 가족 선택 | 등록된 가족(기본: 딸 (김지민), 아들 (김철수), 며느리 (박영희)) 다중 선택 + 맨 아래 **[모두에게]** 토글 + 내용·녹음 미리보기 → **[확인하고 보내기]**. 진입 TTS *"누구에게 보내시겠어요?"* |
| 완료 | 전송 완료 화면 + TTS *"전송했습니다"* + 읽음 상태(예: *"딸이 확인했어요"*) + 큰 글씨 답장 카드 · **[읽어 주기]**(TTS) · 자동 읽기 토글 |
| 가족 편집 | 관계·이름 추가/편집/삭제, `localStorage` 저장 |

### 가족 앱 화면 (자녀·보호자)
- **안부 타임라인**: 변환된 글자 + **커스텀 음성 재생 버튼 1개**(재생/일시정지 · `00:00 / 00:07` 시간 · 진행 바 탭 이동; 기본 `<audio controls>` 는 숨김), 대상 표시(나에게/모두에게)
- **해상도 자동 맞춤**: 모바일·폴드 바깥 화면·태블릿·APK(`body.ui-compact`)에서는 가짜 상태바를 숨기고 `100dvh`+`env(safe-area-inset-*)`로 화면을 채우며, `어머니의 안부` 배너를 **1줄 상태바(● 실시간 연결 · 알림 상태 + 펼치기/접기)**로 접어 대화 타임라인이 화면의 55% 이상을 차지합니다. 타임라인은 새 메시지·화면 전환·회전 시 항상 최신 메시지로 자동 스크롤합니다.
- **Firebase Firestore 실시간 가족방**: 같은 **가족방 코드**(기본 `gd-demo-01`, 화면에서 입력·변경·복사)를 넣은 다른 폰/PC(Wi-Fi·5G/LTE 무관)와 안부·읽음·답장을 실시간으로 주고받습니다. 컴팩트 1줄 상태는 `● 실시간 연결됨 · 방 <코드>`(오프라인/실패 시 `○ 로컬 모드`로 자동 폴백).
- **인앱 푸시 배너** + 휴대폰 알림(APK는 네이티브 `FamilyNotify` 상단 알림/헤드업 배너·소리·진동, 웹은 `Notification` API) + **읽음 표시**(어르신 화면에 반영)
- **휴대폰 알림 버튼 상태**: 권한 미요청 → `[휴대폰 알림 받기]`(누르면 Android 13+ `POST_NOTIFICATIONS` 권한 팝업) · 허용됨 → `[휴대폰 알림 켜짐]`(다시 누르면 **테스트 알림 1건 발송**) · 거부됨 → `[설정에서 알림 허용 필요]`(누르면 앱 알림 설정 열림, 돌아오면 자동 갱신). 컴팩트 1줄 상태바에도 `알림 받기 / 알림 켜짐 / 알림 꺼짐 / 알림 미지원` 표시.
- **어르신이 안부를 전송하면** APK에서 실제 Android 상단 알림(`어머니의 새 안부`, 채널 `senior_family_alerts`/`어르신 안부 알림`, 중요도 HIGH)이 뜨고, 누르면 앱(`MainActivity`)이 열립니다.
- **빠른 답장 / 직접 답장** → 어르신 화면 큰 글씨 카드 + [읽어 주기] / 자동 읽기
- **오늘 건강**, **약·일정 알림** 탭 유지 (약·일정 토글/추가는 어르신 화면 미니 카드에 반영)
- 상단 **보는 가족** 칩으로 딸/아들/며느리 중 누구의 폰으로 볼지 바꿔 볼 수 있음 (대상·읽음 확인용)

### 테스트 페이지 모드
- PC(≥900px): 상단 `[나란히 보기(PC)]` / `[어르신 화면]` / `[가족 앱 화면]`
- 모바일(<900px): 상단 `[어르신 화면 | 가족 앱 화면]` 탭
- **APK로 열리면**(Capacitor 또는 `?mode=native`) `[가족 앱 화면]`이 기본이고, 상단 메뉴 `[어르신 화면 체험]`으로 언제든 바꿔 볼 수 있습니다.

---

## 2. 로컬 실행

```bash
cd family-app-test-20261224
python3 -m http.server 8080
# http://localhost:8080/index.html
```
> `file://` 에서는 마이크(음성 인식·녹음)와 서비스 워커가 브라우저 정책으로 막힙니다. 반드시 localhost 또는 HTTPS로 열어 주세요.

## 3. 구조

| 경로 | 내용 |
| --- | --- |
| `index.html` | 단일 페이지 (어르신 화면 + 가족 앱 화면 + 모달) |
| `css/style.css` | 레트로 퓨처리즘 디자인 시스템 · 반응형 · APK(native) 모드 |
| `js/app.js` | 5단계 흐름 · STT/녹음/TTS · 가족 앱 타임라인 · localStorage 동기화 |
| `manifest.webmanifest`, `sw.js` | PWA 메타(같은 출처 정적 파일만 캐시) |
| `fonts/`, `icons/` | BlackHanSans · 앱 아이콘 |
| `tools/verify_v013.py` | Playwright 자동 검증 v0.1.3 — 녹음 토글·별도 녹음 버튼 제거, 자동 동시 녹음+STT([녹음이 되고 있습니다.]), 전송 방식 선택(내 목소리 같이/글로만), 600KB 초과·녹음 실패 폴백, APK FamilyStt 병행 녹음·경합 보호, 말풍선 단일 커스텀 플레이어, 4개 뷰포트 넘침·잘림 0 |
| `tools/verify_v012.py` | Playwright 자동 검증 v0.1.2 — FamilyNotify 목(prompt→granted→show·재클릭 테스트 알림·안부 전송 호출·denied→설정·팝업 거부)·웹 폴백 회귀·레이아웃 회귀·콘솔 오류·스크린샷 |
| `tools/verify_v011.py` | Playwright 자동 검증 v0.1.1 — 4개 뷰포트(360×640·390×844·673×841·1280×800) 레이아웃·타임라인 비율·STT/녹음 모드·native 목·콘솔 오류·스크린샷 |
| `tools/verify.py` | v0.1.0 당시 자동 검증 기록(참고용) |

## 3-1. Firebase 실시간 가족방 (v0.1.2 합본 · v0.1.3 유지)

- **프로젝트**: `seniortable-family` (무료 **Spark $0/월**) · Cloud Firestore `(default)` **asia-northeast3 (서울)** · **테스트 모드(2027-01-23까지 읽기/쓰기 허용)**
- **공개 설정**: `js/cloud-config.js` (`window.FAMILY_CLOUD_CONFIG.firebaseConfig` — 웹 SDK 클라이언트 공개 값, 비밀 아님. 보안은 Firestore 규칙으로 제어) · 원본 `firebase-config.json`
- **SDK**: 공식 Firebase **compat 10.12.5**(`vendor/firebase-app-compat.js`, `vendor/firebase-firestore-compat.js`)를 저장소·APK에 함께 번들 → CDN 없이 GitHub Pages·Android WebView 모두에서 동작. 로드 실패·오프라인·권한 오류 시 자동으로 **기존 로컬 모드(localStorage) 폴백**
- **데이터**: `families/{roomId}/messages/{msgId}`
  - `id`, `from`(`elder`|`family`), `senderName`, `senderRole`, `targets`(`["딸","아들"]` 또는 `["all"]`), `text`, `audioDataUrl`(≤600KB Data URL만 저장, 초과 시 글자만 + 안내), `createdAt`(epoch ms), `readBy`(읽음 확인한 가족 이름 예 `["딸"]`), `replyToId`
- **동작**
  - 어르신 화면 전송 → `setDoc` 저장 → 같은 `roomId`의 다른 기기 `onSnapshot` 즉시 표시 + 수신 기기 APK `FamilyNotify.show()` 상단 알림(소리/배너)
  - 가족 앱 답장 → 새 문서 / 화면을 보고 있으면 읽음 → `updateDoc readBy arrayUnion` → 어르신 화면 "딸이 확인했어요"·답장 카드 즉시 반영
  - 앱 최초 로드(첫 스냅샷)의 기존 메시지와 이미 내가 보낸 메시지(`known`/`pending`)는 **알림 중복 없음**
  - 연결 시 클라우드 방 메시지가 기준(빈 방이면 빈 타임라인) · `?room=<코드>`로 방 지정, `?cloud=0`으로 강제 로컬 모드(테스트용)
- **서비스 워커**: `sw.js` 캐시명 `senior-family-test-v013` — `firestore.googleapis.com`·`googleapis.com`·`gstatic.com`·`firebaseio.com`·`firebaseapp.com` 요청은 캐시하지 않고 **network-only**로 통과
- **자동 검증**: `tools/e2e_firestore_v013.py`(독립 컨텍스트 2대 실제 Firestore E2E: 내 목소리 같이 보내기→오디오 포함 문서 / 글로만 보내기→audioDataUrl 없음 → 수신·알림→읽음→답장→새로고침 중복0→테스트 방 정리), `tools/verify_v013.py`(로컬 폴백·가족방 코드 UI 포함)

Android 프로젝트는 `work/android_build_family_v010/` (Capacitor 6 · 앱 ID `com.gdynamics.seniorfamily` · 앱 이름 `시니어테이블 가족` · versionCode 4 / versionName `0.1.3-test`).
네이티브 보조 플러그인: `FamilyNotify`(Android 상단 알림 — 채널 `senior_family_alerts`/`어르신 안부 알림` IMPORTANCE_HIGH, `getPermissionState`/`requestPermission`(POST_NOTIFICATIONS)/`show`/`openSettings`, 알림 탭 시 `MainActivity` 열림), `FamilyStt`(Android `SpeechRecognizer` 한국어 실시간 STT — `partial`/`result`/`error`/`end` 이벤트, `RECORD_AUDIO` 권한 요청 · v0.1.3부터 `startRecording`/`stopRecording` 로 `MediaRecorder` AAC/MP4 병행 녹음 시도, 실패해도 `started:false` 로 응답해 STT 유지), `FamilyTts`(Android TextToSpeech로 읽어 주기 — v0.1.2부터 `UtteranceProgressListener.onDone/onError/onStop`에서 speak() 완료를 resolve), `FamilyShell`(새 창 링크를 외부 브라우저로 열기).

## 4. 테스트 한계 (중요)
- 지금은 **서버가 연결되지 않은 시뮬레이션**입니다. 같은 기기(탭) 안에서 `localStorage` + `BroadcastChannel` 로 주고받는 것처럼 보여 줄 뿐, **다른 사람의 다른 폰으로 실제 전송되지는 않습니다.**
- v0.1.2부터 같은 **가족방 코드**로 **Cloud Firestore 실시간 송수신**이 실제로 됩니다(테스트 모드, 2027-01-23까지). 다만 앱이 **완전히 꺼져 있을 때의 백그라운드 푸시(FCM)** 는 아직 없어서, 다른 폰의 알림은 화면이 열려 있을 때 네이티브 `FamilyNotify`로 뜹니다. 인증·운영 규칙·FCM은 다음 단계입니다.
- Android WebView 는 웹 `SpeechRecognition`이 없어, APK에서는 네이티브 `FamilyStt`(Android 기본 `SpeechRecognizer`)로 실시간 글자 변환을 시도합니다. 기기에 한국어 인식 서비스가 없거나 실패하면 **[녹음으로 보내기] / [직접 입력]** 안내로 넘어갑니다. 읽어 주기는 네이티브 TTS(`FamilyTts`)를 사용합니다. APK 에서는 `FamilyStt.startRecording`(네이티브 MediaRecorder)이 없거나 실패하면 WebView `getUserMedia`+`MediaRecorder` 로 한 번 더 병행 녹음을 시도합니다.
- v0.1.3부터 `SpeechRecognizer` 와 `MediaRecorder` 로 **동시에** 글자 변환과 목소리 녹음을 시도합니다. Android 10+ 마이크 동시 사용 정책과 제조사·인식 서비스(Google/삼성)에 따라 두 마이크 사용이 **충돌하거나 한쪽에만 소리가 전달될 수 있습니다** — 그래서 ① 녹음 시작이 실패하면 조용히 글자만 진행하고, ② 녹음을 켠 상태에서 아직 아무 말도 못 들은 채 인식기가 오류(`no_match`/`speech_timeout`/`busy` 등)를 내면 **녹음을 멈추고 STT 를 한 번 다시 시작**해 글자라도 반드시 받도록 방어했습니다. 실제 갤럭시 폴드에서 동시 녹음이 되는지·STT 와 함께 양쪽 다 동작하는지는 자동 테스트(웹은 실제 MediaRecorder + STT 목, APK 는 플러그인 목)로만 확인했고 **실기기 확인이 남아 있습니다**.
- Android WebView 에는 `window.Notification` 이 없어 APK에서는 네이티브 `FamilyNotify` 를 씁니다. 실제 기기에서의 상단 알림 표시·권한 팝업·소리/진동은 자동 테스트(Playwright 목 + Gradle 빌드/APK 검증) 후 실기기 설치로 확인해야 합니다.
- v0.1.3 자동 검증 결과는 `downloads/2026-12-24_가족앱_v013/검증결과_v013.json`, 대표 스크린샷은 같은 폴더에 있습니다. (v0.1.2 결과: `downloads/2026-12-24_가족앱_v012/`, v0.1.1 결과: `downloads/2026-12-24_가족앱_v011/`)
- Firebase **테스트 모드 규칙은 2027-01-23까지**입니다. 그 이후에는 운영 규칙(인증/규칙 강화)으로 바꾸지 않으면 가족방이 로컬 모드로 폴백됩니다.
- Firestore E2E 결과는 `downloads/2026-12-24_가족앱_v013/Firestore_E2E.json` (테스트용 `e2e-…` 방만 사용하고 끝나면 문서를 지워 기본 방 `gd-demo-01`은 깨끗하게 유지).
