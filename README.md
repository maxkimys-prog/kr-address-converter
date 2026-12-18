# 🌐 한국 영문주소 변환기 (Korean Address → English & ZIP Code)

한국 도로명·지번 주소를 검색하면 **공식 도로명주소 DB**로 **영문 주소**와 **5자리 우편번호(국가기초구역번호)**를 바로 변환해 주는 무료 정적 웹사이트입니다.

- **라이브 사이트**: https://maxkimys-prog.github.io/kr-address-converter/
- **저장소**: https://github.com/maxkimys-prog/kr-address-converter
- **Google AdSense 게시자 ID**: `ca-pub-1898595208920165`

별도 백엔드·서버·유료 API 키 없이 100% 브라우저에서 동작하며, GitHub Pages로 서빙됩니다.

## 주요 기능

1. **공식 DB 실시간 주소·우편번호 조회**
   - Kakao(다음) 우편번호 서비스 `postcode.v2.js`를 페이지에 내장(embed)했습니다.
   - `roadAddressEnglish`, `jibunAddressEnglish`, `zonecode`(5자리), `sidoEnglish`, `sigunguEnglish`, `roadnameEnglish`, `buildingName` 등을 그대로 사용합니다.
   - 위젯을 불러올 수 없는 환경(광고 차단·오프라인 등)에서는 **수동 입력** 폼으로 같은 변환·복사 기능을 이어서 사용할 수 있습니다.

2. **상세주소(동·호·층) 영문 자동 변환**
   - `506동 803호` → 한국식 `506-dong 803-ho` / 해외배송식 `Unit 803, Bldg 506`
   - `2층` → `2F`, `지하1층` → `B1`, `506-803` → `506-dong 803-ho` / `Unit 803, Bldg 506`
   - 이미 영문으로 적힌 상세주소(`Unit 803, Bldg 506`, `2F` 등)도 인식해 두 형식으로 정리합니다.
   - 건물명(`buildingName`)이 한글이면 로마자 표기법(음절 단위)으로 자동 변환해 영문 주소에 반영합니다.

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

## 광고(Google AdSense) 슬롯 구성

`<head>`에 AdSense 스크립트가 있고, 페이지 전체에 7개 광고 슬롯이 있습니다. (모두 `data-ad-client="ca-pub-1898595208920165"`)

| 슬롯 | 위치 | 크기/형식 | 현재 placeholder `data-ad-slot` |
|---|---|---|---|
| 상단 리더보드 | 헤더 아래 | 728×90 (`horizontal`, 반응형) | `1111111111` |
| 좌측 스카이스크래퍼 | 데스크톱 좌측 사이드바 | 160×600 | `2222222222` |
| 우측 스카이스크래퍼 | 데스크톱 우측 사이드바 | 160×600 | `3333333333` |
| 인피드 1 | 검색 카드 아래·결과 위 | 반응형 (`auto`) | `4444444444` |
| 인피드 2 | 결과 아래 | 반응형 (`auto`) | `5555555555` |
| 인아티클 | 사용법·예시 아래 | 반응형 (`auto`) | `6666666666` |
| 하단 배너 | 푸터 위 | 728×90 (`horizontal`, 반응형) | `7777777777` |

> **애드센스 승인 후 할 일**
> 1. AdSense 콘솔 → 사이트 → `https://maxkimys-prog.github.io/kr-address-converter/` 추가
> 2. 광고 단위를 만들면 발급되는 실제 `data-ad-slot` 번호로 `index.html`의 placeholder 번호를 바꿔 주세요. (치환: 같은 숫자 7종)
> 3. 광고가 채워지기 전에는 점선 박스 + “광고 영역 · 728×90 리더보드” 같은 플레이스홀더가 보이고, 실제 광고가 채워지면(`data-ad-status="filled"`) 자동으로 숨겨집니다.
> 4. 사이트가 `github.io` 하위 경로라 루트 `ads.txt`는 별도 저장소(`maxkimys-prog.github.io`)가 있어야 적용됩니다. (AdSense 콘솔 안내에 따라 필요 시 추가)

## 파일 구조

```
index.html         메인 페이지 (검색·결과·사용법·FAQ, AdSense 슬롯 7개, JSON-LD)
privacy.html       개인정보처리방침
styles.css         반응형 스타일 (데스크톱 3컬럼 + 모바일 1컬럼)
app.js             주소 정규화·상세주소 변환·복사·최근 검색·Kakao Postcode embed
favicon.svg        파비콘
assets/og-image.png  Open Graph 이미지 (1200×630)
robots.txt         크롤링 허용 + 사이트맵
sitemap.xml        사이트맵
.nojekyll          GitHub Pages Jekyll 처리 생략
```

## 배포 (GitHub Pages)

`main` 브랜치 루트를 그대로 서빙합니다. 수정 후 아래처럼 푸시하면 1~2분 내 반영됩니다.

```bash
git add -A && git commit -m "update" && git push origin main
```

## 데이터 출처

- 주소·우편번호: Kakao(다음) 우편번호 서비스 (`https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js`) — 행정안전부 도로명주소 DB 기반
  - 참고: 기존 `t1.daumcdn.net` 주소는 2026-12-20 종료 예정 안내가 위젯에 표시되어, 공식 가이드의 현재 주소인 `t1.kakaocdn.net`을 사용합니다.
- 이 사이트는 정부·Kakao와 공식 제휴 관계가 없는 개인 운영 무료 도구입니다.
