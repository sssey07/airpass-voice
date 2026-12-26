# 시니어테이블 가족 — 가족 앱 · 어르신 화면 (v5.5.19)

시니어테이블 가족앱 **v5.5.19** — `건강 체크 기록 (OCR)` 카드에 **[📊 기준치 보기 ▾]** 토글을 더해, 혈압·혈당·체온의 **전체 기준치 비교표**를 펼쳐 보고 **현재 측정값이 속한 구간을 색으로 강조(← 현재)** 해 보여 준다. (v5.5.18 · v5.5.17 · v5.5.16 · v5.5.15 · v5.5.13 기능 전부 유지)

- 테스트 페이지: https://sssey07.github.io/airpass-voice/family-test/
- 기존 할머니비서 화면(https://sssey07.github.io/airpass-voice/)은 그대로이며 이 페이지는 `family-test/` 하위에만 있습니다.
- 디자인: 지 다이내믹스 **‘레트로 퓨처리즘’** — 크림 · 세이지 그린 · 웜 브라운 · 앰버 · 긴급 레드
- APK: `downloads/시니어테이블_가족앱_v5.5.19_20261226.apk` (versionCode 19 / 5.5.19)
- 내장(시니어테이블 메인 v5.5.19 `family/`) = 이 소스와 바이트 일치

---

## v5.5.19 변경점 (핵심)

1. **[📊 기준치 보기 ▾] 토글** — `건강 체크 기록 (OCR)` 각 카드(혈압·혈당·체온)에 접이식 전체 기준치 비교표(자체 HTML/CSS 텍스트·색 막대 표). 펼치면 현재 측정값 구간이 컬러로 강조되고 **`← 현재`** 표시. 펼침 상태는 기록 id 별로 유지. (체중은 기준치 없음 → 토글 없음)
2. **혈압 — 출처: 대한고혈압학회 진료지침 · 질병관리청** — 낮음 · 확인 필요(`수축기 90 미만 또는 이완기 60 미만`) / 정상혈압(`수축기 120 미만 그리고 이완기 80 미만`) / 주의혈압(`수축기 120~129 그리고 이완기 80 미만`, 앰버) / 고혈압 전단계(`수축기 130~139 또는 이완기 80~89`, 주황) / 고혈압 1기 (높음)(`수축기 140~159 또는 이완기 90~99`, 빨강) / 고혈압 2기 (매우 높음)(`수축기 160 이상 또는 이완기 100 이상`, 크림슨). 참고: 가정혈압은 진료실보다 낮아 135/85 이상을 높게 보며, 맥박은 60~100 회/분 참고. **122/76 → 주의혈압.**
3. **혈당 — 출처: 대한당뇨병학회 진료지침** — 저혈당 주의(`70 mg/dL 미만`) / 정상혈당(`공복 100 미만 · 식후 2시간 140 미만`) / 당뇨병 전단계 (주의)(`공복 100~125 · 식후 2시간 140~199`) / 높음 · 확인 필요(`공복 126 이상 · 식후 2시간·무작위 200 이상`). 참고: 식전·식후 여부에 따라 기준이 다릅니다(단일 수치는 70~139 정상혈당, 140~199 당뇨병 전단계, 200 이상 높음 표시).
4. **체온 — 출처: 질병관리청 국가건강정보포털 · 국립암센터** — 낮음 (저체온 주의)(`36.0℃ 미만`) / 정상(`36.0~37.2℃`) / 미열 · 주의(`37.3~37.9℃`) / 발열(`38.0℃ 이상`). 참고: 고막/직장 38.0℃↑ · 구강 37.5℃↑ · 겨드랑이 37.2℃↑ 발열 참고.
5. 모든 비교표 바로 아래에 `※ 의료기기가 아닌 일상 참고·도움용이며, 정확한 진단은 의료진과 상의하세요.` 고정 표시 + 하단 출처 1줄. 서비스 워커 캐시 `senior-family-test-v5519` · 버전 표기 v5.5.19.

---

## v5.5.18 변경점 (핵심)

1. **상세 시트 캡처 사진 좌우 잘림 수정 (`#vitalDetail .vd-capture`)** — `object-fit: cover` → **`object-fit: contain`** + `object-position: center center` + 따뜻한 아이보리 배경(`#F6EFE2`). 4:3 박스(`aspect-ratio: 4 / 3` · `width: 100%`) 안에 전체 이미지가 그대로 들어와 옛 합성 이미지(520×340)의 좌우 글자가 잘리지 않는다.
2. **신규 얼굴 단독 캡처(v5.5.17+, 480×360)** — 4:3 비율이라 contain 에서도 박스를 꽉 채워 이전과 같은 크기·선명도로 보인다.
3. 서비스 워커 캐시 `senior-family-test-v5518` · 버전 표기 v5.5.18.
4. 그 외(v5.5.17 통합 펼침 메뉴 · 중요확인 알림 · 얼굴 사진 · 빈 항목별 이용 내역 숨김 등) 기능 회귀 없음.

---

## v5.5.17 변경점 (핵심)

1. **건강 체크 통합 펼침 메뉴(`#healthAcc`)** — `오늘의 안면 활력 체크`(얼굴 썸네일 + 단계·종합 점수·시각 1~2줄)와 `건강 체크 기록 (OCR)`(최신 수치 1줄 또는 `아직 OCR로 보낸 건강 체크 기록이 없어요.`)를 한 카드로 묶어, 홈 리포트 카드 아래에 간결하게 배치. 각 항목 우측에 고정된 **`[자세히 보기]`** 버튼(카드 중간에 떠 있지 않음).
2. **펼치기/접기(`▾ 펼치기` / `▴ 접기`)** — 펼치면 `최근 기록 · 안면 활력 체크`(최근 5건)와 `건강 체크 기록 (OCR) · 전체` 목록을 보여 주고, 안면 활력 기록은 눌러서 상세 시트를 연다. 기본은 접힘.
3. **건강정보 도착 중요 알림** — `families/{roomId}/vital_results` · `health_ocr` 구독에서 **새 문서가 도착하면** 홈 상단 강조 배너 **`중요확인 : "{이름}님이 건강정보를 보내셨습니다"`**(`appendNim` 중복 `님` 방지) + `확인하기`(해당 상세로 이동)/`닫기`, 그리고 Android 네이티브 `FamilyNotify.show` 로컬 알림(권한 시)도 표시. **초기 로드의 과거 기록(baseline 이전)으로는 울리지 않는다.**
4. **상세 시트(`#vitalDetail`) 캡처 사진** — 얼굴 사진만 **카드 폭 100% · 4:3 · `object-fit: cover` · 둥근 모서리**로 크게 표시. 수치 정리 표는 바로 아래 `측정 결과 정리` 카드가 담당.
5. **오늘의 이용 리포트 상세** — `항목별 이용 내역` 은 실제 이벤트 기록이 있을 때만 표시(비어 있으면 섹션 자체를 숨김).
6. 데이터는 시니어테이블 메인 v5.5.17 이 Firestore 에 기록 → 가족앱이 실시간 구독(오프라인·로컬 모드에서는 마지막으로 받은 목록을 localStorage 에서 표시).

---

## v5.5.16 변경점 (핵심)

1. **`오늘의 안면 활력 체크` 섹션 (홈·리포트)** — `families/{roomId}/vital_results` 실시간 구독(최근 20건). 최신 기록의 단계·종합 점수·측정 시각·캡처 썸네일·핵심 4지표 요약 + `자세히 보기 →` + `최근 기록` 목록(최근 5건, 눌러서 열람).
2. **상세 시트(`#vitalDetail`)** — 부모님 **캡처 사진**, **측정 시각**, **메일과 동일한 정리 항목 표**(종합 상태 · 심박·이완도 · 호흡 리듬 · 눈 깜빡임·피로 · 표정·교류 활력 · 상체 정렬·자세 · 시선 반응 체크 · 교감·부교감 신경 균형 · 측정 시각), 안내 문장·음성 안내 문구·시선 반응 체크 해설.
3. **`건강 체크 기록` 섹션** — `families/{roomId}/health_ocr` 구독(최근 20건). OCR 시험판으로 전송된 **혈압(수축기/이완기/맥박) · 혈당(mg/dL) · 체온(°C) · 체중(kg)** 수치를 **`[OCR 시험판]`** 배지와 함께 표시.
4. 데이터는 테이블 스마트 활력테이블 v5.5.16 이 Firestore 에 기록 → 가족앱이 실시간 구독(오프라인·로컬 모드에서는 마지막으로 받은 목록을 localStorage 에서 표시).
5. v5.5.15(카드별 이용 시간·활동 포인트 리포트 · 오늘 온 안부 색 구분) · v5.5.13(말로 전하기 개편 · 마지막 수신 메시지 상대시간) 기능 회귀 없음.

---

## v5.5.15 변경점 (핵심)

1. **`카드별 이용 시간` 섹션** — 오늘의 이용 리포트 / 지난 이용 리포트 상세에 4개 카드 고정 순서로 크게 표시: `큰글씨 TV 리모컨` · `오늘의 건강체크` · `두뇌 튼튼 놀이` · `할머니비서 대화하기` (이용 시간 `N분 M초`/`M초` · 진입 `N회` · 비중 막대).
2. **`활동 포인트` 섹션** — `오늘 +X P` · `누적 Y P` 크게 표시 (테이블 `maeumon_special_points_v1` 의 누적 포인트·당일 증가분).
3. 데이터 출처: 테이블 메인 `card-usage.js` 가 기존 `families/{roomId}/activity/{YYYY-MM-DD}` 문서에 `cards` · `points` 필드를 안전 병합(`updateMask`)으로 기록 → 가족앱 실시간 구독. 기존 `count`/`items`/`firstAt`/`lastAt` 등은 그대로.
4. 과거 기록에 `cards` 필드가 없으면 `카드별 집계 도입 전 기록`으로 차분히 표시(오류·깨짐 없음).
5. **받은 안부 오늘 온 메시지 색 구분** — 오늘(로컬 날짜) 수신 카드는 연민트 `#EDF6F0` 배경 + 좌측 세이지 `#3D6B52` 강조 테두리 + 은은한 `오늘` 뱃지. 어제 이전은 기존 기본 카드색 유지. `(확인함)`/`(미확인)` · `마지막 수신 메시지` 상대 시간은 그대로.
6. 내장(embed=1)으로 열렸을 때만 `../card-usage.js` 를 동적으로 불러와 카드 이용 시간 추적을 이어 간다(단독 가족앱은 미로드).

---

## v5.5.13 변경점 (핵심)

1. **말로 전하기 화면 — 좌상단 `< 처음으로` 버튼 삭제** (`eStepTalk` 의 `#talkBack` 제거).
2. **2×2 우하단 = 알림(종) 아이콘 + 안 읽은 메시지 숫자 배지 + `메시지 확인하기`** — `#eTalkMsgBtn` · `#eTalkMsgBadge`(안 읽은 가족 메시지 0건이면 배지 숨김 · 99+ 표시). 누르면 최신 메시지 화면(어르신 메인: 최신 안부 카드 + 말로 전하기 + 받은 안부 확인 / 홈으로 돌아가기)으로 이동.
3. **`< 뒤로가기` 버튼을 하단 바 영역(보낼 사람 고르기 위)으로 이동** — `.e-talk-bottom` 안 `.e-talk-back-low`. 누르면 **메인 UI**로 이동(내장 모듈 `embed=1` 은 실제 메인 UI `../index.html` · 단독 웹은 홈(4카드) 화면).
4. **최신 메시지 화면 최신 안부 카드** — 보낸 사람/본문과 우측 시각 사이 빈 공간에 **`마지막 수신 메시지`** 라벨 + **큰 상대 시간**(21px 세이지 그린) 표시(`#eLatestRel` / `#eLatestRelTime`).
5. **받은 안부 목록 최상단(가장 최신) 메시지 옆**에도 같은 `마지막 수신 메시지` + 큰 상대 시간 표시(`.e-inbox-rel`).
6. **상대 시간 규칙** — 5분 미만 `방금 전` · 5분 이상 ~ 1시간 미만 `00분 전`(예: `12분 전`) · 1시간 이상 `0시간 00분 전`(예: `1시간 5분 전`). 열려 있는 동안 **30초 간격 자동 갱신**(`refreshRelTimes`).
7. **`홈으로 돌아가기`** → 메인 UI · **`받은 안부 확인`** → 받은 안부 목록(기존 동작 유지).

---

## v5.5.12 변경점 (핵심)

1. **글자 잘림 수정** — `오늘의 테이블 이용 리포트` 3칸(`이용 횟수`/`첫 이용`/`마지막 이용`)의 시각을 `오전`/`오후` 라벨과 `11:46` 숫자로 나눠(2줄 줄바꿈 허용) 칸 너비에 맞춰 글자 크기가 자동 조절(`clamp + cqi`)되게 바꿔 `오전 11:...` 같은 말줄임 표시를 제거. 홈·리포트 전반의 `text-overflow: ellipsis`(페이지 타이틀·지난 리포트 요약·최근 안부 미리보기)도 줄바꿈으로 변경.
2. **오늘의 리포트 `자세히 보기 →`** — `오늘 테이블을 N회 이용하셨어요.` 행 우측(점선 위)에 최근 안부 `대화 보기 →`와 같은 스타일로 추가. 누르면 상세 시트: 날짜 · 총 이용 횟수 · 첫/마지막 이용 시각 · 항목별 이용 내역(건수·비중) · 최근 활동 타임라인 · 중립 안내.
3. **지난 리포트 `자세히 보기 →`** — 각 지난 리포트 행 우측에 추가. 누르면 그 날짜의 총 이용 횟수 · 첫/마지막 이용 시각 · 항목별 내역(activity 의 items, 없으면 리포트 summary 기준) · 최근 활동 · 중립 안내.
4. 상세 시트는 `< 뒤로가기` · `닫기` · `ESC`로 홈·리포트에 복귀. 실제 저장된 activity/reports 값만 표시(가짜 수치 없음).
5. **긴급연락 확인 후 응급 해제** — 보호자가 긴급연락 `[확인]`을 누르면(`status: ack`) 홈·리포트의 빨간 `긴급연락이 왔어요`/`긴급 연락 발생` 카드가 해제되고 정상 상태(`이용 확인됨` 등)로 복귀. 보조 줄에 `긴급연락 확인 완료 · 오후 12:52 (딸 김지민)` 이력만 표시. 탭 전환·새로고침·재진입에도 유지되며, 새 미확인 긴급연락이 오면 다시 빨간 응급 카드·알람·사이렌이 동작.

---

## v5.5.11 변경점 (핵심)

1. **받은 안부 카드 `(확인함)` / `(미확인)`** — 카드 우측 하단에 `readBy` 의 `elder` 기준으로 표기 (확인함=세이지 그린 · 미확인=앰버/코랄). 목록 진입 직후에는 `(미확인)` → 자동 읽음 처리 후 `(확인함)` 으로 전환.
2. **받은 안부 플로팅 `< 뒤로가기`** — 스크롤과 무관하게 항상 보이는 버튼. 누르면 말로 전하기(답장)로 이동. 메인 → 문자 확인하기 → 뒤로가기(말로 전하기) → 홈 아이콘(메인) 순환.
3. **말로 전하기 우측 하단 홈 아이콘** — [보낼 사람 고르기] 오른쪽 둥근 크림·브라운 테두리 홈 아이콘. 누르면 시니어테이블 메인 UI 홈으로.
4. **다리건강** — 가운데 `+1` 성공/카운트 팝업 제거 · 상단 「다음 · 왼무릎!/오른무릎!」 안내만 · 좌우 대칭 커스텀 앉은 사람 무릎들기 SVG 아이콘.
5. `390px` 안부 상태 카드 제목 한 글자 줄바꿈 방지(`word-break: keep-all`) · 이름 끝 `님` 중복 호칭 방지(`appendNim`).

## v5.5.10 변경점 (핵심)

1. **가족앱 상단 연결 상태 실시간 연동(presence)** — `families/{roomId}/status/presence` (`online`, `lastHeartbeatAt`, `source: 'main' | 'elder-web'`, `updatedAt`). 메인 앱·family-test 어르신 화면이 10초마다 기록, 종료·백그라운드·페이지 닫힘 시 `online:false`. 가족앱은 `onSnapshot` + 10초 타이머로 28초 무응답/`online:false` → **"시니어테이블 전원이 꺼져있습니다"** (빨간 점). 새 방은 "시니어테이블 연결 대기 중".
2. **'딩동댕' 알림음** — Web Audio 합성 C5(523.25)→E5(659.25)→G5(783.99) · `localStorage seniortable.sound.volume`(0~100, 기본 80) 존중 · 첫 터치 unlock.
3. **테이블 사용자 정보 실시간 동기화** — `settings/profile` 의 `elderName` / `userDisplayName` / `parentRole`. 대화 어르신 말풍선 발신자 라벨·placeholder·홈 카드·어르신 화면 헤더·시니어테이블 메인 상단 이름까지 즉시 반영.
4. **말로 전하기 2×2** — 상단 `[말하기] | [이어서 말하기]` · 하단 `[다시하기] | [뒤로가기]`. 이어서 말하기는 기존 문장(anchor)을 유지하고 공백 하나로 새 문장을 결합(중복 제거 유지). Android `FamilySttPlugin` 침묵 여유 5000/4500/6000ms.
5. **메인 UI 알림** — 우측 상단(포인트 안내–시계 사이) 종 아이콘 + 숫자 배지 + 도착 팝업(`"{보낸사람}님에게서 메세지가 도착했습니다"` · 미리보기 · `[확인하기]` → 받은 안부 확인 페이지 · `readBy 'elder'`). 테이블이 꺼진 동안 온 미확인 메시지는 재시작 첫 로드에서 배지 + 최신 1건 팝업 + 딩동댕 시도(읽은 메시지는 제외). 2:1 선택 화면 `< 메인으로` 여백 수정.
6. **가족 홈 가독성·서브페이지 구분** — 상태별 색 대비(이용 확인됨=세이지 그린 / 안부 확인 권장=앰버 / 장시간 미이용·전원 꺼짐=코랄·레드), 핵심 숫자·제목 글자 확대, `홈·리포트` 대시보드 헤더 카드 + `대화`·`관리` 서브페이지 타이틀 바·배경 톤·활성 탭 인디케이터.
7. **앱 재진입 시 홈·리포트 시작** — `MainActivity.onNewIntent/onResume` 런처 진입(ACTION_MAIN) 감지 → `__sfGoHomeTab`(알림 딥링크는 예외). 웹/PWA도 초기·pageshow(persisted) 시 홈 탭.

---

---

## v5.5.9 변경점 (핵심)

### 1. 무료 백그라운드 상시 수신 — `FamilyKeepAliveService` (Android Foreground Service · dataSync)
- 화면 꺼짐·앱 백그라운드(최근 앱 전환)에서도 **WebView 타이머에 의존하지 않고** 네이티브 Kotlin 스레드가 Cloud Firestore REST로 가볍게 폴링.
  - `POST https://firestore.googleapis.com/v1/projects/seniortable-family/databases/(default)/documents/families/{roomId}:runQuery`
  - `structuredQuery`: `from` messages / emergencies · `where createdAt GREATER_THAN integerValue(lastSeenMs)` · `orderBy createdAt ASCENDING` · `limit 10`.
  - 새 글이 없으면 **반환 문서 0개**(요청 1번) → Spark 무료 일 읽기 한도 안에서 알뜰. 새 글이 있으면 `lastSeenMs`를 최대 `createdAt`으로 올려 다음 폴링은 0건.
  - 간격: **화면 꺼짐·백그라운드 6초**, 앱 포그라운드 10초. 네트워크 오류 시 2배 백오프(최대 60초).
- **수신 필터**: `SharedPreferences`(`senior_family_keepalive`)의 `roomId` · `role`(guardian/senior) · `myMemberId` · `myName` · `enabled` 기준
  - 내가 보낸 메시지(`senderId == myMemberId`) 제외 · 보호자는 어르신 글(`from == "elder"`) 중 `targets`가 `all`/내 id/내 이름인 것만 · 어르신은 가족 글만 · 긴급연락은 `status == "active"` 만 · `seenIds` 중복 방지.
- **벨소리 모드 연동**(`FamilyNotifyPlugin` 규칙 그대로): `NORMAL` 소리+진동 · `VIBRATE` 진동만(무음 채널 + 직접 진동) · `SILENT` 무음 배너만.
- **긴급 알림**: `senior_family_emergency_v2`(PRIORITY_MAX · CATEGORY_ALARM · heads-up · `setFullScreenIntent`) + 클릭 시 `MainActivity`로 `familyNotificationKind`(message/emergency)·`familyNotificationId` extra → 앱이 대화/홈 탭으로 바로 진입.
- **상단바 상시 알림(저중요도 무음)**: 채널 `senior_family_keepalive`(IMPORTANCE_LOW · 소리·진동 없음 · ongoing) — 제목 `시니어테이블 안심 연결 중 · 방 {roomId}` · 내용 `화면을 꺼도 안부·긴급 연락을 받아요` · 탭하면 앱 열림.
- **중복 방지**: 앱이 화면에 떠 있으면(`MainActivity.onResume/onPause` → `setAppForeground`) 네이티브 알림 발행을 쉬고 JS `onSnapshot`이 알림을 띄운다. JS가 받은 새 글 id는 `markSeen`으로 네이티브와 공유.
- **재부팅 자동 복귀**: `FamilyBootReceiver`(BOOT_COMPLETED / QUICKBOOT_POWERON / MY_PACKAGE_REPLACED) — `enabled == true`이고 방 코드가 있을 때만 재시작.
- **토글/종료**: `ACTION_STOP` 또는 `setEnabled({ enabled:false })` → 즉시 `stopForeground`+`stopSelf`, `enabled=false` 저장.
- **절전 예외**: `requestBatteryOptimizationExemption()` → `ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`(실패 시 배터리 최적화 목록 → 앱 상세 설정).
- **WAKE_LOCK**: 화면이 꺼졌거나 앱이 뒤로 가 있을 때만 PARTIAL_WAKE_LOCK 유지(화면 켜고 앱을 보고 있을 땐 해제).
- **권한**: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `WAKE_LOCK`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, `RECEIVE_BOOT_COMPLETED`, `USE_FULL_SCREEN_INTENT` 추가(기존 `POST_NOTIFICATIONS` 등 유지). 서비스는 `android:foregroundServiceType="dataSync"`.

### 2. JS ↔ Native 브리지 — `FamilyKeepAlive` 플러그인
- `syncConfig({ enabled, roomId, role, myMemberId, myName, parentRole })` — 앱 진입 · 방 코드 변경 · 내 정보 저장 · 보호자 목록 갱신 시 자동 호출(값이 바뀌었을 때만).
- `getStatus()` → `{ supported, running, enabled, ignoringBatteryOptimizations, roomId, pollIntervalSec, lastPollAt, lastError }`
- `setEnabled({ enabled })` · `setAppForeground({ foreground })` · `markSeen({ ids })` · `requestBatteryOptimizationExemption()`
- `FamilyNotify` 확장: `getLaunchIntent()` · `notificationTapped { id, kind }`.

### 3. 웹/앱 UI — `관리` → **`알림 · 긴급`** 아코디언 안 `백그라운드 상시 수신 (무료)` 카드
- ON/OFF 스위치(기본 ON · APK 전용), 상태 1줄(`실행 중 · 방 gd-demo-01` / `절전 예외 필요` / `꺼짐`), **`절전 예외 설정하기`** 버튼.
- 웹에서는 스위치 비활성 + `안드로이드 앱(APK) 설치 시 사용 가능해요` 안내.

### 4. 버전
- `versionCode 10 / versionName 5.5.9` · SW 캐시 `senior-family-test-v559` · 이전 v5.5.8 의 UI·TTS 톤(rate 0.86 · pitch 0.90)·아코디언 4개·가족방 코드·2:1 선택 화면 유지.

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
| `index.html` | 단일 페이지(관리 알림·긴급 안 `mgKeepAliveCard` 포함) |
| `css/style.css` | 레트로 퓨처리즘 디자인 · `.ka-card`/`.ka-switch` 상시 수신 카드 |
| `js/app.js` | 3탭 · FamilyKeepAlive 브리지(`syncKeepAlive`/`renderKeepAlive`/`bindNativeNotificationTap`) · v5.5.8 기능 전체 |
| `manifest.webmanifest`, `sw.js` | PWA 메타 · SW 캐시 `senior-family-test-v559` |
| `tools/verify_v559.py` | 로컬 Playwright 자동 검증(4뷰포트 · 상시 수신 카드 웹/APK 목 · 상태 전환 · 알림 클릭 탭 이동 · 정적/Kotlin 검사) |
| `tools/e2e_firestore_v559.py` | 실제 Firestore 실시간 E2E(임시 방 `gd-e2e-v559-…`, 끝나면 전부 삭제) |
| `tools/rest_keepalive_e2e_v559.py` | 네이티브 서비스와 같은 `structuredQuery` REST 실측 E2E(임시 방 `gd-e2e-v559-…`, 끝나면 전부 삭제) |
| `tools/live_check_v559.py` | 라이브 배포 페이지 확인(자산 해시 · 루트 index 무변경 · HTTP 200 · 실시간 연결) |

Android 프로젝트: `work/android_build_family_v010/` (Capacitor 6 · `com.gdynamics.seniorfamily` · `시니어테이블 가족`)
네이티브: `FamilyKeepAliveService.kt`(포그라운드 상시 연결) · `FamilyKeepAlivePlugin.kt`(브리지) · `FamilyBootReceiver.kt`(재부팅 복귀) · `FamilyNotify`/`FamilyTts`/`FamilyStt`/`FamilyShell`.
빌드 스크립트: `work/build_family_apk_v559.py` → `downloads/시니어테이블_가족앱_v5.5.9_20261224.apk`.

## 실행 · 검증

```bash
cd family-app-test-20261224
python3 -m http.server 8080            # http://localhost:8080/index.html
python3 tools/verify_v559.py           # 로컬 자동 검증 → screenshots/검증결과_v559.json
python3 tools/rest_keepalive_e2e_v559.py   # REST structuredQuery 실측 → downloads/2026-12-24_가족앱_v559/REST_E2E_v559.json
python3 tools/e2e_firestore_v559.py    # 실제 Firestore E2E(임시 방) → downloads/2026-12-24_가족앱_v559/Firestore_E2E_v559.json
python3 tools/live_check_v559.py       # 배포 후 라이브 확인
```

## 테스트 한계 · 실기기 확인 필요
- **에뮬레이터·실기기가 없어 화면 꺼짐/도즈 상태의 실제 수신은 자동 검증할 수 없었습니다.** REST `structuredQuery` 실측·APK 매니페스트·서명·dex·JS 목 상태 전환까지는 검증했습니다.
- **진짜 FCM 푸시가 아니라 포그라운드 서비스 폴링**입니다. 사용자가 설정에서 앱을 **강제 종료(강제 중지)**하면 Android가 서비스를 다시 띄우지 않으며, 재부팅 또는 앱 재실행 시 복귀합니다.
- 삼성/기기 배터리 최적화에서 살아남으려면 카드의 **`절전 예외 설정하기`**로 배터리 제한 없음을 허용해야 합니다.
- 읽기 한도(Spark 무료 50,000 읽기/일): 대기 폴링은 요청당 최소 1 read로 계산되어 **1대 기준 하루 약 1.4만~1.5만 reads** 수준입니다(6초 간격 24시간 = 14,400회). 보호자 폰을 3대 이상 상시 켜 두면 한도에 가까워질 수 있으니 필요 시 `FamilyKeepAliveService.POLL_BG_SEC`를 늘려 조정하세요.
- Android 15(API 35) 기기에서는 `dataSync` 포그라운드 서비스의 6시간/24시간 제한 정책이 적용될 수 있습니다(현재 targetSdk 34 기준 동작을 따름).
