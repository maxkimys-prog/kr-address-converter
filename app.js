/*!
 * 한국 영문주소 변환기 (Korean Address → English & ZIP Code)
 * - Kakao(다음) 우편번호 서비스로 공식 영문 주소·5자리 우편번호 조회
 * - 상세주소(동/호/층) 한→영 자동 변환
 * - 칸별 원클릭 복사, 최근 검색 localStorage 저장 (최대 8건)
 * 모든 변환은 브라우저에서만 처리됩니다.
 */
(function () {
  'use strict';

  var RECENT_KEY = 'krAddressConverter.recent.v1';
  var MAX_RECENT = 8;
  var COUNTRY = 'Republic of Korea';

  var current = null;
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

  /* =========================================================
   * 1. 한글 로마자 표기 (음절 단위, 국어의 로마자 표기법 기반)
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

  var BUILDING_WORD_MAP = [
    [/아파트/g, ' Apt '],
    [/빌라/g, ' Villa '],
    [/오피스텔/g, ' Officetel '],
    [/맨션/g, ' Mansion '],
    [/타운/g, ' Town '],
    [/상가/g, ' Sangga '],
    [/본관/g, ' Main Bldg '],
    [/별관/g, ' Annex Bldg '],
    [/신관/g, ' New Bldg ']
  ];

  // 건물명·한글 고유명사를 영문으로 (로마자 자동 변환). 이미 영문이면 그대로 반환.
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
   *    "506동 803호" → ko: "506-dong 803-ho" / intl: "Unit 803, Bldg 506"
   *    "2층" → "2F", "지하1층" → "B1"
   * ========================================================= */
  function convertDetail(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return { ko: '', intl: '', hasParts: false };

    var s = raw.replace(/\u3000/g, ' ').replace(/\s+/g, ' ');

    // "506-803" 같은 토큰은 동-호수로 인식
    s = s.replace(/(^|[\s,(])(\d{1,4})\s*-\s*(\d{1,4})(?=$|[\s,)])/g, '$1$2동 $3호');

    // --- 영어 입력 인식 ---
    s = s.replace(/\b(?:bldg|building|block)\.?\s*#?\s*(\d{1,4})\b/gi, ' __D$1__ ');
    s = s.replace(/\b(?:unit|apt|suite|ste|room|rm)\.?\s*#?\s*(\d{1,4})\b/gi, ' __U$1__ ');
    s = s.replace(/#\s*(\d{1,4})\b/g, ' __U$1__ ');
    s = s.replace(/\b(\d{1,4})\s*-?\s*dong\b/gi, ' __D$1__ ');
    s = s.replace(/\b(\d{1,4})\s*-?\s*ho\b/gi, ' __U$1__ ');
    s = s.replace(/\b(\d{1,3})\s*(?:f|fl|floor)\b/gi, ' __F$1__ ');
    s = s.replace(/\bB\s*(\d{1,2})\b/gi, ' __B$1__ ');

    // --- 한국어 입력 인식 ---
    s = s.replace(/지하\s*(\d{1,2})\s*층/g, ' __B$1__ ');
    s = s.replace(/지하\s*(\d{1,2})(?!\d)/g, ' __B$1__ ');
    s = s.replace(/지\s*층/g, ' __B1__ ');
    s = s.replace(/지하/g, ' __B1__ ');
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
      var parts = cleaned.split(/(__[BFDUN]\d+__)/).filter(function (p) { return p; });
      for (j = 0; j < parts.length; j++) {
        var mm = /^__([BFDUN])(\d+)__$/.exec(parts[j]);
        if (mm) {
          seq.push({ kind: 'M', type: mm[1], num: mm[2] });
        } else {
          var textPart = parts[j].replace(/^[-·./]+|[-·./]+$/g, '').trim();
          if (textPart) seq.push({ kind: 'T', text: textPart });
        }
      }
    }

    if (!seq.length) return { ko: '', intl: '', hasParts: false };

    var koParts = [];
    var units = [], dongs = [], floors = [], nums = [], texts = [];

    seq.forEach(function (item) {
      if (item.kind === 'M') {
        var label = '';
        if (item.type === 'B') { label = 'B' + item.num; floors.push(label); }
        else if (item.type === 'F') { label = item.num + 'F'; floors.push(label); }
        else if (item.type === 'D') { label = item.num + '-dong'; dongs.push('Bldg ' + item.num); }
        else if (item.type === 'U') { label = item.num + '-ho'; units.push('Unit ' + item.num); }
        else if (item.type === 'N') { label = item.num; nums.push(item.num); }
        koParts.push(label);
      } else {
        var t = item.text;
        if (/[가-힣]/.test(t)) t = toEnglishName(t);
        if (t) {
          koParts.push(t);
          texts.push(t);
        }
      }
    });

    var koOut = koParts.join(' ').replace(/\s+/g, ' ').trim();
    var intlOut = units.concat(dongs, floors, nums, texts).join(', ').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim();
    return { ko: koOut, intl: intlOut, hasParts: !!(koOut || intlOut) };
  }

  /* =========================================================
   * 3. 주소 데이터 정규화
   * ========================================================= */
  function splitEnAddress(en) {
    var s = String(en == null ? '' : en).trim();
    s = s.replace(/\s*,?\s*(Republic of Korea|South Korea|Korea)\s*$/i, '').trim();
    return s.split(',').map(function (p) { return p.trim(); }).filter(Boolean);
  }

  function shortKoreanLabel(koAddr, zonecode) {
    var tokens = String(koAddr == null ? '' : koAddr).trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return zonecode ? '우편번호 ' + zonecode : '주소';
    if (tokens.length <= 2) return tokens.join(' ');
    return tokens.slice(-2).join(' ');
  }

  function normalizeFromKakao(data) {
    var primary = String(data.roadAddressEnglish || data.addressEnglish || data.jibunAddressEnglish || '').trim();
    var parts = splitEnAddress(primary);
    var rest = parts.slice(1);
    var sidoEn = String(data.sidoEnglish || '').trim() || (rest.length ? rest[rest.length - 1] : '');
    var sigunguEn = String(data.sigunguEnglish || '').trim();
    if (!sigunguEn && rest.length) {
      sigunguEn = rest.filter(function (p) { return p !== sidoEn; }).join(', ');
    }
    var buildingName = String(data.buildingName || '').trim();
    var koRoad = String(data.roadAddress || '').trim();
    var koJibun = String(data.jibunAddress || '').trim();
    var zonecode = String(data.zonecode || '').trim();
    var roadEn = String(data.roadAddressEnglish || '').trim();
    var jibunEn = String(data.jibunAddressEnglish || '').trim();
    return {
      source: 'kakao',
      id: [primary, zonecode, buildingName, koRoad].join('|'),
      zonecode: zonecode,
      koRoad: koRoad,
      koJibun: koJibun,
      roadEn: roadEn,
      jibunEn: jibunEn,
      addressEn: String(data.addressEnglish || '').trim(),
      street: parts[0] || '',
      parts: parts,
      sidoEn: sidoEn,
      sigunguEn: sigunguEn,
      roadnameEn: String(data.roadnameEnglish || '').trim(),
      buildingName: buildingName,
      buildingEn: buildingName ? toEnglishName(buildingName) : '',
      detail: '',
      style: 'ko',
      label: shortKoreanLabel(koRoad || koJibun, zonecode)
    };
  }

  function normalizeManual(input) {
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
      roadEn: String(input.street || '').trim(),
      jibunEn: '',
      addressEn: '',
      street: mStreet,
      parts: parts,
      sidoEn: stateOut,
      sigunguEn: cityOut,
      roadnameEn: '',
      buildingName: buildingName,
      buildingEn: buildingName ? toEnglishName(buildingName) : '',
      detail: '',
      style: 'ko',
      label: mStreet || cityOut || '직접 입력'
    };
  }

  function computeView(state) {
    var conv = convertDetail(state.detail || '');
    var line2 = state.style === 'intl' ? conv.intl : conv.ko;
    var buildingEn = state.buildingEn || '';
    var line1 = [state.street, buildingEn].filter(Boolean).join(', ');
    var parts = (state.parts || []).filter(Boolean);
    var fullParts = [];
    if (parts.length) {
      var restClean = parts.slice(1).join(' ').toLowerCase().replace(/[\s,]+/g, ' ');
      var bClean = buildingEn.toLowerCase().replace(/[\s,]+/g, ' ').trim();
      var buildingAlready = !!bClean && restClean.indexOf(bClean) !== -1;
      fullParts = [parts[0]].concat(buildingEn && !buildingAlready ? [buildingEn] : []).concat(parts.slice(1));
    } else if (line1) {
      fullParts = [line1];
    }
    var full = '';
    if (fullParts.length) {
      full = (line2 ? line2 + ', ' : '') + fullParts.join(', ') + ', ' + COUNTRY;
    } else if (line2) {
      full = line2 + ', ' + COUNTRY;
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
      return list.filter(function (x) { return x && typeof x === 'object' && x.address && typeof x.address === 'object'; });
    } catch (e) { return []; }
  }

  function persistRecent(list) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT))); } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function upsertRecent(state) {
    if (!state || !state.id) return;
    var list = loadRecent().filter(function (x) { return x.id !== state.id; });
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
      btn.title = '최근 검색: ' + (entry.address.roadEn || entry.label || '');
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

    setText('#fRoadEn', current.roadEn ? splitEnAddress(current.roadEn).join(', ') : '');
    setText('#fJibunEn', current.jibunEn ? splitEnAddress(current.jibunEn).join(', ') : '');
    setText('#fRoadname', current.roadnameEn || '');
    setText('#fBuilding', current.buildingName
      ? (current.buildingEn && current.buildingEn !== current.buildingName
        ? current.buildingName + ' → ' + current.buildingEn
        : current.buildingName)
      : '');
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

    var baseEn = splitEnAddress(state.roadEn || state.addressEn || state.jibunEn || '');
    var view = computeView(state);
    var resEn = $('#resEn');
    if (resEn) {
      if (baseEn.length) {
        resEn.textContent = baseEn.join(', ') + ', ' + COUNTRY;
      } else {
        resEn.textContent = [view.line1, view.city, view.state, COUNTRY].filter(Boolean).join(', ');
      }
    }

    var metaBits = [];
    if (state.jibunEn) metaBits.push('지번(영문): ' + splitEnAddress(state.jibunEn).join(', '));
    if (state.koJibun && state.koJibun !== state.koRoad) metaBits.push('지번: ' + state.koJibun);
    if (state.roadnameEn) metaBits.push('도로명: ' + state.roadnameEn);
    if (state.buildingName) {
      metaBits.push('건물명: ' + state.buildingName + (state.buildingEn && state.buildingEn !== state.buildingName ? ' → ' + state.buildingEn : ''));
    }
    if (state.source === 'manual') metaBits.push('직접 입력한 주소');
    var resMeta = $('#resMeta');
    if (resMeta) {
      resMeta.textContent = metaBits.join(' · ');
      resMeta.classList.toggle('hidden', !metaBits.length);
    }

    if (detailInput) detailInput.value = state.detail || '';
    $$('input[name="addrStyle"]').forEach(function (r) {
      r.checked = (r.value === (state.style || 'ko'));
    });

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
    if (!postcodeEmbed) {
      showToast('주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    var bar = $('#pickedBar');
    if (bar) bar.classList.add('hidden');
    if (postcodeWrap) postcodeWrap.classList.remove('hidden');
    var sec = $('#converter');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* =========================================================
   * 8. 초기화
   * ========================================================= */
  function init() {
    detailInput = $('#detailInput');
    if (detailInput) detailInput.addEventListener('input', onDetailInput);

    $$('input[name="addrStyle"]').forEach(function (r) {
      r.addEventListener('change', onStyleChange);
    });

    document.addEventListener('click', onDocumentClick);

    var manualForm = $('#manualForm');
    if (manualForm) manualForm.addEventListener('submit', onManualSubmit);

    var clearBtn = $('#clearRecent');
    if (clearBtn) clearBtn.addEventListener('click', clearRecent);

    var researchBtn = $('#btnResearch');
    if (researchBtn) researchBtn.addEventListener('click', showPostcode);

    renderRecent();
    initPostcodeWithRetry();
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
    RECENT_KEY: RECENT_KEY
  };
})();
