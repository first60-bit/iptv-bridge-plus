# IPTV Bridge+ (v1.6.1)

<p align="center">
  <img src="public/logo.svg" width="160" alt="IPTV Bridge logo" />
</p>

<p align="center">
  <a href="#-العربية">العربية</a> • <a href="#-english">English</a>
</p>

> **Upstream Attribution / إسناد المشروع الأصلي**
>
> This project is an enhanced community edition built on top of the original open-source **[IPTV-BRIDGE](https://github.com/jozphe/IPTV-BRIDGE)** by **jozphe** (licensed under the **MIT License**). All original copyrights remain with the upstream author; see [`LICENSE`](LICENSE) for full terms.
>
> هذا المشروع نسخة محسّنة مبنية على المشروع مفتوح المصدر الأصلي **[IPTV-BRIDGE](https://github.com/jozphe/IPTV-BRIDGE)** للمطور **jozphe** (تحت رخصة **MIT**). كافة حقوق المؤلف الأصلي محفوظة ومُثبتة في ملف [`LICENSE`](LICENSE).

---

## 🇸🇦 العربية

**IPTV Bridge+** هو إضافة **Stremio** و **Nuvio** مفتوحة المصدر تربط اشتراكك الخاص (**Xtream Codes** أو قائمة **M3U / M3U8**) وتُحوّله إلى قوائم منظمة ومحرك بحث شامل مع مطابقة تلقائية عبر **TMDB** وترتيب متقدم للغات والجودات والمنصات.

### أبرز التعديلات والإضافات (حتى الإصدار `v1.6.1`)

#### ما الجديد في `v1.6.1`:
   - فك ترميز الحروف العلوية (`Superscript`) لاكتشاف شارات `Dolby Vision` و `HDR` و `Dolby Audio` بدقة دون طباعة `SDR` افتراضياً.
   - حماية حدود الكلمات في `cleanTitle()` لمنع اقتطاع حروف من عناوين مثل `Wednesday` و `The Last of Us`.
   - حارس تعارض `tmdb_id` لمنع تسرّب الأفلام الوثائقية والمقاطع المشابهة، وتصحيح تصنيف المجلدات الأجنبية المكتوبة بالعربية (مثل «أفلام ألمانية»).
   - إعادة ترتيب نتائج المسلسلات النهائية وإظهار اسم الحلقة الحقيقي، مع مهلة استجابة مرنة (`4.5s`) وتخزين متزامن لبيانات المسلسلات.
   - دعم معرّفات الأنمي و `TVDB` (`kitsu:` و `mal:` و `anilist:` و `anidb:` و `tvdb:` و `imdb:`) وخصائص `behaviorHints` (`notWebReady` للبث المباشر و `bingeGroup` للأفلام).

1. **هرمية ترتيب اللغات والجودات (الأولوية العربية أولاً):**
   - ترتيب تلقائي لنتائج البث يضع المحتوى العربي في المقدمة دائماً:
     - عربي أصلي أو مدبلج (`100,000` نقطة) ← مترجم عربي (`98,000`) ← الإنجليزية (`90,000`) ← الفرنسية (`80,000`) ← الألمانية (`70,000`) ← الإسبانية (`60,000`) ← الإيطالية (`50,000`) ← اللغات الأوروبية الأخرى (`40,000`) ← باقي اللغات (`30,000`).
   - نقاط الجودة داخل كل فئة لغة: `4K / 8K` (`+400`) ← `1440p QHD` (`+350`) ← `1080p FHD` (`+300`) ← `720p HD` (`+200`) ← `SD` (`+100`).
2. **خيارات التخصيص العربية المتقدمة (`v1.6.0`):**
   - اختيار لغة البيانات الوصفية من TMDB (`metaLanguage`: `ar` أو `en`).
   - خيار قوائم عربية مخصصة (`arabicCatalogs`) وأوضاع فرز عربي مرنة (`arabicMode`: `all_ar_top`، `ar_only`، `dub_only`، `sub_only`).
   - تصفية اللغات المفضلة (`preferredLanguages`) حسب رغبة المستخدم.
3. **تطبيع الدقات المكتوبة بخطوط يونيكود المزخرفة:**
   - معالجة دالة `normalizeFancyUnicode` لتحويل الرموز المرتفعة مثل `⁴ᴷ` و `³⁸⁴⁰ᴾ` و `ᴴᴰ`، والتعرف على `1080` المجردة و `1080i` و `BluRay` و `Remux` و `WEB-DL` ومنع تصنيفها خطأً كـ `SD`.
4. **شارات المنصات والاستوديوهات (`Gold Badges`):**
   - إظهار شعار المنصة والجودة والعلم مباشرة في شارة البث الرئيسية داخل Stremio (`stream.name`) لخدمات مثل: `Netflix` و `Shahid VIP` و `Disney+` و `Apple TV+` و `Prime Video` و `HBO Max` و `OSN+` و `beIN` و `TOD` مع شارات `Dolby Vision` و `HDR10+` و `Atmos`.
5. **تحسين تصنيف المجلدات الإقليمية والأوروبية:**
   - الكشف التلقائي عن أي مجلد يحتوي على أحرف عربية وإدراجه في الفئة العربية.
   - إدراج مجلدات `NORDIC` ذات الترجمة المنفصلة تحت الفئة الإنجليزية مع وسم الترجمة النوردية، مع احترام أفلامها الأجنبية.
   - تصحيح تصنيف مجلدات `BG` (البلغارية) و `Viaplay Íslands` (الآيسلندية) ضمن اللغات الأوروبية مع وسم الترجمة المحروقة.
6. **فصل قوائم الشاشة الرئيسية عن محرك البحث الشامل:**
   - تلتزم الشاشة الرئيسية (`Catalogs`) باختيارات المجلدات التي حددتها فقط، بينما يبحث محرك البث والبحث العام عبر كامل محتوى اشتراكك للوصول إلى أعلى الجودات وأكبر عدد من النسخ.
7. **تخزين مؤقت ذكي على القرص (`Stale-While-Revalidate`):**
   - ضغط بيانات المزود عبر `gzip` داخل `data/cache/` مع حد `LRU` في الذاكرة لتقليل استهلاك الرام وتسريع الاستجابة.
8. **عميل HTTP مرن واتصال موثوق:**
   - تنظيف تلقائي لروابط Xtream وتجنب تكرار `/player_api.php`، مع `User-Agent` متوافق وآلية تبديل احتياطية (`VLC`)، ودعم متغير اختياري `FALLBACK_PROXY_URL`، واختصار روابط الإعدادات لتجنب قيود طول الرابط في تطبيقات الهواتف والتلفاز، وعرض رسائل خطأ عربية واضحة.
9. **واجهة إعدادات محدثة (`Neo-Brutalism`) ومزايا إضافية:**
   - دعم تسمية مخصصة للمزود ومعرّف إضافة فريد (`addonName`) لتثبيت أكثر من اشتراك في نفس الوقت، مع زر إظهار/إخفاء كلمة المرور.

### البدء السريع والتشغيل (Docker)

```bash
cp .env.example .env
# عدّل ملف .env وأضف مفتاح TMDB_API_KEY الخاص بك
docker compose up -d --build
```

سيعمل الخادم محلياً على المنفذ `7050` (قابل للتعديل في `docker-compose.yml`). افتح `http://localhost:7050/configure` لإعداد اشتراكك وتوليد رابط الإضافة.

### إخلاء المسؤولية والخصوصية

- هذا المشروع أداة برمجية تقنية فقط؛ **لا يوفر** أي قنوات أو أفلام أو اشتراكات، والمستخدم مسؤول بالكامل عن قانونية المصادر التي يربطها.
- لا يتم تخزين بيانات اشتراكك على الخادم؛ تُضغط الإعدادات محلياً داخل رابط الإضافة الخاص بك فقط.

---

## 🇬🇧 English

**IPTV Bridge+** is an open-source **Stremio** and **Nuvio** addon that connects your personal **Xtream Codes** account or **M3U / M3U8** playlist and transforms it into organized catalogs, global search, and automatic **TMDB** metadata matching with advanced language, quality, and platform ranking.

### Key Enhancements & Modifications (up to `v1.6.1`)

#### What's New in `v1.6.1`:
   - Full superscript Unicode decoding for accurate `Dolby Vision`, `HDR`, and `Dolby Audio` badge detection without forced `SDR` fallbacks.
   - Word-boundary-safe `cleanTitle()` patterns preventing title corruption on titles like `Wednesday` and `The Last of Us`.
   - `tmdb_id` mismatch guard blocking documentary/spin-off false positives, plus accurate classification for Arabic-named foreign folders.
   - Final series episode re-ranking by language/quality, episode title display, deduplicated series-info caching, and a soft `4.5s` response budget.
   - Support for `kitsu:`, `mal:`, `anilist:`, `anidb:`, `tvdb:`, and `imdb:` IDs, plus `behaviorHints` (`notWebReady` for live TV and `bingeGroup` for movies).

1. **Arabic-First Language & Quality Ranking Hierarchy:**
   - Deterministic stream ranking prioritizing Arabic audio/dubbed (`100,000`) → Arabic subtitles (`98,000`) → English (`90,000`) → French (`80,000`) → German (`70,000`) → Spanish (`60,000`) → Italian (`50,000`) → Other European (`40,000`) → Other (`30,000`).
   - Quality tier scoring within each language: `4K / 8K` (`+400`) → `1440p QHD` (`+350`) → `1080p FHD` (`+300`) → `720p HD` (`+200`) → `SD` (`+100`).
2. **Arabic Configuration Options (`v1.6.0`):**
   - Configurable TMDB metadata language (`metaLanguage`: `ar` or `en`).
   - Dedicated Arabic catalogs toggle (`arabicCatalogs`), Arabic stream filtering modes (`arabicMode`: `all_ar_top`, `ar_only`, `dub_only`, `sub_only`), and `preferredLanguages` filtering.
3. **Fancy Unicode Resolution Normalization:**
   - Added `normalizeFancyUnicode` to decode superscript resolution tags (`⁴ᴷ`, `³⁸⁴⁰ᴾ`, `ᴴᴰ`) and properly recognize bare `1080`, `1080i`, `BluRay`, `Remux`, and `WEB-DL` instead of misclassifying them as `SD`.
4. **Gold Badges & Streaming Platform Icons:**
   - Displays platform/studio badges (`Netflix`, `Shahid VIP`, `Disney+`, `Apple TV+`, `Prime Video`, `HBO Max`, `OSN+`, `beIN`, `TOD`) and dynamic range/audio tags (`Dolby Vision`, `HDR10+`, `Atmos`) directly in Stremio stream labels while preserving category context in `ItemRef`.
5. **Regional & European Classification Fixes:**
   - Automatic Arabic-script detection for category folders.
   - Maps `NORDIC` soft-subtitled catalogs under English with soft-sub indicators while honoring non-English title tags.
   - Correctly classifies `BG` (Bulgarian) and `Viaplay Íslands` (Icelandic) folders under `other_european` with hardcoded subtitle tags.
6. **Decoupled Home Catalogs vs. Global Stream Search:**
   - Home screen catalogs strictly follow your selected categories, while global search and stream matching scan all provider categories to surface every available quality and language tier.
7. **Persistent Stale-While-Revalidate Disk Cache:**
   - Gzip-compressed dataset caching under `data/cache/` with LRU in-memory cap (`MAX_DISK_BACKED_IN_RAM`) for fast reloads and bounded memory usage.
8. **Resilient HTTP Client & Connection Fixes:**
   - Automatic Xtream URL normalization (prevents `/player_api.php` duplication), IPTV player `User-Agent` with `VLC` fallback, optional `FALLBACK_PROXY_URL` env support, compact manifest URLs (omitting redundant category lists when all categories are selected), and clear Arabic error diagnostics.
9. **Neo-Brutalism UI & Multi-Provider Support:**
   - Redesigned configurator UI with Show/Hide password toggle and custom `addonName` / unique addon ID support for installing multiple IPTV providers side by side.

### Quick Start (Docker Compose)

```bash
cp .env.example .env
# Edit .env and set your TMDB_API_KEY
docker compose up -d --build
```

The server listens on port `7050` by default. Open `http://localhost:7050/configure` to configure your provider and install the addon in Stremio or Nuvio.

For local Node.js development:
```bash
npm install
npm run build
npm start
```

### Privacy, Disclaimer & License

- **Technical Bridge Only:** This project does not host, provide, or endorse any media streams or IPTV subscriptions. You are solely responsible for the legality of any source you connect.
- **Zero Server-Side Credential Storage:** Provider credentials are encoded inside your personal addon URL and never persisted in a database.
- **License:** Released under the **MIT License** — see [`LICENSE`](LICENSE). Original upstream project: [jozphe/IPTV-BRIDGE](https://github.com/jozphe/IPTV-BRIDGE).
