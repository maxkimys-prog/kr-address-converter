/*!
 * partners.js — 쿠팡 파트너스(제휴) 광고 설정
 * ---------------------------------------------------------------------------
 * index.html 의 각 슬롯([data-cp-slot])에 쿠팡 파트너스 배너/추천 상품 위젯을 채웁니다.
 *  - 코드가 비어 있거나 enabled:false 이면 슬롯은 깔끔한 안내(플레이스홀더) 영역으로 표시됩니다.
 *  - 슬롯 종류
 *      · widget : 쿠팡 파트너스 콘솔에서 발급받은 추천 상품 위젯
 *                 { type: 'widget', id: '위젯ID', template: 'carousel', width: '680', height: '140' }
 *                 (trackingCode 는 아래 coupang.trackingCode 를 사용)
 *      · html   : 파트너스 콘솔에서 복사한 배너/iframe 코드를 그대로 붙여넣기
 *                 { type: 'html', html: '<iframe src="..." width="160" height="600" frameborder="0" scrolling="no"></iframe>' }
 *                 또는 <a href="https://link.coupang.com/..."><img src="..."></a>
 * ---------------------------------------------------------------------------
 * 슬롯 위치
 *   cp-top      : 검색 카드 아래 · 상단 추천 상품 배너 (680×140 캐러셀)
 *   cp-infeed   : 변환 결과 아래 · 인피드 추천 상품 위젯 (680×140 캐러셀)
 *   cp-bottom   : 페이지 하단 · 추천 상품 배너 (680×140 캐러셀)
 *   cp-side-1   : 데스크톱 좌측 사이드바 (160px 폭, 다이나믹 배너 160×600)
 *   cp-side-2   : 데스크톱 우측 사이드바 (160px 폭, 다이나믹 배너 160×600)
 */
window.KR_PARTNERS_CONFIG = {
  coupang: {
    enabled: true,

    // 쿠팡 파트너스 추적 코드 (기존 julietsix.tistory.com 에서 사용 중인 코드)
    trackingCode: 'AF9301144',

    slots: {
      'cp-top': {
        type: 'widget',
        id: '1062610',
        template: 'carousel',
        width: '680',
        height: '140',
        tsource: ''
      },
      'cp-infeed': {
        type: 'widget',
        id: '1062610',
        template: 'carousel',
        width: '680',
        height: '140',
        tsource: ''
      },
      'cp-bottom': {
        type: 'widget',
        id: '1062610',
        template: 'carousel',
        width: '680',
        height: '140',
        tsource: ''
      },
      // 사이드 배너: 쿠팡 파트너스 콘솔 > 다이나믹 배너 > "주소변환기 사이드 배너 160x600"
      // (배너 ID 1068933, 카테고리 베스트/생활용품) 자바스크립트 태그를 위젯으로 렌더링합니다.
      // 원본 코드:
      // <script src="https://ads-partners.coupang.com/g.js"></script>
      // <script>new PartnersCoupang.G({"id":1068933,"template":"carousel","trackingCode":"AF9301144","width":"160","height":"600","tsource":""});</script>
      'cp-side-1': {
        type: 'widget',
        id: '1068933',
        template: 'carousel',
        width: '160',
        height: '600',
        tsource: ''
      },
      'cp-side-2': {
        type: 'widget',
        id: '1068933',
        template: 'carousel',
        width: '160',
        height: '600',
        tsource: ''
      }
    }
  }
};
