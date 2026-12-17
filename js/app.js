/**
 * HUE ARCHIVE — 색조 메이크업(립 · 치크 · 아이팔레트) 1:1 비교기
 *
 * 불러오는 순서: i18n.js → data.js → app.js
 *  - i18n.js  : LANGS, DEFAULT_LANG, CURRENCY, LABELS, SUGGESTED_KEYWORDS, UI_TEXT
 *  - data.js  : CATEGORIES, MOOD_KEYWORDS, PRODUCTS, GNB, SPEC_FILTERS, PRICE_BANDS
 *
 * 동선: 상단 탭·검색으로 좁히기 → 카드의 '＋ 비교 담기'로 두 제품 고르기 → 하단 비교 카드의 '1:1 비교하기'
 * 세부 스펙 필터는 검색창 옆 버튼 안에 접어 둡니다. 탭·검색어·세부 필터는 모두 함께(AND) 적용됩니다.
 */
(function () {
  "use strict";

  const MAX_COMPARE = 2;
  const POUCH_KEY = "moodnote:pouch"; // 이전 버전에서 저장한 파우치를 그대로 이어 쓰기 위해 키 유지
  const LANG_KEY = "moodnote:lang";

  const state = {
    lang: DEFAULT_LANG,
    query: "",
    tab: "all", // GNB 키
    specs: new Set(), // "group:value" (예: "finish:glow")
    compare: [], // 비교에 담긴 제품 id (최대 2개)
    pouch: [], // 위시 파우치 제품 id — localStorage 연동
    detailId: null, // 단독 상세 모달에 열린 제품 id
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    langSwitch: $("lang-switch"),
    gnb: $("gnb"),
    search: $("search-input"),
    searchClear: $("search-clear"),
    suggest: $("search-suggest"),
    filterToggle: $("filter-toggle"),
    filterCount: $("filter-count"),
    filterPanel: $("filter-panel"),
    specs: $("spec-filters"),
    specStatus: $("spec-status"),
    specReset: $("spec-reset"),
    grid: $("product-grid"),
    summary: $("results-summary"),
    empty: $("empty-state"),
    emptyText: $("empty-text"),
    reset: $("reset-filters"),
    bar: $("compare-bar"),
    slots: $("compare-slots"),
    count: $("compare-count"),
    clear: $("compare-clear"),
    open: $("compare-open"),
    modal: $("compare-modal"),
    close: $("compare-close"),
    tableWrap: $("compare-table-wrap"),
    toast: $("toast"),
    pouchOpen: $("pouch-open"),
    pouchBadge: $("pouch-count"),
    drawer: $("pouch-drawer"),
    drawerClose: $("pouch-close"),
    detail: $("detail-modal"),
    detailClose: $("detail-close"),
    detailEyebrow: $("detail-eyebrow"),
    detailBody: $("detail-body"),
    detailActions: $("detail-actions"),
    pouchList: $("pouch-list"),
    pouchEmpty: $("pouch-empty"),
    pouchFoot: $("pouch-foot"),
    pouchTotal: $("pouch-total"),
    pouchSub: $("pouch-sub"),
    pouchClear: $("pouch-clear"),
  };

  const byId = new Map(PRODUCTS.map((p) => [p.id, p]));

  // HTML 문자열에 넣는 모든 텍스트는 이스케이프 ('rom&nd' 같은 이름, 사용자 검색어 보호)
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /* =========================================================
     다국어 · 통화
     ========================================================= */
  const groupFmt = new Intl.NumberFormat("en-US");

  function rateText(lang = state.lang) {
    const c = CURRENCY[lang];
    return `₩${c.krwPerUnit} ≈ ${c.symbol}1`;
  }

  /** UI 문구: UI_TEXT[lang][key] 의 {자리표시자}를 채움 (없는 언어 키는 한국어로 대체) */
  function t(key, vars = {}) {
    const raw = UI_TEXT[state.lang][key] ?? UI_TEXT.ko[key] ?? key;
    const all = { rate: rateText(), ...vars };
    return raw.replace(/\{(\w+)\}/g, (m, k) => (k in all ? all[k] : m));
  }

  const lab = () => LABELS[state.lang];
  const seasonLabel = (k) => lab().seasons[k];
  const moodLabel = (k) => lab().moods[k];
  /** 실제 발색을 나타내는 작은 원형 컬러 도트 (1~2개) */
  const dotsOf = (p) => (p.dots && p.dots.length ? p.dots.slice(0, 2) : [p.color]);
  const dotsHTML = (p, cls = "") =>
    `<span class="dots ${cls}" aria-hidden="true">${dotsOf(p)
      .map((hex) => `<i class="dot" style="background:${esc(hex)}"></i>`)
      .join("")}</span>`;
  const catLabel = (p) => CATEGORIES[p.category].toUpperCase();

  /** 제형 라벨 (GLOSSY / SATIN / VELVET / MATTE / SHIMMER) */
  const TEXTURE_LABEL = { glow: "GLOSSY", satin: "SATIN", velvet: "VELVET", matte: "MATTE", shimmer: "SHIMMER" };
  const textureLabel = (p) => p.finishTags.map((k) => TEXTURE_LABEL[k]).join(" · ");

  /** HEX → CIE L* (0~100, 명도) */
  function lightness(hex) {
    const n = parseInt(hex.slice(1), 16);
    const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const y = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return Math.round(y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y);
  }
  /** 발색 위에 올릴 글자색 (밝은 색 → 차콜, 어두운 색 → 흰색) */
  const inkOn = (hex) => (lightness(hex) >= 62 ? "#18181B" : "#FFFFFF");

  /** 웜/쿨: 추천 퍼스널 톤 기준 */
  function toneOf(p) {
    const warm = p.seasons.some((k) => k === "spring" || k === "autumn");
    const cool = p.seasons.some((k) => k === "summer" || k === "winter");
    return warm && cool ? t("toneBoth") : warm ? t("toneWarm") : t("toneCool");
  }

  /** 직사각형 컬러 스와치 바: 대표색 (팔레트·4구 치크는 밝은 색 | 대표색 | 진한 색) */
  function swatchHTML(p, cls = "") {
    const cols = p.dots && p.dots.length === 2 ? [p.dots[0], p.color, p.dots[1]] : [p.color];
    return `<div class="swatch ${cls}" aria-hidden="true">${cols
      .map((hex, i) => `<span class="swatch__seg${hex === p.color && (cols.length === 1 || i === 1) ? " is-main" : ""}" style="background:${esc(hex)}"></span>`)
      .join("")}<span class="swatch__hex" style="color:${inkOn(p.color)}">${esc(p.color.toUpperCase())}</span></div>`;
  }

  /** 카드용 5칸 미니 도트 게이지 */
  function gauge(label, n) {
    const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? "is-on" : ""}"></i>`).join("");
    return `<div class="gauge"><span class="gauge__label">${esc(label)}</span>
      <span class="gauge__dots" role="img" aria-label="${esc(t("meterAria", { label, n }))}">${dots}</span></div>`;
  }
  const humidLabel = (p) => t(`humid${p.humidity}`);

  /** 제품 필드를 현재 언어로 (i18n 에 없으면 한국어 기본값) */
  function L(p, field) {
    if (state.lang !== "ko") {
      const v = p.i18n?.[state.lang]?.[field];
      if (v !== undefined) return v;
    }
    return field === "keywords" ? p.keywords_ko : p[field];
  }

  /** 카드 부제: 한국어는 한글 제품명, 그 외 언어는 제품 유형 설명 */
  const subtitle = (p) => (state.lang === "ko" ? p.name_ko : L(p, "type"));
  /** 짧은 표시용 이름 (비교 표·파우치) */
  const displayName = (p) => (state.lang === "ko" ? p.name_ko : p.name);

  /** 원화 정가 → 현재 언어 통화 금액 (반올림 단위 step) */
  function convert(krw, lang = state.lang) {
    const c = CURRENCY[lang];
    if (c.krwPerUnit === 1) return krw;
    return Math.round(krw / c.krwPerUnit / c.step) * c.step;
  }

  function formatMoney(value, lang = state.lang) {
    const c = CURRENCY[lang];
    return `${c.approx ? "≈ " : ""}${c.symbol}${groupFmt.format(value)}`;
  }

  const money = (krw) => formatMoney(convert(krw));

  /* ---------- 확인하지 못한 값 표시 (data.js: estimates · amount: null · ingredientsPending) ---------- */
  /** 해당 필드("price" | "volume")가 추정값인지 */
  const isEst = (p, field) => Array.isArray(p.estimates) && p.estimates.includes(field);
  /** 추정값 옆에 붙는 작은 '추정' 태그 */
  const estTag = (p, field) => (isEst(p, field) ? `<small class="est">${esc(t("estimateTag"))}</small>` : "");
  const hasEstimate = (p) => isEst(p, "price") || isEst(p, "volume");
  /** 표기 용량 (용량을 모르면 '용량 확인 중') */
  const volText = (p) => (p.amount == null ? t("volumePending") : p.volume);
  /** g당 단가 문구 (용량을 모르면 계산하지 않음) */
  const unitText = (p) => (p.amount == null ? t("volumePending") : t("perUnit", { price: unitMoney(p.price / p.amount) }));

  function setLang(lang, { save = true } = {}) {
    if (!UI_TEXT[lang]) lang = DEFAULT_LANG;
    state.lang = lang;
    document.documentElement.lang = LANGS[lang].htmlLang;
    if (save) {
      try {
        localStorage.setItem(LANG_KEY, lang);
      } catch (err) {}
    }
    els.langSwitch.querySelectorAll("[data-lang]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
    });
    applyStaticText();
    renderSuggest();
    syncSuggestActive();
    renderGnb();
    renderSpecs();
    render();
    renderCompareBar();
    renderPouch();
    if (els.modal.open) fillCompareTable();
    if (els.detail.open) renderDetail();
    refreshToast();
  }

  function initialLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && UI_TEXT[saved]) return saved;
    } catch (err) {}
    const nav = (navigator.language || "").toLowerCase();
    if (nav.startsWith("ja")) return "ja";
    if (nav.startsWith("zh")) return "zh";
    return DEFAULT_LANG;
  }

  /** HTML 의 고정 문구 갱신: data-i18n(본문) · data-i18n-ph(placeholder) · data-i18n-aria(aria-label) */
  function applyStaticText() {
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  }

  /* =========================================================
     검색
     - 제품명·브랜드(영문/한글) · 유형 · 검색어(3개 언어) · 핵심 성분(3개 언어)에서 찾음
     - 대소문자·띄어쓰기·전각/반각 무시, 여러 단어는 모두 포함해야 일치(AND), 부분 일치
     ========================================================= */
  const norm = (s) => String(s).normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const toTerms = (list) => (list || []).map((name) => ({ name, key: norm(name) }));
  const otherLangs = Object.keys(LANGS).filter((l) => l !== "ko");

  const searchIndex = new Map(
    PRODUCTS.map((p) => {
      const tr = otherLangs.map((l) => p.i18n?.[l] || {});
      return [
        p.id,
        {
          text: norm([p.name, p.brand, p.name_ko, p.brand_ko, p.type, ...tr.map((x) => x.type)].filter(Boolean).join(" ")),
          keywords: toTerms([...(p.keywords_ko || []), ...tr.flatMap((x) => x.keywords || [])]),
          ingredients: toTerms([
            ...p.keyIngredients.map((i) => i.name),
            ...tr.flatMap((x) => (x.keyIngredients || []).map((i) => i.name)),
          ]),
        },
      ];
    })
  );

  function queryTokens() {
    return norm(state.query) === "" ? [] : state.query.trim().split(/\s+/).map(norm).filter(Boolean);
  }

  function collect(terms, tk, hits) {
    let found = false;
    terms.forEach((term) => {
      if (term.key.includes(tk)) {
        hits.add(term.name);
        found = true;
      }
    });
    return found;
  }

  function searchMatch(product, tokens) {
    const keywordHits = new Set();
    const ingredientHits = new Set();
    if (tokens.length === 0) return { ok: true, keywordHits: [], ingredientHits: [] };
    const idx = searchIndex.get(product.id);
    const ok = tokens.every((tk) => {
      const inText = idx.text.includes(tk);
      const inKeywords = collect(idx.keywords, tk, keywordHits);
      const inIngredients = collect(idx.ingredients, tk, ingredientHits);
      return inText || inKeywords || inIngredients;
    });
    return { ok, keywordHits: [...keywordHits], ingredientHits: [...ingredientHits] };
  }

  /** 개발용 점검: 검색어(3개 언어)에 다른 무드의 키워드가 섞이면 콘솔 경고 */
  function checkKeywordConsistency() {
    PRODUCTS.forEach((p) => {
      const all = [...(p.keywords_ko || []), ...otherLangs.flatMap((l) => p.i18n?.[l]?.keywords || [])];
      Object.entries(MOOD_KEYWORDS).forEach(([mood, words]) => {
        if (mood === p.mood) return;
        const wrong = all.filter((k) => words.includes(k));
        if (wrong.length) console.warn(`[HUE ARCHIVE] ${p.id}: 무드(${p.mood})와 맞지 않는 키워드 → ${wrong.join(", ")}`);
      });
    });
  }

  function renderSuggest() {
    const words = SUGGESTED_KEYWORDS[state.lang] || SUGGESTED_KEYWORDS.ko;
    els.suggest.innerHTML =
      `<span class="search__suggest-label">${esc(t("suggestLabel"))}</span>` +
      words.map((w) => `<button type="button" class="kw" data-kw="${esc(w)}">${esc(w)}</button>`).join("");
  }

  function syncSuggestActive() {
    const q = norm(state.query);
    els.suggest.querySelectorAll(".kw").forEach((b) => {
      b.classList.toggle("is-active", q !== "" && norm(b.dataset.kw) === q);
    });
  }

  function setQuery(value) {
    state.query = value;
    if (els.search.value !== value) els.search.value = value;
    els.searchClear.hidden = value === "";
    syncSuggestActive();
    render();
  }

  /* =========================================================
     탭 · 세부 스펙 필터
     ========================================================= */
  function priceBandOf(krw) {
    return Object.keys(PRICE_BANDS).find((k) => krw >= PRICE_BANDS[k].min && krw < PRICE_BANDS[k].max);
  }

  function specMatch(p, spec) {
    const [group, value] = spec.split(":");
    if (group === "season") return p.seasons.includes(value);
    if (group === "finish") return p.finishTags.includes(value);
    if (group === "point") return p.concerns.includes(value);
    if (group === "price") return priceBandOf(p.price) === value;
    return false;
  }

  function filterOk(p) {
    const tabOk = !GNB[state.tab] || GNB[state.tab].includes(p.category);
    const specOk = [...state.specs].every((s) => specMatch(p, s)); // AND
    return tabOk && specOk;
  }

  /** 스펙 칩 이름 (가격대는 대만·일본에서 환산 금액으로 표기) */
  function specLabel(group, value) {
    if (group === "season") return seasonLabel(value);
    if (group === "finish") return lab().finishes[value];
    if (group === "point") return lab().points[value];
    if (!CURRENCY[state.lang].approx) return lab().priceBands[value];
    const { symbol } = CURRENCY[state.lang];
    const { min, max } = PRICE_BANDS[value];
    const n = (krw) => groupFmt.format(convert(krw));
    if (max === Infinity) return `≈ ${symbol}${n(min)}+`;
    if (!min) return `< ${symbol}${n(max)}`;
    return `≈ ${symbol}${n(min)}–${n(max)}`;
  }

  function renderGnb() {
    els.gnb.innerHTML = Object.keys(GNB)
      .map((k) => {
        const on = state.tab === k;
        return `<button type="button" class="tab${on ? " is-active" : ""}" data-tab="${k}" aria-pressed="${on}">${esc(lab().gnb[k])}</button>`;
      })
      .join("");
  }

  function renderSpecs() {
    els.specs.innerHTML = Object.entries(SPEC_FILTERS)
      .map(([group, values]) => {
        const name = lab().specGroups[group];
        const chips = values
          .map((v) => {
            const key = `${group}:${v}`;
            const on = state.specs.has(key);
            return `<button type="button" class="chip${on ? " is-active" : ""}" data-spec="${esc(key)}" aria-pressed="${on}">${esc(
              specLabel(group, v)
            )}</button>`;
          })
          .join("");
        return `
          <div class="filter-group">
            <h3 class="filter-group__label">${esc(name)}</h3>
            <div class="chips" role="group" aria-label="${esc(name)}">${chips}</div>
          </div>`;
      })
      .join("");
    syncSpecStatus();
  }

  function syncSpecStatus() {
    const n = state.specs.size;
    els.specStatus.textContent = n ? t("specActive", { n }) : t("specHint");
    els.specStatus.classList.toggle("is-active", n > 0);
    els.specReset.disabled = n === 0 && state.tab === "all";
    // 필터 버튼 옆 숫자: 고른 세부 조건이 있을 때만 표시
    els.filterCount.hidden = n === 0;
    els.filterCount.textContent = n;
    els.filterToggle.setAttribute("aria-label", n ? `${t("filterToggle")}, ${t("filterCountAria", { n })}` : t("filterToggle"));
  }

  function setPanel(open, { focus = false } = {}) {
    els.filterPanel.classList.toggle("is-open", open);
    els.filterPanel.inert = !open; // 접혀 있을 때 안의 버튼으로 탭 이동하지 않게
    els.filterToggle.setAttribute("aria-expanded", String(open));
    if (focus) (open ? els.filterPanel.querySelector("button") : els.filterToggle)?.focus();
  }

  /**
   * 버튼 묶음을 다시 그리면(innerHTML) 눌렀던 버튼이 사라져 포커스가 body 로 빠짐.
   * 다시 그리기 전에 포커스가 그 묶음 안에 있었으면, 새로 그린 같은 버튼에 포커스를 돌려줌.
   */
  function withFocusKept(container, selector, rerender) {
    const had = container.contains(document.activeElement);
    rerender();
    if (had) container.querySelector(selector)?.focus({ preventScroll: true });
  }

  function toggleSpec(key) {
    withFocusKept(els.specs, `[data-spec="${CSS.escape(key)}"]`, () => applySpec(key));
  }

  function applySpec(key) {
    const [group] = key.split(":");
    if (state.specs.has(key)) state.specs.delete(key);
    else {
      // 가격대: 한 제품은 한 가격대에만 속하므로 AND 로 두 개를 고르면 항상 0개 → 하나만 유지
      if (group === "price") [...state.specs].filter((s) => s.startsWith("price:")).forEach((s) => state.specs.delete(s));
      state.specs.add(key);
    }
    renderSpecs();
    render();
  }

  function setTab(tab) {
    if (!(tab in GNB) || tab === state.tab) return;
    state.tab = tab;
    withFocusKept(els.gnb, `[data-tab="${CSS.escape(tab)}"]`, renderGnb);
    syncSpecStatus();
    render();
  }

  /** '필터 초기화' — 탭·세부 필터를 비움 (검색어는 유지) */
  function resetFilters() {
    state.tab = "all";
    state.specs.clear();
    renderGnb();
    renderSpecs();
    render();
  }

  /** 빈 결과 화면의 초기화 — 필터와 검색어까지 모두 */
  function resetAll() {
    resetFilters();
    setQuery("");
    els.search.focus();
  }

  /* =========================================================
     카드
     ========================================================= */
  function createCard({ product: p, keywordHits, ingredientHits }, index) {
    const li = document.createElement("li");
    li.className = `card card--${p.category}`;
    li.dataset.id = p.id;
    li.style.setProperty("--swatch", p.color);
    li.style.animationDelay = `${Math.min(index, 8) * 35}ms`;

    // 작은 태그: 추천 퍼스널 톤 (제형은 상단 제형 라벨로)
    const pills = p.seasons
      .map((k) => `<li class="pill pill--${k}${state.specs.has(`season:${k}`) ? " is-match" : ""}">${esc(seasonLabel(k))}</li>`)
      .join("");
    const finishMatch = p.finishTags.some((k) => state.specs.has(`finish:${k}`));

    const hitParts = [];
    if (keywordHits.length) hitParts.push(`${esc(t("hitKeyword"))} · ${keywordHits.map(esc).join(", ")}`);
    if (ingredientHits.length) hitParts.push(`${esc(t("hitIngredient"))} · ${ingredientHits.map(esc).join(", ")}`);
    const hitLine = hitParts.length ? `<p class="card__hit">${hitParts.join(" / ")}</p>` : "";

    const keys = p.ingredientsPending
      ? `<span class="pending">${esc(t("keysPending"))}</span>`
      : L(p, "keyIngredients")
          .slice(0, 2)
          .map((i) => esc(i.name))
          .join(" · ");

    li.innerHTML = `
      ${swatchHTML(p, "card__swatch")}
      <button type="button" class="pouch-toggle" data-id="${esc(p.id)}"><span aria-hidden="true">♡</span></button>
      <div class="card__meta">
        <span class="card__texture${finishMatch ? " is-match" : ""}">${textureLabel(p)}</span>
        <span class="card__cat">${catLabel(p)}</span>
      </div>
      <div class="card__body">
        <p class="card__brand">${esc(p.brand)}</p>
        <h3 class="card__name"><button type="button" class="card__open" data-id="${esc(p.id)}" aria-label="${esc(t("cardOpenAria", { name: p.name }))}">${esc(p.name)}</button></h3>
        <p class="card__name-ko">${esc(subtitle(p))}</p>
        <div class="spec" role="group" aria-label="${esc(t("specAria"))}">
          ${gauge(t("specPigment"), p.pigment)}${gauge(t("specGloss"), p.gloss)}${gauge(t("specLongwear"), p.longwear)}
        </div>
        <ul class="pills" aria-label="${esc(t("tonesAria"))}">${pills}</ul>
        <p class="card__keys"><span>${esc(t("keyLabel"))}</span>${keys}</p>
        ${hitLine}
        <div class="card__foot">
          <p class="card__price">${esc(money(p.price))}</p>
          <button type="button" class="compare-toggle" data-id="${esc(p.id)}"></button>
        </div>
      </div>
    `;
    return li;
  }

  function renderSummary(count) {
    const parts = [];
    if (state.tab !== "all") parts.push(lab().gnb[state.tab]);
    state.specs.forEach((s) => parts.push(specLabel(...s.split(":"))));
    if (state.query.trim()) parts.push(t("queryQuote", { q: state.query.trim() })); // KR “ ” · TW/JP 「 」
    if (parts.length === 0) parts.push(t("allProducts"));
    const em = document.createElement("em");
    em.textContent = t("count", { n: count });
    els.summary.replaceChildren(document.createTextNode(parts.join(" · ") + " "), em);
  }

  function renderEmpty() {
    const q = state.query.trim();
    const filtered = state.tab !== "all" || state.specs.size > 0;
    const key = q && filtered ? "emptyBoth" : q ? "emptyQuery" : "emptyFilter";
    els.emptyText.textContent = t(key, { q });
    els.reset.textContent = q ? t("resetAll") : t("resetFilters");
  }

  function render() {
    const tokens = queryTokens();
    const list = [];
    PRODUCTS.forEach((p) => {
      if (!filterOk(p)) return;
      const m = searchMatch(p, tokens);
      if (m.ok) list.push({ product: p, keywordHits: m.keywordHits, ingredientHits: m.ingredientHits });
    });
    els.grid.replaceChildren(...list.map(createCard));
    els.empty.hidden = list.length > 0;
    els.grid.hidden = list.length === 0;
    if (list.length === 0) renderEmpty();
    renderSummary(list.length);
    syncSpecStatus();
    syncCompareButtons();
    syncPouchButtons();
  }

  /* =========================================================
     다이얼로그 공통 (상세 모달 · 비교 모달 · 파우치 드로어)
     ========================================================= */
  function isOutside(dialog, e) {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }

  function syncScrollLock() {
    document.body.classList.toggle("is-locked", !!document.querySelector("dialog[open]"));
  }

  function setupDialog(dialog) {
    let downOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      downOutside = e.target === dialog && isOutside(dialog, e);
    });
    dialog.addEventListener("click", (e) => {
      if (downOutside && e.target === dialog && isOutside(dialog, e)) closeDialog(dialog);
      downOutside = false;
    });
    dialog.addEventListener("close", () => {
      // ESC 등 브라우저가 닫은 경우
      syncScrollLock();
      placeToast();
    });
  }

  function openDialog(dialog) {
    if (dialog.open) return;
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    dialog.showModal();
    syncScrollLock();
    placeToast(); // 떠 있던 토스트가 새 모달 뒤에 깔리지 않게
  }

  function closeDialog(dialog) {
    if (dialog.open) dialog.close();
    syncScrollLock();
    placeToast();
  }

  /* =========================================================
     비교 담기 · 하단 비교 카드
     ========================================================= */
  function toggleCompare(id) {
    const i = state.compare.indexOf(id);
    if (i > -1) state.compare.splice(i, 1);
    else if (state.compare.length >= MAX_COMPARE) {
      showToast("compareMax", { n: MAX_COMPARE });
      return;
    } else state.compare.push(id);
    updateCompareUI();
  }

  function syncCompareButtons() {
    const full = state.compare.length >= MAX_COMPARE;
    els.grid.querySelectorAll(".compare-toggle").forEach((btn) => {
      const on = state.compare.includes(btn.dataset.id);
      const name = byId.get(btn.dataset.id).name;
      btn.classList.toggle("is-on", on);
      btn.classList.toggle("is-dim", full && !on);
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", t(on ? "compareRemoveAria" : "compareAddAria", { name }));
      btn.textContent = on ? t("compareOn") : t("compareAdd");
    });
    els.grid.querySelectorAll(".card").forEach((card) => card.classList.toggle("is-picked", state.compare.includes(card.dataset.id)));
  }

  function renderCompareBar() {
    const n = state.compare.length;
    els.bar.classList.toggle("is-ready", n === MAX_COMPARE);
    els.count.textContent = `${n} / ${MAX_COMPARE}`;
    els.clear.hidden = n === 0;
    els.open.disabled = n < MAX_COMPARE;
    els.open.textContent = n === MAX_COMPARE ? t("compareOpen") : n === 1 ? t("compareNeedOne") : t("compareNeedTwo");

    const slot = (i) => {
      const p = byId.get(state.compare[i]);
      return p
        ? `<li class="slot" style="--swatch:${esc(p.color)}">
             ${dotsHTML(p, "slot__dots")}
             <span class="slot__text"><small>${esc(p.brand)}</small>${esc(displayName(p))}</span>
             <button type="button" class="slot__remove" data-id="${esc(p.id)}" aria-label="${esc(t("compareRemoveAria", { name: p.name }))}">×</button>
           </li>`
        : `<li class="slot slot--empty"><span class="slot__plus" aria-hidden="true">＋</span><span>${esc(i === 0 ? t("compareBarHint") : t("slotEmpty"))}</span></li>`;
    };
    els.slots.innerHTML = `${slot(0)}<li class="vs" aria-hidden="true">VS</li>${slot(1)}`;
  }

  function updateCompareUI() {
    syncCompareButtons();
    renderCompareBar();
    if (els.detail.open) syncDetailActions();
    if (els.modal.open && state.compare.length < MAX_COMPARE) closeDialog(els.modal);
  }

  /* =========================================================
     비교 모달
     ========================================================= */
  function ingredientList(items, shared, cls) {
    return `<ul class="ing ${cls}">${items
      .map(
        (it) => `<li class="${shared.has(it.name) ? "is-shared" : ""}">
          <strong>${esc(it.name)}</strong><span>${esc(it.benefit || it.reason)}</span>
        </li>`
      )
      .join("")}</ul>`;
  }

  const intersect = (a, b) => new Set(a.filter((x) => b.includes(x)));

  /** 원화 g당 단가 → 표시 통화 (원화는 10원, 그 외는 1단위로 반올림) */
  function unitMoney(krwPerGram) {
    const c = CURRENCY[state.lang];
    const v = c.krwPerUnit === 1 ? Math.round(krwPerGram / 10) * 10 : Math.round(krwPerGram / c.krwPerUnit);
    return formatMoney(v);
  }

  /** 1~5 점수 미터 (도트 5칸 + 숫자) */
  function meter(label, n) {
    const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? "is-on" : ""}"></i>`).join("");
    return `<div class="meter"><span class="meter__label">${esc(label)}</span>
      <span class="meter__dots" role="img" aria-label="${esc(t("meterAria", { label, n }))}">${dots}</span>
      <b class="meter__num">${n}/5</b></div>`;
  }

  /** 듀얼 발색 대조 (Split Swatch): 두 발색 블록을 틈 없이 맞대어 배치 */
  function splitSwatch(a, b) {
    const la = lightness(a.color);
    const lb = lightness(b.color);
    const half = (p, l) => `
      <div class="split__half" style="background:${esc(p.color)};color:${inkOn(p.color)}" data-id="${esc(p.id)}">
        <span class="split__hex">${esc(p.color.toUpperCase())}</span>
        <strong class="split__name">${esc(displayName(p))}</strong>
        <span class="split__facts">
          <span>${esc(toneOf(p))}</span><span>L* ${l}</span><span>${textureLabel(p)}</span>
        </span>
        ${p.dots && p.dots.length === 2
          ? `<span class="split__strip">${[p.dots[0], p.color, p.dots[1]].map((h) => `<i style="background:${esc(h)}"></i>`).join("")}</span>`
          : ""}
      </div>`;
    const light =
      Math.abs(la - lb) < 3
        ? t("splitLightSame", { a: la, b: lb })
        : t("splitLighter", { name: displayName(la > lb ? a : b), a: la, b: lb });
    return `
      <section class="split" aria-labelledby="split-title">
        <h3 class="split__title" id="split-title">${esc(t("splitTitle"))}</h3>
        <div class="split__bar" role="img" aria-label="${esc(t("splitAria", { a: displayName(a), b: displayName(b) }))}">
          ${half(a, la)}${half(b, lb)}
        </div>
        ${scaleBars(a, b)}
        <dl class="split__notes">
          <div><dt>${esc(t("splitLight"))}</dt><dd>${esc(light)}</dd></div>
          <div><dt>${esc(t("splitTone"))}</dt><dd>${esc(toneOf(a))} <span>vs</span> ${esc(toneOf(b))}</dd></div>
          <div><dt>${esc(t("splitTexture"))}</dt><dd>${textureLabel(a)} <span>vs</span> ${textureLabel(b)}</dd></div>
        </dl>
        <p class="split__foot">${esc(t("splitNote"))} ${esc(t("scaleNote"))}</p>
      </section>`;
  }

  /**
   * 웜/쿨 & 명도 비교 바: 0~100 트랙 두 줄에 A(채운 원) · B(테두리 원) 마커를 겹쳐 표시
   *  - 색온도 toneScore      : 0 웜 ← → 100 쿨
   *  - 명도   lightnessScore : 0 딥 ← → 100 라이트
   * 두 제품 모두 값이 있는 줄만 그림
   */
  const SCALES = [
    { key: "tone", field: "toneScore", label: "scaleTone", min: "scaleWarm", max: "scaleCool" },
    { key: "light", field: "lightnessScore", label: "scaleLight", min: "scaleDeep", max: "scaleBright" },
  ];
  const scorePos = (n) => Math.min(100, Math.max(0, n));
  /**
   * 마커 배치 기준
   *  - |A − B| ≥ 10: 두 마커 모두 트랙(6px) 정중앙 라인 위 (scale__mark--on)
   *  - |A − B| < 10: A 는 라인 위(−11px), B 는 라인 아래(+11px)로 분리 (scale__mark--up / --down)
   *    점수가 완전히 같아도 위·아래로 갈라져 둘 다 읽힘. 가로 위치(left %)는 항상 점수 그대로
   */
  const SCALE_NEAR = 10; // 8 이면 390px 모바일에서 두 원이 1px 맞닿아 10 으로 올림
  /** A / B 미니 원형 배지 (비교 바 마커 · 범례 · 비교표 헤더 공통) */
  const abBadge = (who, cls = "", left = null) =>
    `<span class="ab ab--${who}${cls ? " " + cls : ""}"${left === null ? "" : ` style="left:${scorePos(left)}%"`} aria-hidden="true">${who.toUpperCase()}</span>`;

  function scaleBars(a, b) {
    const rows = SCALES.filter((s) => Number.isFinite(a[s.field]) && Number.isFinite(b[s.field]))
      .map((s) => {
        const [va, vb] = [a[s.field], b[s.field]];
        const aria = t("scaleAria", { label: t(s.label), a: displayName(a), va, b: displayName(b), vb, min: t(s.min), max: t(s.max) });
        const near = Math.abs(va - vb) < SCALE_NEAR;
        return `
          <div class="scale${near ? " is-near" : ""}" data-scale="${s.key}">
            <span class="scale__label">${esc(t(s.label))}</span>
            <span class="scale__end">${esc(t(s.min))}</span>
            <span class="scale__track scale__track--${s.key}" role="img" aria-label="${esc(aria)}">
              ${abBadge("b", `scale__mark scale__mark--b scale__mark--${near ? "down" : "on"}`, vb)}
              ${abBadge("a", `scale__mark scale__mark--a scale__mark--${near ? "up" : "on"}`, va)}
            </span>
            <span class="scale__end">${esc(t(s.max))}</span>
          </div>`;
      })
      .join("");
    if (!rows) return "";
    return `
      <div class="scales">
        <p class="scales__legend">
          <span class="scales__item">${abBadge("a")}<span class="scales__name">${esc(displayName(a))}</span></span>
          <span class="scales__item">${abBadge("b")}<span class="scales__name">${esc(displayName(b))}</span></span>
        </p>
        ${rows}
      </div>`;
  }

  function buildTable(a, b) {
    const keyA = L(a, "keyIngredients");
    const keyB = L(b, "keyIngredients");
    const sharedKey = intersect(keyA.map((i) => i.name), keyB.map((i) => i.name));
    const sharedSeason = intersect(a.seasons, b.seasons);
    const sameMood = a.mood === b.mood;
    // 용량을 모르는 제품이 있으면 단가 비교 배지는 생략
    const unitA = a.amount == null ? null : a.price / a.amount;
    const unitB = b.amount == null ? null : b.price / b.amount;
    const cheaperUnit = unitA == null || unitB == null || Math.abs(unitA - unitB) < 1 ? null : unitA < unitB ? a.id : b.id;
    const approx = CURRENCY[state.lang].approx;

    const head = (p, who) => `
      <th scope="col" style="--swatch:${esc(p.color)}">
        <span class="cmp-top"><span class="card__cat">${catLabel(p)}</span><span class="card__texture">${textureLabel(p)}</span></span>
        <small>${esc(p.brand)}</small>
        <span class="cmp-name">${abBadge(who, "ab--sm")}${esc(displayName(p))}</span>
        <span class="cmp-shade">${esc(L(p, "shade"))}</span>
      </th>`;

    const rows = [
      {
        key: "tone",
        label: t("rowTone"),
        cell: (p) => `<ul class="tags">${p.seasons
          .map((k) => `<li class="pill pill--${k}${sharedSeason.has(k) ? " is-shared" : ""}">${esc(seasonLabel(k))}</li>`)
          .join("")}</ul>`,
      },
      {
        key: "mood",
        label: t("rowMood"),
        cell: (p) => `<p class="cmp-mood${sameMood ? " is-shared" : ""}">${esc(moodLabel(p.mood))}</p>
          <ul class="tags">${L(p, "vibes").map((v) => `<li class="vibe">#${esc(v)}</li>`).join("")}</ul>`,
      },
      {
        key: "texture",
        label: t("rowTexture"),
        cell: (p) => `${esc(L(p, "texture"))}<span class="cmp-sub">${esc(t("finish"))} · ${esc(L(p, "finish"))}</span>
          <ul class="tags">${p.finishTags.map((k) => `<li class="pill pill--finish">${esc(lab().finishes[k])}</li>`).join("")}</ul>`,
      },
      {
        key: "wear",
        label: t("rowWear"),
        cell: (p) => `${meter(t("specPigment"), p.pigment)}${meter(t("specGloss"), p.gloss)}${meter(t("specLongwear"), p.longwear)}
          <p class="cmp-sub cmp-wear">${esc(L(p, "wear"))}</p>`,
      },
      {
        key: "unit",
        label: t("rowUnit"),
        cell: (p) => `
          <span class="cmp-unit${p.amount == null ? " is-pending" : ""}">${esc(unitText(p))}</span>
          <span class="cmp-sub">${esc(money(p.price))}${estTag(p, "price")} / ${esc(volText(p))}${p.amount == null ? "" : estTag(p, "volume")}</span>
          <span class="cmp-sub">${esc(approx ? t("priceConverted", { krw: formatMoney(p.price, "ko") }) : t("priceBase"))}</span>
          ${hasEstimate(p) ? `<span class="cmp-sub cmp-est">${esc(t("estimateNote"))}</span>` : ""}
          ${p.id === cheaperUnit ? `<span class="badge badge--accent">${esc(t("unitCheaper"))}</span>` : ""}`,
      },
      {
        key: "key",
        label: t("rowKey"),
        cell: (p) => {
          if (p.ingredientsPending) return `<p class="pending">${esc(t("ingredientsPending"))}</p>`;
          const c = L(p, "cautionIngredients");
          return `${ingredientList(L(p, "keyIngredients"), sharedKey, "ing--key")}
            <p class="cmp-caution-title">${esc(t("cautionTitle"))}
              ${c.length === 0
                ? `<span class="badge badge--safe">${esc(t("cautionNone"))}</span>`
                : `<span class="badge badge--warn">${esc(t("cautionSome", { n: c.length }))}</span>`}</p>
            ${c.length ? ingredientList(c, new Set(), "ing--caution") : ""}`;
        },
      },
    ];

    rows.push({
      key: "insight",
      label: t("rowInsight"),
      cell: (p) => insightList(p, true),
    });

    const hint =
      sharedKey.size || sharedSeason.size
        ? `<p class="cmp-hint"><span class="mark" aria-hidden="true"></span>${esc(t("sharedHint"))}</p>`
        : "";

    return `
      ${splitSwatch(a, b)}
      <table class="cmp-table">
        <thead><tr><th scope="col" class="cmp-corner"><span class="sr-only">${esc(t("rowItem"))}</span></th>${head(a, "a")}${head(b, "b")}</tr></thead>
        <tbody>
          ${rows.map((r) => `<tr data-row="${r.key}"><th scope="row">${esc(r.label)}</th><td>${r.cell(a)}</td><td>${r.cell(b)}</td></tr>`).join("")}
        </tbody>
      </table>
      ${hint}`;
  }

  /** K-뷰티 인사이트 (랭킹·구매 / 습한 날씨 / 꿀조합) */
  function insightList(p, compact = false) {
    const ins = L(p, "insights");
    const item = (key, label, extra = "") => `
      <li class="insight insight--${key}">
        <p class="insight__label">${esc(label)}${extra}</p>
        <p class="insight__text">${esc(ins[key])}</p>
      </li>`;
    return `<ul class="insights${compact ? " insights--compact" : ""}">
      ${item("buy", t("insightBuy"))}
      ${item("climate", t("insightClimate"), ` <span class="humid humid--${p.humidity}">${esc(humidLabel(p))}</span>`)}
      ${item("combo", t("insightCombo"))}
    </ul>`;
  }

  function renderDetail() {
    const p = byId.get(state.detailId);
    if (!p) return;
    const keys = L(p, "keyIngredients");
    const caution = L(p, "cautionIngredients");
    const approx = CURRENCY[state.lang].approx;
    els.detailEyebrow.innerHTML = `<span class="card__cat">${catLabel(p)}</span><span class="card__texture">${textureLabel(p)}</span>`;
    const sec = (title, body, cls = "") => `<section class="dsec ${cls}"><h3 class="dsec__title">${esc(title)}</h3>${body}</section>`;
    els.detailBody.innerHTML = `
      ${swatchHTML(p, "detail-swatch")}
      <header class="detail-hero">
        <p class="detail-hero__brand">${esc(p.brand)}</p>
        <h2 class="detail-hero__name" id="detail-title">${esc(p.name)}</h2>
        <p class="detail-hero__sub">${esc(subtitle(p))} · ${esc(L(p, "shade"))} · ${esc(volText(p))}${p.amount == null ? "" : estTag(p, "volume")}</p>
        <p class="detail-hero__price">${esc(money(p.price))}${estTag(p, "price")}
          <span>${esc(approx ? t("priceConverted", { krw: formatMoney(p.price, "ko") }) : t("priceBase"))}</span></p>
        <p class="detail-hero__note">${esc(L(p, "note"))}</p>
      </header>
      <div class="dgrid">
        ${sec(t("secTexture"), `<p class="dsec__lead">${esc(L(p, "texture"))}</p>
          <p class="dsec__sub">${esc(t("finish"))} · ${esc(L(p, "finish"))}</p>
          <ul class="tags">${p.finishTags.map((k) => `<li class="pill pill--finish">${esc(lab().finishes[k])}</li>`).join("")}</ul>`)}
        ${sec(t("secMood"), `<p class="cmp-mood">${esc(moodLabel(p.mood))}</p>
          <ul class="tags">${L(p, "vibes").map((v) => `<li class="vibe">#${esc(v)}</li>`).join("")}</ul>`)}
        ${sec(t("secWear"), `${meter(t("specPigment"), p.pigment)}${meter(t("specGloss"), p.gloss)}${meter(t("specLongwear"), p.longwear)}
          <p class="dsec__sub">${esc(L(p, "wear"))}</p>`)}
        ${sec(t("secTone"), `<ul class="tags">${p.seasons
          .map((k) => `<li class="pill pill--${k}">${esc(seasonLabel(k))}</li>`)
          .join("")}</ul>`)}
        ${sec(t("secUnit"), `<p class="cmp-unit${p.amount == null ? " is-pending" : ""}">${esc(unitText(p))}</p>
          <p class="dsec__sub">${esc(money(p.price))}${estTag(p, "price")} / ${esc(volText(p))}${p.amount == null ? "" : estTag(p, "volume")}</p>
          ${hasEstimate(p) ? `<p class="dsec__sub dsec__est">${esc(t("estimateNote"))}</p>` : ""}`)}
        ${sec(t("secKey"), p.ingredientsPending
          ? `<p class="pending">${esc(t("ingredientsPending"))}</p>`
          : `${ingredientList(keys, new Set(), "ing--key")}
          <p class="cmp-caution-title">${esc(t("cautionTitle"))}
            ${caution.length
              ? `<span class="badge badge--warn">${esc(t("cautionSome", { n: caution.length }))}</span>`
              : `<span class="badge badge--safe">${esc(t("cautionNone"))}</span>`}</p>
          ${caution.length ? ingredientList(caution, new Set(), "ing--caution") : ""}`)}
      </div>
      ${sec(t("secTips"), insightList(p) + `<p class="dsec__foot">${esc(t("tipNote"))}</p>`, "dsec--tips")}
    `;
    syncDetailActions();
  }

  function syncDetailActions() {
    const p = byId.get(state.detailId);
    if (!p) return;
    const inCompare = state.compare.includes(p.id);
    const inPouch = state.pouch.includes(p.id);
    const full = state.compare.length >= MAX_COMPARE && !inCompare;
    els.detailActions.innerHTML = `
      <button type="button" class="btn btn--ghost${inPouch ? " is-on" : ""}" data-detail="pouch" aria-pressed="${inPouch}">${esc(t(inPouch ? "pouchSaved" : "pouchSave"))}</button>
      <button type="button" class="btn btn--primary${inCompare ? " is-on" : ""}${full ? " is-dim" : ""}" data-detail="compare" aria-pressed="${inCompare}">${esc(t(inCompare ? "compareOn" : "compareAdd"))}</button>`;
  }

  function openDetail(id) {
    if (!byId.has(id)) return;
    state.detailId = id;
    renderDetail();
    els.detailBody.scrollTop = 0;
    openDialog(els.detail);
  }

  function fillCompareTable() {
    const [a, b] = state.compare.map((id) => byId.get(id));
    if (a && b) els.tableWrap.innerHTML = buildTable(a, b);
  }

  function openCompare() {
    if (state.compare.length < MAX_COMPARE) return;
    fillCompareTable();
    els.tableWrap.scrollTop = 0;
    openDialog(els.modal);
  }

  /* =========================================================
     위시 파우치 (localStorage)
     ========================================================= */
  function loadPouch() {
    try {
      const saved = JSON.parse(localStorage.getItem(POUCH_KEY) || "[]");
      return Array.isArray(saved) ? [...new Set(saved)].filter((id) => byId.has(id)) : [];
    } catch (err) {
      return [];
    }
  }

  function savePouch() {
    try {
      localStorage.setItem(POUCH_KEY, JSON.stringify(state.pouch));
    } catch (err) {
      // 저장소를 쓸 수 없는 환경 — 이번 방문 동안만 유지
    }
  }

  function togglePouch(id) {
    const i = state.pouch.indexOf(id);
    const p = byId.get(id);
    const added = i === -1;
    if (added) state.pouch.push(id);
    else state.pouch.splice(i, 1);
    if (!els.drawer.open) showToast(added ? "toastAdded" : "toastRemoved", { name: p.name });
    savePouch();
    updatePouchUI();
  }

  function syncPouchButtons() {
    els.grid.querySelectorAll(".pouch-toggle").forEach((btn) => {
      const on = state.pouch.includes(btn.dataset.id);
      const name = byId.get(btn.dataset.id).name;
      btn.classList.toggle("is-on", on);
      btn.firstElementChild.textContent = on ? "♥" : "♡";
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", t(on ? "heartRemove" : "heartAdd", { name }));
    });
  }

  function renderPouch() {
    const items = state.pouch.map((id) => byId.get(id));
    // 총액은 화면에 보이는 각 금액(환산·반올림 후)의 합 — 목록과 합계가 어긋나지 않게
    const total = items.reduce((sum, p) => sum + convert(p.price), 0);
    const n = items.length;

    els.pouchBadge.textContent = n;
    els.pouchOpen.classList.toggle("has-items", n > 0);
    els.pouchOpen.setAttribute("aria-label", t("pouchAria", { n }));

    els.pouchEmpty.hidden = n > 0;
    els.pouchList.hidden = n === 0;
    els.pouchFoot.hidden = n === 0;
    els.pouchSub.textContent = t("count", { n });
    els.pouchTotal.textContent = formatMoney(total);

    els.pouchList.innerHTML = items
      .map(
        (p) => `
        <li class="pouch-item" style="--swatch:${esc(p.color)}">
          ${dotsHTML(p, "pouch-item__dots")}
          <div class="pouch-item__text">
            <small>${esc(p.brand)} · ${CATEGORIES[p.category]}</small>
            <strong>${esc(displayName(p))}</strong>
            <span>${esc(L(p, "shade"))} · ${esc(moodLabel(p.mood))}</span>
          </div>
          <div class="pouch-item__side">
            <span class="pouch-item__price">${esc(money(p.price))}</span>
            <button type="button" class="link-btn" data-remove="${esc(p.id)}" aria-label="${esc(t("heartRemove", { name: p.name }))}">${esc(t("remove"))}</button>
          </div>
        </li>`
      )
      .join("");
  }

  function updatePouchUI() {
    syncPouchButtons();
    renderPouch();
    if (els.detail.open) syncDetailActions();
  }

  /* =========================================================
     토스트
     ========================================================= */
  // 토스트는 문구 키·변수로 기억 → 언어를 바꾸면 떠 있는 문구도 새 언어로 다시 씀
  let toastTimer;
  let toastMsg = null; // { key, vars }

  /**
   * 열린 다이얼로그가 있으면 그 안으로, 없으면 body 로 토스트를 옮김.
   * showModal() 다이얼로그는 top layer 라 z-index 로는 위에 올릴 수 없고, 바깥 요소는 inert 가 되어
   * 스크린리더도 읽지 못함 → 다이얼로그 안에 두어야 보이고 읽힘.
   */
  function placeToast() {
    const host = document.querySelector("dialog[open]") || document.body;
    if (els.toast.parentElement !== host) host.appendChild(els.toast);
  }

  function showToast(key, vars = {}) {
    toastMsg = { key, vars };
    placeToast();
    els.toast.textContent = t(key, vars);
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-show");
      toastMsg = null;
    }, 2400);
  }

  /** 언어 전환 시 떠 있는 토스트 문구 갱신 */
  function refreshToast() {
    if (toastMsg && els.toast.classList.contains("is-show")) els.toast.textContent = t(toastMsg.key, toastMsg.vars);
  }

  /* =========================================================
     이벤트
     ========================================================= */
  els.langSwitch.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-lang]");
    if (btn && btn.dataset.lang !== state.lang) setLang(btn.dataset.lang);
  });

  // 탭 · 세부 필터
  els.gnb.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (btn) setTab(btn.dataset.tab);
  });
  els.specs.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-spec]");
    if (btn) toggleSpec(btn.dataset.spec);
  });
  els.specReset.addEventListener("click", resetFilters);
  els.reset.addEventListener("click", resetAll);
  els.filterToggle.addEventListener("click", () => setPanel(!els.filterPanel.classList.contains("is-open")));
  els.filterPanel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setPanel(false, { focus: true });
    }
  });

  // 검색
  els.search.addEventListener("input", () => setQuery(els.search.value));
  els.search.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && els.search.value) {
      e.preventDefault();
      setQuery("");
    }
  });
  els.searchClear.addEventListener("click", () => {
    setQuery("");
    els.search.focus();
  });
  els.suggest.addEventListener("click", (e) => {
    const kw = e.target.closest(".kw");
    if (!kw) return;
    setQuery(norm(state.query) === norm(kw.dataset.kw) ? "" : kw.dataset.kw);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.target.closest("input, textarea, [contenteditable]") || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    els.search.focus();
  });

  // 카드 버튼
  els.grid.addEventListener("click", (e) => {
    const open = e.target.closest(".card__open");
    if (open) {
      openDetail(open.dataset.id);
      return;
    }
    const cmp = e.target.closest(".compare-toggle");
    if (cmp) {
      toggleCompare(cmp.dataset.id);
      return;
    }
    const heart = e.target.closest(".pouch-toggle");
    if (heart) {
      togglePouch(heart.dataset.id);
      heart.classList.remove("is-pop");
      if (heart.classList.contains("is-on")) {
        void heart.offsetWidth;
        heart.classList.add("is-pop");
      }
    }
  });

  // 비교 카드 · 모달
  els.slots.addEventListener("click", (e) => {
    const btn = e.target.closest(".slot__remove");
    if (btn) toggleCompare(btn.dataset.id);
  });
  els.clear.addEventListener("click", () => {
    state.compare = [];
    updateCompareUI();
  });
  els.open.addEventListener("click", openCompare);
  els.close.addEventListener("click", () => closeDialog(els.modal));

  // 파우치 드로어
  els.pouchOpen.addEventListener("click", () => {
    renderPouch();
    openDialog(els.drawer);
  });
  els.drawerClose.addEventListener("click", () => closeDialog(els.drawer));
  els.pouchList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    const items = [...els.pouchList.querySelectorAll("[data-remove]")];
    const pos = items.indexOf(btn);
    togglePouch(btn.dataset.remove);
    const next = els.pouchList.querySelectorAll("[data-remove]");
    (next[Math.min(pos, next.length - 1)] || els.drawerClose).focus();
  });
  els.pouchClear.addEventListener("click", () => {
    state.pouch = [];
    savePouch();
    updatePouchUI();
    els.drawerClose.focus();
  });

  // 다른 탭에서 파우치·언어가 바뀌면 맞춤
  window.addEventListener("storage", (e) => {
    if (e.key === POUCH_KEY) {
      state.pouch = loadPouch();
      updatePouchUI();
    } else if (e.key === LANG_KEY && e.newValue && e.newValue !== state.lang) {
      setLang(e.newValue, { save: false });
    }
  });

  setupDialog(els.modal);
  setupDialog(els.drawer);
  setupDialog(els.detail);
  els.detailClose.addEventListener("click", () => closeDialog(els.detail));
  els.detailActions.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-detail]");
    if (!btn || !state.detailId) return;
    if (btn.dataset.detail === "compare") toggleCompare(state.detailId);
    else togglePouch(state.detailId);
    els.detailActions.querySelector(`[data-detail="${btn.dataset.detail}"]`)?.focus();
  });

  /* ---------- 시작 ---------- */
  checkKeywordConsistency();
  state.pouch = loadPouch();
  state.query = els.search.value || "";
  els.searchClear.hidden = state.query === "";
  setPanel(false);
  setLang(initialLang(), { save: false }); // 문구 적용 + 첫 렌더
})();
