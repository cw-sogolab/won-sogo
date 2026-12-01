/* 설치 때 한 번만 고치는 파일 (본판·개발판이 같이 씀).
 * API_URL.prod: 본판 서버 주소 (Supabase Edge Function api-prod)
 * API_URL.dev : 개발판 서버 주소 (api-dev). 주소가 /dev/ 로 열리면 이쪽을 씀
 * 비워 두면 서버 없이 예시 데이터로 도는 「미리보기 모드」로 열립니다. 주소 뒤에 ?demo 를 붙여도 미리보기 모드.
 */
window.SEISEKI_CONFIG = {
  API_URL: {
    prod: 'https://kzgjmpckgqfabyiphskg.supabase.co/functions/v1/api-prod',   // 본판 서버 (같은 데이터, 코드만 따로 — tools/promote.sh server 로 올린 것)
    dev: 'https://kzgjmpckgqfabyiphskg.supabase.co/functions/v1/api-dev'   // 개발판 서버
  }
};
