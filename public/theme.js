/* Shared theme behaviours: custom cursor, magnetic buttons, glass nav */
(function () {
  /* Custom cursor removed per user preference */

  /* ---------- Magnetic buttons ---------- */
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const reset = () => { if (window.gsap) window.gsap.to(el, { x: 0, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' }); };
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      const mx = e.clientX - (r.left + r.width / 2), my = e.clientY - (r.top + r.height / 2);
      if (window.gsap) window.gsap.to(el, { x: mx * 0.18, y: my * 0.22, duration: 0.4, ease: 'power3.out' });
    });
    el.addEventListener('mouseleave', reset);
    // Snap back immediately on press/navigation so nothing is left drifting sideways
    el.addEventListener('mousedown', () => { if (window.gsap) window.gsap.to(el, { scale: 0.95, duration: 0.12, ease: 'power2.out' }); });
    el.addEventListener('mouseup', reset);
    el.addEventListener('click', reset);
  });

  /* ---------- Glass navbar on scroll ---------- */
  const nav = document.getElementById('nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
})();


/* ---------- IPTV Bridge v1.6.0 Bilingual UI Engine (EN / AR) ---------- */
(function () {
  const STORAGE_KEY = 'iptv_bridge_lang';
  const DICT = {
    en: {
      navHome: 'Home',
      navDocs: 'Docs',
      navMethod: 'Method',
      navFeatures: 'Features',
      navStack: 'Stack',
      navFaq: 'FAQ',
      navConfigure: 'Configure',
      // Index Hero
      idxTag1: 'Serverless',
      idxTag2: 'Stremio · Nuvio',
      idxTag3: 'Free on Vercel',
      idxTag4: '100% Private',
      idxHero1: 'Turn your IPTV',
      idxHero2Pre: 'into a ',
      idxHero2Hi: 'cinema.',
      idxHeroSub: 'Xtream Codes or an M3U link becomes organized catalogs, global search, and automatic TMDB matching — every film and show resolves straight to your personal IPTV sources.',
      idxScribble: '✦ Full Arabic support, smart presets, 4K detection & studio badges built in!',
      idxBtnStart: 'Configure now',
      idxBtnMethod: 'The method',
      // Docs Header
      docsBadge: 'Documentation',
      docsTitle1: 'Use it. Diagnose it.',
      docsTitle2: 'Keep it playing.',
      docsSub: 'Guidance for connecting your IPTV provider, enabling Arabic metadata & presets, installing in Stremio or Nuvio, and solving playback issues.',
      // Configure Header & Stepper
      cfgBadge: 'Build your addon',
      cfgHeroPre: 'Three steps to ',
      cfgHeroHi: 'play.',
      cfgHeroSub: 'Connect your IPTV provider, customize Arabic & catalog options, and install straight into Stremio or Nuvio.',
      step1Label: 'Provider',
      step2Label: 'Content & Arabic',
      step3Label: 'Install',
      // Step 1
      s1Title: 'Connect your provider',
      s1Sub: 'Choose a connection format, then test it live.',
      xtreamSub: 'Host · user · pass',
      m3uTitle: 'M3U Playlist',
      m3uSub: 'A single URL',
      addonNameLabel: 'Provider / Subscription Name',
      addonNameHint: '(optional — distinguishes your subscription in Stremio)',
      addonNamePh: 'e.g. Spider, Falcon, Shahid, VIP',
      hostLabel: 'Server Host URL',
      userLabel: 'Username',
      passLabel: 'Password',
      m3uLabel: 'Playlist URL',
      btnTest: 'Test connection',
      btnConnect: 'Connect & Continue',
      // Step 2
      s2Title: 'Customize Content & Arabic Options',
      s2Sub: 'Configure Arabic metadata, stream priority, TMDB keys, and home catalogs.',
      arBoxBadge: 'ARABIC SMART OPTIONS',
      arBoxTitle: 'Arabic Language & Content Preferences',
      arPresetFullBtn: '⚡ 1-Click Full Arabic Setup',
      metaLangLabel: 'Movies & Series Metadata Language (TMDB)',
      metaLangEn: '🇬🇧 English — Original titles, plot & genres',
      metaLangAr: '🇸🇦 العربية — Arabic titles, plot summaries & genres',
      arModeLabel: 'Arabic Stream Priority & Filtering',
      arModeAllTop: '⭐ All languages (Arabic prioritized first)',
      arModeOnly: '🇸🇦 Arabic content only (Subbed + Dubbed + Native)',
      arModeDub: '🎙️ Arabic Dubbed & Native only (Great for Kids/Anime)',
      arModeSub: '📝 Arabic Subtitled only',
      arCatsTitle: 'Localize Stremio Catalogs & Stream Badges into Arabic',
      arCatsSub: 'Renames home catalogs to (البث المباشر · الأفلام · المسلسلات) and displays Arabic audio/dub badges.',
      tmdbLabel: 'TMDB API Key',
      tmdbHint: '· optional (built-in key active by default)',
      mdblistLabel: 'MDBList API Key',
      mdblistHint: '· optional (IMDb & RottenTomatoes ratings)',
      getKeyLink: 'Get key',
      btnCheck: 'Check',
      splitCatsTitle: 'Separate Provider Folder Catalogs',
      splitCatsSub: 'Show selected folders as individual rows on Stremio/Nuvio home (keep 10–20 max for best speed).',
      mediaTypesLabel: 'Media Types',
      mtLive: 'Live TV',
      mtMovies: 'Movies',
      mtSeries: 'Series',
      prefLangLabel: 'Manual Language Tier Filter',
      prefLangHint: '(Optional — leave unchecked when using Arabic Mode above)',
      prefLangSub: 'Pick specific language tiers to allow in movie/series stream results.',
      langAr: '🇸🇦 Arabic / Multi-Sub',
      langEn: '🇬🇧 English',
      langFr: '🇫🇷 French',
      langDe: '🇩🇪 German',
      langEs: '🇪🇸 Spanish',
      langIt: '🇮🇹 Italian',
      langOther: '🌐 Other / Turkish / EU',
      catsHeader: 'Home Screen Catalogs & Folders',
      tabAll: 'All',
      tabMovie: '🎬 Movies',
      tabSeries: '📺 Series',
      tabLive: '⚡ Live',
      filterPh: 'Filter…',
      presetArAll: '🇸🇦 All Arabic',
      presetArVod: '🎬 Arabic VOD & Shahid',
      presetArSport: '⚽ Arabic Sports',
      presetArKids: '🧒 Kids & Dubbed',
      presetAll: '🌐 All',
      presetNone: '✕ None',
      catEmptyHint: 'Test your connection in Step 1 to load provider folders.',
      catInfoBox: '💡 Selected folders control what appears on your Stremio Home Screen (Catalogs). Global search & stream matching automatically searches your entire subscription with Arabic prioritized first.',
      btnBack: 'Back',
      btnGenerate: 'Generate Addon',
      // Step 3
      s3TitlePre: 'Ready to ',
      s3TitleHi: 'roll.',
      s3Sub: 'Install in one click, or copy the manifest URL into Stremio, Nuvio, or WuPlay.',
      btnInstallStremio: 'Install to Stremio',
      btnCopyManifest: 'Copy Manifest URL',
      manifestLabel: 'Personal Manifest URL',
      s3Notice: 'In Nuvio, WuPlay, or Stremio Web, paste this Manifest URL into the add-addon field. Your credentials and Arabic preferences are compressed inside the link and never stored on a database.',
      btnEditSettings: 'Edit settings',
      // Dynamic messages
      msgCopied: 'Manifest URL copied!',
      msgSelected: 'selected',
      msgMissingTitle: 'Missing details',
      msgMissingXtream: 'Enter host, username and password.',
      msgMissingM3u: 'Enter your M3U playlist URL.',
      msgTesting: 'Testing…',
      msgConnecting: 'Connecting…',
      msgConnected: 'Connected successfully',
      msgConnFailed: 'Connection failed',
      msgLoadedTitle: 'Existing configuration loaded',
      msgLoadedSub: 'Re-test connection to refresh folders, or adjust options and re-generate.',
      msgArPresetApplied: 'Full Arabic setup enabled!'
    },
    ar: {
      navHome: 'الرئيسية',
      navDocs: 'الدليل',
      navMethod: 'آلية العمل',
      navFeatures: 'المزايا',
      navStack: 'البنية',
      navFaq: 'الأسئلة',
      navConfigure: 'إعداد الإضافة',
      // Index Hero
      idxTag1: 'بدون خادم وسيط',
      idxTag2: 'ستريميو · نوفيو · وو بلاي',
      idxTag3: 'سريع ومجاني',
      idxTag4: 'خصوصية ١٠٠٪',
      idxHero1: 'حوّل اشتراك البث',
      idxHero2Pre: 'إلى ',
      idxHero2Hi: 'سينما متكاملة.',
      idxHeroSub: 'اربط حساب إكستريم أو رابط قائمة القنوات ليتحول تلقائياً إلى قوائم مرتبة وبحث شامل ومطابقة ذكية للأفلام والمسلسلات مع دعم كامل للغة العربية.',
      idxScribble: '✦ أولوية عربية ذكية، تعريب القصة والقوائم، وكشف تلقائي لجودات العرض الفائقة!',
      idxBtnStart: 'ابدأ الإعداد الآن',
      idxBtnMethod: 'طريقة العمل',
      // Docs Header
      docsBadge: 'دليل الاستخدام',
      docsTitle1: 'إعداد سهل وتشغيل مستقر.',
      docsTitle2: 'مشاهدة بلا انقطاع.',
      docsSub: 'دليل شامل لربط اشتراكك وتفعيل الخيارات العربية وتثبيت الإضافة في ستريميو أو نوفيو وحل أي مشكلة في التشغيل.',
      // Configure Header & Stepper
      cfgBadge: 'إعداد إضافتك الخاصة',
      cfgHeroPre: 'ثلاث خطوات ',
      cfgHeroHi: 'للمشاهدة.',
      cfgHeroSub: 'اربط اشتراك البث، وخصّص خيارات اللغة العربية والمجلدات، ثم ثبّت الإضافة مباشرة بضغطة واحدة.',
      step1Label: 'بيانات الاشتراك',
      step2Label: 'المحتوى والخيارات العربية',
      step3Label: 'التثبيت',
      // Step 1
      s1Title: 'ربط مزوّد الاشتراك',
      s1Sub: 'اختر نوع الاشتراك ثم اضغط فحص الاتصال للتحقق وتحميل المجلدات.',
      xtreamSub: 'سيرفر · مستخدم · كلمة مرور',
      m3uTitle: 'رابط قائمة M3U',
      m3uSub: 'رابط تشغيل مباشر واحد',
      addonNameLabel: 'اسم الاشتراك المميز',
      addonNameHint: '(اختياري — لتمييز اشتراكك داخل ستريميو عند تعدد الاشتراكات)',
      addonNamePh: 'مثال: سبايدر أو فالكون أو شاهد',
      hostLabel: 'عنوان السيرفر (Host URL)',
      userLabel: 'اسم المستخدم (Username)',
      passLabel: 'كلمة المرور (Password)',
      m3uLabel: 'رابط القائمة (M3U URL)',
      btnTest: 'فحص الاتصال',
      btnConnect: 'اتصال ومتابعة',
      // Step 2
      s2Title: 'تخصيص المحتوى والخيارات العربية',
      s2Sub: 'اضبط لغة القصة والأسماء، وأولوية المصادر العربية، والمجلدات الظاهرة في الرئيسية.',
      arBoxBadge: 'خيارات عربية ذكية · جديد',
      arBoxTitle: 'إعدادات اللغة والمحتوى العربي',
      arPresetFullBtn: '⚡ تفعيل الإعداد العربي المتكامل بضغطة',
      metaLangLabel: 'لغة القصة وأسماء الأفلام والمسلسلات (TMDB)',
      metaLangEn: '🇬🇧 الإنجليزية — الأسماء والملخصات الأصلية',
      metaLangAr: '🇸🇦 العربية — تعريب الأسماء وقصة العمل والتصنيفات',
      arModeLabel: 'وضع أولوية وفلترة المصادر العربية',
      arModeAllTop: '⭐ جميع اللغات (مع وضع النسخ العربية في الصدارة دائماً)',
      arModeOnly: '🇸🇦 المحتوى العربي فقط (مترجم + مدبلج + عربي أصلي)',
      arModeDub: '🎙️ المدبلج والعربي الأصلي فقط (مثالي للأطفال والأنمي)',
      arModeSub: '📝 المترجم للعربية فقط',
      arCatsTitle: 'تعريب أسماء القوائم والشارات داخل ستريميو ونوفيو',
      arCatsSub: 'يحوّل أسماء القوائم إلى (البث المباشر · الأفلام · المسلسلات) ويعرّب شارات الدبلجة والترجمة.',
      tmdbLabel: 'مفتاح بيانات الأفلام (TMDB)',
      tmdbHint: '· اختياري (يوجد مفتاح افتراضي جاهز بالخادم)',
      mdblistLabel: 'مفتاح تقييمات (MDBList)',
      mdblistHint: '· اختياري (لعرض تقييمات IMDb والنقاد)',
      getKeyLink: 'جلب مفتاح',
      btnCheck: 'فحص',
      splitCatsTitle: 'فصل المجلدات كصفوف مستقلة في الرئيسية',
      splitCatsSub: 'يعرض كل مجلد مختار كشريط مستقل في الواجهة الرئيسية (يفضل اختيار ١٠ إلى ٢٠ مجلداً كحد أقصى للسرعة).',
      mediaTypesLabel: 'أنواع المحتوى المطلوبة',
      mtLive: 'بث مباشر',
      mtMovies: 'أفلام',
      mtSeries: 'مسلسلات',
      prefLangLabel: 'تصفية يدوية للغات الإضافية',
      prefLangHint: '(اختياري — اتركه بدون تحديد إذا اخترت وضع الأولوية العربية بالأعلى)',
      prefLangSub: 'حدد اللغات المسموح بظهورها في نتائج روابط الأفلام والمسلسلات.',
      langAr: '🇸🇦 العربية / متعدد الترجمة',
      langEn: '🇬🇧 الإنجليزية',
      langFr: '🇫🇷 الفرنسية',
      langDe: '🇩🇪 الألمانية',
      langEs: '🇪🇸 الإسبانية',
      langIt: '🇮🇹 الإيطالية',
      langOther: '🌐 لغات أخرى / تركي / أوروبي',
      catsHeader: 'قوائم الشاشة الرئيسية والمجلدات',
      tabAll: 'الكل',
      tabMovie: '🎬 أفلام',
      tabSeries: '📺 مسلسلات',
      tabLive: '⚡ مباشر',
      filterPh: 'بحث في المجلدات…',
      presetArAll: '🇸🇦 كل العربي',
      presetArVod: '🎬 أفلام ومسلسلات وشاهد',
      presetArSport: '⚽ رياضة عربية',
      presetArKids: '🧒 أطفال وكرتون',
      presetAll: '🌐 تحديد الكل',
      presetNone: '✕ إلغاء الكل',
      catEmptyHint: 'اضغط "فحص الاتصال" في الخطوة الأولى لتحميل مجلدات اشتراكك.',
      catInfoBox: '💡 المجلدات المحددة هنا تتحكم فيما يظهر في الشاشة الرئيسية فقط، بينما يبحث محرك المطابقة الذكي تلقائياً في كامل محتوى اشتراكك عند فتح أي فيلم أو مسلسل مع وضع النسخ العربية في المقدمة.',
      btnBack: 'رجوع',
      btnGenerate: 'إنشاء رابط الإضافة',
      // Step 3
      s3TitlePre: 'إضافتك ',
      s3TitleHi: 'جاهزة للتشغيل.',
      s3Sub: 'ثبّت الإضافة بضغطة واحدة، أو انسخ الرابط وألصقه في ستريميو أو نوفيو أو وو بلاي.',
      btnInstallStremio: 'تثبيت مباشر في ستريميو',
      btnCopyManifest: 'نسخ رابط الإضافة',
      manifestLabel: 'رابط الإضافة الشخصي (Manifest URL)',
      s3Notice: 'في تطبيق نوفيو أو وو بلاي أو نسخة الويب من ستريميو، الصق رابط الإضافة في خانة إضافة الإضافات. جميع بياناتك وخياراتك العربية مضغوطة بأمان داخل الرابط نفسه ولا تُخزن في أي قاعدة بيانات.',
      btnEditSettings: 'تعديل الإعدادات',
      // Dynamic messages
      msgCopied: 'تم نسخ رابط الإضافة بنجاح!',
      msgSelected: 'محدد',
      msgMissingTitle: 'بيانات ناقصة',
      msgMissingXtream: 'يرجى إدخال عنوان السيرفر واسم المستخدم وكلمة المرور.',
      msgMissingM3u: 'يرجى إدخال رابط قائمة القنوات.',
      msgTesting: 'جاري الفحص…',
      msgConnecting: 'جاري الاتصال…',
      msgConnected: 'تم الاتصال بنجاح',
      msgConnFailed: 'تعذر الاتصال بالسيرفر',
      msgLoadedTitle: 'تم استرجاع إعداداتك الحالية',
      msgLoadedSub: 'يمكنك إعادة فحص الاتصال لتحديث المجلدات أو تعديل الخيارات العربية وإعادة التوليد.',
      msgArPresetApplied: 'تم تفعيل باقة الإعداد العربي المتكامل!'
    }
  };

  let current = 'en';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') current = saved;
    else if (navigator.language && navigator.language.toLowerCase().startsWith('ar')) current = 'ar';
  } catch (_) {}

  function apply(lang) {
    current = lang === 'ar' ? 'ar' : 'en';
    document.documentElement.lang = current;
    document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
    const d = DICT[current];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (k && d[k]) el.textContent = d[k];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const k = el.getAttribute('data-i18n-placeholder');
      if (k && d[k]) el.setAttribute('placeholder', d[k]);
    });
    document.querySelectorAll('.js-lang-toggle').forEach((btn) => {
      btn.textContent = current === 'ar' ? 'EN' : 'عربي';
    });
    try { localStorage.setItem(STORAGE_KEY, current); } catch (_) {}
    window.dispatchEvent(new CustomEvent('iptvlangchange', { detail: { lang: current } }));
  }

  window.IPTVBridgeLang = {
    get: () => current,
    t: (k) => (DICT[current] && DICT[current][k]) || (DICT.en && DICT.en[k]) || k,
    set: apply,
    toggle: () => apply(current === 'ar' ? 'en' : 'ar')
  };

  document.addEventListener('DOMContentLoaded', () => {
    apply(current);
    document.querySelectorAll('.js-lang-toggle').forEach((btn) => {
      btn.addEventListener('click', () => window.IPTVBridgeLang.toggle());
    });
  });
})();
