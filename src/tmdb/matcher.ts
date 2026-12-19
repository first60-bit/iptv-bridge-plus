import stringSimilarity from 'string-similarity';
import { IPTVItem, StremioStream } from '../types';
import { cleanTitle, titleIdentity, normalizeForMatch } from '../iptv/cleaner';
export { normalizeForMatch } from '../iptv/cleaner';

const KNOWN_TAGS = new Set([
  '4k', 'uhd', '2160p', '1080p', 'fhd', '720p', 'hd', 'sd',
  'hevc', 'x265', 'x264', 'h265', 'h264', 'hdr', 'hdr10', 'dvd', 'bluray', 'web', 'dl', 'webdl', 'rip',
  'aac', 'ac3', 'dts', 'atmos', 'multi', 'dubbed', 'subbed', 'dual', 'audio',
  'ar', 'ara', 'arabic', 'en', 'eng', 'english', 'fr', 'fre', 'french', 'es', 'esp', 'spanish', 'tr', 'tur', 'turkish',
  'pl', 'pol', 'poland', 'polish', 'lektor', 'napisy',
  'ku', 'kur', 'kurd', 'kurdish', 'sorani', 'badini', 'کوردی', 'دۆبلاژ', 'ژێرنووس',
  'كرتون', 'انمي', 'مدبلج', 'مترجم', 'مدبلجه', 'كامل', 'كامله', 'مسلسل', 'فيلم', 'زمان',
  'gr', 'gre', 'greece', 'greek',
  'sc', 'scan', 'scandinavia', 'scandinavian', 'nordic', 'se', 'swe', 'sweden', 'swedish', 'no', 'nor', 'norway', 'norwegian', 'dk', 'dan', 'denmark', 'danish', 'fi', 'fin', 'finland', 'finnish',
  'nl', 'dut', 'dutch', 'netherlands',
  'ro', 'rum', 'romania', 'romanian',
  'al', 'alb', 'albania', 'albanian',
  'pt', 'por', 'portugal', 'portuguese', 'br', 'brazil', 'brazilian',
  'de', 'ger', 'german', 'deutsch',
  'it', 'ita', 'italian',
  'ru', 'rus', 'russia', 'russian',
  'hi', 'hin', 'hindi', 'india',
  'kr', 'kor', 'korea', 'korean',
  'jp', 'jpn', 'japan', 'japanese',
  'ir', 'iran', 'irani', 'farsi', 'persian', 'دوبله', 'زیرنویس',
  'مترجم', 'مدبلج', 'عربي', 'عربية', 'كامل', 'حصري', 'مسلسل', 'فيلم', 'سلسلة', 'برنامج',
  'shahid', 'osn', 'bein', 'tod', 'netflix', 'apple', 'disney', 'amazon', 'hbo', 'vip', 'cinema',
  'مغامرات', 'حلقات', 'حلقة', 'حلقه', 'الموسم', 'موسم', 'جزء', 'الجزء', 'الجزءالاول', 'الجزءالثاني',
  's01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10',
  'part', 'chapter', 'vol', 'volume', 'edition', 'extended', 'uncut', 'remastered', 'special', 'version', 'directors', 'cut', 'series', 'show', 'movie', 'original',
  'dub', 'sub', 'kids', 'kid', 'top', 'imdb', 'animation', 'pixar', 'اطفال', 'للاطفال',
  'msub', 'multisub', 'esub', 'arsub', 'subpack', 'vost', 'vostfr', 'vf', 'vff', 'vfq', 'vo',
  'nf', 'amz', 'dsnp', 'atvp', 'atsp', 'hulu', 'hbomax', 'appletv', 'paramount',
  'lat', 'latino', 'castellano', 'mx', 'alb', 'ind', 'qb',
  'bg', 'bgr', 'cz', 'cze', 'sk', 'svk', 'hu', 'hun', 'ua', 'ukr', 'exyu', 'hr', 'rs', 'ba', 'si', 'mk', 'isl'
]);

export type LangTier = 'arabic' | 'english' | 'french' | 'german' | 'spanish' | 'italian' | 'other_european' | 'other';

export interface LanguageInfo {
  tier: LangTier;
  flag: string;
  label: string;
  isDub?: boolean;
  isSub?: boolean;
}

export function normalizeFancyUnicode(str: string): string {
  if (!str) return '';
  const fancyMap: Record<string, string> = {
    'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h',
    'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p',
    'ǫ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z',
    'ᴬ': 'A', 'ᴮ': 'B', 'ᴰ': 'D', 'ᴱ': 'E', 'ᴳ': 'G', 'ᴴ': 'H', 'ᴵ': 'I', 'ᴶ': 'J',
    'ᴷ': 'K', 'ᴸ': 'L', 'ᴹ': 'M', 'ᴺ': 'N', 'ᴼ': 'O', 'ᴾ': 'P', 'ᴿ': 'R', 'ᵀ': 'T',
    'ᵁ': 'U', 'ⱽ': 'V', 'ᵂ': 'W',
    'ᵃ': 'a', 'ᵇ': 'b', 'ᶜ': 'c', 'ᵈ': 'd', 'ᵉ': 'e', 'ᶠ': 'f', 'ᵍ': 'g', 'ʰ': 'h',
    'ᶦ': 'i', 'ⁱ': 'i', 'ʲ': 'j', 'ᵏ': 'k', 'ˡ': 'l', 'ᵐ': 'm', 'ⁿ': 'n', 'ᵒ': 'o',
    'ᵖ': 'p', 'ʳ': 'r', 'ˢ': 's', 'ᵗ': 't', 'ᵘ': 'u', 'ᵛ': 'v', 'ʷ': 'w', 'ˣ': 'x',
    'ʸ': 'y', 'ᶻ': 'z',
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9'
  };
  let mapped = '';
  for (const ch of str) {
    mapped += fancyMap[ch] ?? ch;
  }
  return mapped.normalize('NFKD');
}

export interface StudioInfo {
  name: string;
  badge: string;
}

export function detectStudio(text: string): StudioInfo | null {
  const t = normalizeFancyUnicode(text).toLowerCase();

  // Netflix (from gold_badges: (?i)\b(?:nflx|netflix|nf)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:nflx|netflix|nf)(?:[-._ ]?web(?:dl|rip)?)?\b|\b4k-nf\b|نتفلكس|نتفليكس)/i.test(t)) {
    return { name: 'Netflix', badge: '🍿 Netflix' };
  }
  // Shahid VIP
  if (/shahid|شاهد/i.test(t)) {
    return { name: 'Shahid VIP', badge: '⭐ Shahid VIP' };
  }
  // Disney+ (from gold_badges: (?i)\b(?:dsnp|dsny|disney\+?|disney)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:dsnp|dsny|disney\+?|disney)(?:[-._ ]?web(?:dl|rip)?)?\b|\b4k-d\+\b|\bd\+\b|ديزني)/i.test(t)) {
    return { name: 'Disney+', badge: '🏰 Disney+' };
  }
  // Apple TV+ (from gold_badges: (?i)\b(?:atvp|appletv|apple\s*tv)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:atvp|appletv|apple\s*tv)(?:[-._ ]?web(?:dl|rip)?)?\b|\bapple\b|\b4k-a\+\b|آبل|ابلو)/i.test(t)) {
    return { name: 'Apple TV+', badge: '🍏 Apple TV+' };
  }
  // Prime Video (from gold_badges: (?i)\b(?:amzn|amazon|prime[\s._-]?video|prime)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:amzn|amazon|prime[\s._-]?video|prime)(?:[-._ ]?web(?:dl|rip)?)?\b|امازون|برايم)/i.test(t)) {
    return { name: 'Prime Video', badge: '🛍️ Prime Video' };
  }
  // HBO Max / Max (from gold_badges: (?i)\b(?:hmax|hbomax|hbo\s*max|hbo|max)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:hmax|hbomax|hbo\s*max|hbo|max)(?:[-._ ]?web(?:dl|rip)?)?\b|اتش\s*بي\s*او)/i.test(t)) {
    return { name: 'HBO Max', badge: '👑 HBO Max' };
  }
  // OSN+
  if (/osn|أو\s*إس\s*إن|او\s*اس\s*ان/i.test(t)) {
    return { name: 'OSN+', badge: '⭐ OSN+' };
  }
  // beIN SPORTS
  if (/bein|بي\s*ان|بي\s*إن/i.test(t)) {
    return { name: 'beIN', badge: '⚽ beIN' };
  }
  // TOD
  if (/\btod\b|تود/i.test(t)) {
    return { name: 'TOD', badge: '⚽ TOD' };
  }
  // Paramount+ (from gold_badges: (?i)\b(?:pmtp|pamp|paramount\+?|paramount)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:pmtp|pamp|paramount\+?|paramount)(?:[-._ ]?web(?:dl|rip)?)?\b|باراماونت)/i.test(t)) {
    return { name: 'Paramount+', badge: '⛰️ Paramount+' };
  }
  // Hulu (from gold_badges: (?i)\bhulu(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\bhulu(?:[-._ ]?web(?:dl|rip)?)?\b|هولو)/i.test(t)) {
    return { name: 'Hulu', badge: '🎬 Hulu' };
  }
  // Peacock (from gold_badges: (?i)\b(?:pcok|peac|peacock)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:pcok|peac|peacock)(?:[-._ ]?web(?:dl|rip)?)?\b|بيكوك)/i.test(t)) {
    return { name: 'Peacock', badge: '🦚 Peacock' };
  }
  // Crunchyroll (from gold_badges: (?i)\b(?:crunch|crunchyroll)(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\b(?:crunch|crunchyroll)(?:[-._ ]?web(?:dl|rip)?)?\b|كرانشي\s*رول)/i.test(t)) {
    return { name: 'Crunchyroll', badge: '🍥 Crunchyroll' };
  }
  // Crave (from gold_badges: (?i)\bcrave(?:[-._ ]?web(?:dl|rip)?)?\b)
  if (/(?:\bcrave(?:[-._ ]?web(?:dl|rip)?)?\b|كريف)/i.test(t)) {
    return { name: 'Crave', badge: '🇨🇦 Crave' };
  }
  // Watch It
  if (/watch\s*it|ووتش\s*ات|واتش\s*ات/i.test(t)) {
    return { name: 'Watch It', badge: '⭐ Watch It' };
  }
  // StarzPlay
  if (/starzplay|starz|ستارزبلاي/i.test(t)) {
    return { name: 'StarzPlay', badge: '💫 StarzPlay' };
  }
  // Sky
  if (/sky\s*(?:cinema|movies|go|mix)/i.test(t)) {
    return { name: 'Sky Cinema', badge: '🌌 Sky' };
  }
  // Warner Bros
  if (/warner|وارنر/i.test(t)) {
    return { name: 'Warner Bros', badge: '🛡️ Warner Bros' };
  }
  // Sony Pictures
  if (/columbia|sony\s*pictures|سوني/i.test(t)) {
    return { name: 'Sony Pictures', badge: '🎥 Sony Pictures' };
  }
  // Universal
  if (/universal|يونيفرسال/i.test(t)) {
    return { name: 'Universal', badge: '🌐 Universal' };
  }
  // Marvel Studios
  if (/marvel|مارفل/i.test(t)) {
    return { name: 'Marvel Studios', badge: '🦸 Marvel' };
  }
  // DC Comics
  if (/\bdc\s*comics\b|\bdc\b/i.test(t)) {
    return { name: 'DC Comics', badge: '🦇 DC' };
  }
  // Pixar
  if (/pixar|بيكسار/i.test(t)) {
    return { name: 'Pixar', badge: '💡 Pixar' };
  }
  // Rotana
  if (/rotana|روتانا/i.test(t)) {
    return { name: 'Rotana', badge: '📺 Rotana' };
  }
  // MBC
  if (/\bmbc\b|إم\s*بي\s*سي|ام\s*بي\s*سي/i.test(t)) {
    return { name: 'MBC', badge: '📺 MBC' };
  }
  return null;
}

export interface QualityInfo {
  badge: string;
  spec: string;
  bonus: number;
}

export function detectQuality(text: string, isVod: boolean = true): QualityInfo {
  const norm = normalizeFancyUnicode(text).toLowerCase();

  // 4K / UHD / 2160p / 8K
  if (/(?:\b2160p?\b|\b4k\b|\buhd\b|ultra\s*hd|\b3840\b|\b8k\b|\b4320p?\b)/i.test(norm)) {
    return { badge: '🔥 4K UHD', spec: '🎥 4K UHD', bonus: 400 };
  }

  // 1440p / 2K / QHD
  if (/(?:\b1440p?\b|\bqhd\b|\b2k\b)/i.test(norm)) {
    return { badge: '✨ QHD', spec: '🎥 1440p QHD', bonus: 350 };
  }

  // 1080p / 1080i / FHD / 1080 (without p) / BluRay / Remux / Web-DL
  if (/(?:\b1080[pi]?\b|\bfhd\b|full\s*hd|\b1080\b|عالية\s*الدقة|جودة\s*عالية|blu-?ray|bd-?rip|remux|web-?dl|web-?rip)/i.test(norm)) {
    return { badge: '🚀 FHD', spec: '🎥 1080p FHD', bonus: 300 };
  }

  // 720p / HD
  if (/(?:\b720p?\b|\bhd\b)/i.test(norm)) {
    return { badge: '💿 HD', spec: '🎥 720p HD', bonus: 200 };
  }

  // Explicit Low Quality / SD / CAM / DVD
  if (/(?:\b(?:sd|480[pi]?|576[pi]?|360p?|240p?|cam|hdcam|telesync|ts|dvd-?rip|dvd)\b)/i.test(norm)) {
    return { badge: '▫️ SD', spec: '🎥 SD', bonus: 100 };
  }

  // Default fallback for VOD
  if (isVod) {
    return { badge: '🚀 FHD', spec: '🎥 1080p FHD', bonus: 300 };
  }

  return { badge: '💿 HD', spec: '🎥 720p HD', bonus: 200 };
}

export function detectLanguageTier(title: string, category: string = ''): LanguageInfo {
  const cat = (category || '').trim();
  const raw = `${title} ${cat}`.toLowerCase();

  // 1. Kurdish isolation (Never classify as Arabic)
  const isKurdish = /(?:(?:\b|^)(?:ku|kur|kurd|kurdish|kurdistan|sorani|badini)(?:\b|$)|دۆبلاژ|ژێرنووس|کوردی|کوردستان|[ڵڕڤۆێ])/i.test(raw);
  if (isKurdish) {
    return { tier: 'other', flag: '☀️ KU', label: '☀️ كُردي (Kurdish)' };
  }

  // 2. Persian / Iranian isolation
  const isIranian = /(?:(?:\b|^)(?:ir|iran|irani|farsi|persian)(?:\b|$)|دوبله|زیرنویس|فارسی|ایرانی|[گچپژ])/i.test(raw);
  if (isIranian) {
    return { tier: 'other', flag: '🇮🇷', label: '🇮🇷 فارسی (Persian)' };
  }

  const hasTag = (tagRegex: RegExp, s: string) => tagRegex.test(s);

  const arTag = /(?:^|[^a-z0-9])(?:ar|ara|arab|arabic|arabe)(?:[^a-z0-9]|$)/i;
  const enTag = /(?:^|[^a-z0-9])(?:en|eng|english|us|usa|uk|gb)(?:[^a-z0-9]|$)/i;
  const frTag = /(?:^|[^a-z0-9])(?:fr|fre|fra|french|france|vf|vostfr)(?:[^a-z0-9]|$)/i;
  const deTag = /(?:^|[^a-z0-9])(?:de|ger|deu|german|germany|deutsch|deutschland)(?:[^a-z0-9]|$)/i;
  const esTag = /(?:^|[^a-z0-9])(?:es|esp|spa|spanish|spain|espana|castellano|latino)(?:[^a-z0-9]|$)/i;
  const itTag = /(?:^|[^a-z0-9])(?:it|ita|italian|italy|italia)(?:[^a-z0-9]|$)/i;

  // Other European tags (Scandinavian specific languages retained, generic Nordic/SC multi-sub excluded)
  // Other European tags (including BG, IS / Islands, EXYU, CZ, SK, HU, etc.)
  const otherEuTag = /(?:^|[^a-z0-9])(?:bg|bgr|bulgar\w*|българ\w*|is|isl|iceland\w*|ísland\w*|islands|kvikmyndir|krakkar|röð|pt|por|portugal|portuguese|br|brazil\w*|legendado|dublado|pl|pol|poland|polish|polska|lektor|napisy|ru|rus|russia|russian|русский|nl|dut|dutch|netherlands|se|swe|sweden|swedish|svenska|no|nor|norway|norwegian|norsk|dk|dan|denmark|danish|dansk|fi|fin|finland|finnish|suomi|gr|gre|greece|greek|ελληνικ|cy|cyprus|ro|rum|romania|romanian|romana|al|alb|albania|albanian|shqip|cz|cze|czech|cesky|česky|sk|svk|slovak|slovensky|hu|hun|hungary|hungarian|magyar|exyu|hr|cro|croatia|croatian|hrvatski|rs|srb|serbia|serbian|srpski|српски|ba|bih|bosnia|bosnian|bosanski|si|svn|slovenia|slovenian|mk|mkd|macedonia|македонски|ua|ukr|ukraine|ukrainian|українська|lt|ltu|lithuanian|lv|lva|latvian|ee|est|estonian)(?:[^a-z0-9]|$)/i;

  // Remaining tags (Turkish, Hindi, Asian, etc.)
  const remainingTag = /(?:^|[^a-z0-9])(?:tr|tur|turkish|turkey|hi|hin|hindi|india|indian|kr|kor|korean|jp|jpn|japanese|japan|cn|chinese)(?:[^a-z0-9]|$)/i;

  const isArabicDub = /(?:مدبلج|مدبلجة|دبلجة\s*عربية|دبلجة|ar-dub|arabic\s*dub)/i.test(raw);
  const isArabicSub = /(?:مترجم|مترجمة|ترجمة|ar-sub|arabic\s*sub|multisub|(?:^|[\s._\-])msub(?:$|[\s._\-]))/i.test(raw);

  // 1. ARABIC DETECTION (including Latin-named Arabic platforms & regional folders):
  const arPlatformFolder = /\b(?:shahid|osn|mbc\d*|rotana|watchit|watch\s*it|tod|bein|ssc|alkass|khaliji|gulf|egypt\w*|syria\w*|leban\w*|morocc\w*|maghreb|tunis\w*|alger\w*|iraq\w*|jordan\w*|kuwait\w*|qatar\w*|saudi\w*|ksa|uae|ramadan|spacetoon|majid)\b/i;
  const isArabicFolder = hasTag(arTag, cat) || /[\u0600-\u06ff]/.test(cat) || arPlatformFolder.test(cat);

  if (isArabicDub) {
    return { tier: 'arabic', flag: '🇸🇦', label: '🇸🇦 عربي (مدبلج)', isDub: true };
  }

  if (!isArabicSub) {
    if (/(?:ألماني|الماني|ألمانية|المانية|ألمانيه|المانيه)/i.test(cat)) {
      return { tier: 'german', flag: '🇩🇪', label: '🇩🇪 Deutsch' };
    }
    if (/(?:فرنسي|فرنسية|فرنسيه)/i.test(cat)) {
      return { tier: 'french', flag: '🇫🇷', label: '🇫🇷 Français' };
    }
    if (/(?:إسباني|اسباني|إسبانية|اسبانية|إسبانيه|اسبانيه)/i.test(cat)) {
      return { tier: 'spanish', flag: '🇪🇸', label: '🇪🇸 Español' };
    }
    if (/(?:إيطالي|ايطالي|إيطالية|ايطالية|إيطاليه|ايطاليه)/i.test(cat)) {
      return { tier: 'italian', flag: '🇮🇹', label: '🇮🇹 Italiano' };
    }
    if (/(?:روسي|روسية|روسيه)/i.test(cat)) {
      return { tier: 'other_european', flag: '🇷🇺', label: '🇷🇺 Русский (Russian)' };
    }
  }

  if (isArabicFolder) {
    const isSub = isArabicSub || /(?:أجنبي|اجنبي|أجنبية|اجنبية|foreign)/i.test(cat) || !/[\u0600-\u06ff]/.test(title);
    return {
      tier: 'arabic',
      flag: '🇸🇦',
      label: isSub ? '🇸🇦 عربي (مترجم)' : '🇸🇦 عربي',
      isSub
    };
  }

  // Title-based check when outside an Arabic folder
  const hasArabicTitle = /[\u0600-\u06ff]/.test(title) || hasTag(arTag, title);
  if (hasArabicTitle || isArabicSub) {
    return {
      tier: 'arabic',
      flag: '🇸🇦',
      label: isArabicSub ? '🇸🇦 عربي (مترجم)' : '🇸🇦 عربي',
      isSub: isArabicSub
    };
  }

  // 2. TITLE-BASED LANGUAGE DETECTION (French, German, Spanish, etc. - even if inside Nordic folder):
  if (hasTag(frTag, title) || /فرنسي|فرنسية|فرنسا/i.test(title)) {
    return { tier: 'french', flag: '🇫🇷', label: '🇫🇷 Français' };
  }
  if (hasTag(deTag, title) || /الماني|المانية|المانيا/i.test(title)) {
    return { tier: 'german', flag: '🇩🇪', label: '🇩🇪 Deutsch' };
  }
  if (hasTag(esTag, title) || /اسباني|اسبانية|اسبانيا/i.test(title)) {
    return { tier: 'spanish', flag: '🇪🇸', label: '🇪🇸 Español' };
  }
  if (hasTag(itTag, title) || /ايطالي|ايطالية|ايطاليا/i.test(title)) {
    return { tier: 'italian', flag: '🇮🇹', label: '🇮🇹 Italiano' };
  }
  if (hasTag(otherEuTag, title)) {
    const eu = detectEuFlag(raw);
    return { tier: 'other_european', flag: eu.flag, label: eu.label };
  }
  if (hasTag(remainingTag, title) || /تركي|هندي|كوري|ياباني/i.test(title)) {
    const rem = detectRemainingFlag(raw);
    return { tier: 'other', flag: rem.flag, label: rem.label };
  }

  // 3. CATEGORY FOREIGN PREFIX TAGS (e.g. FR|, DE|, ES|, IT|, EN|)
  if (hasTag(frTag, cat) && !isArabicDub) {
    return { tier: 'french', flag: '🇫🇷', label: '🇫🇷 Français' };
  }
  if (hasTag(deTag, cat) && !isArabicDub) {
    return { tier: 'german', flag: '🇩🇪', label: '🇩🇪 Deutsch' };
  }
  if (hasTag(esTag, cat) && !isArabicDub) {
    return { tier: 'spanish', flag: '🇪🇸', label: '🇪🇸 Español' };
  }
  if (hasTag(itTag, cat) && !isArabicDub) {
    return { tier: 'italian', flag: '🇮🇹', label: '🇮🇹 Italiano' };
  }
  if (hasTag(otherEuTag, cat) && !isArabicDub) {
    const eu = detectEuFlag(raw);
    return { tier: 'other_european', flag: eu.flag, label: eu.label };
  }
  if (hasTag(remainingTag, cat) && !isArabicDub) {
    const rem = detectRemainingFlag(raw);
    return { tier: 'other', flag: rem.flag, label: rem.label };
  }
  if (hasTag(enTag, cat) && !isArabicDub) {
    const flag = /\b(?:us|usa)\b/i.test(raw) ? '🇺🇸' : '🇬🇧';
    return { tier: 'english', flag, label: `${flag} English` };
  }

  // 4. NORDIC FOLDER OR DEFAULT: English (Original version)
  // Folders starting with "nordic" without explicit foreign title tags carry original English audio.
  const flag = /\b(?:us|usa)\b/i.test(raw) ? '🇺🇸' : '🇬🇧';
  return { tier: 'english', flag, label: `${flag} English` };
}

function detectEuFlag(text: string): { flag: string; label: string } {
  if (/\b(?:bg|bgr|bulgar\w*|българ\w*)\b|بلغار/i.test(text)) return { flag: '🇧🇬', label: '🇧🇬 Български (Bulgarian)' };
  if (/\b(?:is|isl|iceland\w*|ísland\w*|islands|kvikmyndir|krakkar|röð)\b|آيسلند|ايسلند/i.test(text)) return { flag: '🇮🇸', label: '🇮🇸 Íslenska (Icelandic)' };
  if (/\b(?:exyu|yu|yugoslavia|hr|cro|croatia\w*|hrvatski|rs|srb|serbia\w*|srpski|српски|ba|bih|bosnia\w*|bosanski|si|svn|slovenia\w*)\b/i.test(text)) return { flag: '🇭🇷', label: '🇭🇷 EX-YU (Balkan)' };
  if (/\b(?:pt|por|portuguese|portugal|br|brazil\w*|legendado|dublado)\b|برتغال/i.test(text)) return { flag: '🇵🇹', label: '🇵🇹 Português' };
  if (/\b(?:pl|pol|polish|poland|polska|lektor|napisy)\b|بولند/i.test(text)) return { flag: '🇵🇱', label: '🇵🇱 Polski' };
  if (/\b(?:ru|rus|russian|russia|русский)\b|روس/i.test(text)) return { flag: '🇷🇺', label: '🇷🇺 Русский' };
  if (/\b(?:nl|dut|dutch|netherlands)\b|هولند/i.test(text)) return { flag: '🇳🇱', label: '🇳🇱 Nederlands' };
  if (/\b(?:se|swe|swedish|sweden|svenska)\b|سويد/i.test(text)) return { flag: '🇸🇪', label: '🇸🇪 Svenska' };
  if (/\b(?:no|nor|norwegian|norway|norsk)\b|نرويج/i.test(text)) return { flag: '🇳🇴', label: '🇳🇴 Norsk' };
  if (/\b(?:dk|dan|danish|denmark|dansk)\b|دانمارك/i.test(text)) return { flag: '🇩🇰', label: '🇩🇰 Dansk' };
  if (/\b(?:fi|fin|finnish|finland|suomi)\b|فنلند/i.test(text)) return { flag: '🇫🇮', label: '🇫🇮 Suomi' };
  if (/\b(?:gr|gre|greek|greece|ελληνικ|cy|cyprus)\b|يونان|قبرص/i.test(text)) return { flag: '🇬🇷', label: '🇬🇷 Greek' };
  if (/\b(?:ro|rum|romanian|romania|romana)\b|رومان/i.test(text)) return { flag: '🇷🇴', label: '🇷🇴 Română' };
  if (/\b(?:al|alb|albanian|albania|shqip)\b|ألبان|البان/i.test(text)) return { flag: '🇦🇱', label: '🇦🇱 Shqip' };
  if (/\b(?:cz|cze|czech|cesky|česky|sk|svk|slovak|slovensky)\b|تشيك|سلوفاك/i.test(text)) return { flag: '🇨🇿', label: '🇨🇿 Čeština' };
  if (/\b(?:hu|hun|hungary|hungarian|magyar)\b|مجر/i.test(text)) return { flag: '🇭🇺', label: '🇭🇺 Magyar' };
  if (/\b(?:ua|ukr|ukraine|ukrainian|українська)\b|أوكران|اوكران/i.test(text)) return { flag: '🇺🇦', label: '🇺🇦 Українська' };
  if (/\b(?:lt|ltu|lithuania\w*|lv|lva|latvia\w*|ee|est|estonia\w*)\b/i.test(text)) return { flag: '🇪🇺', label: '🇪🇺 Baltic' };
  return { flag: '🇪🇺', label: '🇪🇺 European' };
}

function detectRemainingFlag(text: string): { flag: string; label: string } {
  if (/\b(?:tr|tur|turkish)\b|تركي/i.test(text)) return { flag: '🇹🇷', label: '🇹🇷 Türkçe' };
  if (/\b(?:hi|hin|hindi|india)\b|هندي/i.test(text)) return { flag: '🇮🇳', label: '🇮🇳 Hindi' };
  if (/\b(?:kr|kor|korean)\b|كوري/i.test(text)) return { flag: '🇰🇷', label: '🇰🇷 Korean' };
  if (/\b(?:jp|jpn|japanese)\b|ياباني/i.test(text)) return { flag: '🇯🇵', label: '🇯🇵 Japanese' };
  if (/\b(?:cn|chinese)\b|صيني/i.test(text)) return { flag: '🇨🇳', label: '🇨🇳 Chinese' };
  return { flag: '🌐', label: '🌐 International' };
}

export function getPriorityScore(title: string, category: string = '', quality?: string): number {
  const combined = `${title} ${category} ${quality || ''}`;
  const normCombined = normalizeFancyUnicode(combined).toLowerCase();

  // Exclude CAM / Telesync / Trailer / Sample junk
  if (/\b(?:cam|hdcam|telesync|ts|trailer|sample)\b/i.test(normCombined)) {
    return -1;
  }

  const { tier, isSub } = detectLanguageTier(title, category);
  const qInfo = detectQuality(combined, true);
  let qualityBonus = qInfo.bonus;
  if (/\b(?:dolby\s*vision|dovi|dv)\b/i.test(normCombined)) {
    qualityBonus += 40;
  } else if (/\bhdr(?:10\+?|10p)?\b/i.test(normCombined)) {
    qualityBonus += 25;
  }
  if (/\b(?:dolby\s*atmos|atmos|truehd|dts[:\s._-]*x|dolby\s*audio)\b/i.test(normCombined)) {
    qualityBonus += 15;
  }

  // Priority ranking tiers:
  // 1. Arabic: Arabic Native & Arabic Dubbed (100,000), Arabic Sub (95,000)
  // 2. English: 90,000
  // 3. French: 80,000
  // 4. German: 70,000
  // 5. Spanish: 60,000
  // 6. Italian: 50,000
  // 7. Other European: 40,000
  // 8. Other / Remaining: 30,000
  let baseScore = 30_000;
  switch (tier) {
    case 'arabic':
      baseScore = isSub ? 98_000 : 100_000;
      break;
    case 'english':
      baseScore = 90_000;
      break;
    case 'french':
      baseScore = 80_000;
      break;
    case 'german':
      baseScore = 70_000;
      break;
    case 'spanish':
      baseScore = 60_000;
      break;
    case 'italian':
      baseScore = 50_000;
      break;
    case 'other_european':
      baseScore = 40_000;
      break;
    case 'other':
      baseScore = 30_000;
      break;
  }

  return baseScore + qualityBonus;
}

export function formatStreamDisplay(
  rawTitle: string,
  category: string = '',
  qualityInput: string = '',
  season?: number,
  episode?: number,
  addonTag?: string,
  arabicLabels?: boolean,
  episodeTitle?: string
): { name: string; title: string } {
  const combined = `${rawTitle} ${category} ${qualityInput}`;
  const normCombined = normalizeFancyUnicode(combined).toLowerCase();

  // 1. Quality & Resolution (Prism Style)
  const qInfo = detectQuality(combined, true);
  const resBadge = qInfo.badge;
  const specQuality = qInfo.spec;

  // 2. Language Detection
  const langInfo = detectLanguageTier(rawTitle, category);

  // 3. Studio / Platform Detection (Recognizable logos, no colored circles)
  const studio = detectStudio(combined);

  // Left Badge in Stremio (`stream.name`)
  let nameBadge = `${resBadge} ${langInfo.flag}`;
  if (langInfo.tier === 'arabic') {
    if (langInfo.isDub) nameBadge = arabicLabels ? `${resBadge} 🇸🇦 مدبلج` : `${resBadge} 🇸🇦-DUB`;
    else if (langInfo.isSub && arabicLabels) nameBadge = `${resBadge} 🇸🇦 مترجم`;
    else nameBadge = `${resBadge} 🇸🇦`;
  }
  if (studio) {
    nameBadge += ` • ${studio.badge}`;
  }
  if (addonTag && addonTag.trim()) {
    nameBadge += ` • ⚡ ${addonTag.trim()}`;
  }

  // 4. Line 1: Title, Year, Season & Episode
  const cleaned = cleanTitle(rawTitle);
  let mediaLine = `🎬 ${cleaned.cleanTitle || rawTitle}`;
  if (cleaned.year && !mediaLine.includes(String(cleaned.year))) {
    mediaLine += ` (${cleaned.year})`;
  }
  if (season !== undefined && episode !== undefined) {
    const sStr = String(season).padStart(2, '0');
    const eStr = String(episode).padStart(2, '0');
    if (!new RegExp(`s0?${season}\\s*e0?${episode}`, 'i').test(mediaLine)) {
      mediaLine += ` • 🍂 S${sStr} 🎞️ E${eStr}`;
    }
    if (episodeTitle && episodeTitle.trim()) {
      let epClean = episodeTitle.trim()
        .replace(/^(?:.*?[-–—:]\s*)?(?:S\d{1,2}\s*E\d{1,3}|\d{1,2}x\d{1,3}|Episode\s*\d{1,3})\s*[-–—:]*\s*/i, '')
        .replace(/^(?:الحلقة|حلقة)\s*\d{1,3}\s*[-–—:]*\s*/i, '')
        .trim();
      if (epClean.length >= 2 && !/^\d+$/.test(epClean) && epClean.toLowerCase() !== (cleaned.cleanTitle || '').toLowerCase()) {
        if (epClean.length > 42) epClean = epClean.slice(0, 40).trimEnd() + '…';
        mediaLine += ` : ${epClean}`;
      }
    }
  }

  // 5. Line 2: Video & Audio Specs (Enriched with gold_badges patterns)
  const specs: string[] = [specQuality];

  // Source format (from gold_badges g-src)
  if (/\bremux\b/i.test(normCombined)) {
    specs.push('💿 Remux');
  } else if (/\b(?:blu[\s._-]?ray|bluray|bdrip|brrip)\b/i.test(normCombined)) {
    specs.push('💿 BluRay');
  } else if (/\bweb(?:[-_. ]?dl)?\b/i.test(normCombined)) {
    specs.push('💻 Web-DL');
  } else if (/\bweb(?:[-_. ]?rip)\b/i.test(normCombined)) {
    specs.push('💻 WebRip');
  }

  // Visual & Dynamic Range (from gold_badges g-rng)
  if (/\b(?:imax[\s._-]*enhanced)\b/i.test(normCombined)) {
    specs.push('🎥 IMAX Enhanced');
  } else if (/\bimax\b(?!\s*enhanced)/i.test(normCombined)) {
    specs.push('🎥 IMAX');
  }

  if (/\b(?:dolby\s*vision|dovi|dv)\b/i.test(normCombined)) {
    specs.push('📺 Dolby Vision');
  } else if (/\b(?:hdr10\+(?!\w)|hdr10\s*plus\b|hdr10p\b)/i.test(normCombined)) {
    specs.push('📺 HDR10+');
  } else if (/\b(?:hdr10|hdr\s*10)\b(?!\s*[\+]|\s*plus|p)/i.test(normCombined)) {
    specs.push('📺 HDR10');
  } else if (/\bhdr\b(?!\s*10)/i.test(normCombined)) {
    specs.push('📺 HDR');
  } else if (/\bsdr\b/i.test(normCombined)) {
    specs.push('📺 SDR');
  }

  // Video Encode (from gold_badges ge)
  if (/\b(?:av01|av1)\b/i.test(normCombined)) {
    specs.push('🎞️ AV1');
  } else if (/\b(?:x265|h[._-]?265|hevc|hev1|hvc1)\b/i.test(normCombined)) {
    specs.push('🎞️ HEVC');
  } else if (/\b(?:x264|h[._-]?264|avc1?)\b/i.test(normCombined)) {
    specs.push('🎞️ AVC');
  }
  if (/\b(10[-._ ]?bit(?:s)?|main10)\b/i.test(normCombined)) {
    specs.push('🎞️ 10-bit');
  }

  // Audio Specs & Formats (from gold_badges g-snd & g-ch)
  if (/\b(?:dolby\s*atmos|atmos)\b/i.test(normCombined)) {
    specs.push('🎧 Atmos');
  } else if (/\b(?:truehd|true[\s._-]*hd|dolby[\s._-]*truehd)\b/i.test(normCombined)) {
    specs.push('🎧 TrueHD');
  } else if (/\b(?:dts[:\s._-]*x)\b/i.test(normCombined)) {
    specs.push('🎧 DTS:X');
  } else if (/\b(?:dts[\s._-]*hd[\s._-]*ma|dtshd\s*ma)\b/i.test(normCombined)) {
    specs.push('🎧 DTS-HD MA');
  } else if (/\b(?:ddp\d*|dd\+|e-?ac-?3|dolby[\s._-]*digital[\s._-]*plus)\b/i.test(normCombined)) {
    specs.push('🎧 DD+');
  } else if (/\b(?:dolby\s*audio|dolby\s*digital|ac[-._]?3)\b/i.test(normCombined)) {
    specs.push('🎧 Dolby Audio');
  } else if (/\bdts\d*\b/i.test(normCombined)) {
    specs.push('🎧 DTS');
  } else if (/\baac\b/i.test(normCombined)) {
    specs.push('🎧 AAC');
  }

  if (/\b(?:7\.1|7-1|8ch)\b/i.test(normCombined)) {
    specs.push('🔊 7.1');
  } else if (/\b(?:5\.1|5-1|6ch)\b/i.test(normCombined)) {
    specs.push('🔊 5.1');
  }

  // 6. Line 3: Audio Languages & Subtitles
  const langItems: string[] = [`🗣️ ${langInfo.label}`];
  if (/\b(?:multi|dual|dual-audio|multi-audio)\b/i.test(normCombined)) {
    langItems.push(arabicLabels ? '🗣️ 🌐 صوت مزدوج' : '🗣️ 🌐 Dual Audio');
  }
  if (/(?:مترجم|مترجمة|ترجمة|ar-sub|arabic\s*sub|multisub|(?:^|[\s._\-])msub(?:$|[\s._\-]))/i.test(normCombined) && !langInfo.isSub) {
    langItems.push('📝 🇸🇦 ترجمة عربية');
  } else if (/^nordic\b/i.test(category) || /\b(?:nordic|subpack)\b/i.test(normCombined)) {
    langItems.push('📝 🌐 Nordic Subtitles');
  } else if (langInfo.flag === '🇧🇬') {
    langItems.push('📝 🇧🇬 ترجمة بلغارية محروقة (Bulgarian Sub)');
  } else if (langInfo.flag === '🇮🇸') {
    langItems.push('📝 🇮🇸 ترجمة آيسلندية محروقة (Icelandic Sub)');
  }

  // 7. Line 4: Studio / Platform Logo
  const lines: string[] = [
    mediaLine,
    specs.join(' • '),
    langItems.join(' • ')
  ];
  if (studio) {
    lines.push(`🎭 المنصة: ${studio.badge}`);
  }

  // 8. Line 5: Category & Addon Tag
  const folderParts: string[] = [];
  if (category && category !== 'movie' && category !== 'series' && category !== 'live' && !/^cat \d+$/i.test(category)) {
    folderParts.push(`📂 ${category.trim()}`);
  }
  const tag = (addonTag && addonTag.trim()) || 'IPTV Bridge';
  folderParts.push(`⚡ ${tag}`);
  lines.push(folderParts.join(' • '));

  return {
    name: nameBadge,
    title: lines.join('\n')
  };
}

export function extractSequelNumber(title: string): string | null {
  if (!title) return null;

  // 1. Arabic part patterns
  const arMatch = title.match(/(?:(?:الجزء|جزء)\s*(\d+|الثاني|الثالث|الرابع|الخامس|السادس)|(?:[\s\-_]|^)ج\s*(\d+))/i);
  if (arMatch) {
    const val = arMatch[1] || arMatch[2];
    const arabicMap: Record<string, string> = { 'الثاني': '2', 'الثالث': '3', 'الرابع': '4', 'الخامس': '5', 'السادس': '6' };
    return arabicMap[val] || String(val);
  }

  // 2. English part/chapter/vol: Part 2, Chapter 2, Vol 2
  const enMatch = title.match(/\b(?:part|chapter|vol|volume)\s*(\d+|[ivx]+)\b/i);
  if (enMatch) {
    const val = enMatch[1].toLowerCase();
    const romanMap: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };
    return romanMap[val] || val;
  }

  // 3. Standalone number or roman numeral at end of title: Cars 2, Iron Man 3, Rocky IV
  const endMatch = title.match(/\b(\d+|ii|iii|iv|v|vi|vii|viii|ix|x)\b\s*$/i);
  if (endMatch) {
    const val = endMatch[1].toLowerCase();
    const romanMap: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };
    if (romanMap[val]) return romanMap[val];
    const num = parseInt(val, 10);
    if (num >= 1 && num < 30) return String(num);
  }

  return null;
}

export function hasWholeWord(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (haystack === needle) return true;
  if (haystack.startsWith(needle + ' ')) return true;
  if (haystack.endsWith(' ' + needle)) return true;
  if (haystack.includes(' ' + needle + ' ')) return true;
  return false;
}

export function hasArabicWholeWord(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (hasWholeWord(haystack, needle)) return true;
  if (/[؀-ۿ]/.test(needle)) {
    if (needle.startsWith('ال') && needle.length > 3) {
      const withoutAl = needle.slice(2);
      if (hasWholeWord(haystack, withoutAl)) return true;
    } else {
      const withAl = 'ال' + needle;
      if (hasWholeWord(haystack, withAl)) return true;
    }
  }
  return false;
}

export function matchesCandidate(s: string, t: string): boolean {
  if (!s || !t) return false;
  if (s === t) return true;

  // 1. Stream contains target as whole phrase
  if (hasArabicWholeWord(s, t)) return true;

  // 2. Target contains stream as complete phrase (substantial stream only)
  if (s.length >= 6 && hasArabicWholeWord(t, s)) return true;

  // 3. All non-stop words of target are present in stream as whole words
  const tTokens = t.split(' ').filter((w) => w.length > 2 && !KNOWN_TAGS.has(w));
  if (tTokens.length > 0 && tTokens.every((token) => hasArabicWholeWord(s, token))) {
    return true;
  }

  return false;
}

function identityTokens(input: string): string[] {
  return titleIdentity(input).split(' ').filter(Boolean);
}

function isExactIdentity(target: string, candidate: string): boolean {
  const targetTokens = identityTokens(target);
  const candidateTokens = identityTokens(candidate);
  if (!targetTokens.length || targetTokens.length !== candidateTokens.length) return false;
  return targetTokens.every((token, index) => token === candidateTokens[index]);
}

export function matchScore(
  targetTitle: string,
  streamTitle: string,
  targetYear?: number,
  tPreNorm?: string,
  sPreNorm?: string,
  isSeries: boolean = false,
  allTargetTokens?: Set<string>
): number {
  const t = tPreNorm || normalizeForMatch(targetTitle);
  const s = sPreNorm || normalizeForMatch(streamTitle);
  if (!t || !s) return 0;

  // 1. Year Validation (Crucial for eliminating remakes, sequels, and unrelated movies)
  const sy = cleanTitle(streamTitle).year;
  if (targetYear && sy) {
    const diff = Math.abs(targetYear - sy);
    if (!isSeries) {
      if (diff > 1) return 0;
    } else {
      if (diff > 6) return 0;
    }
  }

  // 2. Sequel Number Matching
  const tPart = extractSequelNumber(t);
  const sPart = extractSequelNumber(s);
  if (tPart !== null && sPart !== null) {
    if (tPart !== sPart) return 0;
  } else if (tPart === null && sPart !== null && sPart !== '1') {
    return 0;
  } else if (tPart !== null && tPart !== '1' && sPart === null) {
    if (!targetYear || !sy || targetYear !== sy) {
      return 0;
    }
  }

  // 3. Exact Normalized Match
  if (t === s) {
    if (targetYear && sy && targetYear === sy) return 1.0;
    return 0.98;
  }

  // 4. Token & Content Word Analysis
  const tTokens = t.split(' ').filter(Boolean);
  const sTokens = s.split(' ').filter(Boolean);

  // Missing content tokens: words present in target that are completely missing from stream
  const missing = tTokens.filter((w) => !sTokens.some((sw) => hasArabicWholeWord(sw, w)) && !KNOWN_TAGS.has(w));
  const isTargetArabic = /[؀-ۿ]/.test(t);
  const isTargetLatin = /[a-z0-9]/i.test(t);

  // Extra content tokens: words in stream that are not in target or known tags
  const extra = sTokens.filter((w) => {
    // 1. Matched in current target candidate
    if (tTokens.some((tw) => hasArabicWholeWord(w, tw))) return false;

    // 2. Matched in any alternative title / alias for this media (e.g. bilingual titles)
    if (allTargetTokens) {
      if (allTargetTokens.has(w)) return false;
      for (const tw of allTargetTokens) {
        if (hasArabicWholeWord(w, tw)) return false;
      }
    }

    // 3. Known tags / audio / quality / flags / numbers
    if (KNOWN_TAGS.has(w) || /^\d+$/.test(w)) return false;

    // 4. Cross-script bilingual tolerance:
    // If target candidate is Latin and matched the stream, extra Arabic words represent the localized Arabic title
    if (isTargetLatin && !isTargetArabic && /[؀-ۿ]/.test(w)) {
      return false;
    }
    // If target candidate is Arabic and matched the stream, extra Latin words represent original Latin title
    if (isTargetArabic && !isTargetLatin && /^[a-z0-9]+$/i.test(w)) {
      return false;
    }

    return true;
  });

  // If core target words are missing, reject
  if (missing.length > 1) return 0;
  if (tTokens.length <= 2 && missing.length >= 1) return 0;

  // If stream contains 2+ unrelated content words, it is a different movie/show
  if (extra.length >= 2) return 0;
  // If stream contains a single extra content word of length >= 4, penalize below threshold
  if (extra.length === 1 && extra[0].length >= 4) return 0.45;

  // 5. Whole Phrase Match
  if (hasArabicWholeWord(s, t)) {
    let score = 0.92 - extra.length * 0.15;
    if (targetYear && sy && Math.abs(targetYear - sy) <= 1) score += 0.05;
    return Math.max(0, Math.min(1, score));
  }

  // 6. String Similarity Check
  const base = stringSimilarity.compareTwoStrings(t, s);
  if (base >= 0.80) {
    let score = base - extra.length * 0.10;
    if (targetYear && sy && Math.abs(targetYear - sy) <= 1) score += 0.05;
    return Math.max(0, Math.min(1, score));
  }

  return Math.min(base, 0.50);
}

export interface MatchOptions {
  targetYear?: number;
  targetSeason?: number;
  targetEpisode?: number;
  altTitles?: string[];
  minScore?: number;
  isSeries?: boolean;
}

export function rankMatches(
  targetTitle: string,
  streams: IPTVItem[],
  opts: MatchOptions = {}
): Array<{ item: IPTVItem; score: number }> {
  const { targetYear, targetSeason, targetEpisode, altTitles = [], minScore = 0.72, isSeries = false } = opts;
  const titles = [targetTitle, ...altTitles].filter(Boolean);

  const matches: Array<{ item: IPTVItem; score: number; priority: number }> = [];

  // Pre-normalize target titles once outside the loop
  const targetNorms = titles.map((t) => normalizeForMatch(t));

  const allTargetTokens = new Set<string>();
  for (const tNorm of targetNorms) {
    if (!tNorm) continue;
    for (const w of tNorm.split(" ").filter(Boolean)) {
      allTargetTokens.add(w);
    }
  }

  for (const stream of streams) {
    const priority = getPriorityScore(stream.title, stream.category);
    if (priority < 0) continue;

    if (targetSeason !== undefined && targetEpisode !== undefined) {
      if (!/[\d\u0660-\u0669\u06f0-\u06f9]/.test(stream.title)) continue;
      const parsed = cleanTitle(stream.title);
      if (parsed.episode === undefined) continue;
      const sNum = parsed.season !== undefined ? parsed.season : 1;
      if (sNum !== targetSeason || parsed.episode !== targetEpisode) continue;
    }

    const sNorm = stream.normalizedTitle || normalizeForMatch(stream.title);
    if (!sNorm) continue;

    let best = 0;
    for (let idx = 0; idx < titles.length; idx++) {
      const title = titles[idx];
      const tNorm = targetNorms[idx];
      if (!tNorm) continue;

      const sc = matchScore(title, stream.title, targetYear, tNorm, sNorm, isSeries, allTargetTokens);
      if (sc > best) best = sc;
      if (best >= 0.99) break;
    }

    if (best >= minScore) {
      matches.push({ item: stream, score: best, priority });
    }
  }

  matches.sort((a, b) => {
    if (a.score >= 0.80 && b.score >= 0.80) {
      if (b.priority !== a.priority) return b.priority - a.priority;
    }
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.score - a.score;
  });

  const seen = new Set<string>();
  const deduped: Array<{ item: IPTVItem; score: number }> = [];

  for (const m of matches) {
    const key = `${titleIdentity(m.item.title)}|${m.item.url || m.item.streamId || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({ item: m.item, score: m.score });
    if (deduped.length >= 25) break;
  }

  return deduped;
}

export function itemsToStreams(matches: Array<{ item: IPTVItem; score: number }>, addonTag?: string, arabicLabels?: boolean): StremioStream[] {
  const streams = matches
    .filter((m) => m.item.url)
    .map(({ item }) => {
      const parsed = cleanTitle(item.title);
      const quality = parsed.quality || '';
      const display = formatStreamDisplay(item.title, item.category, quality, undefined, undefined, addonTag, arabicLabels);
      return {
        name: display.name,
        title: display.title,
        url: item.url || '',
        quality: quality || undefined,
        behaviorHints: {
          bingeGroup: `iptv-movie|${item.category || 'vod'}`
        }
      };
    });



  return streams;
}

export function filterAndSortMatchingStreams(
  targetTitle: string,
  streams: IPTVItem[],
  targetYear?: number,
  targetSeason?: number,
  targetEpisode?: number,
  minScore: number = 0.55
): StremioStream[] {
  const matches = rankMatches(targetTitle, streams, {
    targetYear,
    targetSeason,
    targetEpisode,
    minScore
  });
  return itemsToStreams(matches);
}
