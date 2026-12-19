export type ContentType = 'base' | 'update' | 'dlc' | 'homebrew' | 'other';
export type GamePlatform = 'switch' | 'switch2' | 'unknown';
export type GameVariant = 'standard' | 'homebrew' | 'decomp' | 'recomp' | 'unknown';

export type PageLocale = 'es' | 'en';

export type LocalizedDescriptions = Partial<Record<PageLocale, string>>;

export interface CompatibleCatalogEntry {
  id?: string;
  topicId?: string;
  platform?: GamePlatform;
  variant?: GameVariant;
  title?: string;
  titleId?: string;
  year?: string | number;
  releaseDate?: string;
  genres: unknown[];
  developer?: string;
  publisher?: string;
  languages: unknown[];
  interfaceLanguages: unknown[];
  voiceLanguages: unknown[];
  size?: string | number;
  cover?: string;
  screenshots: unknown[];
  description?: string;
  descriptions: LocalizedDescriptions;
  region?: string;
  version?: string;
  contentType?: string;
  isDemo?: boolean;
  sourceUrl?: string;
  magnet?: string;
}

export interface Game {
  id: string;
  topicId?: string;
  platform?: GamePlatform;
  variant?: GameVariant;
  title: string;
  normalizedTitle: string;
  titleId?: string;
  year?: number;
  releaseDate?: string;
  /** Detección local o paso a release; lanzamiento como aproximación en entradas heredadas. */
  addedAt?: string;
  isDemo?: boolean;
  genres: string[];
  developer?: string;
  publisher?: string;
  languages: string[];
  /** Idiomas sin categoría explícita en la fuente. */
  generalLanguages: string[];
  interfaceLanguages: string[];
  voiceLanguages: string[];
  sizeBytes?: number;
  sizeLabel?: string;
  cover?: string;
  screenshots: string[];
  description?: string;
  descriptions: LocalizedDescriptions;
  region?: string;
  version?: string;
  contentType: ContentType;
  sourceUrl?: string;
  magnet?: string;
  searchText: string;
}

export interface CatalogDocument {
  updatedAt: string;
  source: 'fixture' | 'remote' | 'cache';
  games: Game[];
  skipped: number;
}

export interface CatalogIndexItem {
  id: string;
  titleId?: string;
  genres?: string[];
  languages?: string[];
  sizeLabel?: string;
  sizeBytes?: number;
  contentType?: ContentType;
  publisher?: string;
  developer?: string;
  platform?: GamePlatform;
  variant?: GameVariant;
  title: string;
  year?: number;
  releaseDate?: string;
  addedAt?: string;
  isDemo?: boolean;
  cover?: string;
}

export interface CatalogIndexDocument {
  updatedAt: string;
  games: CatalogIndexItem[];
}
