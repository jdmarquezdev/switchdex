import { describe, expect, it } from 'vitest';
import { catalogCategory, catalogFilters, catalogSortMode, selectCatalogGames } from '../src/data/catalog-list';
import type { CatalogIndexItem } from '../src/data/schema';

const games: CatalogIndexItem[] = [
  { id: 'legacy', title: 'Archive', releaseDate: '2026-12' },
  { id: 'old', title: 'Old addition', addedAt: '2026-09-01T10:00:00.000Z', releaseDate: '2026-10' },
  { id: 'new', title: 'Newest addition', addedAt: '2026-10-01T10:00:00.000Z', releaseDate: '2020' },
  { id: 'demo', title: 'Demo', addedAt: '2026-10-02T10:00:00.000Z', isDemo: true }
];
const ids = (items: CatalogIndexItem[]) => items.map((game) => game.id);

describe('catalog listing', () => {
  it('prioriza el título sobre el género en la búsqueda predeterminada y respeta el orden explícito', () => {
    const items = [{ ...games[1], title: 'Neon Road' }, { ...games[2], title: 'Alba', genres: ['Neon'] }];
    expect(ids(selectCatalogGames(items, 'neon'))).toEqual(['old', 'new']);
    expect(ids(selectCatalogGames(items, 'neon', 'title-asc'))).toEqual(['new', 'old']);
  });
  it('combina el estado de URL con plataforma y búsqueda por metadatos', () => {
    const game: CatalogIndexItem = { id: 'one', title: 'Río™ Azul', titleId: '0123ABCDEF000000',
      platform: 'switch2', developer: 'Sueño', publisher: 'Ink', year: 2026,
      genres: ['Acción', 'RPG'], languages: ['Español'], contentType: 'base' };
    const entries = [game, { ...game, id: 'two', languages: ['Inglés'] }, { ...game, id: 'three', year: 2025 },
      { ...game, id: 'four', genres: [] }, { ...game, id: 'five', contentType: 'dlc' as const }];
    const filters = catalogFilters(new URLSearchParams('year=2026&genre=RPG&lang=Español&type=base'));
    for (const q of ['rio azul', 'sueno', 'ink', 'accion', 'abcdef']) {
      expect(ids(selectCatalogGames(entries, q, 'newest', false, 'es', 'switch2', filters))).toEqual(['one']);
    }
  });

  it('ordena por bytes con los tamaños desconocidos siempre al final', () => {
    const items = [games[0], { ...games[1], sizeBytes: 200 }, { ...games[2], sizeBytes: 10 }];
    expect(ids(selectCatalogGames(items, '', 'size-asc'))).toEqual(['new', 'old', 'legacy']);
    expect(ids(selectCatalogGames(items, '', 'size-desc'))).toEqual(['old', 'new', 'legacy']);
  });

  it('separa Switch, Switch 2 y decomps/recomps de Switch sin inventar la plataforma', () => {
    const entries: CatalogIndexItem[] = [
      { id: 'regular', title: 'A Regular', platform: 'switch', variant: 'standard' },
      { id: 'port', title: 'B Port', platform: 'switch', variant: 'homebrew' },
      { id: 'decomp', title: 'C Decomp', platform: 'switch', variant: 'decomp' },
      { id: 'recomp', title: 'D Recomp', platform: 'switch', variant: 'recomp', isDemo: true },
      { id: 'switch2', title: 'E Switch 2', platform: 'switch2', variant: 'standard' },
      { id: 'switch2-recomp', title: 'F Switch 2 recomp', platform: 'switch2', variant: 'recomp' },
      { id: 'unknown', title: 'G Unknown', platform: 'unknown', variant: 'decomp' },
      { id: 'legacy', title: 'H Legacy' }
    ];
    const select = (category: ReturnType<typeof catalogCategory>, query = '', demos = false) =>
      ids(selectCatalogGames(entries, query, 'title-asc', demos, 'es', category));
    expect(select('all')).toEqual(['regular', 'port', 'decomp', 'switch2', 'switch2-recomp', 'unknown', 'legacy']);
    expect(select('switch')).toEqual(['regular', 'port']);
    expect(select('switch2')).toEqual(['switch2', 'switch2-recomp']);
    expect(select('recomp')).toEqual(['decomp']);
    expect(select('recomp', 'recomp', true)).toEqual(['recomp']);
    expect(catalogCategory('invalid')).toBe('all');
    expect(catalogCategory(null)).toBe('all');
    expect(catalogCategory('switch2')).toBe('switch2');
  });
  it('ordena por incorporación y usa el lanzamiento como aproximación en las entradas heredadas', () => {
    expect(ids(selectCatalogGames(games))).toEqual(['legacy', 'new', 'old']);
    expect(ids(selectCatalogGames(games, '', 'oldest'))).toEqual(['old', 'new', 'legacy']);
    expect(ids(selectCatalogGames(games, '', 'release-newest'))).toEqual(['legacy', 'old', 'new']);
    expect(ids(selectCatalogGames(games, '', 'release-oldest', true))).toEqual(['new', 'old', 'legacy', 'demo']);
  });

  it('usa el año cuando falta fecha de lanzamiento y deja al final las entradas sin fecha', () => {
    const undated: CatalogIndexItem = { id: 'undated', title: 'A Undated' };
    const dated: CatalogIndexItem = { id: 'year', title: 'Year only', year: 2025 };
    expect(ids(selectCatalogGames([undated, dated, games[2]]))).toEqual(['new', 'year', 'undated']);
    expect(ids(selectCatalogGames([undated, dated, games[2]], '', 'oldest'))).toEqual(['year', 'new', 'undated']);
  });

  it('oculta demos por defecto y combina el botón con búsqueda y orden', () => {
    expect(ids(selectCatalogGames(games, 'demo'))).toEqual([]);
    expect(ids(selectCatalogGames(games, 'DEMO', 'newest', true))).toEqual(['demo']);
    expect(ids(selectCatalogGames(games, '', 'title-desc', true))).toEqual(['old', 'new', 'demo', 'legacy']);
    expect(games[0].id).toBe('legacy');
  });

  it('desempata de forma estable y valida el modo de la URL', () => {
    expect(ids(selectCatalogGames([{ id: 'z', title: 'Same' }, { id: 'a', title: 'Same' }]))).toEqual(['a', 'z']);
    expect(catalogSortMode('invalid')).toBe('newest');
    expect(catalogSortMode(null)).toBe('newest');
    expect(catalogSortMode('release-newest')).toBe('release-newest');
  });
});
