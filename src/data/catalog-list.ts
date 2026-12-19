import type { CatalogIndexItem } from './schema';

export const SORT_MODES = ['newest', 'oldest', 'title-asc', 'title-desc', 'release-newest', 'release-oldest', 'size-desc', 'size-asc'] as const;
export type SortMode = typeof SORT_MODES[number];
export const CATALOG_CATEGORIES = ['all', 'switch', 'switch2', 'recomp'] as const;
export type CatalogCategory = typeof CATALOG_CATEGORIES[number];

export function catalogCategory(value: string | null): CatalogCategory {
  return CATALOG_CATEGORIES.find((category) => category === value) ?? 'all';
}

export function catalogSortMode(value: string | null): SortMode {
  return SORT_MODES.find((mode) => mode === value) ?? 'newest';
}

export const FILTER_KEYS = ['genre', 'lang', 'year', 'type'] as const;
type Filters = Partial<Record<typeof FILTER_KEYS[number], string>>;

export function catalogFilters(params: URLSearchParams): Filters {
  return Object.fromEntries(FILTER_KEYS.map(key => [key, params.get(key) || '']));
}

export function gamePlatform(game: CatalogIndexItem): string {
  if (game.platform === 'switch2') return 'Switch 2';
  if (game.platform === 'switch') return 'Switch';
  return '';
}

export function coverHue(id: string): number {
  let hue = 0;
  for (const char of id) hue = (hue * 31 + char.charCodeAt(0)) % 360;
  return hue;
}

export function cardMetadata(game: CatalogIndexItem): string {
  const variant = game.variant && ['homebrew', 'decomp', 'recomp'].includes(game.variant) ? game.variant : '';
  const kind = game.isDemo ? 'Demo' : game.contentType === 'dlc' ? 'DLC' : variant;
  return [gamePlatform(game), game.year, game.sizeLabel || kind].filter(Boolean).join(' · ');
}

export function selectCatalogGames(
  games: CatalogIndexItem[], query = '', mode: SortMode = 'newest', showDemos = false, locale = 'es', category: CatalogCategory = 'all',
  filters: Filters = {}
): CatalogIndexItem[] {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f™®©]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  const search = normalize(query);
  const titleHits = new Set<string>();
  return games.filter((game) => {
    const recomp = game.variant === 'decomp' || game.variant === 'recomp';
    const categoryMatches = category === 'all'
      || (category === 'switch' && game.platform === 'switch' && !recomp)
      || (category === 'switch2' && game.platform === 'switch2')
      || (category === 'recomp' && game.platform === 'switch' && recomp);
    if (!categoryMatches || (!showDemos && game.isDemo)) return false;
    if (filters.year && String(game.year) !== filters.year) return false;
    if (filters.type && game.contentType !== filters.type) return false;
    if (filters.genre && !game.genres?.includes(filters.genre)) return false;
    if (filters.lang && !game.languages?.includes(filters.lang)) return false;
    if (!search) return true;
    if (normalize(game.title).includes(search)) {
      titleHits.add(game.id);
      return true;
    }
    return [game.titleId, game.publisher, game.developer, ...(game.genres ?? [])]
      .some(value => value && normalize(value).includes(search));
  })
    .sort((a, b) => {
      if (search && mode === 'newest' && titleHits.has(a.id) !== titleHits.has(b.id)) return titleHits.has(a.id) ? -1 : 1;
      const titleOrder = a.title.localeCompare(b.title, locale) || a.id.localeCompare(b.id);
      if (mode === 'title-asc') return titleOrder;
      if (mode === 'title-desc') return -titleOrder;
      if (mode === 'size-asc' || mode === 'size-desc') {
        if (a.sizeBytes === undefined || b.sizeBytes === undefined) return Number(a.sizeBytes === undefined) - Number(b.sizeBytes === undefined) || titleOrder;
        return (mode === 'size-asc' ? a.sizeBytes - b.sizeBytes : b.sizeBytes - a.sizeBytes) || titleOrder;
      }
      const release = mode.startsWith('release-');
      const aReleaseDate = String(a.releaseDate ?? a.year ?? '');
      const bReleaseDate = String(b.releaseDate ?? b.year ?? '');
      const aDate = release ? aReleaseDate : a.addedAt ?? aReleaseDate;
      const bDate = release ? bReleaseDate : b.addedAt ?? bReleaseDate;
      // Las fechas desconocidas quedan al final en ambas direcciones.
      if (!aDate || !bDate) return Number(!aDate) - Number(!bDate) || titleOrder;
      const dateOrder = aDate.localeCompare(bDate);
      return (mode === 'oldest' || mode === 'release-oldest' ? dateOrder : -dateOrder) || titleOrder;
    });
}
