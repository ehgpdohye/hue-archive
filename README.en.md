# HUE ARCHIVE

[한국어 버전](./README.md)

> **1:1 Swatch & Spec Comparison Archive for 24 Core K-Beauty Color Cosmetics**

A minimal, editorial web application designed for users across Korea, Taiwan, and Japan to compare K-beauty color cosmetics side by side.  
Stripping away visual clutter and overly broad curation, **HUE ARCHIVE** focuses strictly on the essential comparison metrics: **Color · Finish · Tone & Lightness · Unit Price**.

---

## 1. Project Overview

| Category | Details |
| :--- | :--- |
| **Name** | HUE ARCHIVE |
| **Target Audience** | Domestic and global (KR/TW/JP) shoppers who want to compare color, finish, tone, and price per gram before purchasing K-beauty cosmetics |
| **Dataset** | **24 core color cosmetic items** (10 Lip, 7 Cheek, 7 Eye Palette) |
| **Localization** | Korean (`KR`) · Traditional Chinese (`繁體中文`, `TW`) · Japanese (`日本語`, `JP`) with local currency conversion |
| **Tech Stack** | HTML5, CSS3, Vanilla JavaScript (Zero-dependency) |

---

## 2. Key Features

* **Achromatic Gallery UI:** Built strictly with white (`#FFFFFF`), cool gray (`#F4F4F5`), and charcoal black (`#18181B`) so that only the cosmetic shades stand out accurately.
* **Category-Optimized Swatches:** Lip products display a single representative color bar (1-color), while cheek and eye palettes display a 3-color summary swatch to maintain clean visual density on the main grid.
* **1:1 Comparison Modal (Dual Swatch & 2-Axis Metrics):**
  * **Dual Swatch Bar:** Places both product swatches flush against each other for immediate visual contrast.
  * **Warm/Cool & Lightness Comparison Bars:** Plots `toneScore (0–100)` and `lightnessScore (0–100)` on horizontal tracks using `A / B` circular markers. Includes **collision avoidance logic** that automatically offsets markers vertically (`A` above, `B` below) when scores differ by less than 10 points (`SCALE_NEAR = 10`).
  * **Specs & Unit Price:** Compares pigmentation, shine, and longevity ratings (5-level scale), volume, and price per gram side by side.
* **Detail Modal & Wish Pouch:** Displays individual product specs, localized K-beauty tips, and a `localStorage`-backed Wish Pouch.
* **Real-Time Localization:** Switching between KR/TW/JP updates product descriptions, UI labels, screen reader `aria-label`s, quotation mark conventions, and currency units simultaneously.

---

## 3. Strategic Pivots & Key Decisions

Rather than adding features indiscriminately, the project went through three deliberate scope and design pivots to sharpen its core value.

### ① Scope Reduction (Skincare + Color → Color-Only)
* **Problem:** Combining skincare (ingredient/skin-type driven) and color cosmetics (shade/finish driven) created conflicting comparison criteria and diluted the user experience.
* **Decision:** Removed all skincare and base products to narrow the scope to **24 core color cosmetic items** (lip, cheek, and eye palettes) with unified comparison metrics.

### ② Theme Renewal (Colored UI → Achromatic Gallery)
* **Problem:** Early pastel pink and red UI accents clashed visually with actual cosmetic swatches, causing eye fatigue and skewing color perception.
* **Decision:** Eliminated all chromatic UI accents in favor of the **Achromatic Gallery** theme, and audited/removed unused legacy CSS variables and classes.

### ③ Comparison Reliability (Multi-HEX Lists → 2-Axis Tone & Lightness Bars)
* **Problem:** Listing 9–12 raw HEX codes for eye palettes cluttered the interface and introduced inaccuracy due to screen-to-screen color variance.
* **Decision:** Kept list views clean (`1-color` for lips, `3-color` for cheek/eye) and introduced **2-axis Warm/Cool & Lightness comparison bars** inside the 1:1 modal with automatic marker offset to ensure readability.

---

## 4. QA & Troubleshooting

Following feature freeze, QA focused on accessibility (a11y), browser layer architecture, and localization polish:

1. **Keyboard Focus Restoration:** Fixed an issue where re-rendering the DOM after clicking a filter chip or category tab kicked focus back to the top of the page. Focus now returns cleanly to the interacted control without stealing focus from other elements (e.g., the search input).
2. **Toast Layering Above Modals:** Because HTML modals render in the browser's `top-layer`, adjusting `z-index` alone could not display toast alerts over an open modal. Refactored toasts to render inside the active modal container, ensuring the "max 2 items" alert is both visually clear and announced by screen readers.
   * *Bonus Fix:* Resolved a mobile layout bug where toasts wrapped onto two lines within half the viewport width.
3. **Screen Reader & Localization Polish:**
   * Connected three hardcoded English `aria-label`s (`Search`, `Products`, `1:1 Compare`) to the KR/TW/JP translation dictionary.
   * Standardized quotation marks in search summaries (`“ ”` for KR, `「 」` for TW/JP).
   * Enabled active toast messages to re-translate immediately upon switching languages.
4. **Automated Testing:** Verified with **237 passing automated tests** (0 failures), including boundary checks for marker collision avoidance and `prefers-reduced-motion` support.

---

## 5. Scoring Methodology & Limitations (Future Work)

### ① `toneScore` / `lightnessScore` Methodology
To quantify shade differences on a 0–100 scale without relying purely on subjective impressions, scores combine three reference points:
* **Color Temperature (`toneScore`: 0 = Very Warm, 50 = Neutral, 100 = Very Cool):** Anchored on official personal-color classifications (Spring Warm / Summer Cool / Autumn Warm / Winter Cool) and cross-checked with the RGB temperature delta (Red vs. Blue) of the representative HEX code.
* **Lightness (`lightnessScore`: 0 = Deep, 50 = Medium, 100 = Light):** Derived from the HSL Lightness value of the representative HEX code, adjusted for formula translucency and tint darkening over time.
* *Note:* These metrics serve as a relative guide for digital swatch comparison and do not replace professional spectrophotometer readings or individual lip/skin pigmentation results.

### ② Current Limitations & Roadmap

| Current Limitation | Future Enhancement |
| :--- | :--- |
| **Static Dataset (`data.js`):** Manual maintenance becomes difficult as the catalog scales from 24 to hundreds of items | Migrate product data to a headless CMS (e.g., Notion/Airtable) or database with server-side search/filtering APIs |
| **Hardcoded Exchange Rates:** Static KRW/TWD/JPY conversion rates may drift from real-time market rates | Integrate a live currency exchange API with local caching fallback |
| **Domain-Specific Metrics:** Focuses primarily on unit price (`price/g`) rather than wear-test nuances | Add `initial swatch vs. 3-hour stain` fields, shimmer/glitter filters, and direct outbound retail links |

---

## 6. Project Structure & Running Locally

```text
hue-archive/
├── index.html      # Main markup, modals, and drawers
├── css/
│   └── style.css   # Achromatic gallery theme and responsive layout
├── js/
│   ├── app.js      # Filtering, 1:1 comparison bars, i18n, Wish Pouch logic
│   └── data.js     # 24 K-beauty color cosmetic items & KR/TW/JP translations
├── tests/          # Automated test suite (237 passing tests)
└── README.md       # Project documentation
```
