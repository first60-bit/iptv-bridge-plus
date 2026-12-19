import httpClient from '../utils/http';
import { StremioMeta } from '../types';
import { cached, getCached, TTL } from '../utils/cache';


const FAMOUS_ARABIC_MEDIA_ALIASES: Record<string, string[]> = {
  // Disney / Pixar / Animation classics
  'ratatouille': ['خلطبيطة بالصلصة', 'خلطبيطة', 'خلطبيطه', 'الفار الطباخ', 'فار طباخ', 'خلطة بيطة بالصلصة', 'خلطة بيطة'],
  'monsters inc': ['شركة المرعبين المحدودة', 'شركة المرعبين', 'مرعبين'],
  'monsters university': ['جامعة المرعبين'],
  'finding nemo': ['البحث عن نيمو', 'نيمو'],
  'finding dory': ['البحث عن دوري', 'دوري'],
  'the lion king': ['الاسد الملك', 'الأسد الملك'],
  'lion king': ['الاسد الملك', 'الأسد الملك'],
  'tangled': ['رابونزل'],
  'inside out': ['قلبا وقالبا', 'قلباً وقالباً'],
  'brave': ['اسطورة مريدا', 'أسطورة مريدا', 'مريدا'],
  'frozen': ['ملكة الثلج', 'فروزن'],
  'moana': ['موانا'],
  'coco': ['كوكو'],
  'zootopia': ['زوتوبيا', 'زوتروبوليس'],
  'zootropolis': ['زوتوبيا', 'زوتروبوليس'],
  'a bug s life': ['حياة حشرة'],
  'bug s life': ['حياة حشرة'],
  'the incredibles': ['ابطال خارقون', 'أبطال خارقون'],
  'incredibles': ['ابطال خارقون', 'أبطال خارقون'],
  'wall e': ['وول اي', 'وول إي'],
  'toy story': ['حكاية لعبة'],
  'beauty and the beast': ['الجميلة والوحش'],
  'aladdin': ['علاء الدين'],
  'cinderella': ['سندريلا'],
  'snow white': ['سنووايت', 'بياض الثلج', 'سنو وايت'],
  'sleeping beauty': ['الاميرة النائمة', 'الأميرة النائمة', 'الجميلة النائمة'],
  'the little mermaid': ['حورية البحر'],
  'little mermaid': ['حورية البحر'],
  'pinocchio': ['بينوكيو'],
  'tarzan': ['طرزان'],
  'hercules': ['هرقل'],
  'mulan': ['مولان'],
  'ice age': ['العصر الجليدي'],
  'madagascar': ['مدغشقر'],
  'kung fu panda': ['كونغ فو باندا'],
  'shrek': ['شريك'],
  'megamind': ['ميجامايند', 'العبقري'],
  'how to train your dragon': ['كيف تروض تنينك'],
  'up': ['فوق'],
  'cars': ['سيارات'],

  // Classic Anime / Cartoons
  'takarajima': ['جزيرة الكنز', 'كرتون جزيرة الكنز'],
  'treasure island': ['جزيرة الكنز', 'كرتون جزيرة الكنز'],
  'future boy conan': ['عدنان ولينا', 'مغامرات عدنان ولينا'],
  'mirai shounen conan': ['عدنان ولينا'],
  'grendizer': ['غريندايزر', 'مغامرات الفضاء غريندايزر', 'جريندايزر'],
  'ufo robot grendizer': ['غريندايزر', 'مغامرات الفضاء غريندايزر'],
  'goldorak': ['غريندايزر'],
  'captain tsubasa': ['كابتن ماجد', 'الكابتن ماجد'],
  'flash kicker': ['كابتن ماجد'],
  'tiger mask': ['النمر المقنع', 'نمر المقنع'],
  'remi': ['ريمي', 'الفتى ريمي', 'دروب ريمي'],
  'sans famille': ['ريمي'],
  'nobody s boy remi': ['ريمي', 'الفتى ريمي'],
  'ie naki ko': ['ريمي'],
  'romeo no aoi sora': ['عهد الاصدقاء', 'عهد الأصدقاء'],
  'romeo s blue skies': ['عهد الاصدقاء', 'عهد الأصدقاء'],
  'heidi': ['هايدي'],
  'alps no shoujo heidi': ['هايدي'],
  'belle and sebastian': ['بيل وسباستيان', 'بيل وسبستيان'],
  'meiken jolie': ['بيل وسباستيان'],
  'tom sawyer': ['مغامرات توم سوير', 'توم سوير'],
  'tom sawyer no bouken': ['مغامرات توم سوير'],
  'sinbad': ['سندباد', 'مغامرات سندباد'],
  'sindbad the sailor': ['سندباد', 'مغامرات سندباد'],
  'arabian nights': ['سندباد', 'الف ليلة وليلة'],
  'detective conan': ['المحقق كونان', 'كونان'],
  'case closed': ['المحقق كونان'],
  'meitantei conan': ['المحقق كونان'],
  'hunter x hunter': ['القناص'],
  'digimon': ['ابطال الديجيتال', 'أبطال الديجيتال'],
  'digimon adventure': ['ابطال الديجيتال', 'أبطال الديجيتال'],
  'pokemon': ['بوكيمون'],
  'pocket monsters': ['بوكيمون'],
  'dragon ball': ['دراغون بول'],
  'slam dunk': ['سلام دانك'],
  'thunder jet': ['هزيم الرعد'],
  'ginga sengoku gun yuuden rai': ['هزيم الرعد'],
  'zorro': ['زورو', 'اسطورة زورو'],
  'kaiketsu zorro': ['زورو', 'اسطورة زورو'],
  'robin hood': ['روبن هود'],
  'robin hood no daibouken': ['روبن هود'],
  'dai no daibouken': ['داي الشجاع'],
  'dragon quest dai': ['داي الشجاع'],
  'princess sara': ['سالي'],
  'shoukoujo sara': ['سالي'],
  'nils holgersson': ['مغامرات نيلز', 'نيلز'],
  'nils no fushigi na tabi': ['مغامرات نيلز', 'نيلز'],
  'maya the bee': ['مغامرات زينة ونحول', 'زينة ونحول'],
  'mitsubachi maya no bouken': ['مغامرات زينة ونحول'],
  'astroganger': ['جونكر'],
  'mazinger z': ['مازنجر'],
  'great mazinger': ['جريت مازنجر']
};

export class TMDBClient {
  private apiKey: string;
  private lang: 'ar' | 'en';
  private baseUrl = 'https://api.themoviedb.org/3';

  constructor(apiKey?: string, lang: 'ar' | 'en' = 'en') {
    // If no custom key provided, fallback to a public TMDB read key or standard API key
    this.apiKey = apiKey && apiKey.trim() ? apiKey.trim() : (process.env.TMDB_API_KEY || '');
    this.lang = lang === 'ar' ? 'ar' : 'en';
  }

  public async getByImdbId(imdbId: string): Promise<{ type: 'movie' | 'series'; details: any } | null> {
    return cached(`tmdb:find:${imdbId}`, TTL.TMDB, async () => {
      try {
        const url = `${this.baseUrl}/find/${encodeURIComponent(imdbId)}?api_key=${this.apiKey}&external_source=imdb_id`;
        const res = await httpClient.get(url, { timeout: 8000 });
        const data = res.data;

        if (data.movie_results && data.movie_results.length > 0) {
          return { type: 'movie' as const, details: data.movie_results[0] };
        }
        if (data.tv_results && data.tv_results.length > 0) {
          return { type: 'series' as const, details: data.tv_results[0] };
        }
        return null;
      } catch (err) {
        console.error(`TMDB lookup by IMDB ID ${imdbId} failed:`, err);
        return null;
      }
    });
  }

  public async getByTvdbId(tvdbId: string): Promise<{ type: 'movie' | 'series'; details: any } | null> {
    return cached(`tmdb:find:tvdb:${tvdbId}`, TTL.TMDB, async () => {
      try {
        const url = `${this.baseUrl}/find/${encodeURIComponent(tvdbId)}?api_key=${this.apiKey}&external_source=tvdb_id`;
        const res = await httpClient.get(url, { timeout: 8000 });
        const data = res.data;
        if (data.tv_results && data.tv_results.length > 0) {
          return { type: 'series' as const, details: data.tv_results[0] };
        }
        if (data.movie_results && data.movie_results.length > 0) {
          return { type: 'movie' as const, details: data.movie_results[0] };
        }
        return null;
      } catch (err) {
        console.error(`TMDB lookup by TVDB ID ${tvdbId} failed:`, err);
        return null;
      }
    });
  }

  public async resolveAnimeExternalId(
    source: 'kitsu' | 'myanimelist' | 'anilist' | 'anidb',
    id: string
  ): Promise<{ tmdbId?: string; imdbId?: string; mediaType?: 'movie' | 'series' } | null> {
    return cached(`anime:arm:${source}:${id}`, TTL.TMDB, async () => {
      try {
        const url = `https://arm.haglund.dev/api/v2/ids?source=${source}&id=${encodeURIComponent(id)}`;
        const res = await httpClient.get(url, { timeout: 5000 });
        const d = res.data;
        if (!d || typeof d !== 'object') return null;
        return {
          tmdbId: d.themoviedb ? String(d.themoviedb) : undefined,
          imdbId: d.imdb ? String(d.imdb) : undefined,
          mediaType: String(d.media || '').toUpperCase() === 'MOVIE' ? 'movie' : 'series'
        };
      } catch (err) {
        console.warn(`Anime ID lookup (${source}:${id}) failed:`, (err as any)?.message || err);
        return null;
      }
    });
  }

  public async getByTmdbId(tmdbId: number | string, type: 'movie' | 'series'): Promise<any | null> {
    const cleanId = String(tmdbId).replace(/^tmdb:/, '');
    const langParam = this.lang === 'ar' ? '&language=ar-SA' : '';
    return cached(`tmdb:${type}:${cleanId}:${this.lang}`, TTL.TMDB, async () => {
      try {
        const endpoint = type === 'movie' ? 'movie' : 'tv';
        const url = `${this.baseUrl}/${endpoint}/${encodeURIComponent(cleanId)}?api_key=${this.apiKey}${langParam}&append_to_response=external_ids,credits,alternative_titles,translations`;
        const res = await httpClient.get(url, { timeout: 8000 });
        return res.data;
      } catch (err) {
        console.error(`TMDB lookup by ID ${tmdbId} failed:`, err);
        return null;
      }
    });
  }

  /** Lightweight lookup for /stream/ matching — skips heavy credits payload. */
  public async getByTmdbIdForStream(tmdbId: number | string, type: 'movie' | 'series'): Promise<any | null> {
    const cleanId = String(tmdbId).replace(/^tmdb:/, '');
    const fullHit = getCached<any>(`tmdb:${type}:${cleanId}`);
    if (fullHit) return fullHit;

    return cached(`tmdb:stream:${type}:${cleanId}`, TTL.TMDB, async () => {
      try {
        const endpoint = type === 'movie' ? 'movie' : 'tv';
        const url = `${this.baseUrl}/${endpoint}/${encodeURIComponent(cleanId)}?api_key=${this.apiKey}&append_to_response=alternative_titles,translations`;
        const res = await httpClient.get(url, { timeout: 8000 });
        return res.data;
      } catch (err) {
        console.error(`TMDB stream lookup by ID ${tmdbId} failed:`, err);
        return null;
      }
    });
  }

  /** Collect the primary + alternative titles for better IPTV matching. */
  public collectTitles(tmdbData: any, type: 'movie' | 'series'): string[] {
    const titles = new Set<string>();
    const primary = type === 'movie'
      ? (tmdbData.title || tmdbData.original_title)
      : (tmdbData.name || tmdbData.original_name);
    if (primary) titles.add(primary);
    if (tmdbData.original_title) titles.add(tmdbData.original_title);
    if (tmdbData.original_name) titles.add(tmdbData.original_name);

    const alts = tmdbData.alternative_titles?.titles || tmdbData.alternative_titles?.results || [];
    for (const a of alts) {
      const t = a?.title || a?.name;
      if (!t) continue;
      const iso = String(a.iso_3166_1 || '').toUpperCase();
      // Keep Arabic, English, US, GB, or titles containing Arabic script
      if (['AR', 'EG', 'SA', 'AE', 'US', 'GB', 'EN'].includes(iso) || /[\u0600-\u06ff]/.test(t)) {
        titles.add(t);
      }
    }

    const translations = tmdbData.translations?.translations || [];
    for (const tr of translations) {
      const data = tr?.data;
      const t = data?.title || data?.name;
      if (!t) continue;
      const iso = String(tr.iso_639_1 || '').toLowerCase();
      // Keep Arabic, English, or titles containing Arabic script
      if (iso === 'ar' || iso === 'en' || /[\u0600-\u06ff]/.test(t)) {
        titles.add(t);
      }
    }

    // Inject classic anime Arabic aliases if applicable
    for (const t of [...titles]) {
      const clean = t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
      for (const [key, aliases] of Object.entries(FAMOUS_ARABIC_MEDIA_ALIASES)) {
        const keyEsc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const isMatch = clean === key || new RegExp(`(?:^|\\s)${keyEsc}(?:\\s|$)`).test(clean);
        if (isMatch) {
          for (const al of aliases) titles.add(al);
        }
      }
    }

    return [...titles];
  }

  /** Fetch the episode list for a season (for series meta). */
  public async getSeasonEpisodes(tmdbId: number | string, season: number): Promise<any[]> {
    const cleanId = String(tmdbId).replace(/^tmdb:/, '');
    const langParam = this.lang === 'ar' ? '&language=ar-SA' : '';
    return cached(`tmdb:season:${cleanId}:${season}:${this.lang}`, TTL.TMDB, async () => {
      try {
        const url = `${this.baseUrl}/tv/${encodeURIComponent(cleanId)}/season/${season}?api_key=${this.apiKey}${langParam}`;
        const res = await httpClient.get(url, { timeout: 8000 });
        return res.data?.episodes || [];
      } catch {
        return [];
      }
    });
  }

  public async searchMedia(query: string, type: 'movie' | 'series' | 'all' = 'all'): Promise<any[]> {
    try {
      const results: any[] = [];
      
      if (type === 'movie' || type === 'all') {
        const movieUrl = `${this.baseUrl}/search/movie?api_key=${this.apiKey}&query=${encodeURIComponent(query)}`;
        const mRes = await httpClient.get(movieUrl, { timeout: 8000 });
        if (mRes.data?.results) {
          results.push(...mRes.data.results.map((item: any) => ({ ...item, media_type: 'movie' })));
        }
      }

      if (type === 'series' || type === 'all') {
        const tvUrl = `${this.baseUrl}/search/tv?api_key=${this.apiKey}&query=${encodeURIComponent(query)}`;
        const tvRes = await httpClient.get(tvUrl, { timeout: 8000 });
        if (tvRes.data?.results) {
          results.push(...tvRes.data.results.map((item: any) => ({ ...item, media_type: 'series' })));
        }
      }

      return results;
    } catch (err) {
      console.error(`TMDB search failed for query "${query}":`, err);
      return [];
    }
  }

  public formatToStremioMeta(tmdbData: any, type: 'movie' | 'series', overrideId?: string): StremioMeta {
    const isMovie = type === 'movie';
    const id = overrideId || tmdbData.external_ids?.imdb_id || `tmdb:${tmdbData.id}`;
    const imdbId = tmdbData.external_ids?.imdb_id || (String(overrideId).startsWith('tt') ? overrideId : undefined);
    const name = isMovie ? tmdbData.title || tmdbData.original_title : tmdbData.name || tmdbData.original_name;
    const releaseDate = isMovie ? tmdbData.release_date : tmdbData.first_air_date;
    const year = releaseDate ? releaseDate.substring(0, 4) : undefined;

    // Cast & Crew
    const castMembers = (tmdbData.credits?.cast || []).slice(0, 18);
    const castNames = castMembers.map((c: any) => c.name);
    const directors = (tmdbData.credits?.crew || [])
      .filter((c: any) => c.job === 'Director')
      .slice(0, 5)
      .map((c: any) => c.name);
    const writers = (tmdbData.credits?.crew || [])
      .filter((c: any) => c.job === 'Writer' || c.job === 'Screenplay' || c.department === 'Writing')
      .slice(0, 5)
      .map((c: any) => c.name);

    // Stremio Links (clickable actors, directors, genres)
    const links: any[] = [];
    for (const c of castMembers.slice(0, 12)) {
      links.push({
        name: c.name,
        category: 'Cast',
        url: `stremio:///search?search=${encodeURIComponent(c.name)}`
      });
    }
    for (const d of directors.slice(0, 3)) {
      links.push({
        name: d,
        category: 'Directors',
        url: `stremio:///search?search=${encodeURIComponent(d)}`
      });
    }
    for (const g of (tmdbData.genres || [])) {
      links.push({
        name: g.name,
        category: 'Genres',
        url: `stremio:///discover/${isMovie ? 'movie' : 'series'}/cinemeta/${encodeURIComponent(g.name)}`
      });
    }

    // Nuvio app_extras with profile pictures for cast & directors (up to 18 members!)
    const app_extras: any = {
      cast: castMembers.map((c: any) => ({
        name: c.name,
        character: c.character || undefined,
        photo: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : undefined,
        tmdbId: c.id
      })),
      directors: (tmdbData.credits?.crew || [])
        .filter((c: any) => c.job === 'Director')
        .slice(0, 5)
        .map((c: any) => ({
          name: c.name,
          photo: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : undefined,
          tmdbId: c.id
        })),
      writers: (tmdbData.credits?.crew || [])
        .filter((c: any) => c.job === 'Writer' || c.job === 'Screenplay')
        .slice(0, 5)
        .map((c: any) => ({
          name: c.name,
          photo: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : undefined,
          tmdbId: c.id
        }))
    };

    // Trailers
    const trailers = (tmdbData.videos?.results || [])
      .filter((v: any) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
      .slice(0, 3)
      .map((v: any) => ({
        source: v.key,
        type: v.type,
        name: v.name,
        ytId: v.key
      }));

    // Runtime
    const runtimeMins = isMovie
      ? tmdbData.runtime
      : (Array.isArray(tmdbData.episode_run_time) && tmdbData.episode_run_time.length
        ? tmdbData.episode_run_time[0]
        : undefined);
    const runtime = runtimeMins ? (this.lang === 'ar' ? `${runtimeMins} دقيقة` : `${runtimeMins} min`) : undefined;

    let description = tmdbData.overview;
    if (!description && Array.isArray(tmdbData.translations?.translations)) {
      const enTr = tmdbData.translations.translations.find((tr: any) => String(tr?.iso_639_1 || '').toLowerCase() === 'en' && tr?.data?.overview);
      if (enTr) description = enTr.data.overview;
    }

    return {
      id,
      type: isMovie ? 'movie' : 'series',
      name: name || 'Unknown Title',
      poster: tmdbData.poster_path ? `https://image.tmdb.org/t/p/w500${tmdbData.poster_path}` : undefined,
      background: tmdbData.backdrop_path ? `https://image.tmdb.org/t/p/w1280${tmdbData.backdrop_path}` : undefined,
      logo: undefined,
      description,
      year,
      releaseInfo: year,
      imdbRating: tmdbData.vote_average ? String(Math.round(tmdbData.vote_average * 10) / 10) : undefined,
      imdb_id: imdbId,
      genres: tmdbData.genres ? tmdbData.genres.map((g: any) => g.name) : [],
      cast: castNames,
      director: directors,
      writer: writers,
      writers,
      links,
      trailers,
      runtime,
      app_extras
    };
  }

  /** Fetch multi-source ratings from MDBList if an API key is provided */
  public async getMDBListRatings(imdbId: string, apiKey: string): Promise<{ summary: string; rating?: string } | null> {
    if (!imdbId || !apiKey) return null;
    const cleanImdb = imdbId.startsWith('tt') ? imdbId : `tt${imdbId}`;
    return cached(`mdblist:${cleanImdb}`, TTL.TMDB, async () => {
      try {
        const url = `https://api.mdblist.com/?i=${encodeURIComponent(cleanImdb)}&apikey=${encodeURIComponent(apiKey)}`;
        const res = await httpClient.get(url, { timeout: 6000 });
        const data = res.data;
        if (!data || !Array.isArray(data.ratings)) return null;

        const parts: string[] = [];
        for (const r of data.ratings) {
          if (r.source === 'imdb' && r.value) parts.push(`⭐ ${r.value} IMDb`);
          else if (r.source === 'tomatoes' && r.value) parts.push(`🍅 ${r.value}% RT`);
          else if (r.source === 'tomatoesaudience' && r.value) parts.push(`🍿 ${r.value}% Audience`);
          else if (r.source === 'metacritic' && r.value) parts.push(`Ⓜ️ ${r.value} Metacritic`);
          else if (r.source === 'trakt' && r.value) parts.push(`⚡ ${r.value}% Trakt`);
          else if (r.source === 'letterboxd' && r.value) parts.push(`🟢 ${r.value} Letterboxd`);
        }

        if (!parts.length) return null;
        return {
          summary: parts.join(' • '),
          rating: data.score ? String(Math.round(data.score / 10 * 10) / 10) : undefined
        };
      } catch (err) {
        return null;
      }
    });
  }

  /** Search and return the single best TMDB match for a raw title/year. */
  public async bestSearchMatch(
    title: string,
    type: 'movie' | 'series',
    year?: number
  ): Promise<any | null> {
    const key = `tmdb:search:${type}:${title.toLowerCase()}:${year || ''}`;
    return cached(key, TTL.TMDB, async () => {
      try {
        const endpoint = type === 'movie' ? 'movie' : 'tv';
        let url = `${this.baseUrl}/search/${endpoint}?api_key=${this.apiKey}&query=${encodeURIComponent(title)}`;
        if (year) url += type === 'movie' ? `&year=${year}` : `&first_air_date_year=${year}`;
        const res = await httpClient.get(url, { timeout: 8000 });
        const results = res.data?.results;
        return Array.isArray(results) && results.length ? results[0] : null;
      } catch {
        return null;
      }
    });
  }
}
