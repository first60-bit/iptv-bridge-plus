import { UserConfig, IPTVItem, IPTVCategory } from '../types';
import { XtreamClient } from './xtream';
import { parseM3UPlaylist } from './m3u';
import { cached, staleWhileRevalidate, TTL } from '../utils/cache';
import crypto from 'crypto';
import { titleIdentity, normalizeForMatch } from './cleaner';
import { matchesCandidate, hasArabicWholeWord, getPriorityScore } from '../tmdb/matcher';

export type MediaKind = 'channel' | 'movie' | 'series';
type TitleIndex = Map<string, IPTVItem[]>;

export function configFingerprint(config: UserConfig): string {
  const raw = config.type === 'xtream'
    ? `xt|${config.host}|${config.username}|${config.password}`
    : `m3u|${config.m3uUrl}`;
  return crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16);
}

/**
 * Fetch every IPTV item for a given media kind, cached per-provider.
 * Xtream fetches only the relevant type; M3U parses once and is reused across
 * all kinds via a single cached parse.
 */
export async function getItems(
  config: UserConfig,
  kind: MediaKind,
  filterCategories: boolean = true
): Promise<IPTVItem[]> {
  const fp = configFingerprint(config);

  if (config.type === 'xtream' && config.host && config.username && config.password) {
    const xtType = kind === 'channel' ? 'live' : kind;
    const items = await staleWhileRevalidate(`xt:streams:${fp}:${xtType}`, TTL.STREAMS, async () => {
      const client = new XtreamClient(config.host!, config.username!, config.password!);
      return client.getStreams(xtType);
    });
    if (!filterCategories || !config.includedCategories?.length) return items;

    const selected = new Set<string>();
    for (const cat of config.includedCategories) {
      const s = String(cat).trim();
      selected.add(s);
      selected.add(s.toLowerCase());
      const raw = s.replace(/^(live|vod|series)_/i, '');
      selected.add(raw);
    }

    // Also include category names matching the selected IDs
    try {
      const allCats = await staleWhileRevalidate(`xt:cats:${fp}`, TTL.CATEGORIES, async () => {
        const client = new XtreamClient(config.host!, config.username!, config.password!);
        return client.getCategories();
      });
      for (const cat of allCats) {
        const raw = cat.id.replace(/^(live|vod|series)_/i, '');
        if (selected.has(cat.id) || selected.has(raw)) {
          selected.add(cat.name);
          selected.add(cat.name.trim().toLowerCase());
        }
      }
    } catch {}

    return items.filter((item) => {
      const cId = item.categoryId ? String(item.categoryId).trim() : '';
      const cName = item.category ? item.category.trim() : '';
      return (
        (cId && (
          selected.has(cId) ||
          selected.has(`vod_${cId}`) ||
          selected.has(`series_${cId}`) ||
          selected.has(`live_${cId}`)
        )) ||
        (cName && (selected.has(cName) || selected.has(cName.toLowerCase())))
      );
    });
  }

  if (config.type === 'm3u' && config.m3uUrl) {
    const parsed = await staleWhileRevalidate(`m3u:parsed:${fp}`, TTL.PLAYLIST, () =>
      // Parse the complete source once. Category filtering belongs after the
      // parse, otherwise a cache entry created for one selection can poison a
      // later request with a different category selection.
      parseM3UPlaylist(config.m3uUrl!)
    );
    const selected = (filterCategories && config.includedCategories?.length)
      ? new Set(config.includedCategories.map(String))
      : null;
    return parsed.items.filter((item) =>
      item.type === kind &&
      (!selected || selected.has(item.category) || selected.has(item.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')))
    );
  }

  return [];
}

export async function getCategories(config: UserConfig): Promise<IPTVCategory[]> {
  const fp = configFingerprint(config);

  if (config.type === 'xtream' && config.host && config.username && config.password) {
    const all = await staleWhileRevalidate(`xt:cats:${fp}`, TTL.CATEGORIES, async () => {
      const client = new XtreamClient(config.host!, config.username!, config.password!);
      return client.getCategories();
    });
    if (!config.includedCategories?.length) return all;
    const selected = new Set<string>();
    for (const cat of config.includedCategories) {
      const s = String(cat).trim();
      selected.add(s);
      selected.add(s.toLowerCase());
      const raw = s.replace(/^(live|vod|series)_/i, '');
      selected.add(raw);
    }
    return all.filter((cat) => {
      const raw = cat.id.replace(/^(live|vod|series)_/i, '');
      return selected.has(cat.id) || selected.has(raw) || selected.has(cat.name) || selected.has(cat.name.trim().toLowerCase());
    });
  }

  if (config.type === 'm3u' && config.m3uUrl) {
    const parsed = await staleWhileRevalidate(`m3u:parsed:${fp}`, TTL.PLAYLIST, () =>
      parseM3UPlaylist(config.m3uUrl!)
    );
    if (!config.includedCategories?.length) return parsed.categories;
    const selected = new Set(config.includedCategories.map(String));
    return parsed.categories.filter((category) => selected.has(category.id) || selected.has(category.name));
  }

  return [];
}

export async function getTitleMatches(
  config: UserConfig,
  kind: Exclude<MediaKind, 'channel'>,
  titles: string[]
): Promise<IPTVItem[]> {
  const fp = configFingerprint(config);
  const items = await getItems(config, kind);
  const index = await cached<TitleIndex>(`title-index:${fp}:${kind}`, TTL.STREAMS, async () => {
    const map: TitleIndex = new Map();
    for (const item of items) {
      const key = titleIdentity(item.title);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  });

  const matches: IPTVItem[] = [];
  const seen = new Set<string>();
  for (const title of titles) {
    const key = titleIdentity(title);
    for (const item of index.get(key) || []) {
      const identity = String(item.streamId ?? item.url ?? item.id);
      if (seen.has(identity)) continue;
      seen.add(identity);
      matches.push(item);
    }
  }
  return matches;
}

const wordIndexCache = new WeakMap<IPTVItem[], Map<string, IPTVItem[]>>();

function normalizeIndexToken(word: string): string {
  if (word.startsWith('ال') && word.length > 3) {
    return word.slice(2);
  }
  return word;
}

function getWordIndex(items: IPTVItem[]): Map<string, IPTVItem[]> {
  const existing = wordIndexCache.get(items);
  if (existing) return existing;

  const index = new Map<string, IPTVItem[]>();
  for (const item of items) {
    const s = item.normalizedTitle || normalizeForMatch(item.title);
    if (!s) continue;
    const seenTokens = new Set<string>();
    for (const rawWord of s.split(' ')) {
      if (!rawWord) continue;
      const tok = normalizeIndexToken(rawWord);
      if (seenTokens.has(tok)) continue;
      seenTokens.add(tok);
      let bucket = index.get(tok);
      if (!bucket) {
        bucket = [];
        index.set(tok, bucket);
      }
      bucket.push(item);
    }
  }
  wordIndexCache.set(items, index);
  return index;
}

/**
 * Fast lossless candidate lookup backed by a per-array inverted word index.
 * Produces the exact same candidate set as scanning every item with matchesCandidate(),
 * while avoiding O(N) full scans on 50k+ catalogs for every Stremio request.
 */
export function findCandidateItems(items: IPTVItem[], targetNorms: string[]): IPTVItem[] {
  if (!items.length || !targetNorms.length) return [];
  const index = getWordIndex(items);
  const shortlist = new Set<IPTVItem>();

  for (const t of targetNorms) {
    const words = t.split(' ').filter(Boolean);
    if (!words.length) continue;
    const longWords = words.filter((w) => w.length >= 3);
    const lookupWords = longWords.length ? longWords : words;
    for (const w of lookupWords) {
      const bucket = index.get(normalizeIndexToken(w));
      if (!bucket) continue;
      for (const item of bucket) {
        shortlist.add(item);
      }
    }
  }

  const out: IPTVItem[] = [];
  for (const item of shortlist) {
    const s = item.normalizedTitle || normalizeForMatch(item.title);
    if (targetNorms.some((t) => matchesCandidate(s, t))) {
      out.push(item);
    }
  }
  return out;
}

const tmdbIndexCache = new WeakMap<IPTVItem[], Map<string, IPTVItem[]>>();

function getTmdbIndex(items: IPTVItem[]): Map<string, IPTVItem[]> {
  const existing = tmdbIndexCache.get(items);
  if (existing) return existing;

  const index = new Map<string, IPTVItem[]>();
  for (const item of items) {
    if (item.tmdbId === undefined || item.tmdbId === null) continue;
    const key = String(item.tmdbId).trim();
    if (!key || key === '0') continue;
    let bucket = index.get(key);
    if (!bucket) {
      bucket = [];
      index.set(key, bucket);
    }
    bucket.push(item);
  }
  tmdbIndexCache.set(items, index);
  return index;
}

/** O(1) exact lookup by provider-supplied TMDB ID. */
export function findItemsByTmdbId(items: IPTVItem[], tmdbId?: string | number): IPTVItem[] {
  if (!items.length || tmdbId === undefined || tmdbId === null) return [];
  const key = String(tmdbId).replace(/^tmdb:/, '').trim();
  if (!key || key === '0') return [];
  return getTmdbIndex(items).get(key) || [];
}

/**
 * Bounded fast fuzzy fallback when exact word matching returns 0 items.
 * Scans unique index vocabulary (~20-35k tokens) instead of running stringSimilarity
 * across 100k+ full items, capping output to maxCandidates for sub-10ms misses.
 */
export function findFuzzyCandidates(
  items: IPTVItem[],
  targetNorms: string[],
  maxCandidates: number = 400
): IPTVItem[] {
  if (!items.length || !targetNorms.length) return [];
  const index = getWordIndex(items);

  const prefixes = new Set<string>();
  for (const t of targetNorms) {
    for (const w of t.split(' ')) {
      const tok = normalizeIndexToken(w);
      if (tok.length >= 4) {
        prefixes.add(tok.slice(0, 4));
      }
    }
  }
  if (!prefixes.size) return [];

  const shortlist = new Set<IPTVItem>();
  for (const [tok, bucket] of index) {
    if (tok.length < 4) continue;
    if (!prefixes.has(tok.slice(0, 4))) continue;
    for (const item of bucket) {
      shortlist.add(item);
      if (shortlist.size >= maxCandidates) break;
    }
    if (shortlist.size >= maxCandidates) break;
  }
  return Array.from(shortlist);
}

/**
 * Fast manual catalog search backed by the inverted word index + precomputed sort keys.
 */
export function searchCatalogItems(items: IPTVItem[], searchQuery: string): IPTVItem[] {
  const q = normalizeForMatch(searchQuery);
  if (!q) return items;
  const tokens = q.split(' ').filter(Boolean);
  if (!tokens.length) return items;

  const index = getWordIndex(items);
  // Pick the most selective token (preferring length >= 3) to build a compact shortlist
  const longTokens = tokens.filter((t) => t.length >= 3);
  const anchorTokens = longTokens.length ? longTokens : tokens;

  const shortlist = new Set<IPTVItem>();
  // Match exact index tokens AND prefix index tokens for partial typing (e.g. "break" -> "breaking")
  for (const rawTok of anchorTokens) {
    const tok = normalizeIndexToken(rawTok);
    const exactBucket = index.get(tok);
    if (exactBucket) {
      for (const it of exactBucket) shortlist.add(it);
    }
    if (tok.length >= 2) {
      for (const [key, bucket] of index) {
        if (key !== tok && key.startsWith(tok)) {
          for (const it of bucket) shortlist.add(it);
        }
      }
    }
  }

  // Filter shortlist using exact legacy semantics
  const matched: Array<{ item: IPTVItem; exactRank: number; priority: number }> = [];
  for (const item of shortlist) {
    const t1 = item.normalizedTitle || normalizeForMatch(item.title);
    if (!tokens.every((token) => hasArabicWholeWord(t1, token) || t1.startsWith(token) || t1.includes(' ' + token))) {
      continue;
    }
    const exactRank = t1 === q ? 2 : (t1.startsWith(q) ? 1 : 0);
    const priority = getPriorityScore(item.title, item.category);
    matched.push({ item, exactRank, priority });
  }

  matched.sort((a, b) => {
    if (a.exactRank !== b.exactRank) return b.exactRank - a.exactRank;
    return b.priority - a.priority;
  });

  return matched.map((m) => m.item);
}
