# 시니어테이블 가족 — 가족 앱 · 어르신 화면 (v0.2.0 심플 리뉴얼)

시니어테이블 가족앱 **v0.2.0** — 사용자 피드백과 실기기 캡처 6장(동시 녹음 + STT 마이크 충돌로 1초 만에 끊기던 문제)을 반영해
**텍스트 전용 · 3탭 · 초심플 어르신 화면 · 긴급연락 사이렌 · 매일 리포트**로 다시 만들었습니다.

- 테스트 페이지: https://sssey07.github.io/airpass-voice/family-test/
- 기존 할머니비서 화면(https://sssey07.github.io/airpass-voice/)은 그대로이며 이 페이지는 `family-test/` 하위에만 있습니다.
- 디자인: 지 다이내믹스 **‘레트로 퓨처리즘’** — 크림 · 세이지 그린 · 웜 브라운 · 앰버 · 긴급 레드

---

## v0.2.0 변경점 (핵심)

### 1. 녹음 완전 제거 → 텍스트 전용
- `MediaRecorder`, 오디오 Data URL, 오디오 재생 플레이어, `내 목소리 같이 보내기` 선택 화면 **모두 제거**.
- 마이크는 **STT(음성→텍스트 받아쓰기) 단독**으로만 사용 → 마이크 충돌로 문장이 1초 만에 끊기던 문제 제거.
- Android `FamilySttPlugin.kt` 를 STT 전용으로 다시 씀: `startRecording`/`stopRecording`/Base64 오디오 제거,
  침묵 여유 확대 (`EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS=2500`, `POSSIBLY_COMPLETE=2000`, `MINIMUM_LENGTH=3000`, `EXTRA_PARTIAL_RESULTS=true`).
- 잘못 알아들었을 때를 위한 큰 **[다시 말하기]** 버튼 → 텍스트를 비우고 STT 즉시 재시작.

### 2. 가족 앱 — 3탭 심플 구조
| 탭 | 내용 |
| --- | --- |
| **홈·리포트** | 상단: `시니어테이블 가족앱` · 연결 상태(`● 연결됨` / `연결 중…` / `로컬 모드`) · 부모님 호칭 · 우측 내 프로필 원형 버튼. **안심 상태 배지 카드**(`편안히 계세요` / `활동 부족 · 안부 연락 권장` / `긴급 연락 발생`). **활동 부족 안부 유도 배너**(노란 카드 `오늘 테이블 활동이 적어요 · 안부 전화 드려 보세요` + **[전화 걸기]**). **오늘의 테이블 이용 리포트** 카드(이용 횟수 · 첫 이용 · 마지막 이용 · 주요 이용 내역 · 안심 코멘트 · 리포트 시각 배지 `매일 10:00 · 20:00 전달`). **지난 리포트** 목록(일자별). **최근 안부** 1~2줄 + `대화 보기 →`. |
| **대화** | 텍스트 전용 말풍선 타임라인(어르신 ↔ 보호자 · 읽음 상태 `…님이 확인했어요` / `아직 확인 전` · 실패 시 `전송하지 못했어요` + **[다시 보내기]**). 필터는 **`전체` / `안부`**(안부 = 어르신이 보낸 안부만). 입력은 **텍스트 입력 + [보내기]** 뿐(사진·음성·빠른 문구 없음). |
| **관리** | **내 정보 · 보호자 등록**(이름·호칭·연락처 → `families/{roomId}/members` 실시간) + 등록된 보호자 목록 + “카카오톡 · 문자 초대 연동은 추후 예정” 1줄. **테이블 사용자 정보**(성함/호칭 · **긴급 시 연결할 전화번호 필수**). **매일 리포트 시각 2개 & 미활동 기준**(시간 · 오늘 최소 이용 횟수). **알림 권한/테스트** + **`긴급 알림(사이렌) 테스트`** + **가족방 코드 변경**. **`어르신 화면 체험하기`**. |

### 3. 어르신(테이블) 화면 — 초심플 3단 흐름 + 전역 팝업 + 빨간 병원 [긴급연락]
- **메인 UI(메시지 보내기 초기화면)**: 헤더 우측 **빨간 병원(흰 십자가) 아이콘 `[긴급연락]` 버튼**(모든 어르신 화면에 항상 표시) · 최신 받은 안부 큰 글씨 카드 + `[읽어 주기]` · 큰 **`[가족에게 말로 전하기]`** · `받은 안부 확인` / `할머니비서` / `리모컨` 서브 화면 버튼.
- **[긴급연락]은 한 번만 누르면** 즉시 `families/{roomId}/emergencies/{id}`(status `active`) 전송 → 어르신 화면에 `긴급연락을 보냈습니다 · 가족에게 알림을 울리고 있어요` + `[취소/해제]` · 보호자가 확인하면 `OOO님이 확인했어요` 표시.
- **말하기 화면**: 큰 텍스트 박스(직접 수정 가능) + **[말하기]**(듣는 중에는 빨간 `듣고 있어요`) / **[다시 말하기]** + **[보낼 사람 고르기]**.
- **보낼 사람 선택**: 실시간 등록 보호자 다중 선택 + **[모두에게]** + **[전송하기]** → 별도 완료 화면 없이 **즉시 메인 UI 복귀 + `전송했어요` 토스트**.
- **전역 답장 팝업**: 보호자 답장이 오면 **어느 화면(메인 · 말하기 · 선택 · 받은 안부 · 할머니비서 · 리모컨)에 있든** 전체 화면 중앙 팝업
  **`“OOO님으로부터 안부연락이 왔습니다”` + `[확인하기]`** → 누르면 메인 UI로 이동해 도착한 답장을 큰 글씨로 표시(`[읽어 주기]` 유지).

### 4. 보호자 긴급 사이렌 + 확인 시 전화 연결
- 어르신이 빨간 병원 `[긴급연락]`을 누르면 **등록된 모든 보호자 앱에 어느 탭에서든 전체 화면 빨간 알람** (`어머니 긴급연락!`).
- **Web Audio API 반복 사이렌**(720↔1180Hz) + **진동** `navigator.vibrate([600,250,600,250])` 반복 + Android 네이티브 `FamilyNotify.vibrate` 반복 + `FamilyNotify.showEmergency`(채널 `senior_family_emergency` · `IMPORTANCE_HIGH` · `USAGE_ALARM` · 알람음). **[확인]을 누를 때까지 계속 반복**.
- **[확인]**: ① 사이렌·진동 **즉시 정지** ② Firestore `emergencies/{id}` 에 `status:'ack'`, `ackBy`, `ackAt` 기록 ③ **테이블 사용자 전화번호로 즉시 `tel:{번호}` 연결 시도**(APK 는 `FamilyShell.openExternal`, 웹은 tel: 링크). 전화번호 미등록이면 `관리` 탭으로 안내.
- **한계(정직 안내)**: **앱이 완전히 꺼져 있을 때의 백그라운드 푸시(FCM)는 아직 미연결** — 앱이 열려 있을 때만 실시간 수신·상단 알림·사이렌이 동작합니다(관리 탭 화면에도 명시).

### 5. 테이블 사용 기록 · 매일 리포트
- 어르신의 테이블 사용(가족에게 말로 전하기 · 받은 안부 듣기 · 받은 안부 확인 · 긴급연락)을 `families/{roomId}/activity/{yyyy-mm-dd}` 에 기록(`count`, `firstAt`, `lastAt`, `items`).
- 정해진 리포트 시각(기본 `10:00`, `20:00`, 관리에서 변경)이 지나면 그때까지의 기록을 `families/{roomId}/reports/{yyyy-mm-dd}` 로 생성(`slot`, `count`, `firstAt`, `lastAt`, `summary`, `comment`, `generatedAt`). 같은 날 사용 기록이 바뀌면 리포트도 최신으로 다시 정리(실시간 반영). 홈의 리포트 카드·지난 리포트 목록이 이 문서를 구독합니다.
- **활동 부족 판단**: `오늘 이용 횟수 < 오늘 최소 이용(기본 1회)` **또는** `마지막 이용 후 미활동 기준 시간(기본 4시간) 초과` → 안심 배지 `활동 부족 · 안부 연락 권장` + **안부 유도 배너 + [전화 걸기]**.

### 6. 해상도 · 버전
- `360×640`(폴드 바깥) · `390×844` · `673×841` · `1280×800`(PC 나란히) 모두 가로 넘침 0.
- SW 캐시 `senior-family-test-v020` · 앱 `com.gdynamics.seniorfamily` **versionCode 7 / versionName `0.2.0`** (v0.1.5 와 같은 debug 키 → 덮어쓰기 업데이트 가능).

---

## 데이터 구조 (Cloud Firestore · 프로젝트 `seniortable-family` · 테스트 모드 2027-01-23까지)

| 경로 | 필드 |
| --- | --- |
| `families/{roomId}/messages/{id}` | `from`(`elder`/`family`), `text`, `targets`(보호자 id 또는 `['all']`), `createdAt`, `readBy`, `senderName`, `senderRole`, `senderId`, `replyToId` — **오디오 필드 없음** |
| `families/{roomId}/members/{id}` | `id`, `rel`(호칭), `name`, `phone`, `active`, `order`, `createdAt`, `updatedAt` |
| `families/{roomId}/settings/profile` | `parentRole`, `parentPhone`, `reportTimes`(예 `['10:00','20:00']`), `inactiveHours`, `minUses`, `updatedAt` |
| `families/{roomId}/activity/{yyyy-mm-dd}` | `date`, `count`, `firstAt`, `lastAt`, `items`(`{type,label,at}` 배열), `updatedAt` |
| `families/{roomId}/reports/{yyyy-mm-dd}` | `date`, `slot`, `count`, `firstAt`, `lastAt`, `summary`, `comment`, `generatedAt` |
| `families/{roomId}/emergencies/{id}` | `id`, `createdAt`, `status`(`active`/`ack`/`cancelled`), `ackBy`, `ackAt`, `senderName` |

- 공개 설정: `js/cloud-config.js` · SDK: Firebase compat 10.12.5 번들(`vendor/`).
- 로드 실패·오프라인·`?cloud=0` 이면 **로컬 모드(localStorage + 데모 시드)** 로 자동 동작. `?room=<코드>` 로 방 지정, `?mode=native` 로 APK 모드 시뮬레이션, `?view=elder|family|both`.

## 구조

| 경로 | 내용 |
| --- | --- |
| `index.html` | 단일 페이지(어르신 화면 + 가족 앱 + 긴급 사이렌/팝업 오버레이) |
| `css/style.css` | 레트로 퓨처리즘 디자인 · 반응형 · APK(native) 모드 |
| `js/app.js` | 3탭 · 어르신 3단 흐름 · STT/TTS · 긴급 사이렌 · 매일 리포트 · Firestore 동기화 |
| `manifest.webmanifest`, `sw.js` | PWA 메타 · SW 캐시 `senior-family-test-v020`(Firestore 요청은 network-only) |
| `tools/verify_v020.py` | 로컬 Playwright 자동 검증(4뷰포트 · 3탭 · 어르신 흐름 · 전역 팝업 · 사이렌 · APK 목) |
| `tools/e2e_firestore_v020.py` | 실제 Firestore E2E(독립 컨텍스트 2대 · 임시 방 `gd-e2e-v020-…` · 끝나면 문서 전부 삭제) |
| `tools/live_check_v020.py` | 라이브 배포 페이지 확인(자산 해시 · 루트 index 무변경 · 실시간 연결) |

Android 프로젝트: `work/android_build_family_v010/` (Capacitor 6 · `com.gdynamics.seniorfamily` · `시니어테이블 가족`)
네이티브 플러그인: `FamilyStt`(STT 전용 · 녹음 제거 · 긴 침묵 여유), `FamilyNotify`(안부 알림 채널 + **긴급연락 채널 `senior_family_emergency` · showEmergency · vibrate/stopVibrate · cancelEmergency**), `FamilyTts`, `FamilyShell`(외부 링크 · tel:).
빌드 스크립트: `work/build_family_apk_v020.py`.

## 실행 · 검증

```bash
cd family-app-test-20261224
python3 -m http.server 8080            # http://localhost:8080/index.html
python3 tools/verify_v020.py           # 로컬 자동 검증 → screenshots/검증결과_v020.json
python3 tools/e2e_firestore_v020.py    # 실제 Firestore E2E(임시 방) → downloads/2026-12-24_가족앱_v020/Firestore_E2E_v020.json
python3 tools/live_check_v020.py       # 배포 후 라이브 확인
```

## 테스트 한계 · 실기기 확인 필요
- **앱 완전 종료 시 백그라운드 FCM 푸시 미연결** — 앱이 열려 있을 때만 수신·상단 알림·사이렌이 울립니다.
- **사이렌 소리**는 Web Audio(웹뷰 오디오) + Android 알림음(알람 채널)이며, OS 무음/방해금지 설정에 따라 달라질 수 있습니다. 실기기에서 [확인] 전까지 반복·정지·진동·알람 채널을 확인해야 합니다.
- **STT 문장 길이**는 실기기 `SpeechRecognizer`(제조사·인식 서비스)에 따라 다릅니다. 자동 테스트는 `SpeechRecognition`/`FamilyStt` 목으로만 확인했습니다.
- **`tel:` 전환**은 웹에서 `tel:` 링크 클릭, APK 에서 `FamilyShell.openExternal`(ACTION_VIEW)로 시도하며 실제 통화 앱 전환은 실기기 확인이 필요합니다.
- Firestore 는 테스트 모드(2027-01-23까지) — 이후 보안 규칙 전환이 필요합니다.
