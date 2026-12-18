# 🌐 한국 영문주소 변환기 (Korean Address → English & ZIP Code)

한국 도로명·지번 주소를 검색하면 **공식 도로명주소 DB**로 **영문 주소**와 **5자리 우편번호(국가기초구역번호)**를 바로 변환해 주는 무료 정적 웹사이트입니다.

- **라이브 사이트**: https://maxkimys-prog.github.io/kr-address-converter/
- **저장소**: https://github.com/maxkimys-prog/kr-address-converter
- **Google AdSense 게시자 ID**: `ca-pub-1898595208920165`

별도 백엔드·서버·유료 API 키 없이 100% 브라우저에서 동작하며, GitHub Pages로 서빙됩니다.

## 주요 기능

1. **공식 DB 실시간 주소·우편번호 조회 (원문 100% 그대로)**
   - Kakao(다음) 우편번호 서비스 `postcode.v2.js`를 페이지에 내장(embed)했습니다.
   - API가 돌려준 `roadAddressEnglish`, `jibunAddressEnglish`, `zonecode`(5자리), `sidoEnglish`, `sigunguEnglish`, `roadnameEnglish`, `buildingName`, `roadAddress`, `jibunAddress`를 **임의로 변형하지 않고 원문 그대로** 표시·복사합니다.
   - `Full English Address` = (상세주소 변환값) + `, ` + `roadAddressEnglish` 원문. `Address Line 1` = `roadAddressEnglish`의 도로명 부분. `City` = `sigunguEnglish`, `State/Province` = `sidoEnglish`.
   - `buildingName`은 API가 한글만 제공하므로 원문 그대로 별도 표시하고, 로마자 표기는 **참고용(비공식)**으로만 제공합니다. ‘건물명 추가’ 체크박스(기본 꺼짐)를 켤 때만 Address Line 1·전체 주소에 로마자 참고값을 덧붙입니다.
   - 위젯을 불러올 수 없는 환경(광고 차단·오프라인 등)에서는 **수동 입력** 폼으로 같은 변환·복사 기능을 이어서 사용할 수 있습니다.

2. **상세주소(동·호·층) 영문 자동 변환** — 주소정보누리집(행정안전부)·UPU 표기 기준
   - `506동 803호` → 한국식 `506-dong 803-ho` (원칙 표기) / 해외배송식 `Unit 803, Bldg 506`
   - `2층` → `2F`, `지하1층` → `B1` (행정안전부 허용 영어식), `506-803` → `506-dong 803-ho` / `Unit 803, Bldg 506`
   - `가동 101호` → `Ga-dong 101-ho`, `지하101호` → `B101-ho` / `Unit B101`
   - 이미 영문으로 적힌 상세주소(`Unit 803, Bldg 506`, `2F`, `B1`, `506-dong 803-ho`)도 인식해 두 형식으로 정리합니다.

3. **칸별 원클릭 복사** (해외직구·배송·서류 양식용)
   - Full English Address
   - Address Line 1 (Street + Building) / Address Line 2 (동·호수, 한국식 ↔ 해외배송식 선택)
   - City (`sigunguEnglish`) / State·Province (`sidoEnglish`)
   - Postal / ZIP Code (`zonecode`, 5자리)
   - Country (`Republic of Korea`, `South Korea` 별도 복사 버튼)
   - 추가 정보: Road Address(English), Jibun Address(English), Road Name, Building Name, Sigungu/Sido(English), 한국어 도로명·지번 주소

4. **최근 검색 기록**
   - localStorage 키 `krAddressConverter.recent.v1`에 최대 8건 저장 → 칩 클릭으로 재선택, ‘기록 지우기’로 삭제.

5. **SEO**
   - `<title>`, meta description/keywords, canonical, Open Graph/Twitter, JSON-LD(`WebApplication` + `FAQPage`), `robots.txt`, `sitemap.xml`, `favicon.svg`, `assets/og-image.png`.

## 광고 슬롯 구성

### Google AdSense (`ca-pub-1898595208920165`)

`<head>`에 AdSense 스크립트가 있고, 페이지 전체에 7개 광고 슬롯이 있습니다. (모두 `data-ad-client="ca-pub-1898595208920165"`)

| 슬롯 | 위치 | 크기/형식 | 광고 단위 이름 | 실제 `data-ad-slot` |
|---|---|---|---|---|
| 상단 리더보드 | 헤더 아래 | 728×90 (`horizontal`, 반응형) | kr-address 상단 리더보드 (반응형) | `8808271069` |
| 좌측 스카이스크래퍼 | 데스크톱 좌측 사이드바 | 160×600 고정 | kr-address 좌측 스카이스크래퍼 160x600 | `3198374240` |
| 우측 스카이스크래퍼 | 데스크톱 우측 사이드바 | 160×600 고정 | kr-address 우측 스카이스크래퍼 160x600 | `7882202209` |
| 인피드 1 | 검색 카드 아래·결과 위 | 반응형 (`auto`) | kr-address 인피드 1 (결과 위) | `9021546566` |
| 인피드 2 | 결과 아래 | 반응형 (`auto`) | kr-address 인피드 2 (결과 아래) | `4643317851` |
| 인아티클 | 사용법·예시 아래 | 반응형 (`auto`) | kr-address 인아티클 (사용법 아래) | `3006802552` |
| 하단 배너 | 푸터 위 | 728×90 (`horizontal`, 반응형) | kr-address 하단 배너 (반응형) | `2623979973` |

> **애드센스 콘솔 상태 (2026-12-18)**
> 1. AdSense 콘솔 → 사이트에 도메인 `maxkimys-prog.github.io`를 추가하고 소유권 확인을 마쳤습니다. (AdSense는 하위 경로 URL이 아닌 도메인 단위로 등록되며, `github.io`는 공개 접미사 목록에 있어 `maxkimys-prog.github.io`가 사이트 단위가 됩니다.)
> 2. 루트 도메인 소유권 확인·`ads.txt` 게시를 위해 별도 저장소 [`maxkimys-prog/maxkimys-prog.github.io`](https://github.com/maxkimys-prog/maxkimys-prog.github.io)를 만들어 `ads.txt`(`google.com, pub-1898595208920165, DIRECT, f08c47fec0942fa0`)와 AdSense 확인 코드가 들어간 루트 페이지를 게시했습니다. (AdSense Ads.txt 상태: 승인됨)
> 3. 사이트 검토 요청을 접수했습니다. 검토가 끝나 광고 게재가 승인되면 위 실제 슬롯 코드로 광고가 자동으로 채워집니다.
> 4. 광고가 채워지기 전에는 점선 박스 + “광고 영역 · 728×90 리더보드” 같은 플레이스홀더가 보이고, 실제 광고가 채워지면(`data-ad-status="filled"`) 자동으로 숨겨집니다.

### 쿠팡 파트너스 배너·추천 상품 위젯 (`partners.js`)

`partners.js` 한 곳에서 슬롯별 코드를 관리합니다. 빈 슬롯은 주황 점선의 깔끔한 안내(플레이스홀더) 영역으로 표시됩니다.

| 슬롯 `data-cp-slot` | 위치 | 기본 상태 |
|---|---|---|
| `cp-top` | 검색 카드 아래 · 상단 추천 상품 배너 | 캐러셀 위젯 `id 1062610` (680×140, trackingCode `AF9301144`) |
| `cp-infeed` | 결과 아래 · 인피드 추천 상품 위젯 | 캐러셀 위젯 `id 1062610` (680×140) |
| `cp-bottom` | 페이지 하단 · 추천 상품 배너 | 캐러셀 위젯 `id 1062610` (680×140) |
| `cp-side-1` | 데스크톱 좌측 사이드바 (160px) | 다이나믹 배너 `id 1068933` (160×600, 카테고리 베스트/생활용품) |
| `cp-side-2` | 데스크톱 우측 사이드바 (160px) | 다이나믹 배너 `id 1068933` (160×600, 카테고리 베스트/생활용품) |

- `trackingCode: 'AF9301144'` 와 위젯 `id: '1062610'` 은 julietsix.tistory.com 에서 사용 중이던 쿠팡 파트너스 코드를 그대로 가져온 것입니다.
- 사이드 배너 2종은 쿠팡 파트너스 콘솔에서 발급한 다이나믹 배너 `id 1068933`(배너 제목 "주소변환기 사이드 배너 160x600", 카테고리 베스트 · 생활용품, 160×600)의 자바스크립트 태그를 `partners.js`의 `cp-side-1`/`cp-side-2`에 위젯으로 반영한 것입니다. 다른 코드로 바꾸려면 `html` 값에 콘솔에서 복사한 `<iframe …>` 또는 `<a …><img …></a>` 코드를 붙여넣으면 됩니다.
- 위젯은 컨테이너 폭이 위젯 너비보다 좁으면(모바일) 자동으로 비율을 맞춰 축소(`transform: scale`)하므로 가로 스크롤이 생기지 않습니다.
- 쿠팡 파트너스 위젯 코드는 `https://ads-partners.coupang.com/g.js` 를 동적으로 불러와 `new PartnersCoupang.G({ … , container })` 로 각 슬롯에 렌더링합니다.
- 쿠팡 파트너스 콘솔(2026-12-18): 내 정보 관리 → 웹사이트 목록에 `https://maxkimys-prog.github.io/kr-address-converter/`를 추가·저장했습니다.

## 파일 구조

```
index.html         메인 페이지 (검색·결과·사용법·FAQ, AdSense 7개·쿠팡 파트너스 5개 슬롯, JSON-LD)
privacy.html       개인정보처리방침
styles.css         반응형 스타일 (데스크톱 3컬럼 + 모바일 1컬럼)
app.js             주소 정규화·상세주소 변환·복사·최근 검색·Kakao Postcode embed·쿠팡 파트너스 렌더링
partners.js        쿠팡 파트너스 추적코드/위젯/iframe 설정
favicon.svg        파비콘
assets/og-image.png  Open Graph 이미지 (1200×630)
robots.txt         크롤링 허용 + 사이트맵
sitemap.xml        사이트맵
.nojekyll          GitHub Pages Jekyll 처리 생략
```

## 배포 (GitHub Pages)

`main` 브랜치 루트를 그대로 서빙합니다. 수정 후 아래처럼 푸시하면 1~2분 내 반영됩니다.

> GitHub Pages는 정적 파일을 캐시하므로, `styles.css`·`app.js`·`partners.js` 를 수정한 뒤에는 `index.html` 끝의 `?v=20261218a` 같은 버전 쿼리를 올려 주세요. (같은 주소로 다시 방문해도 새 파일을 바로 받습니다.)

```bash
git add -A && git commit -m "update" && git push origin main
```

## 검증 기록 (2026-12-18, 라이브 GitHub Pages에서 실제 확인)

### 1) 공식 영문주소 원문 100% 일치 검증
실제 Kakao 우편번호 위젯에서 주소를 선택한 뒤, 화면·복사 필드 값과 위젯이 반환한 원본 `data` 객체를 비교했습니다.

| 검색어 | zonecode | roadAddressEnglish (원문) | 일치 항목 |
|---|---|---|---|
| 서울 강남구 테헤란로 152 | 06236 | `152 Teheran-ro, Gangnam-gu, Seoul, Republic of Korea` | roadEn·jibunEn·zonecode·sidoEn·sigunguEn·roadnameEn·buildingName 모두 원문 일치 |
| 경기 성남시 분당구 판교역로 166 | 13529 | `166 Pangyoyeok-ro, Bundang-gu, Seongnam-si, Gyeonggi-do, Republic of Korea` | 동일 7개 필드 원문 일치 |
| 서울 중구 세종대로 110 | 04524 | `110 Sejong-daero, Jung-gu, Seoul, Republic of Korea` | 동일 7개 필드 원문 일치 |

### 2) 상세주소 변환 테스트 (19건 전부 통과)
`506동 803호`→`506-dong 803-ho`/`Unit 803, Bldg 506`, `2층`→`2F`, `지하1층`→`B1`, `101동 202호 3층`→`101-dong 202-ho 3F`/`Unit 202, Bldg 101, 3F`, `3층 302호`→`3F 302-ho`/`Unit 302, 3F`, `506-803`→동·호 변환, `가동 101호`→`Ga-dong 101-ho`/`Unit 101, Bldg Ga`, `지하101호`→`B101-ho`/`Unit B101`, 영문 입력(`Unit 803, Bldg 506`, `2F, 506-dong 803-ho`) 재인식 포함.

### 3) 라이브 동작 확인
- `https://maxkimys-prog.github.io/kr-address-converter/` HTTP 200 OK
- 검색→선택→상세주소 입력→형식 토글(한국식/해외배송식)→‘건물명 추가’ 옵션→칸별 복사(클립보드·토스트) 정상
- ‘다른 주소 검색’으로 위젯 재마운트 후 2·3번째 주소 연속 검색 정상
- 최근 검색(localStorage) 칩 클릭 복원·중복 정리 정상
- 데스크톱(1920px) 3컬럼 + 390px 모바일(iframe 뷰포트) 레이아웃, 쿠팡 파트너스 캐러셀 모바일 자동 축소 정상

## 데이터 출처

- 주소·우편번호: Kakao(다음) 우편번호 서비스 (`https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js`) — 행정안전부 도로명주소 DB 기반
  - 참고: 기존 `t1.daumcdn.net` 주소는 2026-12-20 종료 예정 안내가 위젯에 표시되어, 공식 가이드의 현재 주소인 `t1.kakaocdn.net`을 사용합니다.
- 이 사이트는 정부·Kakao와 공식 제휴 관계가 없는 개인 운영 무료 도구입니다.
