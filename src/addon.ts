import crypto from 'crypto';
import { Request, Response } from 'express';
import { decodeConfig, validateConfig } from './utils/config';
import { isSafeProtocolId } from './utils/security';
import { UserConfig, StremioManifest, StremioStream, StremioMeta, StremioCatalog, IPTVCategory } from './types';
import { getItems, getTitleMatches, getCategories, configFingerprint, findCandidateItems, findItemsByTmdbId, findFuzzyCandidates, searchCatalogItems, MediaKind } from './iptv/provider';
import { XtreamClient } from './iptv/xtream';
import { TMDBClient } from './tmdb/tmdb';
import { rankMatches, itemsToStreams, getPriorityScore, detectLanguageTier, formatStreamDisplay, normalizeForMatch, matchesCandidate, hasArabicWholeWord } from './tmdb/matcher';
import { cleanTitle } from './iptv/cleaner';
import { encodeItemId, decodeItemId, isItemId, ItemRef } from './utils/itemId';
import { cached, TTL } from './utils/cache';

function stremioTypeToKind(type: string): MediaKind {
  if (type === 'tv') return 'channel';
  if (type === 'movie') return 'movie';
  return 'series';
}

function getPublicLogo(req: Request): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || '';
  return `${proto}://${host}/logo.png`;
}

export async function getManifest(config: UserConfig, baseUrl?: string): Promise<StremioManifest> {
  const customName = config.addonName?.trim();
  const catSuffix = customName ? " (" + customName + ")" : "";
  let addonId = "org.iptv.bridge";
  if (customName) {
    const slug = customName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
    const hash = crypto.createHash("md5").update(customName).digest("hex").slice(0, 6);
    addonId = "org.iptv.bridge." + (slug ? slug + "-" : "") + hash;
  }
  const addonDisplayName = customName ? "IPTV Bridge (" + customName + ")" : "IPTV Bridge";

  const catalogs: StremioCatalog[] = [];
  let categories: IPTVCategory[] = [];
  try {
    categories = await getCategories(config);
  } catch (err) {
    console.error('[Manifest] Failed to get categories:', err);
  }

  const liveCats = categories.filter((c: IPTVCategory) => c.type === 'live' || (c.type as any) === 'channel');
  const movieCats = categories.filter((c: IPTVCategory) => c.type === 'movie');
  const seriesCats = categories.filter((c: IPTVCategory) => c.type === 'series');

  const arCats = Boolean(config.arabicCatalogs);
  if (config.includeLive !== false) {
    catalogs.push({
      type: 'tv',
      id: 'iptv_live',
      name: arCats ? `📺 البث المباشر${catSuffix}` : `IPTV Live Channels${catSuffix}`,
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: liveCats.map((c: IPTVCategory) => c.name) },
        { name: 'skip', isRequired: false }
      ]
    });
  }

  if (config.includeMovies !== false) {
    catalogs.push({
      type: 'movie',
      id: 'iptv_movies',
      name: arCats ? `🎬 الأفلام${catSuffix}` : `IPTV Movies${catSuffix}`,
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: movieCats.map((c: IPTVCategory) => c.name) },
        { name: 'skip', isRequired: false }
      ]
    });
  }

  if (config.includeSeries !== false) {
    catalogs.push({
      type: 'series',
      id: 'iptv_series',
      name: arCats ? `🎞️ المسلسلات${catSuffix}` : `IPTV Series${catSuffix}`,
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: seriesCats.map((c: IPTVCategory) => c.name) },
        { name: 'skip', isRequired: false }
      ]
    });
  }

  // If Split Catalogs enabled: expose real provider categories directly as separate Stremio catalogs!
  // Cap at 20 per media type to protect Nuvio and Stremio clients from crashes/hangs due to excessive catalog rows
  const MAX_SPLIT_CATALOGS_PER_TYPE = 20;
  if (config.splitCatalogs) {
    if (config.includeMovies !== false) {
      for (const cat of movieCats.slice(0, MAX_SPLIT_CATALOGS_PER_TYPE)) {
        catalogs.push({
          type: 'movie',
          id: `cat_movie_${cat.id}`,
          name: `🎬 ${cat.name}${catSuffix}`,
          extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }]
        });
      }
    }
    if (config.includeSeries !== false) {
      for (const cat of seriesCats.slice(0, MAX_SPLIT_CATALOGS_PER_TYPE)) {
        catalogs.push({
          type: 'series',
          id: `cat_series_${cat.id}`,
          name: `📺 ${cat.name}${catSuffix}`,
          extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }]
        });
      }
    }
    if (config.includeLive !== false) {
      for (const cat of liveCats.slice(0, MAX_SPLIT_CATALOGS_PER_TYPE)) {
        catalogs.push({
          type: 'tv',
          id: `cat_live_${cat.id}`,
          name: `⚡ ${cat.name}`,
          extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }]
        });
      }
    }
  }

  // Use the bundled raster logo from public/logo.png. Stremio/Nuvio clients
  // reliably render this PNG, unlike the previous external placeholder.
  const logo = `${baseUrl || ''}/logo.png`;

  return {
    id: addonId,
    version: '1.6.1',
    name: addonDisplayName,
    description: 'Serverless Xtream & M3U IPTV Addon with TMDB Resolution, Global Search & Clean Categorization',
    logo,
    resources: [
      { name: 'catalog', types: ['tv', 'movie', 'series'] },
      // meta only for our own items; TMDB/Cinemeta handle tt/tmdb metadata
      { name: 'meta', types: ['tv', 'movie', 'series'], idPrefixes: ['iptv:'] },
      // streams for both our items AND global IMDB/TMDB/Anime/TVDB ids
      { name: 'stream', types: ['movie', 'series', 'tv', 'anime'], idPrefixes: ['iptv:', 'tt', 'imdb:', 'tmdb:', 'kitsu:', 'mal:', 'anilist:', 'anidb:', 'tvdb:'] }
    ],
    types: ['tv', 'movie', 'series', 'anime'],
    catalogs,
    idPrefixes: ['iptv:', 'tt', 'imdb:', 'tmdb:', 'kitsu:', 'mal:', 'anilist:', 'anidb:', 'tvdb:'],
    behaviorHints: {
      configurable: true,
      configurationRequired: false
    },
    stremioAddonsConfig: {
      issuer: 'https://stremio-addons.net',
      signature: 'eyJhbGciOiJkaXIiLCJlbmMiOiJBMTI4Q0JDLUhTMjU2In0..sDeakIt0DgWeZfmybeXOtg.4CyianytJ8NJmM7wv_juUymvNauoIMuz72EhdOouvhkXKEJNJ_UYV6f9WO7LHkN6USr1lGBcpvcs06asWY_26pmgQRT7AAeckgy2bTxJHqSfvq3sRkGiVcD0tYdejeTf.HkVET5t7lZd4yv_2mUiTow'
    }
  };
}

/* ----------------------------- CATALOG ----------------------------- */

export async function handleCatalog(req: Request, res: Response) {
  try {
    const config = decodeConfig(req.params.config || '');
    if (validateConfig(config)) { res.json({ metas: [] }); return; }
    res.setHeader('Cache-Control', 'private, max-age=120, stale-while-revalidate=300');
    const fallbackPoster = getPublicLogo(req);
    const { type, id: catalogId, extra } = req.params;

    let searchQuery = '';
    let genre = '';
    let skip = 0;
    if (extra) {
      const s = extra.match(/search=([^&/]+)/);
      if (s) searchQuery = decodeURIComponent(s[1]);
      const g = extra.match(/genre=([^&/]+)/);
      if (g) genre = decodeURIComponent(g[1]);
      const sk = extra.match(/skip=(\d+)/);
      if (sk) skip = parseInt(sk[1], 10);
    }

    const kind = stremioTypeToKind(type);
    let items = await getItems(config, kind, !searchQuery);

    // Filter by category-specific catalog if requested (e.g. cat_movie_123)
    if (catalogId && catalogId.startsWith('cat_')) {
      const rawCatId = catalogId.replace(/^cat_(movie|series|live)_/, '');
      items = items.filter((i) => {
        const cId = String((i as any).categoryId || '');
        return cId === rawCatId || i.category === rawCatId;
      });
    }

    // Filter by genre/category if selected in Stremio Discover
    if (genre && genre !== 'All') {
      const gNorm = genre.trim().toLowerCase();
      items = items.filter((i) => i.category.trim().toLowerCase() === gNorm);
    }

    if (searchQuery) {
      items = searchCatalogItems(items, searchQuery);
    }

    const page = items.slice(skip, skip + 60);

    // Catalogs must be fast. Do not block this response on dozens of TMDB
    // searches; Xtream/M3U artwork is enough for previews and full TMDB
    // metadata is resolved lazily when the user opens an item.
    const metas: StremioMeta[] = page.map((item) => ({
      id: encodeItemId(item),
      type,
      name: cleanTitle(item.title).cleanTitle || item.title,
      poster: item.logo || fallbackPoster,
      posterShape: kind === 'channel' ? 'square' : 'poster',
      description: config.arabicCatalogs ? `المجلد: ${item.category}` : `Category: ${item.category}`,
      year: item.year
    }));

    res.json({ metas });
  } catch (err) {
    console.error('Catalog Error:', err);
    res.json({ metas: [] });
  }
}

/* ------------------------------- META ------------------------------ */

export async function handleMeta(req: Request, res: Response) {
  try {
    const { id, type } = req.params;
    if (!isSafeProtocolId(id)) { res.status(400).json({ meta: null }); return; }
    const config = decodeConfig(req.params.config || '');
    if (validateConfig(config)) { res.json({ meta: null }); return; }
    res.setHeader('Cache-Control', 'private, max-age=1800, stale-while-revalidate=3600');
    const fallbackPoster = getPublicLogo(req);
    const tmdb = new TMDBClient(config.tmdbApiKey, config.metaLanguage || 'en');

    if (isItemId(id)) {
      const { ref } = decodeItemId(id);
      if (!ref) {
        res.json({ meta: null });
        return;
      }

      const clean = cleanTitle(ref.t).cleanTitle || ref.t;

      // Try TMDB enrichment for movies/series. TMDB supplies artwork and
      // canonical metadata; the provider remains the source of playable videos.
      if (ref.k !== 'channel') {
        const tmdbType = ref.k === 'movie' ? 'movie' : 'series';
        const found = await tmdb.bestSearchMatch(clean, tmdbType, ref.y);
        if (found) {
          const full = await tmdb.getByTmdbId(found.id, tmdbType);
          const base = tmdb.formatToStremioMeta(full || found, tmdbType, id);

          // For series, expose provider episodes rather than every TMDB
          // episode. This prevents Stremio from showing episodes which the IPTV
          // account does not actually carry.
          if (ref.k === 'series' && config.type === 'xtream' && ref.sid !== undefined) {
            const client = new XtreamClient(config.host!, config.username!, config.password!);
            const providerEpisodes = await cached(
              `xt:all-episodes:${configFingerprint(config)}:${ref.sid}`,
              TTL.STREAMS,
              () => client.listAllEpisodes(ref.sid!)
            );

            // Fetch TMDB season data for richer episode metadata (thumbnails, overviews, ratings)
            const seasons = Array.from(new Set(providerEpisodes.map((ep) => ep.season))).slice(0, 20);
            const tmdbEpMap = new Map<string, any>();
            await Promise.all(
              seasons.map(async (sNum) => {
                try {
                  const eps = await tmdb.getSeasonEpisodes(found.id, sNum);
                  for (const ep of eps) {
                    tmdbEpMap.set(`${sNum}:${ep.episode_number}`, ep);
                  }
                } catch {}
              })
            );

            base.videos = providerEpisodes.map((ep) => {
              const tmdbEp = tmdbEpMap.get(`${ep.season}:${ep.episode}`);
              const epThumb = tmdbEp?.still_path
                ? `https://image.tmdb.org/t/p/w300${tmdbEp.still_path}`
                : ep.cover;
              return {
                id: `${id}:${ep.season}:${ep.episode}`,
                title: tmdbEp?.name ? `${ep.episode}. ${tmdbEp.name}` : ep.title,
                name: tmdbEp?.name || ep.title,
                season: ep.season,
                episode: ep.episode,
                released: tmdbEp?.air_date ? `${tmdbEp.air_date}T00:00:00.000Z` : ep.released,
                thumbnail: epThumb,
                overview: tmdbEp?.overview || ep.overview,
                rating: tmdbEp?.vote_average ? String(Math.round(tmdbEp.vote_average * 10) / 10) : ep.rating
              };
            });
          } else if (ref.k === 'series' && full) {
            const seasons: number[] = (full.seasons || [])
              .map((s: any) => s.season_number)
              .filter((n: number) => n && n > 0);
            const videos: any[] = [];
            for (const sNum of seasons.slice(0, 30)) {
              const eps = await tmdb.getSeasonEpisodes(full.id, sNum);
              for (const ep of eps) {
                videos.push({
                  id: `${id}:${sNum}:${ep.episode_number}`,
                  title: ep.name ? `${ep.episode_number}. ${ep.name}` : `Episode ${ep.episode_number}`,
                  name: ep.name,
                  season: sNum,
                  episode: ep.episode_number,
                  released: ep.air_date ? `${ep.air_date}T00:00:00.000Z` : undefined,
                  thumbnail: ep.still_path ? `https://image.tmdb.org/t/p/w300${ep.still_path}` : undefined,
                  overview: ep.overview,
                  rating: ep.vote_average ? String(Math.round(ep.vote_average * 10) / 10) : undefined
                });
              }
            }
            base.videos = videos;
          }

          // If user configured an MDBList API key and we have an IMDb ID, enrich description with ratings
          if (config.mdblistApiKey && base.imdb_id) {
            const mdb = await tmdb.getMDBListRatings(base.imdb_id, config.mdblistApiKey);
            if (mdb) {
              if (mdb.rating) base.imdbRating = mdb.rating;
              if (mdb.summary) {
                base.description = base.description
                  ? `${mdb.summary}\n\n${base.description}`
                  : mdb.summary;
              }
            }
          }

          res.json({ meta: base });
          return;
        }
      }

      // Fallback: plain meta from the IPTV item itself
      res.json({
        meta: {
          id,
          type,
          name: clean,
          poster: ref.lg || fallbackPoster,
          posterShape: ref.k === 'channel' ? 'square' : 'poster',
          background: ref.lg,
          description: config.arabicCatalogs ? (ref.k === 'channel' ? 'قناة بث مباشر' : 'عنوان من الاشتراك') : (ref.k === 'channel' ? 'Live IPTV channel' : 'IPTV title'),
          year: ref.y
        }
      });
      return;
    }

    res.json({ meta: null });
  } catch (err) {
    console.error('Meta Error:', err);
    res.json({ meta: null });
  }
}

/* ------------------------------ STREAM ----------------------------- */

export async function handleStream(req: Request, res: Response) {
  try {
    const { id, type } = req.params;
    if (!isSafeProtocolId(id)) { res.status(400).json({ streams: [] }); return; }
    const config = decodeConfig(req.params.config || '');
    if (validateConfig(config)) { res.json({ streams: [] }); return; }
    res.setHeader('Cache-Control', 'private, max-age=30');

    /* Case A: one of OUR catalog items was opened */
    if (isItemId(id)) {
      const streams = await resolveOwnItemStreams(config, id);
      res.json({ streams });
      return;
    }

    /* Case B: a popular Cinemeta/TMDB title (tt… or tmdb:…) — resolve to IPTV */
    const streams = await resolveGlobalStreams(config, id, type);
    res.json({ streams });
  } catch (err) {
    console.error('Stream Error:', err);
    res.json({ streams: [] });
  }
}

async function resolveOwnItemStreams(config: UserConfig, id: string): Promise<StremioStream[]> {
  const { ref, season, episode } = decodeItemId(id);
  if (!ref) return [];

  // Movies / channels have a direct URL
  if (ref.k !== 'series') {
    if (ref.u) {
      const display = formatStreamDisplay(ref.t, ref.cat || '', '', undefined, undefined, config.addonName, config.arabicCatalogs);
      const behaviorHints = ref.k === 'channel'
        ? { notWebReady: true, bingeGroup: 'iptv-live' }
        : { bingeGroup: 'iptv-movie' };
      return [
        {
          name: display.name,
          title: display.title,
          url: ref.u,
          behaviorHints
        }
      ];
    }
    return [];
  }

  // Series: resolve episode via Xtream get_series_info
  if (config.type === 'xtream' && ref.sid !== undefined && season !== undefined && episode !== undefined) {
    const client = new XtreamClient(config.host!, config.username!, config.password!);
    const eps = await cached(
      `xt:ep:${configFingerprint(config)}:${ref.sid}:${season}:${episode}`,
      TTL.STREAMS,
      () => client.getEpisodeStreams(ref.sid!, season, episode)
    );
    return eps.map((e) => {
      const display = formatStreamDisplay(ref.t, ref.cat || '', e.quality, season, episode, config.addonName, config.arabicCatalogs, e.title);
      const bingeId = `iptv|${ref.sid || 'series'}|${e.quality || 'HD'}`;
      return {
        name: display.name,
        title: display.title,
        url: e.url,
        quality: e.quality,
        behaviorHints: {
          bingeGroup: bingeId
        }
      };
    });
  }

  return [];
}

async function resolveGlobalStreams(
  config: UserConfig,
  id: string,
  type: string
): Promise<StremioStream[]> {
  // id forms: tt123 | imdb:tt123:1:2 | tmdb:123:1:2 | kitsu:12:1 | mal:21:1 | anilist:21:1 | anidb:69:1 | tvdb:81797:1:1
  const normId = id.startsWith('imdb:') ? id.slice(5) : id;
  let season: number | undefined;
  let episode: number | undefined;
  let baseId = normId;
  let extPrefix = '';
  let extVal = '';

  const prefixed = normId.match(/^(tmdb|kitsu|mal|anilist|anidb|tvdb):(.*)$/i);
  if (prefixed) {
    extPrefix = prefixed[1].toLowerCase();
    const parts = normId.split(':');
    extVal = parts[1] || '';
    baseId = `${extPrefix}:${extVal}`;
    if (parts.length >= 4) {
      season = parseInt(parts[2], 10);
      episode = parseInt(parts[3], 10);
    } else if (parts.length === 3 && ['kitsu', 'mal', 'anilist', 'anidb'].includes(extPrefix)) {
      season = 1;
      episode = parseInt(parts[2], 10);
    }
  } else {
    const parts = normId.split(':'); // ['tt123', s?, e?]
    baseId = parts[0];
    if (parts.length >= 3) {
      season = parseInt(parts[1], 10);
      episode = parseInt(parts[2], 10);
    }
  }

  let isSeries = type === 'series' || type === 'anime' || season !== undefined;
  const tmdb = new TMDBClient(config.tmdbApiKey);
  const kind: MediaKind = isSeries ? 'series' : 'movie';

  // Provider retrieval and TMDB resolution are independent. Start the IPTV
  // request immediately so first-load latency is the slower of the two calls,
  // rather than their combined duration.
  const availablePromise = getItems(config, kind, false);

  // Resolve canonical title(s) + year + TMDB ID from the id
  let titles: string[] = [];
  let year: number | undefined;
  let resolvedTmdbId: string | undefined;

  if (['kitsu', 'mal', 'anilist', 'anidb'].includes(extPrefix) && extVal) {
    const armSource = extPrefix === 'mal' ? 'myanimelist' : (extPrefix as 'kitsu' | 'anilist' | 'anidb');
    const mapped = await tmdb.resolveAnimeExternalId(armSource, extVal);
    if (mapped?.mediaType === 'movie' && episode === undefined) {
      isSeries = false;
    }
    if (mapped?.tmdbId) {
      resolvedTmdbId = mapped.tmdbId;
      const tmdbType = isSeries ? 'series' : 'movie';
      const full = await tmdb.getByTmdbIdForStream(resolvedTmdbId, tmdbType);
      if (full) {
        titles = tmdb.collectTitles(full, tmdbType);
        const rd = full.release_date || full.first_air_date;
        if (rd) year = parseInt(rd.substring(0, 4), 10);
      }
    } else if (mapped?.imdbId) {
      baseId = mapped.imdbId;
    }
  } else if (extPrefix === 'tvdb' && extVal) {
    const found = await tmdb.getByTvdbId(extVal);
    if (found) {
      const src = found.details;
      if (src?.id) resolvedTmdbId = String(src.id);
      const full = await tmdb.getByTmdbIdForStream(src.id, found.type);
      titles = tmdb.collectTitles(full || src, found.type);
      const rd = src.release_date || src.first_air_date;
      if (rd) year = parseInt(rd.substring(0, 4), 10);
    }
  }

  if (!titles.length && baseId.startsWith('tt')) {
    const found = await tmdb.getByImdbId(baseId);
    if (found) {
      const src = found.details;
      if (src?.id) resolvedTmdbId = String(src.id);
      const full = await tmdb.getByTmdbIdForStream(src.id, found.type);
      titles = tmdb.collectTitles(full || src, found.type);
      const rd = src.release_date || src.first_air_date;
      if (rd) year = parseInt(rd.substring(0, 4), 10);
    }
  } else if (!titles.length && baseId.startsWith('tmdb:')) {
    const tmdbType = isSeries ? 'series' : 'movie';
    resolvedTmdbId = baseId.replace('tmdb:', '').trim();
    const full = await tmdb.getByTmdbIdForStream(resolvedTmdbId, tmdbType);
    if (full) {
      titles = tmdb.collectTitles(full, tmdbType);
      const rd = full.release_date || full.first_air_date;
      if (rd) year = parseInt(rd.substring(0, 4), 10);
    }
  }

  // If TMDB is unavailable or the client sends a non-canonical id, use the
  // id itself as a last-resort query rather than returning a silent empty response.
  if (!titles.length) {
    const fallback = baseId.replace(/^tmdb:/, '').replace(/^tt/, '').trim();
    if (fallback.length >= 2 && !/^\d+$/.test(fallback)) titles = [fallback];
  }
  if (!titles.length && !resolvedTmdbId) return [];

  const available = await availablePromise;

  // 1. Direct O(1) match by provider-supplied tmdb_id (100% precision)
  const tmdbDirectItems = resolvedTmdbId ? findItemsByTmdbId(available, resolvedTmdbId) : [];

  // 2. Fast inverted-index title match (catches provider items without tmdb_id)
  const targetNorms = titles.map((t) => normalizeForMatch(t)).filter(Boolean);
  let candidatePool = targetNorms.length ? findCandidateItems(available, targetNorms) : [];

  // Bounded fast fuzzy fallback if exact word index returned 0 (never freezes on 100k+ misses)
  if (!candidatePool.length && !tmdbDirectItems.length && targetNorms.length) {
    candidatePool = findFuzzyCandidates(available, targetNorms, 400);
  }

  // Reject items whose provider-supplied tmdb_id explicitly belongs to a different title (e.g. spin-off/docu)
  if (resolvedTmdbId && candidatePool.length) {
    candidatePool = candidatePool.filter((item) => !item.tmdbId || String(item.tmdbId).trim() === resolvedTmdbId);
  }

  let titleMatches = (titles.length && candidatePool.length)
    ? rankMatches(titles[0], candidatePool, {
        targetYear: year,
        altTitles: titles.slice(1),
        targetSeason: config.type === 'm3u' ? season : undefined,
        targetEpisode: config.type === 'm3u' ? episode : undefined,
        isSeries,
        minScore: 0.55
      })
    : [];

  // If candidatePool produced 0 scored matches and no TMDB direct hit, try bounded fuzzy fallback
  if (!titleMatches.length && !tmdbDirectItems.length && targetNorms.length) {
    let fuzzyPool = findFuzzyCandidates(available, targetNorms, 400);
    if (resolvedTmdbId && fuzzyPool.length) {
      fuzzyPool = fuzzyPool.filter((item) => !item.tmdbId || String(item.tmdbId).trim() === resolvedTmdbId);
    }
    if (fuzzyPool.length) {
      titleMatches = rankMatches(titles[0], fuzzyPool, {
        targetYear: year,
        altTitles: titles.slice(1),
        targetSeason: config.type === 'm3u' ? season : undefined,
        targetEpisode: config.type === 'm3u' ? episode : undefined,
        isSeries,
        minScore: 0.52
      });
    }
  }

  // 3. Merge direct tmdb_id matches (score 1.0) + title matches without duplicates
  const mergedMap = new Map<string, { item: any; score: number; priority: number }>();
  for (const item of tmdbDirectItems) {
    const priority = getPriorityScore(item.title, item.category);
    if (priority < 0) continue;
    const key = String(item.streamId ?? item.url ?? item.id);
    mergedMap.set(key, { item, score: 1.0, priority });
  }
  for (const m of titleMatches) {
    const key = String(m.item.streamId ?? m.item.url ?? m.item.id);
    if (!mergedMap.has(key)) {
      mergedMap.set(key, { item: m.item, score: m.score, priority: getPriorityScore(m.item.title, m.item.category) });
    }
  }

  let matches: Array<{ item: any; score: number }> = Array.from(mergedMap.values())
    .sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return b.score - a.score;
    })
    .map(({ item, score }) => ({ item, score }))
    .slice(0, 35);

  // 4. Optional Arabic mode + user language filter (before episode API calls!)
  if (config.arabicMode && config.arabicMode !== 'all_ar_top') {
    matches = matches.filter((m) => {
      const info = detectLanguageTier(m.item.title, m.item.category);
      if (info.tier !== 'arabic') return false;
      if (config.arabicMode === 'dub_only') return Boolean(info.isDub || !info.isSub);
      if (config.arabicMode === 'sub_only') return Boolean(info.isSub);
      return true;
    });
  } else if (config.preferredLanguages && config.preferredLanguages.length > 0) {
    const allowedLangs = new Set(config.preferredLanguages);
    matches = matches.filter((m) => allowedLangs.has(detectLanguageTier(m.item.title, m.item.category).tier));
  }

  if (!matches.length) {
    if (isSeries && season !== undefined && episode !== undefined) {
      const movieItems = await getItems(config, 'movie', false);
      const movieCandidates = findCandidateItems(movieItems, targetNorms);
      if (movieCandidates.length) {
        const movieMatches = rankMatches(titles[0], movieCandidates, {
          targetYear: year,
          altTitles: titles.slice(1),
          targetSeason: season,
          targetEpisode: episode,
          isSeries: true,
          minScore: 0.55
        });
        if (movieMatches.length) {
          return itemsToStreams(movieMatches, config.addonName, config.arabicCatalogs);
        }
      }
    }
    return [];
  }

    // Movies (or M3U flat episodes): direct URLs already present
    if (!isSeries || config.type === 'm3u') {
      return itemsToStreams(matches, config.addonName, config.arabicCatalogs);
    }

  // Xtream series: query top matching series in parallel with a soft 4.5s budget
  if (config.type === 'xtream' && season !== undefined && episode !== undefined) {
    const client = new XtreamClient(config.host!, config.username!, config.password!);
    const topMatches = matches.slice(0, 18);
    const collected: Array<{ stream: StremioStream; priority: number }> = [];

    const tasks = topMatches.map(async (m) => {
      if (m.item.streamId === undefined) return;
      try {
        const eps = await cached(
          `xt:ep:${configFingerprint(config)}:${m.item.streamId}:${season}:${episode}`,
          TTL.STREAMS,
          () => client.getEpisodeStreams(m.item.streamId!, season!, episode!)
        );
        for (const e of eps) {
          const display = formatStreamDisplay(
            m.item.title,
            m.item.category,
            e.quality,
            season,
            episode,
            config.addonName,
            config.arabicCatalogs,
            e.title
          );
          const bingeId = `iptv|${m.item.streamId || m.item.title}|${e.quality || 'HD'}`;
          const priority = getPriorityScore(m.item.title, m.item.category, e.quality);
          collected.push({
            priority,
            stream: {
              name: display.name,
              title: display.title,
              url: e.url,
              quality: e.quality,
              behaviorHints: {
                bingeGroup: bingeId
              }
            }
          });
        }
      } catch (err: any) {
        console.warn(`[Stream] Failed to get episode for series ${m.item.streamId}:`, err?.message || err);
      }
    });

    const allDone = Promise.allSettled(tasks).then(() => 'done' as const);
    let timerId: NodeJS.Timeout | undefined;
    const deadline = new Promise<'timeout'>((resolve) => {
      timerId = setTimeout(() => resolve('timeout'), 4500);
    });
    const outcome = await Promise.race([allDone, deadline]);
    if (timerId) clearTimeout(timerId);
    if (outcome === 'timeout' && collected.length < 3) {
      await allDone;
    }

    const bestByUrl = new Map<string, { stream: StremioStream; priority: number }>();
    for (const entry of collected) {
      const existing = bestByUrl.get(entry.stream.url);
      if (!existing || entry.priority > existing.priority) {
        bestByUrl.set(entry.stream.url, entry);
      }
    }

    const sorted = Array.from(bestByUrl.values()).sort((a, b) => b.priority - a.priority);
    return sorted.slice(0, 30).map((x) => x.stream);
  }

    // Some clients request the series meta id itself before selecting a video.
    // Return no generic series stream rather than leaking unrelated series
    // entries into the title's source list.
    if (config.type === 'xtream' && season === undefined && episode === undefined) {
      return [];
    }

    return [];
}
