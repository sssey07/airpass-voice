# 시니어테이블 가족 — 가족 앱 · 어르신 화면 (v0.2.1)

시니어테이블 가족앱 **v0.2.1** — 사용자의 실기기 QA 캡처 17장과 1~12번 + 기타 요청(보호자 폰 소리/진동/무음 설정 존중)을 반영한 수정판입니다.

- 테스트 페이지: https://sssey07.github.io/airpass-voice/family-test/
- 기존 할머니비서 화면(https://sssey07.github.io/airpass-voice/)은 그대로이며 이 페이지는 `family-test/` 하위에만 있습니다.
- 디자인: 지 다이내믹스 **‘레트로 퓨처리즘’** — 크림 · 세이지 그린 · 웜 브라운 · 앰버 · 긴급 레드

---

## v0.2.1 변경점 (핵심)

### 1. 음성인식(STT) 중복 폭주 수정 (1번)
- 실기기 Chrome 에서 `"잘 지내고 있냐 아침은 잘 먹었다"`가 `"잘잘잘잘 지내고잘 지내고…"`처럼 무한 누적되던 문제.
- Web Speech `onresult` 전면 교체: `isFinal` 항목만 **`finalChunks[resultIndex] = text` 덮어쓰기**로 누적, `interim` 은 매 이벤트마다 초기화해 표시용으로만 합침. 이전 final 접두어가 다음 결과에 다시 오는 Android Chrome 패턴은 **접미-접두 겹침 제거(`sttOverlapTrim`/`sttJoin`)** 와 누적 전체 문장 덮어쓰기로 방어.
- `FamilySttPlugin.kt` 도 `onPartialResults`/`onResults` 항상 전체 최신 문장 덮어쓰기 + `mergeOverlap` 으로 겹침 제거.

### 2. 활동 ‘좋다/나쁘다’ 표현 제거 → 객관적 ‘테이블 이용 기준’ (2번)
- `어머니는 편안히 계세요` → **`어머니 테이블 이용 기록이 있어요`** (배지 **`이용 확인됨`**)
- `활동 부족 · 안부 연락 권장` → **`최근 이용 없음 · 안부 확인 권장`** (배지 **`안부 확인 권장`**) · 장시간 미이용은 **`장시간 미이용 · 안부 확인 필요`** (배지 **`안부 확인 필요`**)
- 리포트 코멘트: `오늘 테이블을 5회 이용하셨어요.` / `오늘 테이블 이용 기록이 1회예요. 시간이 되실 때 안부 연락해 보세요.`
- 안심 상태 카드·오늘의 리포트 카드 하단에 **`※ 테이블 이용 기록 기준이며, 건강·안전 상태를 보증하지 않아요.`** 1줄 추가.
- 단정적 문구(`편안히 계세요`, `활발하게`, `활동 부족`) 코드 0건. 저장된 옛 리포트 문구가 남아도 화면에는 항상 중립 문구로 표시.

### 3. 메시지 표기 순서 통일 (3번)
- `홈·리포트 → 최근 안부` 도 `대화` 탭과 같이 **위쪽=이전, 아래쪽=신규(오름차순)**.

### 4. `관리` 탭 펼침 메뉴(아코디언) (4~6번)
- `내 정보 · 보호자 등록`(요약 `아들 이성원 · 등록 2명`), `테이블 사용자 정보`(요약 `어머니 · 010-5442-3741`), `매일 리포트 · 미활동 기준`(요약 `매일 10:00 · 20:00 / 4시간·1회`) 3개 섹션 **기본 접힘**.
- 헤더 클릭 → 부드럽게 펼침/접힘(`aria-expanded`, `펼치기/접기`). 저장 성공 시 **토스트 + 요약 즉시 갱신 + 자동 접힘**. 390×844 한 화면에 전부 들어옴.

### 5. `어르신 화면 체험하기` 의미 표기 (7번)
- 체험 카드에 **`어르신 화면 미리보기`** — 「부모님이 실제 시니어테이블에서 보시는 큰 글씨 화면·말로 전하기·긴급연락 버튼을 미리 확인해 볼 수 있어요.」 안내.

### 6. `[가족에게 말로 전하기]` 누르면 즉시 음성인식 자동 시작 (8~10번)
- 말하기 화면 진입과 동시에 STT 자동 시작(`듣고 있어요. 천천히 말씀하세요…`). 별도 `[말하기]` 클릭 불필요.
- `[다시 말하기]` → 텍스트 비우고 즉시 재시작. `[듣고 있어요/말하기]` 버튼은 토글 유지.

### 7. 어르신 화면 하단 메뉴 정리 (11~12번)
- 더미 `할머니비서`·`리모컨` 버튼/화면 제거 → **`[받은 안부 확인]` + `[홈으로 돌아가기]`** 2버튼.
- `[홈으로 돌아가기]`: `마음On 홈으로 돌아가요` 안내 후 체험 종료·가족 앱 복귀(나란히 보기에서는 화면 유지 + 안내 토스트).
- 전역 답장 팝업(`OOO님으로부터 안부연락이 왔습니다 [확인하기]`)은 `받은 안부 확인`·`말하기`·`보낼 사람 고르기` 등 모든 화면 위에서 계속 동작.

### 8. 긴급 알림 — 보호자 폰 소리/진동/무음 설정 존중 (기타)
- `FamilyNotifyPlugin.kt`: **`getRingerMode()`** 추가(`normal`/`vibrate`/`silent`) · 긴급 채널 **`senior_family_emergency_v2`** 로 갱신, `USAGE_ALARM` → **`USAGE_NOTIFICATION_RINGTONE`**(알림 음량·벨소리 모드를 따름). 옛 채널 `senior_family_emergency` 삭제.
- `js/app.js`: APK 환경은 `FamilyNotify.getRingerMode()` 확인 후 — **`normal`=사이렌 소리+진동 반복 / `vibrate`=진동만 반복(Web Audio 미재생) / `silent`=전체 화면 빨간 표시만(소리·진동 없음)**. 웹 환경은 기존 Web Audio 사이렌+진동 유지 + 안내 1줄 `웹에서는 OS 진동 모드를 감지하지 못할 수 있어요.`

### 9. 소소한 다듬기
- 경과 문구 `5시간 전 15분` → **`5시간 15분 전`**.
- SW 캐시 **`senior-family-test-v021`** · 앱 **versionCode 8 / versionName `0.2.1`**.

---

## 데이터 구조 (Cloud Firestore · 프로젝트 `seniortable-family` · 테스트 모드 2027-01-23까지)

| 경로 | 필드 |
| --- | --- |
| `families/{roomId}/messages/{id}` | `from`(`elder`/`family`), `text`, `targets`, `createdAt`, `readBy`, `senderName`, `senderRole`, `senderId`, `replyToId` |
| `families/{roomId}/members/{id}` | `id`, `rel`, `name`, `phone`, `active`, `order`, `createdAt`, `updatedAt` |
| `families/{roomId}/settings/profile` | `parentRole`, `parentPhone`, `reportTimes`, `inactiveHours`, `minUses`, `updatedAt` |
| `families/{roomId}/activity/{yyyy-mm-dd}` | `date`, `count`, `firstAt`, `lastAt`, `items` |
| `families/{roomId}/reports/{yyyy-mm-dd}` | `date`, `slot`, `count`, `firstAt`, `lastAt`, `summary`, `comment`, `generatedAt` |
| `families/{roomId}/emergencies/{id}` | `id`, `createdAt`, `status`, `ackBy`, `ackAt`, `senderName` |

- 공개 설정: `js/cloud-config.js` · SDK: Firebase compat 10.12.5 번들(`vendor/`).
- 로드 실패·오프라인·`?cloud=0` 이면 로컬 모드(localStorage + 데모 시드). `?room=<코드>`, `?mode=native`, `?view=elder|family|both`.

## 구조

| 경로 | 내용 |
| --- | --- |
| `index.html` | 단일 페이지(어르신 화면 + 가족 앱 + 긴급 사이렌/팝업) |
| `css/style.css` | 레트로 퓨처리즘 디자인 · 아코디언 · 미리보기 안내 · APK(native) 모드 |
| `js/app.js` | 3탭 · 어르신 흐름(자동 STT · 중복 방지) · 긴급 사이렌(벨소리 모드) · 매일 리포트 · Firestore 동기화 |
| `manifest.webmanifest`, `sw.js` | PWA 메타 · SW 캐시 `senior-family-test-v021` |
| `tools/verify_v021.py` | 로컬 Playwright 자동 검증(4뷰포트 · STT 시뮬레이션 · 아코디언 · 자동 STT · 벨소리 모드 3분기 · APK 목) |
| `tools/e2e_firestore_v021.py` | 실제 Firestore E2E(임시 방 `gd-e2e-v021-…` · 끝나면 문서 전부 삭제) |
| `tools/live_check_v021.py` | 라이브 배포 페이지 확인(자산 해시 · 루트 index 무변경 · 실시간 연결) |

Android 프로젝트: `work/android_build_family_v010/` (Capacitor 6 · `com.gdynamics.seniorfamily` · `시니어테이블 가족`)
네이티브 플러그인: `FamilyStt`(STT 전용 · 전체 문장 덮어쓰기), `FamilyNotify`(안부 알림 + **긴급연락 채널 `senior_family_emergency_v2` · showEmergency · vibrate/stopVibrate · cancelEmergency · getRingerMode**), `FamilyTts`, `FamilyShell`.
빌드 스크립트: `work/build_family_apk_v021.py`.

## 실행 · 검증

```bash
cd family-app-test-20261224
python3 -m http.server 8080            # http://localhost:8080/index.html
python3 tools/verify_v021.py           # 로컬 자동 검증 → screenshots/검증결과_v021.json
python3 tools/e2e_firestore_v021.py    # 실제 Firestore E2E(임시 방) → downloads/2026-12-24_가족앱_v021/Firestore_E2E_v021.json
python3 tools/live_check_v021.py       # 배포 후 라이브 확인
```

## 테스트 한계 · 실기기 확인 필요
- **앱 완전 종료 시 백그라운드 FCM 푸시 미연결** — 앱이 열려 있을 때만 수신·상단 알림·사이렌이 울립니다.
- **벨소리 모드 연동**(`getRingerMode`, `senior_family_emergency_v2`)은 실기기에서 진동/무음 모드로 어르신 [긴급연락]을 보내 **소리·진동이 모드에 맞게** 동작하는지 확인해야 합니다.
- **STT 중복 수정**은 Chrome Web Speech 이벤트 패턴을 시뮬레이션으로 검증했습니다. 실제 기기 인식 서비스(제조사 STT)에 따라 문장 길이·결과 형식이 다를 수 있습니다.
- **`tel:` 전환**은 APK 에서 `FamilyShell.openExternal` 로 시도합니다.
- Firestore 는 테스트 모드(2027-01-23까지).
