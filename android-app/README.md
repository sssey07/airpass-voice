# 마음On 안드로이드 앱 (v2.3)

`www/` 의 마음On PWA(마음자리 · AIRPASS 말벗 · 큰 글씨 TV 리모컨)를 **Capacitor 6** 로 감싼 정식 안드로이드 앱입니다.
**USB-C IR 동글(Ocrustar/ElkSmart · Tiqiaa/ZaZa)** 을 폰에 꽂아 PC 없이 직접 TV 리모컨 신호를 보내고 학습할 수 있습니다.

## 구성

| 경로 | 내용 |
|---|---|
| `www/` | 마음On PWA 웹 자산 (`../maeum-on/` 과 같은 내용) |
| `android/app/src/main/java/com/maeumon/care/UsbIrPlugin.kt` | 안드로이드 `UsbManager` 기반 USB-C IR 네이티브 플러그인 (JS 이름 `UsbIr`) |
| `UsbIrProtocol.kt` | Ocrustar 프로토콜 순수 Kotlin 구현 (D226 허프만 · D552 펄스압축 · 학습 디코드 · NEC/Samsung32 파형 · 프로토콜별 버튼 코드) |
| `MainActivity.kt` | 플러그인 등록 + 웹뷰 `onPermissionRequest`(마이크 RECORD_AUDIO) 처리 |
| `app/src/main/res/xml/device_filter.xml` | Ocrustar(VID 0x045C 11종 PID) + Tiqiaa(0x10C4/0x045E · 0x8468) USB 필터 |
| `app/src/test/java/com/maeumon/care/UsbIrProtocolTest.kt` | `ocrustar_ir.py`(Python) 출력과 바이트 단위 일치 검증 테스트 |

## JS 플러그인 API (`window.Capacitor.Plugins.UsbIr`)

- `status()` — 연결된 동글 목록·칩셋·권한 상태
- `connect()` — 탐색 → (권한 없으면) USB 권한 요청(PendingIntent) → Bulk IN/OUT 오픈 → `FC FC FC FC` / `FA FA FA FA` 핸드셰이크
- `sendIr({ timings:[µs…], freq?, deviceType? })` — 타이밍 배열 그대로 송신 (학습한 신호 재송신용)
- `sendKey({ protocol, key })` — 기본 NEC/Samsung32 코드로 송신 (`protocol`: `samsung_707_ok`·`lg_tv`·`smb_universal`·`iptv_kt`·`iptv_sk`·`iptv_lgu` 등, `key`: `power`·`vol_up`·`1`·`ok`…)
- `learnIr({ timeoutMs? })` — 학습 모드 `FE FE FE FE` → 신호 수신 → `FD FD FD FD`, 타이밍 배열 반환
- `disconnect()` — 연결 해제

## 빌드 (GitHub Actions)

`.github/workflows/build-maeum-on-apk.yml` 이 `android-app/` 을 push 할 때마다 Node 20 + JDK 17 + Android SDK(34)로
`npx cap sync android` → `./gradlew testDebugUnitTest` → `./gradlew assembleDebug` 를 실행하고
`마음On_시니어케어_v2.3.apk` 를 Artifact 로 올립니다.

로컬 빌드:
```bash
cd android-app
npm install
npx cap sync android
cd android && ./gradlew testDebugUnitTest assembleDebug
```

앱 ID: `com.maeumon.care` · versionName `2.3` (versionCode 23) · minSdk 22 / targetSdk 34
