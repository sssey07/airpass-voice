/* 시니어테이블 가족 — Firebase 실시간 가족방 공개 설정
   · 프로젝트: seniortable-family (무료 Spark 플랜, Cloud Firestore asia-northeast3 서울)
   · 아래 firebaseConfig 는 웹 SDK 용 공개 클라이언트 값입니다(비밀번호·토큰 아님).
     접근 제어는 Firestore 보안 규칙(현재 테스트 모드 ~2027-01-23)으로 합니다.
   · 데이터 구조: families/{roomId}/messages/{msgId}
   · 로드 실패·오프라인·권한 오류 시 앱은 자동으로 기존 로컬 모드로 동작합니다. */
window.FAMILY_CLOUD_CONFIG = {
  defaultRoomId: 'gd-demo-01',
  firebaseConfig: {
    apiKey: 'AIzaSyAXV6BcCUKNYyk5ftvGanp8PRuy0FYOa68',
    authDomain: 'seniortable-family.firebaseapp.com',
    projectId: 'seniortable-family',
    storageBucket: 'seniortable-family.firebasestorage.app',
    messagingSenderId: '643165071909',
    appId: '1:643165071909:web:091c0964e55f747ed1edcc'
  }
};
