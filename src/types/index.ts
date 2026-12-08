export interface UserConfig {
  addonName?: string;
  type: 'xtream' | 'm3u';
  // Xtream credentials
  host?: string;
  username?: string;
  password?: string;
  // M3U credential
  m3uUrl?: string;
  // TMDB Key
  tmdbApiKey?: string;
  // MDBList Key (Multi-source ratings: IMDb, RT, Metacritic)
  mdblistApiKey?: string;
  // Included Category IDs / Names
  includedCategories?: string[];
  // Include types (live, movie, series)
  includeLive?: boolean;
  includeMovies?: boolean;
  includeSeries?: boolean;
  // Additional options
  streamType?: 'm3u8' | 'ts' | 'auto';
  // Expose selected categories as distinct Stremio catalogs
  splitCatalogs?: boolean;
  // Optional language tier filter for movie/series stream matching (empty/omitted = all)
  preferredLanguages?: string[];
  // Arabic options (v1.6.0)
  metaLanguage?: 'ar' | 'en';
  arabicCatalogs?: boolean;
  arabicMode?: 'all_ar_top' | 'ar_only' | 'dub_only' | 'sub_only';
}

export interface IPTVItem {
  id: string;
  streamId?: string | number;
  title: string;
  cleanTitle: string;
  normalizedTitle?: string;
  type: 'channel' | 'movie' | 'series';
  category: string;
  categoryId?: string;
  logo?: string;
  url?: string;
  year?: number;
  season?: number;
  episode?: number;
  containerExtension?: string;
  tmdbId?: number | string;
  imdbId?: string;
}

export interface IPTVCategory {
  id: string;
  name: string;
  type: 'live' | 'movie' | 'series';
}

// Stremio Protocol Types
export interface StremioManifest {
  id: string;
  version: string;
  name: string;
  description: string;
  logo?: string;
  resources: Array<string | { name: string; types: string[]; idPrefixes?: string[] }>;
  types: string[];
  catalogs: StremioCatalog[];
  idPrefixes?: string[];
  behaviorHints?: {
    configurable?: boolean;
    configurationRequired?: boolean;
  };
  stremioAddonsConfig?: {
    issuer: string;
    signature: string;
  };
}

export interface StremioCatalog {
  type: string;
  id: string;
  name: string;
  genres?: string[];
  extra?: Array<{
    name: string;
    isRequired?: boolean;
    options?: string[];
    optionsLimit?: number;
  }>;
}

export interface StremioMeta {
  id: string;
  type: string;
  name: string;
  poster?: string;
  posterShape?: 'square' | 'poster' | 'landscape';
  background?: string;
  logo?: string;
  description?: string;
  releaseInfo?: string;
  year?: number | string;
  genres?: string[];
  imdbRating?: string;
  imdb_id?: string;
  runtime?: string;
  cast?: string[];
  director?: string[];
  writer?: string[];
  writers?: string[];
  trailers?: Array<{
    source?: string;
    type?: string;
    name?: string;
    ytId?: string;
  }>;
  links?: Array<{
    name: string;
    category: string;
    url?: string;
  }>;
  app_extras?: {
    cast?: Array<{
      name: string;
      character?: string;
      photo?: string;
      tmdbId?: number;
    }>;
    directors?: Array<{
      name: string;
      photo?: string;
      tmdbId?: number;
    }>;
    writers?: Array<{
      name: string;
      photo?: string;
      tmdbId?: number;
    }>;
  };
  videos?: Array<{
    id: string;
    title: string;
    name?: string;
    released?: string;
    thumbnail?: string;
    overview?: string;
    season?: number;
    episode?: number;
    rating?: string;
  }>;
}

export interface StremioStream {
  name: string;
  title: string;
  url: string;
  quality?: string;
  behaviorHints?: {
    bingeGroup?: string;
    notResponseOrEncrypted?: boolean;
    proxyHeaders?: Record<string, string>;
  };
}
