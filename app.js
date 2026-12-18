/*!
 * 한국 영문주소 변환기 (Korean Address → English & ZIP Code)
 * - Kakao(다음) 우편번호 서비스로 공식 영문 주소·5자리 우편번호 조회
 *   · roadAddressEnglish / jibunAddressEnglish / zonecode / sidoEnglish / sigunguEnglish /
 *     roadnameEnglish / buildingName 을 API 원문 그대로 표시·복사합니다.
 * - 상세주소(동/호/층) 한→영 자동 변환 (주소정보누리집·UPU 권장 표기 기준)
 * - 칸별 원클릭 복사, 최근 검색 localStorage 저장 (최대 8건)
 * - 쿠팡 파트너스 / Google AdSense 광고 슬롯 렌더링
 * 모든 변환은 브라우저에서만 처리됩니다.
 */
(function () {
  'use strict';

  var RECENT_KEY = 'krAddressConverter.recent.v1';
  var MAX_RECENT = 8;
  var COUNTRY = 'Republic of Korea';

  var current = null;
  var lastRawData = null;
  var postcodeEmbed = null;
  var postcodeWrap = null;
  var detailInput = null;
  var toastTimer = null;
  var recentTouchTimer = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function deepCopy(obj) {
    try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return obj; }
  }

  function shorten(text, max) {
    var s = String(text == null ? '' : text);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  /* =========================================================
   * 1. 한글 로마자 표기 (음절 단위, 국어의 로마자 표기법 기반)
   *    → 공식 DB에 없는 '건물명'의 참고용 로마자 표기에만 사용
   * ========================================================= */
  var RR_INITIAL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  var RR_MEDIAL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  var RR_FINAL = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

  function romanizeSyllables(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        var s = code - 0xAC00;
        var ini = Math.floor(s / 588);
        var med = Math.floor((s % 588) / 28);
        var fin = s % 28;
        out += RR_INITIAL[ini] + RR_MEDIAL[med] + RR_FINAL[fin];
      } else {
        out += text.charAt(i);
      }
    }
    return out;
  }

  function capitalizeWord(w) {
    if (!w) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }

  // 건물명에 자주 쓰이는 외래어·기관명 표현 (참고용 로마자 품질 보정)
  var BUILDING_WORD_MAP = [
    [/파이낸스/g, ' Finance '],
    [/아카데미/g, ' Academy '],
    [/오피스텔/g, ' Officetel '],
    [/백화점/g, ' Department Store '],
    [/주유소/g, ' Gas Station '],
    [/대학교/g, ' University '],
    [/병원/g, ' Hospital '],
    [/센터/g, ' Center '],
    [/타워/g, ' Tower '],
    [/빌딩/g, ' Building '],
    [/플라자/g, ' Plaza '],
    [/프라자/g, ' Plaza '],
    [/스퀘어/g, ' Square '],
    [/호텔/g, ' Hotel '],
    [/팰리스/g, ' Palace '],
    [/캐슬/g, ' Castle '],
    [/레지던스/g, ' Residence '],
    [/비즈니스/g, ' Business '],
    [/테크노/g, ' Techno '],
    [/밸리/g, ' Valley '],
    [/월드/g, ' World '],
    [/랜드/g, ' Land '],
    [/하우스/g, ' House '],
    [/오피스/g, ' Office '],
    [/아파트/g, ' Apt '],
    [/빌라/g, ' Villa '],
    [/맨션/g, ' Mansion '],
    [/타운/g, ' Town '],
    [/상가/g, ' Sangga '],
    [/본관/g, ' Main Bldg '],
    [/별관/g, ' Annex Bldg '],
    [/신관/g, ' New Bldg ']
  ];

  // 건물명 등 한글 고유명사를 영문 참고 표기로 변환. 이미 영문이면 그대로 반환.
  function toEnglishName(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '';
    if (!/[가-힣]/.test(s)) return s.replace(/\s+/g, ' ');
    s = s.replace(/(\d+)\s*동/g, ' $1-dong ').replace(/(\d+)\s*호/g, ' $1-ho ');
    BUILDING_WORD_MAP.forEach(function (pair) { s = s.replace(pair[0], pair[1]); });
    s = s.replace(/[가-힣]+/g, function (m) { return capitalizeWord(romanizeSyllables(m)); });
    s = s.replace(/[A-Za-z]+/g, function (w) { return capitalizeWord(w); });
    return s.replace(/\s+/g, ' ').trim();
  }

  /* =========================================================
   * 2. 상세주소(동·호·층) 자동 변환
   *    주소정보누리집(행정안전부) 영문 표기 안내 기준
   *      - 원칙(로마자): 705동 1104호 → 705-dong 1104-ho
   *      - 허용(영어식): 3층 → 3F, 지하 1층 → B1
   *      - UPU: 축약형(101-103)보다 101-dong 103-ho 권장
   *    "506동 803호" → ko: "506-dong 803-ho" / intl: "Unit 803, Bldg 506"
   * ========================================================= */
  var KOR_DONG_LETTER = {
    '가': 'Ga', '나': 'Na', '다': 'Da', '라': 'Ra', '마': 'Ma', '바': 'Ba', '사': 'Sa',
    '아': 'A', '자': 'Ja', '차': 'Cha', '카': 'Ka', '타': 'Ta', '파': 'Pa', '하': 'Ha'
  };
  var MARKER_RE = /__([A-Z]{1,2})([0-9A-Za-z]+)__/;

  function convertDetail(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return { ko: '', intl: '', hasParts: false };

    var s = raw.replace(/\u3000/g, ' ').replace(/\s+/g, ' ');

    // "506-803" 같은 토큰은 동-호수로 인식
    s = s.replace(/(^|[\s,(])(\d{1,4})\s*-\s*(\d{1,4})(?=$|[\s,)])/g, '$1$2동 $3호');

    // --- 영어 입력 인식 ---
    s = s.replace(/\bB\s*(\d{1,4})\s*-?\s*ho\b/gi, ' __BU$1__ ');
    s = s.replace(/\b(?:bldg|building|block)\.?\s*#?\s*(\d{1,4})\b/gi, ' __D$1__ ');
    s = s.replace(/\b([A-Za-z])\s*-?\s*(?:bldg|building|block)\.?\b/gi, function (all, ch) { return ' __LD' + ch.toUpperCase() + '__ '; });
    s = s.replace(/\b(?:unit|apt|suite|ste|room|rm)\.?\s*#?\s*([A-Za-z]?\d{1,4})\b/gi, function (all, v) {
      return /^[A-Za-z]/i.test(v) ? ' __U' + v.toUpperCase() + '__ ' : ' __U' + v + '__ ';
    });
    s = s.replace(/#\s*(\d{1,4})\b/g, ' __U$1__ ');
    s = s.replace(/\b(\d{1,4})\s*-?\s*dong\b/gi, ' __D$1__ ');
    s = s.replace(/\b([A-Za-z])\s*-?\s*dong\b/gi, function (all, ch) { return ' __LD' + ch.toUpperCase() + '__ '; });
    s = s.replace(/\b(\d{1,4})\s*-?\s*ho\b/gi, ' __U$1__ ');
    s = s.replace(/\b(\d{1,3})\s*(?:f|fl|floor)\b/gi, ' __F$1__ ');
    s = s.replace(/\bB\s*(\d{1,2})\b/gi, ' __B$1__ ');

    // --- 한국어 입력: 지하(층/호) 먼저 ---
    s = s.replace(/지하\s*(\d{1,2})\s*층/g, ' __B$1__ ');
    s = s.replace(/지하\s*(\d{1,4})\s*호(?:실)?/g, ' __BU$1__ ');
    s = s.replace(/지하\s*(\d{1,2})(?!\d)/g, ' __B$1__ ');
    s = s.replace(/지\s*층/g, ' __B1__ ');
    s = s.replace(/지하/g, ' __B1__ ');

    // --- 한국어 입력: 가동·나동 같은 문자 동 ---
    s = s.replace(/(^|[\s,(])([가-힣A-Za-z])\s*동(?=$|[\s,)]|\d)/g, function (all, pre, ch) {
      var en = /[가-힣]/.test(ch) ? (KOR_DONG_LETTER[ch] || capitalizeWord(romanizeSyllables(ch))) : ch.toUpperCase();
      return pre + ' __LD' + en + '__ ';
    });

    // --- 한국어 입력: 층 · 동 · 호 · 번지 ---
    s = s.replace(/(\d{1,3})\s*층/g, ' __F$1__ ');
    s = s.replace(/(\d{1,4})\s*동/g, ' __D$1__ ');
    s = s.replace(/(\d{1,5})\s*호(?:실)?/g, ' __U$1__ ');
    s = s.replace(/(\d{1,5})\s*번지/g, ' __N$1__ ');

    var tokens = s.split(/[\s,]+/).filter(Boolean);
    var seq = [];
    var i, j;

    for (i = 0; i < tokens.length; i++) {
      var cleaned = tokens[i].replace(/^[()[\]{}·•/\\|.:;'"~-]+|[()[\]{}·•/\\|.:;'"~-]+$/g, '');
      if (!cleaned) continue;
      var parts = cleaned.split(/(__[A-Z]{1,2}[0-9A-Za-z]+__)/).filter(function (p) { return p; });
      for (j = 0; j < parts.length; j++) {
        var mm = MARKER_RE.exec(parts[j]);
        if (mm && mm[0] === parts[j]) {
          seq.push({ kind: 'M', type: mm[1], val: mm[2] });
        } else {
          var textPart = parts[j].replace(/^[-·./]+|[-·./]+$/g, '').trim();
          if (textPart) seq.push({ kind: 'T', text: textPart });
        }
      }
    }

    if (!seq.length) return { ko: '', intl: '', hasParts: false };

    var koItems = []; // { label, type: 'D'(동) | 'U'(호) | 'X' }
    var units = [], dongs = [], floors = [], nums = [], texts = [];

    seq.forEach(function (item) {
      if (item.kind === 'M') {
        var label = '';
        var type = item.type, val = item.val;
        var koType = 'X';
        if (type === 'B') { label = 'B' + val; floors.push(label); }
        else if (type === 'F') { label = val + 'F'; floors.push(label); }
        else if (type === 'D') { label = val + '-dong'; dongs.push('Bldg ' + val); koType = 'D'; }
        else if (type === 'LD') { label = val + '-dong'; dongs.push('Bldg ' + val); koType = 'D'; }
        else if (type === 'U') { label = val + '-ho'; units.push('Unit ' + val); koType = 'U'; }
        else if (type === 'BU') { label = 'B' + val + '-ho'; units.push('Unit B' + val); koType = 'U'; }
        else if (type === 'N') { label = val; nums.push(val); }
        if (label) koItems.push({ label: label, type: koType });
      } else {
        var t = item.text;
        if (/[가-힣]/.test(t)) t = toEnglishName(t);
        if (t) {
          koItems.push({ label: t, type: 'X' });
          texts.push(t);
        }
      }
    });

    // 영어식 입력(Unit 803, Bldg 506)은 한국식 순서(506-dong 803-ho)로 바꿔 준다.
    var firstD = -1, firstU = -1;
    koItems.forEach(function (it, idx) {
      if (it.type === 'D' && firstD === -1) firstD = idx;
      if (it.type === 'U' && firstU === -1) firstU = idx;
    });
    if (firstD !== -1 && firstU !== -1 && firstU < firstD) {
      var dLabels = koItems.filter(function (it) { return it.type === 'D'; }).map(function (it) { return it.label; });
      var uLabels = koItems.filter(function (it) { return it.type === 'U'; }).map(function (it) { return it.label; });
      var merged = dLabels.concat(uLabels);
      var mergedPos = 0;
      koItems = koItems.map(function (it) {
        if (it.type === 'D' || it.type === 'U') return { label: merged[mergedPos++], type: it.type };
        return it;
      });
    }

    var koOut = koItems.map(function (it) { return it.label; }).join(' ').replace(/\s+/g, ' ').trim();
    var intlOut = units.concat(dongs, floors, nums, texts).join(', ').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim();
    return { ko: koOut, intl: intlOut, hasParts: !!(koOut || intlOut) };
  }

  /* =========================================================
   * 3. 주소 데이터 정규화
   *    공식 영문 주소(officialAddress)는 API 응답 문자열을 변형하지 않는다.
   *    - 도로명 조회: roadAddressEnglish 원문 그대로
   *    - 도로명 영문이 없을 때만: addressEnglish → jibunAddressEnglish 순으로 대체
   * ========================================================= */
  function splitEnAddress(en) {
    var s = String(en == null ? '' : en).trim();
    s = s.replace(/\s*,?\s*(Republic of Korea|South Korea|Korea)\s*$/i, '').trim();
    return s.split(',').map(function (p) { return p.trim(); }).filter(Boolean);
  }

  function hasCountrySuffix(en) {
    return /(Republic of Korea|South Korea|Korea)\s*$/i.test(String(en || '').trim());
  }

  function shortKoreanLabel(koAddr, zonecode) {
    var tokens = String(koAddr == null ? '' : koAddr).trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return zonecode ? '우편번호 ' + zonecode : '주소';
    if (tokens.length <= 2) return tokens.join(' ');
    return tokens.slice(-2).join(' ');
  }

  function normalizeFromKakao(data) {
    data = data || {};
    var roadEn = String(data.roadAddressEnglish || '').trim();
    var addressEn = String(data.addressEnglish || '').trim();
    var jibunEn = String(data.jibunAddressEnglish || '').trim();
    var officialField = 'road';
    var officialSource = roadEn;
    if (!officialSource) { officialField = 'address'; officialSource = addressEn; }
    if (!officialSource) { officialField = 'jibun'; officialSource = jibunEn; }
    // API 원문에 국가명이 없는 경우에만 ", Republic of Korea"를 붙인다 (그 외에는 원문 그대로).
    var officialAddress = officialSource;
    if (officialAddress && !hasCountrySuffix(officialAddress)) {
      officialAddress = officialAddress.replace(/[,\s]+$/, '') + ', ' + COUNTRY;
    }

    var parts = splitEnAddress(officialAddress);
    var rest = parts.slice(1);
    var sidoRaw = String(data.sidoEnglish || '').trim();
    var sigunguRaw = String(data.sigunguEnglish || '').trim();
    var sidoEn = sidoRaw || (rest.length ? rest[rest.length - 1] : '');
    var sigunguEn = sigunguRaw || rest.filter(function (p) { return p !== sidoEn; }).join(', ');
    var buildingName = String(data.buildingName || '').trim();
    var koRoad = String(data.roadAddress || '').trim();
    var koJibun = String(data.jibunAddress || '').trim();
    var zonecode = String(data.zonecode || '').trim();

    return {
      source: 'kakao',
      id: [officialAddress, zonecode, buildingName, koRoad, koJibun].join('|'),
      zonecode: zonecode,
      koRoad: koRoad,
      koJibun: koJibun,
      // API가 준 영문 주소 원문 (표시·복사에 그대로 사용)
      roadEn: roadEn,
      jibunEn: jibunEn,
      addressEn: addressEn,
      officialField: officialField,
      officialAddress: officialAddress,
      // 폼 조합용: 공식 영문 주소를 쉼표로 나눈 조각 (변형 없음)
      street: parts[0] || '',
      parts: parts,
      sidoEn: sidoEn,
      sigunguEn: sigunguEn,
      roadnameEn: String(data.roadnameEnglish || '').trim(),
      buildingName: buildingName,
      buildingEn: buildingName ? toEnglishName(buildingName) : '',
      includeBuilding: false,
      detail: '',
      style: 'ko',
      label: shortKoreanLabel(koRoad || koJibun, zonecode)
    };
  }

  function normalizeManual(input) {
    input = input || {};
    var mParts = splitEnAddress(input.street || '');
    var mStreet = mParts[0] || '';
    var mRest = mParts.slice(1);
    var cityV = String(input.city || '').trim();
    var stateV = String(input.state || '').trim();
    var norm = function (x) { return String(x || '').toLowerCase().replace(/[\s,]+/g, ' ').trim(); };
    var restJoined = norm(mRest.join(' '));
    if (cityV && restJoined.indexOf(norm(cityV)) === -1) mRest.push(cityV);
    restJoined = norm(mRest.join(' '));
    if (stateV && restJoined.indexOf(norm(stateV)) === -1) mRest.push(stateV);
    var stateOut = stateV || (mRest.length ? mRest[mRest.length - 1] : '');
    var cityOut = cityV || mRest.filter(function (p) { return p !== stateOut; }).join(', ');
    var buildingName = String(input.buildingName || '').trim();
    var parts = [mStreet].concat(mRest).filter(Boolean);
    return {
      source: 'manual',
      id: ['manual', parts.join(','), input.zonecode || '', buildingName].join('|'),
      zonecode: String(input.zonecode || '').trim(),
      koRoad: '',
      koJibun: '',
      roadEn: '',
      jibunEn: '',
      addressEn: '',
      officialField: 'manual',
      officialAddress: '',
      street: mStreet,
      parts: parts,
      sidoEn: stateOut,
      sigunguEn: cityOut,
      roadnameEn: '',
      buildingName: buildingName,
      buildingEn: buildingName ? toEnglishName(buildingName) : '',
      includeBuilding: true,
      detail: '',
      style: 'ko',
      label: mStreet || cityOut || '직접 입력'
    };
  }

  function computeView(state) {
    var conv = convertDetail(state.detail || '');
    var line2 = state.style === 'intl' ? conv.intl : conv.ko;
    var buildingEn = state.buildingEn || '';
    var useBuilding = state.source === 'manual' ? !!buildingEn : (!!state.includeBuilding && !!buildingEn);
    var line1 = [state.street, useBuilding ? buildingEn : ''].filter(Boolean).join(', ');
    var full = '';

    if (state.source === 'kakao' && state.officialAddress) {
      var raw = state.officialAddress;
      if (useBuilding && state.street && raw.indexOf(state.street) === 0) {
        // 사용자가 '건물명 포함'을 켠 경우에만: 도로명 뒤에 건물명(참고 로마자)을 덧붙이고
        // 나머지 공식 영문 주소 원문은 그대로 유지한다.
        var tail = raw.slice(state.street.length).replace(/^\s*,\s*/, '');
        raw = state.street + ', ' + buildingEn + (tail ? ', ' + tail : '');
      }
      full = (line2 ? line2 + ', ' : '') + raw;
    } else {
      var parts = (state.parts || []).filter(Boolean);
      if (useBuilding && buildingEn && parts.length && parts[0] !== buildingEn) {
        parts = [parts[0], buildingEn].concat(parts.slice(1));
      }
      full = (line2 ? line2 + ', ' : '') + parts.join(', ') + (parts.length ? ', ' + COUNTRY : '');
    }

    return {
      conv: conv,
      line1: line1,
      line2: line2,
      full: full,
      city: state.sigunguEn || '',
      state: state.sidoEn || '',
      zip: state.zonecode || '',
      country: COUNTRY
    };
  }

  /* =========================================================
   * 4. 최근 검색 (localStorage)
   * ========================================================= */
  function loadRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      var seen = {};
      return list.filter(function (x) {
        if (!x || typeof x !== 'object' || !x.address || typeof x.address !== 'object') return false;
        var key = [x.zonecode || '', x.label || '', x.address.koRoad || ''].join('|');
        if (seen[key]) return false;
        seen[key] = true;
        return true;
      });
    } catch (e) { return []; }
  }

  function persistRecent(list) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT))); } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function upsertRecent(state) {
    if (!state || !state.id) return;
    var list = loadRecent().filter(function (x) {
      if (x.id === state.id) return false;
      // 같은 주소(우편번호+라벨+국문 도로명)의 이전 저장본이 있으면 정리
      if (x.zonecode === (state.zonecode || '') && x.label === (state.label || '') && ((x.address && x.address.koRoad) || '') === (state.koRoad || '')) return false;
      return true;
    });
    var copy = deepCopy(state);
    list.unshift({
      id: state.id,
      label: state.label || '',
      zonecode: state.zonecode || '',
      detail: copy.detail || '',
      style: copy.style || 'ko',
      ts: Date.now(),
      address: copy
    });
    persistRecent(list);
  }

  function touchRecentNow() {
    if (!current) return;
    var list = loadRecent();
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === current.id) {
        list[i].detail = current.detail || '';
        list[i].style = current.style || 'ko';
        list[i].address.detail = current.detail || '';
        list[i].address.style = current.style || 'ko';
        list[i].address.includeBuilding = !!current.includeBuilding;
        changed = true;
        break;
      }
    }
    if (changed) persistRecent(list);
  }

  function touchRecentSoon() {
    clearTimeout(recentTouchTimer);
    recentTouchTimer = setTimeout(touchRecentNow, 350);
  }

  function renderRecent() {
    var wrap = $('#recentWrap');
    var box = $('#recentChips');
    if (!wrap || !box) return;
    var list = loadRecent();
    box.textContent = '';
    if (!list.length) {
      wrap.classList.add('hidden');
      return;
    }
    list.forEach(function (entry) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.setAttribute('data-chip-id', entry.id);
      btn.title = '최근 검색: ' + (entry.address.roadEn || entry.address.officialAddress || entry.label || '');
      var lbl = document.createElement('span');
      lbl.className = 'chip-label';
      lbl.textContent = entry.label || '주소';
      btn.appendChild(lbl);
      if (entry.zonecode) {
        var zone = document.createElement('span');
        zone.className = 'chip-zone';
        zone.textContent = entry.zonecode;
        btn.appendChild(zone);
      }
      box.appendChild(btn);
    });
    wrap.classList.remove('hidden');
  }

  function clearRecent() {
    try { localStorage.removeItem(RECENT_KEY); } catch (e) { /* ignore */ }
    renderRecent();
    showToast('최근 검색 기록을 지웠습니다.');
  }

  /* =========================================================
   * 5. 결과 렌더링
   * ========================================================= */
  function setText(sel, value) {
    var el = $(sel);
    if (el) el.textContent = value == null ? '' : value;
  }

  function updateOutputs() {
    if (!current) return;
    var v = computeView(current);
    setText('#fFull', v.full);
    setText('#fLine1', v.line1);
    setText('#fLine2', v.line2);
    setText('#fCity', v.city);
    setText('#fState', v.state);
    setText('#fZip', v.zip);
    setText('#fCountry', v.country);
    setText('#dvKo', v.conv.ko);
    setText('#dvIntl', v.conv.intl);

    // 공식 API 원문 그대로 (가공 금지)
    setText('#fRoadEn', current.roadEn || '');
    setText('#fJibunEn', current.jibunEn || '');
    setText('#fRoadname', current.roadnameEn || '');
    setText('#fBuilding', current.buildingName || '');
    setText('#fBuildingAuto', current.buildingName && current.buildingEn && current.buildingEn !== current.buildingName ? current.buildingEn : (current.buildingEn || ''));
    setText('#fSigungu', current.sigunguEn || '');
    setText('#fSido', current.sidoEn || '');
    setText('#fKoRoad', current.koRoad || '');
    setText('#fKoJibun', current.koJibun || '');
  }

  function applyState(state, opts) {
    opts = opts || {};
    current = state;
    var result = $('#result');
    if (result) result.classList.remove('hidden');

    setText('#resZone', state.zonecode || '—');

    var koLine = state.koRoad || state.koJibun || '';
    var resKo = $('#resKo');
    if (resKo) {
      resKo.textContent = koLine;
      resKo.classList.toggle('hidden', !koLine);
    }

    var resEn = $('#resEn');
    if (resEn) {
      if (state.source === 'kakao' && state.officialAddress) {
        resEn.textContent = state.officialAddress; // 공식 API 원문
      } else {
        var vw = computeView(state);
        resEn.textContent = [vw.line1, vw.city, vw.state, COUNTRY].filter(Boolean).join(', ');
      }
    }

    var metaBits = [];
    if (state.source === 'kakao') {
      if (state.jibunEn) metaBits.push('지번(영문): ' + state.jibunEn);
      if (state.koJibun && state.koJibun !== state.koRoad) metaBits.push('지번: ' + state.koJibun);
      if (state.roadnameEn) metaBits.push('도로명: ' + state.roadnameEn);
      if (state.buildingName) {
        metaBits.push('건물명: ' + state.buildingName + (state.buildingEn && state.buildingEn !== state.buildingName ? ' (로마자 참고: ' + state.buildingEn + ')' : ''));
      }
    } else {
      metaBits.push('직접 입력한 주소 (공식 DB 조회 아님)');
    }
    var resMeta = $('#resMeta');
    if (resMeta) {
      resMeta.textContent = metaBits.join(' · ');
      resMeta.classList.toggle('hidden', !metaBits.length);
    }

    if (detailInput) detailInput.value = state.detail || '';
    $$('input[name="addrStyle"]').forEach(function (r) {
      r.checked = (r.value === (state.style || 'ko'));
    });

    var optWrap = $('#optBuildingWrap');
    var opt = $('#optBuilding');
    var showOpt = state.source === 'kakao' && !!state.buildingName;
    if (optWrap) optWrap.classList.toggle('hidden', !showOpt);
    if (opt) opt.checked = !!state.includeBuilding;
    if (showOpt) {
      setText('#optBuildingName', state.buildingName + (state.buildingEn && state.buildingEn !== state.buildingName ? ' → ' + state.buildingEn : ''));
    }

    updateOutputs();

    if (opts.save !== false) upsertRecent(current);
    renderRecent();

    if (opts.scroll !== false && result) {
      setTimeout(function () {
        try { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { result.scrollIntoView(); }
      }, 70);
    }
  }

  /* =========================================================
   * 6. 복사 / 토스트 / 이벤트
   * ========================================================= */
  function showToast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function copyText(text) {
    if (!text) return Promise.resolve(false);
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function flashCopied(btn) {
    if (!btn || !btn.classList) return;
    if (!btn.dataset.origText) btn.dataset.origText = btn.textContent;
    btn.classList.add('copied');
    if (btn.classList.contains('copy-btn') || btn.classList.contains('copy-mini')) {
      btn.textContent = '✓ 복사됨';
    }
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(function () {
      btn.classList.remove('copied');
      if (btn.classList.contains('copy-btn') || btn.classList.contains('copy-mini')) {
        btn.textContent = btn.dataset.origText || '복사';
      }
    }, 1400);
  }

  function handleCopyButton(btn) {
    var text = '';
    var targetId = btn.getAttribute('data-copy-target');
    if (targetId) {
      var el = document.getElementById(targetId);
      text = el ? String(el.textContent || '').trim() : '';
    } else {
      text = btn.getAttribute('data-copy-text') || '';
    }
    var label = btn.getAttribute('data-copy-label') || '';
    if (!text) {
      showToast('복사할 내용이 없습니다. 주소를 먼저 선택해 주세요.');
      return;
    }
    copyText(text).then(function (ok) {
      if (ok) {
        showToast((label ? label + ' 복사 완료 · ' : '복사 완료 · ') + shorten(text, 46));
        flashCopied(btn);
      } else {
        showToast('복사에 실패했습니다. 내용을 길게 눌러 직접 복사해 주세요.');
      }
    });
  }

  function handleChipClick(chip) {
    var id = chip.getAttribute('data-chip-id');
    var list = loadRecent();
    var entry = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { entry = list[i]; break; }
    }
    if (!entry) return;
    var st = deepCopy(entry.address);
    st.detail = entry.detail || st.detail || '';
    st.style = entry.style || st.style || 'ko';
    // 이전 버전에서 저장된 기록 호환
    if (st.source === 'kakao' && !st.officialAddress) {
      var src = st.roadEn || st.addressEn || st.jibunEn || '';
      st.officialAddress = src ? (hasCountrySuffix(src) ? src : src.replace(/[,\s]+$/, '') + ', ' + COUNTRY) : '';
      st.officialField = st.roadEn ? 'road' : (st.addressEn ? 'address' : 'jibun');
    }
    if (typeof st.includeBuilding !== 'boolean') st.includeBuilding = false;
    applyState(st, { scroll: true, save: true });
    showToast('최근 검색 주소를 불러왔습니다.');
  }

  function onDocumentClick(e) {
    var target = e.target;
    if (!target || !target.closest) return;
    var copyBtn = target.closest('[data-copy-target], [data-copy-text]');
    if (copyBtn) {
      e.preventDefault();
      handleCopyButton(copyBtn);
      return;
    }
    var chip = target.closest('.chip');
    if (chip) {
      e.preventDefault();
      handleChipClick(chip);
    }
  }

  function onDetailInput() {
    if (!current) return;
    current.detail = detailInput ? detailInput.value : '';
    updateOutputs();
    touchRecentSoon();
  }

  function onStyleChange() {
    if (!current) return;
    var checked = $('input[name="addrStyle"]:checked');
    current.style = checked ? checked.value : 'ko';
    updateOutputs();
    touchRecentSoon();
  }

  function onBuildingOptionChange() {
    if (!current) return;
    var opt = $('#optBuilding');
    current.includeBuilding = !!(opt && opt.checked);
    updateOutputs();
    touchRecentSoon();
  }

  function onManualSubmit(e) {
    e.preventDefault();
    var street = $('#mStreet') ? $('#mStreet').value.trim() : '';
    var city = $('#mCity') ? $('#mCity').value.trim() : '';
    var stateV = $('#mState') ? $('#mState').value.trim() : '';
    var zip = $('#mZip') ? $('#mZip').value.trim() : '';
    var building = $('#mBuilding') ? $('#mBuilding').value.trim() : '';
    if (!street) {
      showToast('영문 도로명 주소(Street)를 입력해 주세요.');
      if ($('#mStreet')) $('#mStreet').focus();
      return;
    }
    if (!/^\d{5}$/.test(zip)) {
      showToast('우편번호는 5자리 숫자로 입력해 주세요.');
      if ($('#mZip')) $('#mZip').focus();
      return;
    }
    var st = normalizeManual({ street: street, city: city, state: stateV, zonecode: zip, buildingName: building });
    applyState(st, { scroll: true, save: true });
  }

  /* =========================================================
   * 7. Kakao 우편번호 서비스 embed
   * ========================================================= */
  var pcTries = 0;
  var pcTimer = null;

  function initPostcodeWithRetry() {
    postcodeWrap = $('#postcodeWrap');
    if (window.kakao && window.kakao.Postcode) { mountPostcode(); return; }
    pcTimer = setInterval(function () {
      pcTries++;
      if (window.kakao && window.kakao.Postcode) {
        clearInterval(pcTimer);
        mountPostcode();
        return;
      }
      if (pcTries >= 24) {
        clearInterval(pcTimer);
        showPostcodeError();
      }
    }, 300);
  }

  function showPostcodeError() {
    var loading = $('#postcodeLoading');
    if (loading) loading.classList.add('hidden');
    var notice = $('#postcodeNotice');
    if (notice) {
      notice.textContent = '주소 검색 서비스를 불러오지 못했습니다. 광고 차단 프로그램·네트워크를 확인하시거나, 아래 ‘수동 입력’으로 영문 주소를 직접 입력해 계속 이용하세요.';
      notice.classList.remove('hidden');
    }
    if (postcodeWrap) postcodeWrap.classList.add('hidden');
    var manual = $('.manual-box');
    if (manual) manual.open = true;
  }

  function mountPostcode() {
    try {
      postcodeEmbed = new window.kakao.Postcode({
        oncomplete: function (data) { handlePostcodeComplete(data); },
        onresize: function (size) {
          if (!postcodeWrap) return;
          var h = size && size.height ? size.height + 6 : 460;
          h = Math.max(320, Math.min(h, 660));
          postcodeWrap.style.height = h + 'px';
        },
        width: '100%',
        height: '100%',
        maxSuggestItems: 6
      });
      postcodeEmbed.embed(postcodeWrap);
      var loading = $('#postcodeLoading');
      if (loading) loading.classList.add('hidden');
      postcodeWrap.classList.add('ready');
    } catch (err) {
      showPostcodeError();
    }
  }

  function handlePostcodeComplete(data) {
    try {
      lastRawData = data;
      var state = normalizeFromKakao(data || {});
      if (!state.street && !state.zonecode) {
        showToast('주소를 다시 선택해 주세요.');
        return;
      }
      applyState(state, { scroll: true, save: true });
      if (postcodeWrap) postcodeWrap.classList.add('hidden');
      var bar = $('#pickedBar');
      if (bar) bar.classList.remove('hidden');
    } catch (err) {
      showToast('주소를 변환하는 중 문제가 발생했습니다.');
    }
  }

  function showPostcode() {
    if (!(window.kakao && window.kakao.Postcode)) {
      showToast('주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    var bar = $('#pickedBar');
    if (bar) bar.classList.add('hidden');
    // Kakao embed는 주소 선택 후 닫히면 iframe이 사라지므로, 다시 열 때 새로 embed 한다.
    if (postcodeWrap) {
      postcodeWrap.classList.remove('hidden');
      postcodeWrap.classList.remove('ready');
      postcodeWrap.innerHTML = '';
      postcodeWrap.style.height = '460px';
      mountPostcode();
    }
    var sec = $('#converter');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* =========================================================
   * 8. 쿠팡 파트너스 슬롯 렌더링 (partners.js 설정 기반)
   * ========================================================= */
  var cpScriptState = 'idle';
  var cpQueue = [];

  function getCoupangConfig() {
    return (window.KR_PARTNERS_CONFIG && window.KR_PARTNERS_CONFIG.coupang) || null;
  }

  function initCoupangSlots() {
    var slots = $$('[data-cp-slot]');
    if (!slots.length) return;
    var cfg = getCoupangConfig();
    slots.forEach(function (slotEl) {
      var id = slotEl.getAttribute('data-cp-slot');
      var sc = cfg && cfg.enabled !== false && cfg.slots ? cfg.slots[id] : null;
      if (!sc || sc.enabled === false) { slotEl.classList.add('cp-empty'); return; }
      if (sc.type === 'html' && sc.html && String(sc.html).trim()) {
        mountCpHtml(slotEl, String(sc.html));
        return;
      }
      var widgetId = sc.id || sc.widgetId;
      if (sc.type === 'widget' && widgetId) {
        var trackingCode = sc.trackingCode || cfg.trackingCode || '';
        if (!trackingCode) { slotEl.classList.add('cp-empty'); return; }
        var widget = document.createElement('div');
        widget.className = 'cp-widget';
        widget.setAttribute('data-cp-width', String(sc.width || 680));
        widget.setAttribute('data-cp-height', String(sc.height || 140));
        var mount = document.createElement('div');
        mount.className = 'cp-mount';
        widget.appendChild(mount);
        slotEl.appendChild(widget);
        slotEl.classList.add('cp-widget-slot');
        cpQueue.push({ slotEl: slotEl, mount: mount, widget: widget, cfg: sc, trackingCode: trackingCode });
        return;
      }
      slotEl.classList.add('cp-empty');
    });
    fitAllCoupangWidgets();
    window.addEventListener('resize', debounce(fitAllCoupangWidgets, 150));
    if (cpQueue.length) loadCoupangScript();
  }

  function mountCpHtml(slotEl, html) {
    try {
      var frag = document.createRange().createContextualFragment(html);
      slotEl.appendChild(frag);
      slotEl.classList.add('filled');
    } catch (e) {
      slotEl.classList.add('cp-empty');
    }
  }

  function loadCoupangScript() {
    if (window.PartnersCoupang && window.PartnersCoupang.G) {
      cpScriptState = 'loaded';
      runCoupangQueue();
      return;
    }
    if (cpScriptState === 'loading') return;
    cpScriptState = 'loading';
    var s = document.createElement('script');
    s.src = 'https://ads-partners.coupang.com/g.js';
    s.async = true;
    s.onload = function () {
      cpScriptState = 'loaded';
      runCoupangQueue();
    };
    s.onerror = function () {
      cpScriptState = 'error';
      cpQueue.forEach(function (item) { item.slotEl.classList.add('cp-failed'); });
    };
    document.head.appendChild(s);
  }

  function runCoupangQueue() {
    if (!(window.PartnersCoupang && window.PartnersCoupang.G)) return;
    cpQueue.forEach(function (item) {
      try {
        var idVal = item.cfg.id || item.cfg.widgetId;
        if (/^\d+$/.test(String(idVal))) idVal = Number(idVal);
        new window.PartnersCoupang.G({
          id: idVal,
          template: item.cfg.template || 'carousel',
          trackingCode: item.trackingCode,
          width: String(item.cfg.width || 680),
          height: String(item.cfg.height || 140),
          tsource: item.cfg.tsource || '',
          container: item.mount,
          onLoaded: function (hasAd) { if (hasAd) item.slotEl.classList.add('filled'); },
          onDisplayed: function () { item.slotEl.classList.add('filled'); }
        });
      } catch (e) {
        item.slotEl.classList.add('cp-failed');
      }
    });
    fitAllCoupangWidgets();
  }

  function fitAllCoupangWidgets() {
    $$('.cp-widget-slot').forEach(function (slotEl) {
      var widget = slotEl.querySelector('.cp-widget');
      var mount = slotEl.querySelector('.cp-mount');
      if (!widget || !mount) return;
      var baseW = parseInt(widget.getAttribute('data-cp-width') || '680', 10) || 680;
      var baseH = parseInt(widget.getAttribute('data-cp-height') || '140', 10) || 140;
      var avail = slotEl.clientWidth || baseW;
      var scale = Math.min(1, avail / baseW);
      mount.style.width = baseW + 'px';
      mount.style.height = baseH + 'px';
      mount.style.transform = 'scale(' + scale + ')';
      widget.style.width = Math.floor(baseW * scale) + 'px';
      widget.style.height = Math.floor(baseH * scale) + 'px';
    });
  }

  /* =========================================================
   * 9. 초기화
   * ========================================================= */
  function init() {
    detailInput = $('#detailInput');
    if (detailInput) detailInput.addEventListener('input', onDetailInput);

    $$('input[name="addrStyle"]').forEach(function (r) {
      r.addEventListener('change', onStyleChange);
    });

    var optBuilding = $('#optBuilding');
    if (optBuilding) optBuilding.addEventListener('change', onBuildingOptionChange);

    document.addEventListener('click', onDocumentClick);

    var manualForm = $('#manualForm');
    if (manualForm) manualForm.addEventListener('submit', onManualSubmit);

    var clearBtn = $('#clearRecent');
    if (clearBtn) clearBtn.addEventListener('click', clearRecent);

    var researchBtn = $('#btnResearch');
    if (researchBtn) researchBtn.addEventListener('click', showPostcode);

    renderRecent();
    initPostcodeWithRetry();
    initCoupangSlots();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 테스트·디버그용 (브라우저 콘솔에서 확인 가능)
  window.__krAddressConverter = {
    convertDetail: convertDetail,
    toEnglishName: toEnglishName,
    splitEnAddress: splitEnAddress,
    normalizeFromKakao: normalizeFromKakao,
    normalizeManual: normalizeManual,
    computeView: computeView,
    getCurrent: function () { return current; },
    getLastRaw: function () { return lastRawData; },
    fitAllCoupangWidgets: fitAllCoupangWidgets,
    RECENT_KEY: RECENT_KEY
  };
})();
