// Browser-side test harness for Mood & Lab (step 12: color makeup only). Results go to <pre id="__results">.
(async function () {
  const out = [];
  let fails = 0;
  const st = () => `open=${[...document.querySelectorAll("dialog[open]")].map((d) => d.id)} locked=${document.body.classList.contains("is-locked")}`;
  const ok = (name, cond, extra = st()) => {
    if (!cond) fails++;
    out.push(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  [" + extra + "]" : ""}`);
  };
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const cards = () => $$("#product-grid .card");
  const ids = () => cards().map((c) => c.dataset.id).join(",");
  const tick = () => new Promise((r) => setTimeout(r, 30));
  const type = (v) => {
    const i = $("#search-input");
    i.value = v;
    i.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const clickAt = (el, x, y) => {
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y }));
  };
  const S = {
    dior: "dior-addict-lip-glow",
    romand: "romand-juicy-lasting-tint",
    hince: "hince-mood-enhancer-matte",
    peri: "peripera-ink-the-velvet",
    ce: "3ce-face-blush",
    cli: "clinique-cheek-pop",
    rcheek: "romand-better-than-cheek",
    dcheek: "dasique-blending-mood-cheek",
    holi: "holika-my-fave-mood-eye-palette",
    rpal: "romand-better-than-palette",
    dpal: "dasique-shadow-palette",
    clio: "clio-pro-eye-palette",
    glast: "romand-glasting-water-tint",
    cevel: "3ce-velvet-lip-tint",
    amuse: "amuse-dew-tint",
    efix: "etude-fixing-tint",
    cglam: "clio-crystal-glam-tint",
    djuicy: "dasique-juicy-dewy-tint",
    fwee: "fwee-blurry-pudding-pot",
    psun: "peripera-sunshine-cheek",
    drosy: "dior-backstage-rosy-glow",
    wake: "wakemake-soft-blurring-eye-palette",
    pall: "peripera-all-take-mood-palette",
    eplay: "etude-play-color-eyes",
  };
  const spec = (key) => $(`#spec-filters [data-spec="${key}"]`).click();
  const tab = (k) => $(`#gnb [data-tab="${k}"]`).click();
  const tabText = () => $$("#gnb [data-tab]").map((b) => b.textContent).join("/");
  const setPanelOpen = (open) => {
    if ($("#filter-panel").classList.contains("is-open") !== open) $("#filter-toggle").click();
  };
  const list = (...keys) => keys.map((k) => S[k]).join(",");
  const pById = new Map(PRODUCTS.map((p) => [p.id, p]));

  try {
    localStorage.removeItem("moodnote:pouch");
  } catch (e) {}

  // ---- 데이터: 색조 24종 (립 10 · 치크 7 · 아이팔레트 7)
  ok("제품 24개", PRODUCTS.length === 24 && cards().length === 24, cards().length);
  ok("id 중복 없음", new Set(PRODUCTS.map((p) => p.id)).size === 24);
  ok("카테고리는 립·치크·아이만", Object.keys(CATEGORIES).join() === "lip,cheek,eye");
  const byCat = (c) => PRODUCTS.filter((p) => p.category === c).length;
  ok("립 10 · 치크 7 · 아이팔레트 7", byCat("lip") === 10 && byCat("cheek") === 7 && byCat("eye") === 7);
  const required = ["id", "gloss", "humidity", "insights", "brand", "brand_ko", "name", "name_ko", "category", "type", "shade", "color", "seasons", "mood", "vibes", "finishTags", "concerns", "price", "volume", "amount", "pigment", "longwear", "wear", "note", "keywords_ko", "texture", "finish", "keyIngredients", "cautionIngredients"];
  const missing = PRODUCTS.flatMap((p) => required.filter((k) => p[k] === undefined || p[k] === "").map((k) => `${p.id}.${k}`));
  ok("필수 필드 모두 있음", missing.length === 0, missing.join(" "));
  const badRef = PRODUCTS.filter(
    (p) =>
      !CATEGORIES[p.category] ||
      !LABELS.ko.moods[p.mood] ||
      !p.seasons.length ||
      p.seasons.some((s) => !SPEC_FILTERS.season.includes(s)) ||
      p.finishTags.some((f) => !SPEC_FILTERS.finish.includes(f)) ||
      p.concerns.some((c) => !SPEC_FILTERS.point.includes(c)) ||
      typeof ICONS !== "undefined" ||
      p.icon !== undefined ||
      p.pans !== undefined ||
      ![1, 2, 3].includes(p.humidity) ||
      ![1, 2, 3, 4, 5].includes(p.gloss) ||
      ![1, 2, 3, 4, 5].includes(p.pigment) ||
      ![1, 2, 3, 4, 5].includes(p.longwear) ||
      (p.amount === null ? p.volume !== null : p.amount !== parseFloat(p.volume)) ||
      (p.estimates !== undefined && (!Array.isArray(p.estimates) || !p.estimates.length || p.estimates.some((e) => !["price", "volume"].includes(e)))) ||
      (p.ingredientsPending !== undefined && p.ingredientsPending !== true) ||
      (p.ingredientsPending && (p.keyIngredients.length || p.cautionIngredients.length)) ||
      (!p.ingredientsPending && !p.keyIngredients.length) ||
      !/^#[0-9A-F]{6}$/i.test(p.color) ||
      (p.dots && (p.dots.length !== 2 || p.dots.some((h) => !/^#[0-9A-F]{6}$/i.test(h))))
  );
  ok("키·점수·용량·색 값 유효", badRef.length === 0, badRef.map((p) => p.id).join());
  const badIns = PRODUCTS.filter((p) =>
    [p.insights, p.i18n.zh.insights, p.i18n.ja.insights].some((ins) => !ins || ["buy", "climate", "combo"].some((k) => typeof ins[k] !== "string" || ins[k].length < 15))
  );
  const in100 = (n) => Number.isInteger(n) && n >= 0 && n <= 100;
  ok("toneScore · lightnessScore 0~100 정수 (24종)", PRODUCTS.every((p) => in100(p.toneScore) && in100(p.lightnessScore)), PRODUCTS.filter((p) => !in100(p.toneScore) || !in100(p.lightnessScore)).map((p) => p.id).join());
  const toneBad = PRODUCTS.filter((p) => {
    const warm = p.seasons.some((s) => s === "spring" || s === "autumn");
    const cool = p.seasons.some((s) => s === "summer" || s === "winter");
    return warm && cool ? p.toneScore < 40 || p.toneScore > 65 : warm ? p.toneScore >= 45 : p.toneScore <= 55;
  });
  ok("toneScore ↔ 추천 퍼스널 톤 일치 (웜 <45 · 쿨 >55 · 둘 다 40~65)", toneBad.length === 0, toneBad.map((p) => `${p.id}:${p.toneScore}`).join());
  const Lstar = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const y = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
  };
  const lightBad = [];
  PRODUCTS.forEach((p) => PRODUCTS.forEach((q) => Lstar(p.color) - Lstar(q.color) > 2 && p.lightnessScore <= q.lightnessScore && lightBad.push(`${p.id}>${q.id}`)));
  ok("lightnessScore 순서 = HEX 명도(L*) 순서", lightBad.length === 0, lightBad.slice(0, 4).join(" "));
  ok("인사이트 3종 × 3개국어",badIns.length === 0, badIns.map((p) => p.id).join());
  ok("zh/ja 인사이트에 한글 없음", PRODUCTS.every((p) => ["zh", "ja"].every((l) => !/[가-힣]/.test(Object.values(p.i18n[l].insights).join("")))));
  ok("롬앤 틴트 랭킹 근거 표기", PRODUCTS.find((p) => p.id === S.romand).insights.buy.includes("1등 틴트"));
  ok("디올 = 올리브영 미판매 안내", PRODUCTS.find((p) => p.id === S.dior).insights.buy.includes("올리브영에서는 팔지 않아요"));
  ok("스킨케어·베이스 필드 제거", PRODUCTS.every((p) => p.skinTypes === undefined && p.tones === undefined));
  const conflicts = [];
  PRODUCTS.forEach((p) =>
    Object.entries(MOOD_KEYWORDS).forEach(([m, words]) => {
      if (m !== p.mood) [...p.keywords_ko, ...(p.i18n?.zh?.keywords || []), ...(p.i18n?.ja?.keywords || [])].filter((k) => words.includes(k)).forEach((k) => conflicts.push(`${p.id}:${k}`));
    })
  );
  ok("검색어에 다른 무드 키워드 없음", conflicts.length === 0, conflicts.join(" "));
  const i18nIssues = [];
  PRODUCTS.forEach((p) =>
    ["zh", "ja"].forEach((l) => {
      const tr = p.i18n?.[l];
      if (!tr) return i18nIssues.push(`${p.id}.${l}`);
      ["type", "vibes", "wear", "note", "texture", "finish", "keywords", "keyIngredients", "cautionIngredients"].forEach((f) => tr[f] === undefined && i18nIssues.push(`${p.id}.${l}.${f}`));
      if (tr.vibes && tr.vibes.length !== p.vibes.length) i18nIssues.push(`${p.id}.${l}.vibes 개수`);
      if (tr.keyIngredients && tr.keyIngredients.length !== p.keyIngredients.length) i18nIssues.push(`${p.id}.${l}.key 개수`);
      if (tr.cautionIngredients && tr.cautionIngredients.length !== p.cautionIngredients.length) i18nIssues.push(`${p.id}.${l}.caution 개수`);
    })
  );
  ok("zh/ja 번역 필드 빠짐없음", i18nIssues.length === 0, i18nIssues.join(" "));
  const keyCount = (o) => Object.keys(o).sort().join();
  ok("UI 문구 키 3개 언어 동일", keyCount(UI_TEXT.ko) === keyCount(UI_TEXT.zh) && keyCount(UI_TEXT.ko) === keyCount(UI_TEXT.ja));
  const usedKeys = $$("[data-i18n],[data-i18n-ph],[data-i18n-aria]").flatMap((e) => [e.dataset.i18n, e.dataset.i18nPh, e.dataset.i18nAria]).filter(Boolean);
  ok("HTML 이 쓰는 문구 키 모두 있음", usedKeys.every((k) => k in UI_TEXT.ko), usedKeys.filter((k) => !(k in UI_TEXT.ko)).join());
  const labelGaps = [];
  ["ko", "zh", "ja"].forEach((l) => {
    const lab = LABELS[l];
    Object.keys(GNB).forEach((k) => !lab.gnb[k] && labelGaps.push(`${l}.gnb.${k}`));
    Object.keys(SPEC_FILTERS).forEach((g) => !lab.specGroups[g] && labelGaps.push(`${l}.specGroups.${g}`));
    SPEC_FILTERS.season.forEach((v) => !lab.seasons[v] && labelGaps.push(`${l}.seasons.${v}`));
    SPEC_FILTERS.finish.forEach((v) => !lab.finishes[v] && labelGaps.push(`${l}.finishes.${v}`));
    SPEC_FILTERS.point.forEach((v) => !lab.points[v] && labelGaps.push(`${l}.points.${v}`));
  });
  ok("라벨 3개 언어 모두 있음", labelGaps.length === 0, labelGaps.join(" "));

  // ---- 화면 구조 유지
  ok("상단 바: 로고 + 언어 + 파우치만", $("header.topbar").querySelectorAll("button").length === 4);
  ok("세부 필터 기본 접힘", !$("#filter-panel").classList.contains("is-open") && $("#filter-panel").inert);

  // ---- 탭 4개
  ok("탭 [전체/립/치크/아이팔레트]", tabText() === "전체/립/치크/아이팔레트", tabText());
  tab("lip");
  ok("립 탭 → 10개", ids() === list("dior", "romand", "hince", "peri", "glast", "cevel", "amuse", "efix", "cglam", "djuicy"), ids());
  tab("cheek");
  ok("치크 탭 → 7개", ids() === list("ce", "cli", "rcheek", "dcheek", "fwee", "psun", "drosy"), ids());
  tab("eye");
  ok("아이팔레트 탭 → 7개", ids() === list("holi", "rpal", "dpal", "clio", "wake", "pall", "eplay"), ids());
  ok("탭 활성 표시", $('#gnb [data-tab="eye"]').getAttribute("aria-pressed") === "true" && $$("#gnb .is-active").length === 1);
  tab("all");
  ok("전체 → 24개", cards().length === 24);

  // ---- 세부 필터
  ok("필터 그룹: 퍼스널 톤 · 제형 · 발색 포인트 · 가격대", $$("#spec-filters .filter-group__label").map((h) => h.textContent).join("|") === "퍼스널 톤|제형 · 마무리감|발색 포인트|가격대", $$("#spec-filters .filter-group__label").map((h) => h.textContent).join("|"));
  const deadChips = $$("#spec-filters [data-spec]")
    .map((b) => b.dataset.spec)
    .filter((k) => {
      spec(k);
      const empty = cards().length === 0;
      spec(k);
      return empty;
    });
  ok("칩 16개 각각 결과 있음", $$("#spec-filters [data-spec]").length === 16 && deadChips.length === 0, deadChips.join());
  spec("season:summer");
  ok("여름 쿨 → 12개", ids() === list("dior", "romand", "hince", "peri", "cevel", "djuicy", "ce", "cli", "psun", "drosy", "holi", "clio"), ids());
  spec("finish:velvet");
  ok("+ 벨벳", ids() === list("peri", "cevel", "ce", "psun"), ids());
  spec("point:pigment");
  ok("+ 고발색", ids() === list("peri", "cevel", "ce"), ids());
  spec("price:10k");
  ok("+ 2만 원 미만 → 페리페라", ids() === list("peri"), ids());
  ok("배지 4", $("#filter-count").textContent === "4");
  $("#spec-reset").click();
  spec("season:autumn");
  ok("가을 웜 → 13개", ids() === list("hince", "glast", "cevel", "amuse", "efix", "cglam", "dcheek", "fwee", "rpal", "dpal", "wake", "pall", "eplay"), ids());
  spec("season:autumn");
  spec("season:winter");
  ok("겨울 쿨 → 3개", ids() === list("romand", "cglam", "holi"), ids());
  spec("season:spring");
  ok("봄 AND 겨울 → 빈 상태", cards().length === 0 && !$("#empty-state").hidden);
  $("#reset-filters").click();
  ok("초기화 → 24개", cards().length === 24);

  // ---- 검색
  const q = {
    "틴트": list("romand", "peri", "glast", "cevel", "amuse", "efix", "cglam", "djuicy"),
    "블러셔": list("ce", "cli", "rcheek", "dcheek", "fwee", "psun", "drosy"),
    "아이섀도": list("holi", "rpal", "dpal", "clio", "wake", "pall", "eplay"),
    "매트": list("hince", "peri", "efix", "rcheek", "fwee", "dpal", "wake", "eplay"),
    "핑크": list("dior", "djuicy", "ce", "psun"),
    "팔레트": list("dcheek", "holi", "rpal", "dpal", "clio", "wake", "pall", "eplay"),
    "보송": list("peri", "efix", "rcheek", "fwee", "dpal", "wake", "eplay"),
    "롬앤": list("romand", "glast", "rcheek", "rpal"),
    "rom&nd": list("romand", "glast", "rcheek", "rpal"),
    "데이지크": list("djuicy", "dcheek", "dpal"),
    "디올": list("dior", "drosy"),
    "DIOR": list("dior", "drosy"),
    "퓌": list("fwee"),
    "fwee": list("fwee"),
    "어뮤즈": list("amuse"),
    "에뛰드": list("efix", "eplay"),
    "웨이크메이크": list("wake"),
    "페리페라": list("peri", "psun", "pall"),
    "립앤치크": list("fwee"),
    "크리니크": list("cli"),
    "clinique": list("cli"),
    "치크 팝": list("cli"),
    "실리카": list("cli", "rcheek", "holi", "rpal", "dpal", "clio"),
    "토코페롤": list("hince", "dcheek", "holi"),
    "질화붕소": list("rcheek", "dpal"),
    "眼影": list("holi", "rpal", "dpal", "clio", "wake", "pall", "eplay"),
    "ﾃｨﾝﾄ": list("romand", "peri", "glast", "cevel", "amuse", "efix", "cglam", "djuicy"),
  };
  for (const [term, want] of Object.entries(q)) {
    type(term);
    ok(`검색 '${term}'`, ids() === want, ids());
  }
  type("글로우");
  ok("'글로우' → 디올 2종(이름) + 클린 글로우", ids() === list("dior", "glast", "cglam", "cli", "drosy", "clio"), ids());
  ok("디올은 이름으로만 일치", !$(`.card[data-id="${S.dior}"] .card__hit`));
  type("세럼");
  ok("스킨케어 검색 → 0개", cards().length === 0);
  $("#reset-filters").click();
  const deadKw = [];
  for (const k of $$(".kw").map((b) => b.dataset.kw)) {
    type(k);
    if (!cards().length) deadKw.push(k);
  }
  ok("추천 키워드 5개 모두 결과", deadKw.length === 0 && $$(".kw").length === 5, deadKw.join());
  type("");

  // ---- HUE ARCHIVE: 헤더
  ok("앱 이름 HUE ARCHIVE", $(".logo").textContent.trim() === "HUE ARCHIVE" && document.title.startsWith("HUE ARCHIVE"), $(".logo").textContent);
  const logoCs = getComputedStyle($(".logo"));
  ok("로고: 대문자 볼드 · 자간 0.12em", parseInt(logoCs.fontWeight) >= 700 && Math.abs(parseFloat(logoCs.letterSpacing) - parseFloat(logoCs.fontSize) * 0.12) < 0.05, logoCs.letterSpacing + " / " + logoCs.fontSize);
  ok("헤더 = 로고 · 언어 · 파우치만", $(".topbar__inner").children.length === 2 && $(".topbar__actions").children.length === 2 && !$(".logo__amp"));
  ok("옛 이름(Mood & Lab) 흔적 없음", !/mood\s*&\s*lab/i.test(document.body.innerText + document.title));

  // ---- 카드: 52px 스와치 바 + 제형 라벨 + 스펙 바
  ok("카드에 SVG·일러스트 없음", $$("#product-grid .card svg, #product-grid .card__visual, #product-grid .card__top").length === 0 && typeof iconSVG === "undefined");
  const sw = (k) => $(`.card[data-id="${S[k]}"] .card__swatch`);
  ok("스와치 바 높이 52px · 카드 폭 꽉 채움", cards().every((c) => {
    const r = c.querySelector(".card__swatch").getBoundingClientRect();
    const cr = c.getBoundingClientRect();
    return Math.round(r.height) === 52 && Math.abs(r.width - (cr.width - 2)) < 1.5 && Math.abs(r.top - cr.top - 1) < 1.5;
  }), String(sw("dior").getBoundingClientRect().height));
  ok("스와치 = 실제 발색 (디올 #E89AA5)", sw("dior").querySelector(".swatch__seg.is-main").style.background.replace(/\s/g, "") === "rgb(232,154,165)" && sw("dior").querySelectorAll(".swatch__seg").length === 1);
  ok("팔레트 스와치 = 밝은 색 | 대표색 | 진한 색", sw("rpal").querySelectorAll(".swatch__seg").length === 3 && sw("rpal").querySelector(".is-main").style.background.replace(/\s/g, "") === "rgb(138,90,74)");
  ok("스와치 HEX 표기", sw("dior").querySelector(".swatch__hex").textContent === "#E89AA5");
  const tex = (k) => $(`.card[data-id="${S[k]}"] .card__texture`).textContent;
  ok("제형 라벨 GLOSSY / VELVET / MATTE / SHIMMER", tex("dior") === "GLOSSY" && tex("peri") === "VELVET" && tex("hince") === "MATTE" && tex("rpal") === "MATTE · SHIMMER" && tex("clio") === "SHIMMER · MATTE", [tex("dior"), tex("peri"), tex("hince"), tex("rpal"), tex("clio")].join());
  ok("카테고리 라벨 유지 (LIP/CHEEK/EYE)", cards().every((c) => c.querySelector(".card__cat").textContent === { lip: "LIP", cheek: "CHEEK", eye: "EYE" }[pById.get(c.dataset.id).category]));
  const badSpec = cards().filter((c) => {
    const p = pById.get(c.dataset.id);
    const g = c.querySelectorAll(".spec .gauge");
    const on = [...g].map((x) => x.querySelectorAll("i.is-on").length).join();
    return g.length !== 3 || [...g].some((x) => x.querySelectorAll("i").length !== 5) || on !== [p.pigment, p.gloss, p.longwear].join();
  });
  ok("스펙 바: 발색력·광택감·지속력 5칸 도트", badSpec.length === 0, badSpec.map((c) => c.dataset.id).join());
  ok("스펙 바 라벨·접근성", $$(`.card[data-id="${S.romand}"] .gauge__label`).map((x) => x.textContent).join("|") === "발색력|광택감|지속력" && $(`.card[data-id="${S.romand}"] .gauge:nth-child(2) [role=img]`).getAttribute("aria-label") === "광택감 5점 중 5점");
  const cs = getComputedStyle(document.body);
  const rootVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim().toLowerCase();
  ok("무채색 갤러리 변수", rootVar("--bg") === "#ffffff" && rootVar("--surface") === "#f4f4f5" && rootVar("--ink") === "#18181b" && rootVar("--ink-3") === "#71717a" && rootVar("--line") === "#e4e4e7" && rootVar("--accent") === "#18181b");
  ok("본문 배경 #FFF · 글자 #18181B", cs.backgroundColor === "rgb(255, 255, 255)" && cs.color === "rgb(24, 24, 27)");
  ok("카드 1px #E4E4E7 보더", getComputedStyle(cards()[0]).borderTopColor === "rgb(228, 228, 231)" && getComputedStyle(cards()[0]).borderTopWidth === "1px");
  ok("활성 탭 = 차콜", getComputedStyle($(".tab.is-active")).backgroundColor === "rgb(24, 24, 27)");
  const chroma = (v) => {
    const m = v.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/);
    if (!m || m[4] === "0") return false;
    return Math.max(+m[1], +m[2], +m[3]) - Math.min(+m[1], +m[2], +m[3]) > 12; // 지정된 zinc 계열 그레이(#71717A 등)는 채도 차 9 이하
  };
  const colorful = () =>
    $$("body *").filter((e) => {
      if (e.closest(".swatch, .split__bar, .dots, script, style")) return false;
      const c = getComputedStyle(e);
      return chroma(c.backgroundColor) || chroma(c.color) || chroma(c.borderTopColor);
    });
  ok("UI에 유채색(핑크·레드 등) 없음", colorful().length === 0, colorful().slice(0, 3).map((e) => { const c = getComputedStyle(e); return (e.className || e.tagName) + ":" + c.backgroundColor + "/" + c.color + "/" + c.borderTopColor + "/" + e.textContent.trim().slice(0, 12); }).join(" ; "));
  const badPills = cards().filter((c) => {
    const p = pById.get(c.dataset.id);
    return c.querySelectorAll(".pill").length !== p.seasons.length || !c.querySelector(`.pill--${p.seasons[0]}`);
  });
  ok("알약 = 퍼스널 톤 (제형은 라벨로)", badPills.length === 0, badPills.map((c) => c.dataset.id).join());
  ok("퍼스널 톤 알약 텍스트", $(`.card[data-id="${S.rpal}"] .pill`).textContent === "가을 웜");
  ok("외부 이미지 없음", document.querySelectorAll("img").length === 0);

  const state_compareCount = () => $$("#compare-slots .slot:not(.slot--empty)").length;
  // ---- 단독 상세 모달
  const detail = $("#detail-modal");
  const openCard = (k) => $(`.card[data-id="${S[k]}"] .card__open`);
  ok("카드 본문 = 상세 버튼 (접근성 라벨)", openCard("dior").getAttribute("aria-label") === `${pById.get(S.dior).name} 상세 보기`, openCard("dior").getAttribute("aria-label"));
  const openR = openCard("dior").getBoundingClientRect();
  const cardR = $(`.card[data-id="${S.dior}"]`).getBoundingClientRect();
  const midHit = document.elementFromPoint(cardR.left + cardR.width / 2, cardR.top + cardR.height * 0.62);
  ok("카드 본문 어디를 눌러도 상세 열림 (늘린 클릭 영역)", midHit === openCard("dior"), midHit && midHit.className);
  const heartR = $(`.pouch-toggle[data-id="${S.dior}"]`).getBoundingClientRect();
  ok("하트는 상세 클릭 영역 위", document.elementFromPoint(heartR.left + heartR.width / 2, heartR.top + heartR.height / 2).closest(".pouch-toggle") !== null);
  const cmpR = $(`.compare-toggle[data-id="${S.dior}"]`).getBoundingClientRect();
  ok("비교 담기도 상세 클릭 영역 위", document.elementFromPoint(cmpR.left + cmpR.width / 2, cmpR.top + cmpR.height / 2).closest(".compare-toggle") !== null);
  $(`.compare-toggle[data-id="${S.dior}"]`).click();
  ok("비교 담기 클릭 → 상세 안 열림", !detail.open && $$("#compare-slots .slot:not(.slot--empty)").length === 1);
  $("#compare-clear").click();
  openCard("dior").click();
  ok("카드 클릭 → 상세 모달 열림", detail.open && document.body.classList.contains("is-locked"));
  const dsecTitles = $$("#detail-body .dsec__title").map((x) => x.textContent).join("|");
  ok("상세 섹션 (제형·발색 무드·지속력·추천 피부톤·g당 단가·성분·현지 팁)", dsecTitles === "제형|발색 무드|발색 · 광택 · 지속력|추천 피부톤|g당 단가|주요 성분|K-뷰티 현지 팁", dsecTitles);
  ok("상세: 이름·가격", $("#detail-title").textContent === pById.get(S.dior).name && $("#detail-body .detail-hero__price").textContent.includes("₩52,000"), $("#detail-title").textContent + " / " + $("#detail-body .detail-hero__price").textContent);
  ok("상세: g당 단가 ₩16,250", $("#detail-body .cmp-unit").textContent === "1g당 ₩16,250");
  ok("상세: 발색·광택·지속력 미터 3개", $$("#detail-body .meter").length === 3 && $$("#detail-body .meter")[1].querySelectorAll("i.is-on").length === 4);
  ok("상세: 52px 스와치 바", $("#detail-body .detail-swatch").offsetHeight === 52, String($("#detail-body .detail-swatch") && $("#detail-body .detail-swatch").getBoundingClientRect().height));
  ok("상세: 추천 피부톤 알약", $$("#detail-body .pill--spring, #detail-body .pill--summer").length === 2);
  ok("상세: 인사이트 3종 + 습도 배지", $$("#detail-body .insight").length === 3 && $("#detail-body .humid--1").textContent === "습기에 약함");
  ok("상세: 인사이트 라벨", $$("#detail-body .insight__label").map((x) => x.childNodes[0].textContent.trim()).join("|") === "랭킹 · 구매 포인트|습한 날씨 지속력|현지인 꿀조합");
  ok("상세: 상단 LIP + GLOSSY", $("#detail-eyebrow .card__cat").textContent === "LIP" && $("#detail-eyebrow .card__texture").textContent === "GLOSSY");
  ok("상세: SVG 없음", $$("#detail-modal svg").length === 0);
  const dAct = (k) => $(`#detail-actions [data-detail="${k}"]`);
  ok("상세 버튼 2개 (파우치·비교)", dAct("pouch").textContent === "♡ 파우치 저장" && dAct("compare").textContent === "＋ 비교 담기", dAct("compare").textContent);
  dAct("compare").click();
  ok("상세 → 비교 담기 연동", state_compareCount() === 1 && dAct("compare").getAttribute("aria-pressed") === "true" && $(`.compare-toggle[data-id="${S.dior}"]`).classList.contains("is-on"));
  dAct("pouch").click();
  ok("상세 → 파우치 저장 연동", dAct("pouch").textContent === "♥ 파우치에 저장됨" && $(`.pouch-toggle[data-id="${S.dior}"]`).classList.contains("is-on") && $(`.pouch-toggle[data-id="${S.dior}"]`).textContent === "♥");
  ok("상세 버튼 포커스 유지", document.activeElement === dAct("pouch"));
  dAct("pouch").click();
  dAct("compare").click();
  ok("상세에서 다시 빼기", state_compareCount() === 0 && !$(`.pouch-toggle[data-id="${S.dior}"]`).classList.contains("is-on"));
  $("#detail-close").click();
  await tick();
  ok("상세 닫기 버튼 → 닫힘", !detail.open && !document.body.classList.contains("is-locked"));
  openCard("dpal").click();
  ok("팔레트 상세: EYE + MATTE · SHIMMER + 주의 성분 없음", $("#detail-eyebrow .card__cat").textContent === "EYE" && $("#detail-eyebrow .card__texture").textContent === "MATTE · SHIMMER" && $("#detail-body .badge--safe") !== null);
  clickAt(detail, 2, 2);
  await tick();
  ok("상세 배경 클릭 → 닫힘", !detail.open);

  // ---- 1:1 비교 (색조 항목)
  const cmpBtn = (k) => $(`.compare-toggle[data-id="${S[k]}"]`);
  const modal = $("#compare-modal");
  const rowLabels = () => $$("#compare-modal tbody th").map((x) => x.textContent).join("|");
  const row = (k) => $(`#compare-modal tr[data-row="${k}"]`);
  cmpBtn("dior").click();
  cmpBtn("romand").click();
  $("#compare-open").click();
  ok("비교 모달 열림", modal.open);
  ok("비교 항목 7개 (+ K-뷰티 인사이트)", rowLabels() === "추천 퍼스널 톤|무드 키워드|제형 및 마무리감|발색 · 광택 · 지속력|용량 대비 단가|주요 성분 포인트|K-뷰티 인사이트", rowLabels());
  ok("인사이트 행: 양쪽 3종씩", row("insight").querySelectorAll("td")[0].querySelectorAll(".insight").length === 3 && row("insight").querySelectorAll("td")[1].querySelectorAll(".insight").length === 3);
  ok("인사이트 행: 습도 배지 (디올 약함 / 롬앤 강함)", row("insight").querySelector("td .humid--1") && row("insight").querySelectorAll("td")[1].querySelector(".humid--3"));
  ok("비교 헤더: 카테고리 + 제형 라벨 (SVG 없음)", modal.querySelectorAll("thead .cmp-top .card__texture").length === 2 && modal.querySelectorAll("thead svg").length === 0);
  // ---- 듀얼 발색 대조
  const split = $("#compare-modal .split");
  ok("듀얼 발색 대조: 비교표 최상단", split && split.nextElementSibling === $("#compare-modal .cmp-table") && $("#compare-table-wrap").firstElementChild === split);
  const halves = $$("#compare-modal .split__half");
  const ra = halves[0].getBoundingClientRect();
  const rb = halves[1].getBoundingClientRect();
  ok("두 발색 블록이 틈 없이 맞닿음 · 같은 크기", halves.length === 2 && Math.abs(ra.right - rb.left) < 0.5 && Math.abs(ra.width - rb.width) < 1 && Math.abs(ra.top - rb.top) < 0.5 && Math.abs(ra.height - rb.height) < 0.5, ra.right + " / " + rb.left);
  ok("블록 색 = 두 제품 발색", halves[0].style.background.replace(/\s/g, "") === "rgb(232,154,165)" && halves[1].style.background.replace(/\s/g, "") === "rgb(168,84,94)");
  ok("밝은 색 위 차콜 글자 · 어두운 색 위 흰 글자", getComputedStyle(halves[0]).color === "rgb(24, 24, 27)" && getComputedStyle(halves[1]).color === "rgb(255, 255, 255)");
  ok("블록 정보: 톤 · 명도 · 제형", [...halves[0].querySelectorAll(".split__facts span")].map((x) => x.textContent).join(" ") === "웜·쿨 모두 L* 72 GLOSSY" && /^쿨톤 L\* \d+ GLOSSY$/.test([...halves[1].querySelectorAll(".split__facts span")].map((x) => x.textContent).join(" ")), halves[0].querySelector(".split__facts").textContent.replace(/\s+/g, " ").trim() + " | " + halves[1].querySelector(".split__facts").textContent.replace(/\s+/g, " ").trim());
  const notes = $$("#compare-modal .split__notes dd").map((x) => x.textContent.replace(/\s+/g, " ").trim());
  // ---- 웜/쿨 & 명도 비교 바
  const scales = $("#compare-modal .split .scales");
  ok("비교 바: 듀얼 발색 대조 바로 아래 (요약 칸 위)", scales && scales.previousElementSibling === $("#compare-modal .split__bar") && scales.nextElementSibling === $("#compare-modal .split__notes"));
  ok("비교 바 2줄: 색온도 · 명도", $$("#compare-modal .scale__label").map((x) => x.textContent).join("|") === "색온도|명도", $$("#compare-modal .scale__label").map((x) => x.textContent).join("|"));
  ok("양 끝 라벨: 웜↔쿨 · 딥↔라이트", $$("#compare-modal .scale__end").map((x) => x.textContent).join("|") === "웜|쿨|딥|라이트", $$("#compare-modal .scale__end").map((x) => x.textContent).join("|"));
  const markLeft = (scale, who) => $(`#compare-modal [data-scale="${scale}"] .scale__mark--${who}`).style.left;
  ok("마커 위치 = 점수 (디올 톤 62 / 롬앤 75 · 명도 80 / 28)", markLeft("tone", "a") === "62%" && markLeft("tone", "b") === "75%" && markLeft("light", "a") === "80%" && markLeft("light", "b") === "28%", [markLeft("tone", "a"), markLeft("tone", "b"), markLeft("light", "a"), markLeft("light", "b")].join());
  // 트랙: 6px · 둥근 끝 · 저채도 그라데이션 (명도 트랙은 1px #E4E4E7 테두리)
  const toneCs = getComputedStyle($('#compare-modal [data-scale="tone"] .scale__track'));
  const lightCs = getComputedStyle($('#compare-modal [data-scale="light"] .scale__track'));
  ok("색온도 트랙: 6px · 둥근 끝 · 피치베이지→그레이→블루그레이", toneCs.height === "6px" && parseFloat(toneCs.borderTopLeftRadius) >= 3 && /linear-gradient\(90deg, rgb\(242, 221, 208\), rgb\(232, 232, 234\) 50%, rgb\(214, 226, 238\)\)/.test(toneCs.backgroundImage), toneCs.height + " " + toneCs.backgroundImage);
  ok("명도 트랙: 6px · 다크그레이→미디엄→오프화이트 + 1px #E4E4E7", lightCs.height === "6px" && /linear-gradient\(90deg, rgb\(82, 82, 91\), rgb\(161, 161, 170\) 50%, rgb\(244, 244, 245\)\)/.test(lightCs.backgroundImage) && lightCs.boxShadow.includes("rgb(228, 228, 231) 0px 0px 0px 1px"), lightCs.backgroundImage + " / " + lightCs.boxShadow);
  // 마커: 20px A / B 원형 배지
  const mAel = $('#compare-modal [data-scale="light"] .scale__mark--a');
  const mBel = $('#compare-modal [data-scale="light"] .scale__mark--b');
  const mA = getComputedStyle(mAel);
  const mB = getComputedStyle(mBel);
  ok("마커 = A·B 글자 배지 (지름 20px · 10px 볼드)", mAel.textContent === "A" && mBel.textContent === "B" && mAel.offsetWidth === 20 && mAel.offsetHeight === 20 && mBel.offsetWidth === 20 && mA.fontSize === "10px" && +mA.fontWeight >= 700 && mA.borderRadius === "50%", `${mAel.textContent}${mBel.textContent} ${mAel.offsetWidth}x${mAel.offsetHeight} ${mA.fontSize} ${mA.fontWeight}`);
  ok("A: 차콜 채움 + 흰 글씨 · B: 흰 바탕 + 1.5px 차콜 테두리 + 검은 글씨", mA.backgroundColor === "rgb(24, 24, 27)" && mA.color === "rgb(255, 255, 255)" && mB.backgroundColor === "rgb(255, 255, 255)" && mB.color === "rgb(24, 24, 27)" && mB.boxShadow.includes("rgb(24, 24, 27) 0px 0px 0px 1.5px inset") && +mA.zIndex > +mB.zIndex, mB.boxShadow);
  const rectOf = (sel) => $(sel).getBoundingClientRect();
  const cx = (r) => r.left + r.width / 2;
  const cy = (r) => r.top + r.height / 2;
  const toneTrackR = rectOf('#compare-modal [data-scale="tone"] .scale__track');
  const lightTrackR = rectOf('#compare-modal [data-scale="light"] .scale__track');
  const lA = rectOf('#compare-modal [data-scale="light"] .scale__mark--a');
  const lB = rectOf('#compare-modal [data-scale="light"] .scale__mark--b');
  ok("떨어진 값: 배지가 트랙 한가운데 · 가로 위치 정확 (명도 80 / 28)", Math.abs(cx(lA) - (lightTrackR.left + lightTrackR.width * 0.8)) < 1.5 && Math.abs(cx(lB) - (lightTrackR.left + lightTrackR.width * 0.28)) < 1.5 && Math.abs(cy(lA) - cy(lightTrackR)) < 1 && Math.abs(cy(lB) - cy(lightTrackR)) < 1);
  const tA = rectOf('#compare-modal [data-scale="tone"] .scale__mark--a');
  const tB = rectOf('#compare-modal [data-scale="tone"] .scale__mark--b');
  const apart = (r1, r2) => r1.right <= r2.left || r2.right <= r1.left || r1.bottom <= r2.top || r2.bottom <= r1.top;
  ok("차이 ≥ 8 (색온도 62 / 75, 차 13): A·B 둘 다 라인 정중앙 · 가로 위치 정확 · 겹치지 않음", !$('#compare-modal [data-scale="tone"]').classList.contains("is-near") && $('#compare-modal [data-scale="tone"] .scale__mark--a').classList.contains("scale__mark--on") && $('#compare-modal [data-scale="tone"] .scale__mark--b').classList.contains("scale__mark--on") && apart(tA, tB) && Math.abs(cy(tA) - cy(toneTrackR)) < 1 && Math.abs(cy(tB) - cy(toneTrackR)) < 1 && Math.abs(cx(tA) - (toneTrackR.left + toneTrackR.width * 0.62)) < 1.5 && Math.abs(cx(tB) - (toneTrackR.left + toneTrackR.width * 0.75)) < 1.5, [tA, tB].map((r) => `${r.left.toFixed(0)},${r.top.toFixed(0)}`).join(" / ") + ` track cy ${cy(toneTrackR).toFixed(1)}`);
  ok("차이 ≥ 8 (명도 80 / 28): 위·아래 분리 클래스 없음", ["a", "b"].every((w) => { const c = $(`#compare-modal [data-scale="light"] .scale__mark--${w}`).classList; return c.contains("scale__mark--on") && !c.contains("scale__mark--up") && !c.contains("scale__mark--down"); }) && !$('#compare-modal [data-scale="light"]').classList.contains("is-near"));
  ok("두 줄 배지끼리도 겹치지 않음", [tA, tB].every((r) => [lA, lB].every((q) => apart(r, q))));
  const tracks = $$("#compare-modal .scale__track").map((x) => x.getBoundingClientRect());
  ok("두 트랙 시작·끝 정렬", tracks.length === 2 && Math.abs(tracks[0].left - tracks[1].left) < 0.5 && Math.abs(tracks[0].right - tracks[1].right) < 0.5 && tracks[0].width > 150, tracks.map((r) => `${r.left.toFixed(1)}-${r.right.toFixed(1)}`).join(" / "));
  ok("범례: A·B 배지 + 제품명", $$("#compare-modal .scales__item").map((x) => x.querySelector(".ab").textContent + ":" + x.querySelector(".scales__name").textContent).join("|") === `A:${pById.get(S.dior).name_ko}|B:${pById.get(S.romand).name_ko}`);
  ok("비교표 헤더 제품명 옆 A·B 작은 배지", $$("#compare-modal thead .cmp-name .ab--sm").map((x) => x.textContent).join() === "A,B" && $("#compare-modal thead .cmp-name .ab--a").offsetWidth === 16 && $$("#compare-modal thead .cmp-name")[0].textContent === "A" + pById.get(S.dior).name_ko);
  {
    // 극단값(0 · 100)과 완전히 같은 값 — 실제 데이터엔 없으므로 잠시 바꿔서 확인
    const dS = pById.get(S.dior), rS = pById.get(S.romand);
    const saved = [dS.toneScore, rS.toneScore, dS.lightnessScore, rS.lightnessScore];
    Object.assign(dS, { toneScore: 0, lightnessScore: 100 });
    Object.assign(rS, { toneScore: 100, lightnessScore: 100 });
    modal.close();
    await tick();
    $("#compare-open").click();
    await tick();
    const box = $("#compare-modal .split").getBoundingClientRect();
    const wrapBox = $("#compare-table-wrap").getBoundingClientRect();
    const marks = $$("#compare-modal .scale__mark").map((x) => x.getBoundingClientRect());
    const inside = marks.every((r) => r.left >= box.left && r.right <= box.right && r.left >= wrapBox.left && r.right <= wrapBox.right);
    const tTrack = rectOf('#compare-modal [data-scale="tone"] .scale__track');
    const e0 = rectOf('#compare-modal [data-scale="tone"] .scale__mark--a');
    const e100 = rectOf('#compare-modal [data-scale="tone"] .scale__mark--b');
    ok("극단값 0·100: 배지가 트랙 끝에 정확히, 모달 밖으로 잘리지 않음", inside && Math.abs(cx(e0) - tTrack.left) < 1.5 && Math.abs(cx(e100) - tTrack.right) < 1.5, marks.map((r) => `${r.left.toFixed(0)}-${r.right.toFixed(0)}`).join(" ") + ` | box ${box.left.toFixed(0)}-${box.right.toFixed(0)}`);
    const sA = rectOf('#compare-modal [data-scale="light"] .scale__mark--a');
    const sB = rectOf('#compare-modal [data-scale="light"] .scale__mark--b');
    ok("완전히 같은 값 (100 / 100): A·B 둘 다 보임", $('#compare-modal [data-scale="light"]').classList.contains("is-near") && apart(sA, sB) && Math.abs(cx(sA) - cx(sB)) < 0.5);
    {
      const lTrack = rectOf('#compare-modal [data-scale="light"] .scale__track');
      const mA = $('#compare-modal [data-scale="light"] .scale__mark--a');
      const mB = $('#compare-modal [data-scale="light"] .scale__mark--b');
      const dA = cy(sA) - cy(lTrack), dB = cy(sB) - cy(lTrack);
      ok("같은 값: A 는 라인 위 −10~−12px · B 는 라인 아래 +10~+12px (up / down 클래스)", mA.classList.contains("scale__mark--up") && mB.classList.contains("scale__mark--down") && dA <= -10 && dA >= -12 && dB >= 10 && dB <= 12, `A ${dA.toFixed(1)} / B ${dB.toFixed(1)}`);
      ok("같은 값: 위의 A · 아래의 B 글자가 가려지지 않음 (중심점에서 각자 맨 위)", document.elementFromPoint(cx(sA), cy(sA)) === mA && document.elementFromPoint(cx(sB), cy(sB)) === mB);
      ok("분리 이동은 부드럽게 (transform transition)", getComputedStyle(mA).transitionProperty.includes("transform") && parseFloat(getComputedStyle(mA).transitionDuration) > 0);
    }
    // 경계값 (SCALE_NEAR = 10): 차 9 → 분리, 차 10 → 라인 위 중앙
    const reopenWith = async (ta, tb) => {
      Object.assign(dS, { toneScore: ta }); Object.assign(rS, { toneScore: tb });
      modal.close(); await tick(); $("#compare-open").click(); await tick();
      const tr = rectOf('#compare-modal [data-scale="tone"] .scale__track');
      const ra = rectOf('#compare-modal [data-scale="tone"] .scale__mark--a');
      const rb = rectOf('#compare-modal [data-scale="tone"] .scale__mark--b');
      return { tr, ra, rb, dA: cy(ra) - cy(tr), dB: cy(rb) - cy(tr), near: $('#compare-modal [data-scale="tone"]').classList.contains("is-near") };
    };
    const d9 = await reopenWith(50, 59);
    ok("경계 차 9 (50 / 59): A 위 · B 아래로 분리 · 겹치지 않음 · 가로 위치 정확", d9.near && d9.dA <= -10 && d9.dA >= -12 && d9.dB >= 10 && d9.dB <= 12 && apart(d9.ra, d9.rb) && Math.abs(cx(d9.ra) - (d9.tr.left + d9.tr.width * 0.5)) < 1.5 && Math.abs(cx(d9.rb) - (d9.tr.left + d9.tr.width * 0.59)) < 1.5, `A ${d9.dA.toFixed(1)} / B ${d9.dB.toFixed(1)}`);
    const d9r = await reopenWith(59, 50);
    ok("경계 차 9 반대 순서 (59 / 50): 그래도 A 위 · B 아래", d9r.near && d9r.dA < 0 && d9r.dB > 0);
    const d10 = await reopenWith(50, 60);
    ok("경계 차 10 (50 / 60): 두 마커 모두 라인 정중앙 · 겹치지 않음", !d10.near && Math.abs(d10.dA) < 1 && Math.abs(d10.dB) < 1 && apart(d10.ra, d10.rb), `A ${d10.dA.toFixed(1)} / B ${d10.dB.toFixed(1)}`);
    const d3 = await reopenWith(40, 43);
    ok("비슷한 값 (40 / 43): 위·아래 분리되어 둘 다 보임", d3.near && d3.dA < -9 && d3.dB > 9 && apart(d3.ra, d3.rb));
    [dS.toneScore, rS.toneScore, dS.lightnessScore, rS.lightnessScore] = saved;
    modal.close();
    await tick();
    $("#compare-open").click();
    await tick();
  }
  ok("배지는 스크린리더에서 숨김 (트랙 aria-label 로 읽음)", $$("#compare-modal .ab").every((x) => x.getAttribute("aria-hidden") === "true"));
  ok("트랙 접근성 라벨 (점수 읽기)", $('#compare-modal [data-scale="tone"] .scale__track').getAttribute("aria-label") === `색온도 — ${pById.get(S.dior).name_ko} 62, ${pById.get(S.romand).name_ko} 75 (0 웜 ~ 100 쿨)`, $('#compare-modal [data-scale="tone"] .scale__track').getAttribute("aria-label"));
  ok("점수 안내 문구", $("#compare-modal .split__foot").textContent.includes("에디터 배정값"));
  ok("명도 비교 문구 (디올이 더 밝음)", notes[0].startsWith(`${pById.get(S.dior).name_ko} 쪽이 더 밝아요 (L* 72 vs`), notes[0]);
  ok("톤 · 제형 대조", notes[1] === "웜·쿨 모두 vs 쿨톤" && notes[2] === "GLOSSY vs GLOSSY", notes.join(" | "));
  ok("대조 바 접근성 라벨", $("#compare-modal .split__bar").getAttribute("role") === "img" && $("#compare-modal .split__bar").getAttribute("aria-label").includes(" · "));
  ok("퍼스널 톤 행: 시즌 알약", row("tone").querySelectorAll("td")[0].textContent.includes("봄 웜") && row("tone").querySelectorAll("td")[1].textContent.includes("겨울 쿨"));
  ok("공통 퍼스널 톤 강조 (여름 쿨)", row("tone").querySelectorAll(".pill.is-shared").length === 2);
  ok("무드 행: 무드 + #키워드", row("mood").querySelector(".cmp-mood").textContent === "로지 틴트" && row("mood").querySelectorAll("td")[0].querySelectorAll(".vibe").length === 3 && row("mood").querySelector(".vibe").textContent === "#맑은 혈색");
  ok("제형 행: 텍스처 + 마무리 + 알약", row("texture").textContent.includes("부드럽게 녹는 컬러 립밤") && row("texture").querySelector(".pill--finish"));
  const meters = row("wear").querySelectorAll("td")[1].querySelectorAll(".meter");
  ok("발색·광택·지속력 미터 3개 (롬앤 4/5 · 5/5 · 4/5)", meters.length === 3 && meters[1].querySelector(".meter__num").textContent === "5/5" && meters[0].querySelectorAll("i.is-on").length === 4 && meters[0].querySelector(".meter__num").textContent === "4/5");
  ok("미터 접근성 라벨", meters[2].querySelector("[role=img]").getAttribute("aria-label") === "지속력 5점 중 4점", meters[2].querySelector("[role=img]").getAttribute("aria-label"));
  const unitCells = row("unit").querySelectorAll("td");
  ok("g당 단가 (디올 ₩16,250 / 롬앤 ₩2,360)", unitCells[0].querySelector(".cmp-unit").textContent === "1g당 ₩16,250" && unitCells[1].querySelector(".cmp-unit").textContent === "1g당 ₩2,360", [...unitCells].map((c) => c.querySelector(".cmp-unit").textContent).join(" / "));
  ok("g당 더 합리적 → 롬앤", !unitCells[0].querySelector(".badge--accent") && unitCells[1].querySelector(".badge--accent"));
  ok("단가 행에 총 가격·용량", unitCells[0].textContent.includes("₩52,000 / 3.2g"));
  ok("성분 포인트 + 주의 성분", row("key").querySelectorAll(".ing--key li").length === 4 && row("key").querySelectorAll(".badge--warn").length === 2);
  ok("옛 항목(피부 타입) 없음", !rowLabels().includes("피부"));
  clickAt(modal, 2, 2);
  await tick();
  ok("배경 클릭 → 닫힘", !modal.open && !document.body.classList.contains("is-locked"));
  $("#compare-clear").click();
  cmpBtn("hince").click();
  cmpBtn("holi").click();
  $("#compare-open").click();
  ok("다른 카테고리끼리도 비교 (립 vs 아이)", modal.open && modal.querySelectorAll("thead .cmp-top .card__cat").length === 2 && modal.querySelector("thead .cmp-top .card__cat").textContent === "LIP");
  ok("같은 무드 강조 (뮤트 누드)", $$("#compare-modal .cmp-mood.is-shared").length === 2);
  ok("공통 성분 강조 (토코페롤)", $$("#compare-modal .ing li.is-shared strong").map((x) => x.textContent).join() === "토코페롤,토코페롤");
  ok("공통 안내 문구", $("#compare-modal .cmp-hint") !== null);
  if (typeof modal.requestClose === "function") {
    modal.requestClose();
    await tick();
    ok("ESC 경로 → 닫힘", !modal.open && !document.body.classList.contains("is-locked"));
  } else modal.close();
  $("#compare-clear").click();
  cmpBtn("rcheek").click();
  cmpBtn("dpal").click();
  $("#compare-open").click();
  ok("주의 성분 없음 배지 2", modal.querySelectorAll(".badge--safe").length === 2);
  $("#compare-clear").click();
  await tick();
  ok("모달 열린 채 비우기 → 닫힘", !modal.open && $$("#compare-slots .slot--empty").length === 2);

  // ---- 확인하지 못한 값: 추정 · 용량 확인 중 · 전성분 확인 중
  ok("새 12종은 모두 전성분 확인 중 표시", ["glast", "cevel", "amuse", "efix", "cglam", "djuicy", "fwee", "psun", "drosy", "wake", "pall", "eplay"].every((k) => pById.get(S[k]).ingredientsPending === true));
  ok("카드: 성분 확인 중", $(`.card[data-id="${S.cevel}"] .card__keys .pending`)?.textContent === "확인 중" && !$(`.card[data-id="${S.dior}"] .card__keys .pending`));
  openCard("cevel").click();
  ok("상세: 가격 추정 태그", $("#detail-body .detail-hero__price .est")?.textContent === "추정" && !$("#detail-body .detail-hero__sub .est"));
  ok("상세: 추정 안내 문구", $("#detail-body .dsec__est") !== null && $("#detail-body .dsec__est").textContent.includes("판매처"));
  ok("상세: 전성분 확인 중 (주의 성분 배지 없음)", $("#detail-body .pending")?.textContent.startsWith("전성분 확인 중") && !$("#detail-body .badge--safe") && !$("#detail-body .badge--warn"));
  $("#detail-close").click();
  await tick();
  openCard("drosy").click();
  ok("상세: 가격·용량 모두 추정", $("#detail-body .detail-hero__sub .est") !== null && $("#detail-body .detail-hero__price .est") !== null && $("#detail-body .detail-hero__sub").textContent.includes("4.4g"));
  $("#detail-close").click();
  await tick();
  openCard("dior").click();
  ok("확인된 제품엔 추정 표시 없음", $$("#detail-body .est").length === 0 && !$("#detail-body .dsec__est") && !$("#detail-body .pending"));
  $("#detail-close").click();
  await tick();
  cmpBtn("cevel").click();
  cmpBtn("efix").click();
  $("#compare-open").click();
  ok("비교: 성분 행 확인 중 양쪽", row("key").querySelectorAll(".pending").length === 2 && row("key").querySelectorAll(".badge").length === 0);
  ok("비교: 단가 행 추정 태그 + 안내", row("unit").querySelectorAll(".est").length === 2 && row("unit").querySelectorAll(".cmp-est").length === 2);
  ok("비교: g당 더 합리적 → 에뛰드 (₩3,000 < ₩5,000)", row("unit").querySelectorAll("td")[1].querySelector(".badge--accent") && !row("unit").querySelectorAll("td")[0].querySelector(".badge--accent"), row("unit").textContent.replace(/\s+/g, " "));
  modal.close();
  await tick();
  $("#compare-clear").click();
  // 용량을 모르는 경우 (amount: null) — 지금 데이터엔 없으므로 잠시 바꿔서 확인
  const pall = pById.get(S.pall);
  const saved = { amount: pall.amount, volume: pall.volume };
  pall.amount = null;
  pall.volume = null;
  openCard("pall").click();
  ok("용량 미확인: 단가 자리에 '용량 확인 중'", $("#detail-body .cmp-unit").textContent === "용량 확인 중" && $("#detail-body .detail-hero__sub").textContent.includes("용량 확인 중") && !$("#detail-body .detail-hero__sub").textContent.includes("null"));
  $("#detail-close").click();
  await tick();
  cmpBtn("pall").click();
  cmpBtn("efix").click();
  $("#compare-open").click();
  ok("용량 미확인: 단가 비교 배지 생략", row("unit").querySelectorAll(".badge--accent").length === 0 && row("unit").querySelectorAll("td")[0].querySelector(".cmp-unit").textContent === "용량 확인 중" && !/NaN|null|Infinity/.test(row("unit").textContent));
  modal.close();
  await tick();
  $("#compare-clear").click();
  Object.assign(pall, saved);

  // ---- 파우치
  const heart =(k) => $(`.pouch-toggle[data-id="${S[k]}"]`);
  heart("dior").click();
  heart("peri").click();
  $("#pouch-open").click();
  ok("파우치 총액 ₩61,000", $("#pouch-total").textContent === "₩61,000", $("#pouch-total").textContent);
  ok("파우치 항목: 도트 표시 (SVG 없음)", $$("#pouch-list .pouch-item__dots .dot").length === 2 && $$("#pouch-list svg").length === 0);
  $(`#pouch-list [data-remove="${S.dior}"]`).click();
  ok("빼기 → ₩9,000", $("#pouch-total").textContent === "₩9,000");
  heart("dior").click();
  $("#pouch-close").click();
  await tick();

  // ---- 다국어 · 통화
  const langBtn = (l) => $(`#lang-switch [data-lang="${l}"]`);
  const hangul = /[가-힣]/;
  const visibleText = () => [$(".topbar"), $(".controls"), $(".results"), $("#compare-bar"), $(".footer")].map((e) => e.innerText).join("\n");
  const price = (k) => $(`.card[data-id="${S[k]}"] .card__price`).textContent;
  setPanelOpen(true);
  langBtn("zh").click();
  ok("繁體中文 탭", tabText() === "全部/唇妝/頰彩/眼影盤", tabText());
  ok("繁體中文 퍼스널 톤 칩", $('#spec-filters [data-spec="season:summer"]').textContent === "夏季冷");
  ok("繁體中文 가격대 칩", $('#spec-filters [data-spec="price:40k"]').textContent === "≈ NT$890+" && $('#spec-filters [data-spec="price:10k"]').textContent === "< NT$440", $('#spec-filters [data-spec="price:10k"]').textContent);
  ok("繁體中文 NT$", price("dior") === "≈ NT$1,160", price("dior"));
  ok("繁體中文 화면에 한글 없음", !hangul.test(visibleText()), (visibleText().match(/[^\n]*[가-힣][^\n]*/) || [""])[0]);
  type("腮紅");
  ok("繁體中文 검색 '腮紅'", ids() === list("ce", "cli", "rcheek", "dcheek", "fwee", "psun", "drosy"), ids());
  type("");
  cmpBtn("dior").click();
  cmpBtn("romand").click();
  $("#compare-open").click();
  ok("繁體中文 비교 항목", rowLabels() === "推薦個人色彩|氛圍關鍵字|質地與妝效|顯色・光澤・持久度|容量單價|主要成分重點|韓妝在地洞察", rowLabels());
  ok("繁體中文 듀얼 발색 대조", $("#compare-modal .split__title").textContent === "雙色顯色對照" && $("#compare-modal .split__half .split__facts").textContent.includes("冷暖皆宜"));
  ok("繁體中文 비교 바 라벨", $$("#compare-modal .scale__label").map((x) => x.textContent).join("|") === "色溫|明度" && $$("#compare-modal .scale__end").map((x) => x.textContent).join("|") === "暖|冷|深|淺", $$("#compare-modal .scale__label, #compare-modal .scale__end").map((x) => x.textContent).join("|"));
  ok("繁體中文 비교 바 범례 = 영문 제품명", $("#compare-modal .scales__name").textContent.trim() === pById.get(S.dior).name);
  ok("繁體中文 인사이트 행",row("insight").querySelector(".insight__label").textContent.startsWith("排行・購買重點") && row("insight").textContent.includes("Olive Young"));
  ok("繁體中文 g당 단가", row("unit").querySelector(".cmp-unit").textContent === "每 1g ≈ NT$361", row("unit").querySelector(".cmp-unit").textContent);
  ok("繁體中文 무드 키워드", row("mood").querySelector(".vibe").textContent === "#清透氣色");
  ok("繁體中文 표에 한글 없음", !hangul.test($("#compare-modal").innerText.replace(/₩[\d,]+/g, "")), ($("#compare-modal").innerText.match(/[^\n]*[가-힣][^\n]*/) || [""])[0]);
  langBtn("ja").click();
  ok("모달 열린 채 日本語 → 표 갱신", rowLabels() === "おすすめパーソナルカラー|ムードキーワード|テクスチャー・仕上がり|発色・ツヤ・持続力|容量あたりの単価|主な成分ポイント|Kビューティーインサイト", rowLabels());
  ok("日本語 비교 바 라벨 (모달 열린 채 전환)", $$("#compare-modal .scale__label").map((x) => x.textContent).join("|") === "色温|明度" && $$("#compare-modal .scale__end").map((x) => x.textContent).join("|") === "ウォーム|クール|ディープ|ライト" && $('#compare-modal [data-scale="tone"] .scale__mark--a').style.left === "62%", $$("#compare-modal .scale__label, #compare-modal .scale__end").map((x) => x.textContent).join("|"));
  ok("日本語 퍼스널 톤",row("tone").querySelectorAll("td")[0].textContent.includes("イエベ春"));
  modal.close();
  await tick();
  $("#compare-clear").click();
  $(`.card[data-id="${S.peri}"] .card__open`).click();
  ok("日本語 상세 섹션", $$("#detail-body .dsec__title").map((x) => x.textContent).join("|") === "テクスチャー|発色ムード|発色・ツヤ・持続力|おすすめ肌トーン|1gあたりの単価|主な成分|韓国ローカルTIPS", $$("#detail-body .dsec__title").map((x) => x.textContent).join("|"));
  ok("日本語 상세 습도 배지·버튼", $("#detail-body .humid--3").textContent === "湿気に強い" && $('#detail-actions [data-detail="pouch"]').textContent === "♥ ポーチに保存済み", $("#detail-body .humid").textContent + " / " + $('#detail-actions [data-detail="pouch"]').textContent);
  langBtn("zh").click();
  ok("상세 열린 채 繁體中文 → 갱신", $("#detail-body .dsec__title").textContent === "質地" && $('#detail-actions [data-detail="compare"]').textContent.length > 0 && !hangul.test($("#detail-modal").innerText.replace(/₩[\d,]+/g, "")), ($("#detail-modal").innerText.match(/[^\n]*[가-힣][^\n]*/) || [""])[0]);
  langBtn("ja").click();
  ok("日本語 상세에 한글 없음", !hangul.test($("#detail-modal").innerText.replace(/₩[\d,]+/g, "")), ($("#detail-modal").innerText.match(/[^\n]*[가-힣][^\n]*/) || [""])[0]);
  const newKeys = ["glast", "cevel", "amuse", "efix", "cglam", "djuicy", "fwee", "psun", "drosy", "wake", "pall", "eplay"];
  const hangulDetail = [];
  for (const l of ["ja", "zh"]) {
    langBtn(l).click();
    for (const k of newKeys) {
      $("#detail-close").click();
      await tick();
      openCard(k).click();
      if (hangul.test($("#detail-modal").innerText.replace(/₩[\d,]+/g, ""))) hangulDetail.push(`${l}:${k}:` + ($("#detail-modal").innerText.match(/[^\n]*[가-힣][^\n]*/) || [""])[0]);
    }
  }
  ok("새 12종 zh/ja 상세에 한글 없음 (한글 호수명 덮어씀)", hangulDetail.length === 0, hangulDetail.join(" | "));
  ok("繁體中文 추정 태그", $("#detail-body .est")?.textContent === "估算" && $("#detail-body .pending")?.textContent.startsWith("全成分確認中"));
  langBtn("ja").click();
  ok("日本語 추정 태그", $("#detail-body .est")?.textContent === "推定");
  $("#detail-close").click();
  await tick();
  ok("日本語 탭", tabText() === "すべて/リップ/チーク/アイパレット", tabText());
  ok("日本語 ¥", price("dior") === "≈ ¥5,470", price("dior"));
  ok("日本語 가격대 칩", $('#spec-filters [data-spec="price:10k"]').textContent === "< ¥2,110", $('#spec-filters [data-spec="price:10k"]').textContent);
  ok("日本語 화면에 한글 없음", !hangul.test(visibleText()), (visibleText().match(/[^\n]*[가-힣][^\n]*/) || [""])[0]);
  $("#pouch-open").click();
  ok("日本語 파우치 합계", $("#pouch-total").textContent === "≈ ¥6,420", $("#pouch-total").textContent);
  $("#pouch-clear").click();
  $("#pouch-close").click();
  await tick();
  const deadJa = [];
  for (const k of $$(".kw").map((b) => b.dataset.kw)) {
    type(k);
    if (!cards().length) deadJa.push(k);
  }
  ok("日本語 추천 키워드 결과", deadJa.length === 0, deadJa.join());
  type("");
  langBtn("ko").click();
  ok("KR 복귀 → 원화", price("dior") === "₩52,000" && document.documentElement.lang === "ko");
  setPanelOpen(false);

  // ---- QA 수정 회귀 테스트
  // 1) 키보드 포커스 유지
  setPanelOpen(true);
  await tick();
  const chipEl = $('#spec-filters [data-spec="finish:velvet"]');
  chipEl.focus();
  chipEl.click();
  ok("칩 클릭 후 포커스 = 같은 칩", document.activeElement?.dataset?.spec === "finish:velvet" && document.activeElement.getAttribute("aria-pressed") === "true", document.activeElement.tagName + " " + (document.activeElement.dataset?.spec || ""));
  const priceA = $('#spec-filters [data-spec="price:10k"]');
  priceA.focus();
  priceA.click();
  const priceB = $('#spec-filters [data-spec="price:20k"]');
  priceB.focus();
  priceB.click();
  ok("가격대 바꿔 눌러도 포커스 = 방금 누른 칩", document.activeElement?.dataset?.spec === "price:20k" && !$('#spec-filters [data-spec="price:10k"]').classList.contains("is-active"));
  $("#spec-reset").click();
  const tabEl = $('#gnb [data-tab="cheek"]');
  tabEl.focus();
  tabEl.click();
  ok("탭 클릭 후 포커스 = 같은 탭", document.activeElement?.dataset?.tab === "cheek" && document.activeElement.getAttribute("aria-pressed") === "true", document.activeElement.tagName);
  $('#gnb [data-tab="all"]').click();
  ok("마우스로 다른 곳에 포커스가 있으면 빼앗지 않음", (() => { $("#search-input").focus(); $('#gnb [data-tab="lip"]').click(); const keep = document.activeElement === $("#search-input"); $('#gnb [data-tab="all"]').click(); return keep; })());
  setPanelOpen(false);

  // 2) 모달 위 토스트
  cmpBtn("dior").click();
  cmpBtn("romand").click();
  openCard("hince").click();
  dAct("compare").click();
  await tick();
  const toastEl = $("#toast");
  const tR = toastEl.getBoundingClientRect();
  // 토스트는 pointer-events: none 이라 elementFromPoint 가 건너뜀 → 판정할 때만 잠시 켬
  toastEl.style.pointerEvents = "auto";
  const topEl = document.elementFromPoint(tR.left + tR.width / 2, tR.top + tR.height / 2);
  toastEl.style.pointerEvents = "";
  ok("상세 모달 위 토스트가 보임 (맨 위)", toastEl.classList.contains("is-show") && toastEl.parentElement === detail && (topEl === toastEl || toastEl.contains(topEl)) && toastEl.textContent.startsWith("비교는 최대 2개"), topEl && (topEl.id || topEl.className));
  // 3) 토스트 언어 전환
  langBtn("zh").click();
  ok("토스트 떠 있는 채 繁體中文 → 문구 갱신", toastEl.textContent === UI_TEXT.zh.compareMax.replace("{n}", "2"), toastEl.textContent);
  langBtn("ja").click();
  ok("토스트 日本語 갱신", toastEl.textContent === UI_TEXT.ja.compareMax.replace("{n}", "2"), toastEl.textContent);
  $("#detail-close").click();
  await tick();
  ok("모달 닫으면 토스트는 body 로 돌아옴", toastEl.parentElement === document.body);
  $("#compare-clear").click();
  heart("peri").click();
  ok("모달 없을 때 토스트는 body (日本語 문구)", toastEl.parentElement === document.body && toastEl.textContent.includes("ポーチに入れました"), toastEl.textContent);
  heart("peri").click();

  // 4) 영문 고정 라벨 번역
  const a11y = () => [$('label[for="search-input"]').textContent, $(".results").getAttribute("aria-label"), $("#compare-bar").getAttribute("aria-label")].join("|");
  ok("日本語 접근성 라벨", a11y() === "商品を検索|商品一覧|1:1 比較", a11y());
  langBtn("zh").click();
  ok("繁體中文 접근성 라벨", a11y() === "搜尋產品|產品列表|1:1 比較", a11y());
  // 5) 검색어 따옴표
  type("霧面");
  ok("繁體中文 요약 따옴표 「」", $("#results-summary").textContent.startsWith("「霧面」"), $("#results-summary").textContent);
  langBtn("ja").click();
  ok("日本語 요약 따옴표 「」", $("#results-summary").textContent.startsWith("「霧面」"), $("#results-summary").textContent);
  langBtn("ko").click();
  ok("KR 요약 따옴표 “ ” 유지", $("#results-summary").textContent.startsWith("“霧面”"), $("#results-summary").textContent);
  type("");
  ok("KR 접근성 라벨", a11y() === "제품 검색|제품 목록|1:1 비교", a11y());
  ok("HTML 에 영문 고정 라벨 없음", !$$("[aria-label]").some((e) => /^(Search|Products|1:1 Compare)$/.test(e.getAttribute("aria-label"))) && $('label[for="search-input"]').textContent !== "Search");

  ok("끝까지 UI 유채색 없음", colorful().length === 0, colorful().slice(0, 3).map((e) => e.className || e.tagName).join());
  ok("콘솔 에러·경고 없음", window.__errors.length === 0, window.__errors.join(" | "));

  out.unshift(`TOTAL FAIL: ${fails}`);
  const pre = document.createElement("pre");
  pre.id = "__results";
  pre.textContent = out.join("\n");
  document.body.appendChild(pre);
})().catch((e) => {
  const pre = document.createElement("pre");
  pre.id = "__results";
  pre.textContent = "HARNESS CRASH: " + e.stack;
  document.body.appendChild(pre);
});
