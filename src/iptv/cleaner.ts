export interface CleanedTitle {
  original: string;
  cleanTitle: string;
  year?: number;
  season?: number;
  episode?: number;
  quality?: string;
  language?: string;
  country?: string;
}

function normalizeDigits(str: string): string {
  return str
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Normalize only title identity, retaining words that can distinguish a
 * sequel/subtitle while removing provider release metadata. */
export function titleIdentity(rawTitle: string): string {
  const parsed = cleanTitle(rawTitle);
  let s = parsed.cleanTitle.toLowerCase();
  s = s.replace(/[\u064b-\u065f\u0670]/g, '');
  s = s.replace(/[إأآا]/g, 'ا');
  s = s.replace(/ة/g, 'ه');
  s = s.replace(/ى/g, 'ي');
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an|le|la|les|el|los|las|il|lo|un|una|der|die|das)\s+/, '');
}

const RELEASE_TAG_PATTERN = /(?:^|(?<=[\s._\-(\[|]))(?:4K|UHD|2160p|1080p|720p|480p|FHD|HD|SD|HEVC|H\.?265|H\.?264|x265|x264|RAW|WEB[ .-]?DL|WEBRip|BluRay|BRRip|DVDRip|HDR10?\+?|Dolby(?:\s*(?:Vision|Audio|Atmos))?|Atmos|AAC|AC3|DTS|MULTI|MULTiSUB|Dual[ .-]?Audio|MSUB|ESUB|VOSTFR|VOST)(?=$|[\s._\-)\]|])/gi;
const RELEASE_BRACKETS_PATTERN = /\[\s*(?:4K|UHD|2160p|1080p|720p|480p|FHD|HD|SD|HEVC|H\.?265|H\.?264|x265|x264|RAW|WEB[ .-]?DL|WEBRip|BluRay|BRRip|DVDRip|HDR10?\+?|Dolby(?:\s*(?:Vision|Audio|Atmos))?|Atmos|AAC|AC3|DTS|MULTI|MULTiSUB|Dual[ .-]?Audio)\s*\]/gi;
const BRACKETED_LANG_TAGS_PATTERN = /[\(\[]\s*(?:EN|ENG|US|USA|UK|GB|FR|FRE|ES|SPA|DE|GER|IT|ITA|PT|POR|HI|HIN|AR|ARA|TR|TUR|IR|KU|KUR|PL|GR|SC|SE|NO|DK|FI|NL|RO|AL|JP|KR|CN|RU|BG|CZ|HU|UA|MULTI|SUB|DUB)\s*[\)\]]/gi;
const LANG_TAGS_PATTERN = /\b(?:ENG|English|USA|FRE|French|SPA|Spanish|GER|German|ITA|Italian|POR|Portuguese|HIN|Hindi|ARA|Arabic|TUR|Turkish|IRAN|FARSI|PERSIAN|KUR|KURD|KURDISH|SORANI|BADINI|POL|POLISH|GRE|GREEK|SCAN|SCANDINAVIA|NORDIC|SWE|SWEDISH|NOR|NORWEGIAN|DAN|DANISH|FIN|FINNISH|DUT|DUTCH|RUM|ROMANIAN|ALB|ALBANIAN)\b/gi;
const ARABIC_MEDIA_PREFIX_PATTERN = /^(?:فيلم|مسلسل|سلسلة|برنامج|كرتون\s*زمان|كرتون|انمي|أنمي|رسوم\s*متحركة|افلام|أفلام|[\s:\|\-])+/gi;
const ARABIC_TAGS_PATTERN = /(?:^|[^\p{L}\p{N}])(?:مترجم|مدبلج|كامل|كاملة|حصري|دبلجة\s*عربية|مدبلجة|جودة\s*عالية|دۆبلاژ|ژێرنووس|کوردی|کوردستان)(?:[^\p{L}\p{N}]|$)/gui;
const SE_EP_PATTERN = /(?:S|Season\s*)(\d{1,2})\s*(?:E|Ep|Episode\s*|x|\-)\s*(\d{1,3})/gi;
const X_EP_PATTERN = /(\d{1,2})x(\d{1,3})/gi;
const ARABIC_EP_PATTERN = /[\-_|:]?\s*(?:الموسم\s*\d{1,2})?\s*[\-_|:]?\s*(?:(?:الحلقة|الحلقه|حلقة|حلقه)(?:\s*رقم)?|(?:\b|[\s\-_])ح)\s*[:\-_]?\s*\d{1,3}/gi;
const ARABIC_SEASON_PATTERN = /[\-_|:]?\s*الموسم\s*\d{1,2}/gi;

export function cleanTitle(rawTitle: string): CleanedTitle {
  if (!rawTitle) {
    return { original: '', cleanTitle: '' };
  }

  let title = normalizeDigits(rawTitle).trim();

  // Extract Season & Episode (S01E02, S1 E2, 1x02, Season 1 Ep 2, or Arabic patterns)
  let season: number | undefined;
  let episode: number | undefined;

  const seMatch = title.match(/(?:S|Season\s*)(\d{1,2})\s*(?:E|Ep|Episode\s*|x|\-)\s*(\d{1,3})/i) ||
                  title.match(/(\d{1,2})x(\d{1,3})/i);
  const sMatch = title.match(/الموسم\s*(\d{1,2})/i);
  const epMatch = title.match(/(?:(?:الحلقة|الحلقه|حلقة|حلقه)(?:\s*رقم)?|(?:\b|[\s\-_])ح)\s*[:\-_]?\s*(\d{1,3})/i);

  if (seMatch) {
    season = parseInt(seMatch[1], 10);
    episode = parseInt(seMatch[2], 10);
  } else if (epMatch) {
    episode = parseInt(epMatch[1], 10);
    season = sMatch ? parseInt(sMatch[1], 10) : 1;
  } else if (sMatch) {
    season = parseInt(sMatch[1], 10);
  }

  // Extract Year (19xx or 20xx)
  let year: number | undefined;
  const yearMatch = title.match(/\b(19\d\d|20\d\d)\b/);
  if (yearMatch) {
    year = parseInt(yearMatch[1], 10);
  }

  // Extract Quality
  let quality: string | undefined;
  if (/4K|UHD|2160p/i.test(title)) quality = '4K UHD';
  else if (/1080p|FHD/i.test(title)) quality = '1080p';
  else if (/720p|HD/i.test(title)) quality = '720p';
  else if (/SD|480p/i.test(title)) quality = 'SD';

  // Clean title text
  let cleaned = title;

  // Remove common prefixes like "US:", "UK |", "IN -", "FR -", "CA |", "[EN]", "[US]", "AR -", "AR:"
  cleaned = cleaned.replace(/^[\|\(\[]?\s*(?:AR|ARA|Arabic|EN|ENG|English|US|USA|UK|GB|FR|TR|PL|GR|SC|SE|NO|DK|FI|NL|RO|AL|KU|KUR|KURD|VIP|OSN|SHAHID|NETFLIX|TOD|BEIN|4K|FHD|HD)\s*[\|\)\]]?\s*[:\|\-]\s*/gi, "");

  // Strip single and compound provider prefixes, e.g. "AR-KID -", "AR-ANM-S -", "AR-SUBS -", "KID -", "AR |"
  while (/^(?:[\|\(\[]?\s*[A-Z0-9\+]{1,6}[-\/])?[A-Z0-9\+]{1,6}\s*[\|\)\]]?\s*[:\|\-]\s*/.test(cleaned)) {
    cleaned = cleaned.replace(/^(?:[\|\(\[]?\s*[A-Z0-9\+]{1,6}[-\/])?[A-Z0-9\+]{1,6}\s*[\|\)\]]?\s*[:\|\-]\s*/, '');
  }

  // Remove leading ranking/index numbers, e.g. "203. ", "99. "
  cleaned = cleaned.replace(/^\d{1,3}\.\s*/, '');

  // Remove Arabic media type prefixes
  cleaned = cleaned.replace(ARABIC_MEDIA_PREFIX_PATTERN, '');

  // Remove Arabic descriptor tags
  cleaned = cleaned.replace(ARABIC_TAGS_PATTERN, ' ');

  // Remove release metadata while preserving real title/subtitle words.
  cleaned = cleaned.replace(RELEASE_BRACKETS_PATTERN, '');
  cleaned = cleaned.replace(RELEASE_TAG_PATTERN, '');

  // Strip trailing provider suffix tags attached via dot/underscore/dash (e.g. .msub, _fr, _tr, _sub, _eng, -it)
  cleaned = cleaned.replace(/(?:[\._\-](?:msub|multisub|esub|sub|eng|en|fr|tr|de|es|esp|it|nl|pt|ar|ru|pl|ro|gr|se|no|dk|fi|alb|ind|qb|vostfr|vost|multi|dl))+$/gi, '');

  // Standalone language/provider tags are metadata, not title identity.
  cleaned = cleaned.replace(BRACKETED_LANG_TAGS_PATTERN, '');
  cleaned = cleaned.replace(LANG_TAGS_PATTERN, '');

  // Remove S01E02 patterns and Arabic episode patterns
  cleaned = cleaned.replace(SE_EP_PATTERN, '');
  cleaned = cleaned.replace(X_EP_PATTERN, '');
  cleaned = cleaned.replace(ARABIC_EP_PATTERN, ' ');
  cleaned = cleaned.replace(ARABIC_SEASON_PATTERN, ' ');

  // Remove Year
  if (year) {
    cleaned = cleaned.replace(new RegExp(`\\b${year}\\b`, 'g'), '');
  }

  // Remove brackets and parentheses leftovers
  cleaned = cleaned.replace(/\[\s*\]|\(\s*\)/g, '');

  // Replace dots, underscores, dashes with space
  cleaned = cleaned.replace(/[\._\-]+/g, ' ');

  // Clean extra white spaces
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  return {
    original: rawTitle,
    cleanTitle: cleaned || rawTitle,
    year,
    season,
    episode,
    quality
  };
}


/**
 * Fast normalization for string matching and search.
 * Normalizes Arabic letters (أ/إ/آ -> ا, ة -> ه, ى -> ي, removes tashkeel),
 * strips diacritics/accents, removes punctuation, and strips leading stop words.
 */
export function normalizeForMatch(input: string, alreadyCleaned: boolean = false): string {
  if (!input) return "";
  let s = (alreadyCleaned ? input : cleanTitle(input).cleanTitle).toLowerCase();

  // Arabic normalization
  s = s.replace(/[\u064b-\u065f\u0670]/g, "");
  s = s.replace(/[إأآا]/g, "ا");
  s = s.replace(/ة/g, "ه");
  s = s.replace(/ى/g, "ي");

  s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/&/g, " and ");
  s = s.replace(/['’`]/g, "");
  s = s.replace(/[^\p{L}\p{N}]+/gu, " ");
  s = s.replace(/^(the|a|an|le|la|les|el|los|las|il|lo|un|una|der|die|das)\s+/i, "");

  return s.replace(/\s+/g, " ").trim();
}
