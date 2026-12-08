import httpClient from '../utils/http';
import { IPTVItem, IPTVCategory } from '../types';
import { cleanTitle, normalizeForMatch } from './cleaner';
import crypto from 'crypto';
import { cached, getCached, setCached, TTL } from '../utils/cache';

function unwrapArray(data: any, key: string): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (data && typeof data === 'object') {
    const values = Object.values(data);
    if (values.length && values.every((value) => value && typeof value === 'object')) return values;
  }
  return [];
}

export class XtreamClient {
  private host: string;
  private username: string;
  private password: string;

  constructor(host: string, username: string, password: string) {
    let cleanHost = (host || '').trim();
    if (!cleanHost.startsWith('http://') && !cleanHost.startsWith('https://')) {
      cleanHost = `http://${cleanHost}`;
    }
    let uName = (username || '').trim();
    let pWord = (password || '').trim();

    try {
      const parsed = new URL(cleanHost);
      this.host = `${parsed.protocol}//${parsed.host}`;
      if (!uName && parsed.searchParams.get('username')) {
        uName = parsed.searchParams.get('username')!;
      }
      if (!pWord && parsed.searchParams.get('password')) {
        pWord = parsed.searchParams.get('password')!;
      }
    } catch {
      this.host = cleanHost.replace(/\/+$/, '');
    }

    this.username = uName;
    this.password = pWord;
  }

  private get baseApiUrl(): string {
    return `${this.host}/player_api.php?username=${encodeURIComponent(this.username)}&password=${encodeURIComponent(this.password)}`;
  }

  private get providerFp(): string {
    return crypto.createHash('sha1').update(`xt|${this.host}|${this.username}|${this.password}`).digest('hex').slice(0, 16);
  }

  public async authenticate(): Promise<{ user_info: any; server_info: any }> {
    const userAgents = [
      'IPTVSmartersPro/3.0.0 (Linux; Android 12)',
      'VLC/3.0.18 LibVLC/3.0.18',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    ];
    let lastError: any = null;

    for (const ua of userAgents) {
      try {
        const response = await httpClient.get(this.baseApiUrl, {
          timeout: 15000,
          headers: {
            'User-Agent': ua,
            'Accept': '*/*'
          }
        });

        if (response.data?.user_info?.status === 'Disabled') {
          throw new Error('حساب الـ IPTV معطّل من قبل المزود (Disabled)');
        }
        if (response.data?.user_info?.status === 'Expired') {
          throw new Error('اشتراك الـ IPTV منتهي الصلاحية (Expired)');
        }
        if (response.data?.user_info?.auth === 0) {
          throw new Error('بيانات الدخول غير صحيحة (اسم المستخدم أو كلمة المرور)');
        }

        return response.data;
      } catch (err: any) {
        lastError = err;
        if (err.response?.status === 403 || err.response?.status === 401) {
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  public async getCategories(): Promise<IPTVCategory[]> {
    const categories: IPTVCategory[] = [];
    const headers = {
      'User-Agent': 'IPTVSmartersPro/3.0.0 (Linux; Android 12)',
      'Accept': '*/*'
    };

    try {
      const [liveRes, vodRes, seriesRes] = await Promise.allSettled([
        httpClient.get(`${this.baseApiUrl}&action=get_live_categories`, { timeout: 15000, headers }),
        httpClient.get(`${this.baseApiUrl}&action=get_vod_categories`, { timeout: 15000, headers }),
        httpClient.get(`${this.baseApiUrl}&action=get_series_categories`, { timeout: 15000, headers })
      ]);

      const liveData = liveRes.status === 'fulfilled' ? unwrapArray(liveRes.value.data, 'categories') : [];
      const vodData = vodRes.status === 'fulfilled' ? unwrapArray(vodRes.value.data, 'categories') : [];
      const seriesData = seriesRes.status === 'fulfilled' ? unwrapArray(seriesRes.value.data, 'categories') : [];

      if (liveData.length) {
        liveData.forEach((cat: any) => {
          categories.push({ id: `live_${cat.category_id}`, name: cat.category_name, type: 'live' });
        });
      }

      if (vodData.length) {
        vodData.forEach((cat: any) => {
          categories.push({ id: `vod_${cat.category_id}`, name: cat.category_name, type: 'movie' });
        });
      }

      if (seriesData.length) {
        seriesData.forEach((cat: any) => {
          categories.push({ id: `series_${cat.category_id}`, name: cat.category_name, type: 'series' });
        });
      }
    } catch (err) {
      console.error('Failed to fetch Xtream categories:', err);
    }

    return categories;
  }

  public async getCategoryMap(type: 'live' | 'movie' | 'series'): Promise<Map<string, string>> {
    return cached(`xt:catmap:${this.host}:${this.username}:${type}`, TTL.CATEGORIES, async () => {
      let action = 'get_live_categories';
      if (type === 'movie') action = 'get_vod_categories';
      if (type === 'series') action = 'get_series_categories';

      try {
        const url = `${this.baseApiUrl}&action=${action}`;
        const res = await httpClient.get(url, {
          timeout: 15000,
          headers: {
            'User-Agent': 'IPTVSmartersPro/3.0.0 (Linux; Android 12)',
            'Accept': '*/*'
          }
        });
        const data = unwrapArray(res.data, 'categories');
        const map = new Map<string, string>();
        for (const cat of data) {
          if (cat.category_id && cat.category_name) {
            map.set(String(cat.category_id), String(cat.category_name).trim());
          }
        }
        return map;
      } catch {
        return new Map<string, string>();
      }
    });
  }

  public async getStreams(
    type: 'live' | 'movie' | 'series',
    categoryId?: string
  ): Promise<IPTVItem[]> {
    let action = 'get_live_streams';
    if (type === 'movie') action = 'get_vod_streams';
    if (type === 'series') action = 'get_series';

    let url = `${this.baseApiUrl}&action=${action}`;
    if (categoryId) {
      const rawCatId = categoryId.replace(/^(live|vod|series)_/, '');
      url += `&category_id=${encodeURIComponent(rawCatId)}`;
    }

    const catMap = await this.getCategoryMap(type).catch(() => new Map<string, string>());
    const response = await httpClient.get(url, {
      timeout: 30000,
      headers: {
        'User-Agent': 'IPTVSmartersPro/3.0.0 (Linux; Android 12)',
        'Accept': '*/*'
      }
    });

    const rawStreams = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.streams)
        ? response.data.streams
        : [];

    if (!rawStreams.length) {
      return [];
    }

    return rawStreams.map((stream: any) => {
      const title = stream.name || stream.title || 'Untitled Stream';
      const cleaned = cleanTitle(title);
      const streamId = stream.stream_id ?? stream.series_id;
      const ext = stream.container_extension || 'mp4';

      let streamUrl = '';
      if (type === 'live') {
        streamUrl = `${this.host}/live/${this.username}/${this.password}/${streamId}.m3u8`;
      } else if (type === 'movie') {
        streamUrl = `${this.host}/movie/${this.username}/${this.password}/${streamId}.${ext}`;
      }

      const rawYear = stream.year || stream.releaseDate || stream.release_date;
      const rawTmdb = stream.tmdb ?? stream.tmdb_id;
      const tmdbStr = rawTmdb !== undefined && rawTmdb !== null ? String(rawTmdb).trim() : '';
      const tmdbId = /^\d+$/.test(tmdbStr) && tmdbStr !== '0' ? tmdbStr : undefined;

      return {
        id: `xt_${type}_${streamId}`,
        streamId,
        title,
        cleanTitle: cleaned.cleanTitle,
        normalizedTitle: normalizeForMatch(cleaned.cleanTitle || title, true),
        type: type === 'live' ? 'channel' : type,
        category: catMap.get(String(stream.category_id ?? '')) || stream.category_name || (stream.category_id ? `Cat ${stream.category_id}` : type),
        categoryId: String(stream.category_id ?? ''),
        logo: stream.stream_icon || stream.cover || stream.movie_image,
        url: streamUrl,
        year: cleaned.year || (rawYear ? parseInt(String(rawYear).substring(0, 4), 10) : undefined),
        containerExtension: ext,
        tmdbId
      };
    });
  }

  public async getSeriesInfo(seriesId: string | number): Promise<any> {
    const rawId = String(seriesId).replace(/^xt_series_/, '');
    const cacheKey = `xt:sinfo:${this.providerFp}:${rawId}`;
    const hit = getCached<any>(cacheKey);
    if (hit) return hit;

    const url = `${this.baseApiUrl}&action=get_series_info&series_id=${encodeURIComponent(rawId)}`;
    const response = await httpClient.get(url, {
      timeout: 20000,
      headers: {
        'User-Agent': 'IPTVSmartersPro/3.0.0 (Linux; Android 12)',
        'Accept': '*/*'
      }
    });
    const data = response.data?.series_id || response.data?.episodes ? response.data : {};
    if (data && (data.episodes || data.series_id)) {
      setCached(cacheKey, data, TTL.SERIES_INFO);
    }
    return data;
  }

  public async getEpisodeStreams(
    seriesId: string | number,
    season: number,
    episode: number
  ): Promise<Array<{ url: string; title: string; quality?: string }>> {
    const info = await this.getSeriesInfo(seriesId);
    const episodesBySeason = info?.episodes;
    if (!episodesBySeason) return [];

    let list: any[] = [];
    if (Array.isArray(episodesBySeason)) {
      list = episodesBySeason;
    } else if (typeof episodesBySeason === 'object' && episodesBySeason !== null) {
      const seasonKey = String(season);
      list = episodesBySeason[seasonKey] ||
             episodesBySeason[Number(seasonKey)] ||
             episodesBySeason[seasonKey.padStart(2, '0')] || [];

      if (!list.length) {
        for (const k of Object.keys(episodesBySeason)) {
          if (parseInt(k, 10) === season || new RegExp(`(?:season|الموسم)\\s*0?${season}\\b`, 'i').test(k)) {
            list = episodesBySeason[k] || [];
            break;
          }
        }
      }

      if (!list.length && season === 1) {
        const keys = Object.keys(episodesBySeason);
        if (keys.length === 1) {
          list = episodesBySeason[keys[0]] || [];
        }
      }
    }

    const out: Array<{ url: string; title: string; quality?: string }> = [];

    for (const ep of list) {
      let epNum = parseInt(String(ep.episode_num), 10);
      if (isNaN(epNum) && ep.title) {
        const epMatch = String(ep.title).match(/(?:(?:الحلقة|الحلقه|حلقة|حلقه)(?:\s*رقم)?|(?:\b|[\s\-_])ح|ep|episode|\b)\s*[:\-_]?\s*(\d{1,3})/i);
        if (epMatch) epNum = parseInt(epMatch[1], 10);
      }
      if (epNum !== episode) continue;
      const ext = ep.container_extension || 'mp4';
      out.push({
        url: `${this.host}/series/${this.username}/${this.password}/${ep.id}.${ext}`,
        title: ep.title || `Episode ${episode}`,
        quality: ep.info?.video?.height ? `${ep.info.video.height}p` : undefined
      });
    }
    return out;
  }

  public async listAllEpisodes(
    seriesId: string | number
  ): Promise<Array<{ season: number; episode: number; title: string; url: string; quality?: string; cover?: string; overview?: string; released?: string; rating?: string }>> {
    const info = await this.getSeriesInfo(seriesId);
    const episodesBySeason = info?.episodes;
    if (!episodesBySeason || typeof episodesBySeason !== 'object') return [];

    const out: Array<{ season: number; episode: number; title: string; url: string; quality?: string; cover?: string; overview?: string; released?: string; rating?: string }> = [];
    for (const seasonKey of Object.keys(episodesBySeason)) {
      const list: any[] = episodesBySeason[seasonKey] || [];
      for (const ep of list) {
        const episode = parseInt(String(ep.episode_num), 10);
        if (!Number.isFinite(episode)) continue;
        const season = parseInt(String(ep.season ?? seasonKey), 10) || 1;
        const ext = ep.container_extension || 'mp4';
        const epCover = ep.info?.movie_image || ep.cover || (ep.info?.still_path ? `https://image.tmdb.org/t/p/w300${ep.info.still_path}` : undefined);
        out.push({
          season,
          episode,
          title: ep.title || `Episode ${episode}`,
          url: `${this.host}/series/${this.username}/${this.password}/${ep.id}.${ext}`,
          quality: ep.info?.video?.height ? `${ep.info.video.height}p` : undefined,
          cover: epCover,
          overview: ep.info?.plot || ep.overview,
          released: ep.info?.releasedate || ep.info?.release_date,
          rating: ep.info?.rating ? String(ep.info.rating) : undefined
        });
      }
    }
    return out;
  }

  public buildEpisodeUrl(episodeId: string | number, extension: string = 'mp4'): string {
    return `${this.host}/series/${this.username}/${this.password}/${episodeId}.${extension}`;
  }
}
