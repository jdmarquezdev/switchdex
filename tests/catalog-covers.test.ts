import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fillSwitch2Covers } from '../server/catalog-covers';
import { prepareCatalog } from '../server/catalog-bootstrap';
import { coverQuery, gridCover, gridGameId, igdbCover } from '../src/data/adapters/switch2-covers';
import type { Game } from '../src/data/schema';

let dir: string;
const local = 'https://example.test/grove.jpg';
const grid = 'https://cdn2.steamgriddb.com/grid/abc123.png';
const art = { width: 600, height: 900, url: grid, nsfw: false, humor: false, epilepsy: false };
const wrap = (...data: unknown[]) => ({ success: true, data });
const game = (options: Partial<Game> = {}): Game => ({
  id: 'topic-401', topicId: '401', title: 'Moon Grove Nintendo Switch 2 Edition', platform: 'switch2',
  variant: 'standard', contentType: 'base', isDemo: false, normalizedTitle: '', sizeLabel: '', searchText: '',
  genres: [], languages: [], generalLanguages: [], interfaceLanguages: [], voiceLanguages: [],
  screenshots: [], descriptions: {}, ...options
});
const original = (options: Partial<Game> = {}) => game({
  id: 'old', topicId: '400', title: 'Moon Grove', platform: 'switch', cover: local, ...options
});
const write = (path: string, value: unknown) => writeFile(path, JSON.stringify(value));

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'switchdex-images-'));
  for (const key of ['IGDB_CLIENT_ID', 'IGDB_CLIENT_SECRET', 'STEAMGRIDDB_API_KEY']) vi.stubEnv(key, '');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe('portadas complementarias', () => {
  it('completa una caché anterior al arrancar sin consultas extra ni cambios en el resto del documento', async () => {
    const path = join(dir, 'normalized.json');
    const saved = { updatedAt: '2026-01-01', source: 'cache', games: [original(), game()] };
    await write(path, saved);
    const fetchImpl = vi.fn();
    await prepareCatalog({ cacheDir: dir, fetchImpl });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({ ...saved, games: [original(), game({ cover: local })] });
  });

  it('solo reutiliza el juego base inequívoco y respeta la portada de origen', async () => {
    const fetchImpl = vi.fn();
    const games = [game(), game({ cover: 'https://example.test/original.png' }), game({ isDemo: true }),
      game({ variant: 'homebrew' }), game({ contentType: 'update' }), game({ title: 'Moon Grove + Forest' }),
      game({ title: 'Moon Grove Gold Edition' }), game({ title: 'Moon Grove 2' })];
    await fillSwitch2Covers([...games, original()], dir, fetchImpl, write);
    expect(games.map(g => g.cover)).toEqual([local, 'https://example.test/original.png', ...Array(6).fill(undefined)]);
    const ambiguous = game();
    await fillSwitch2Covers([original(), original({ cover: 'https://example.test/b.jpg' }), ambiguous], dir, fetchImpl, write);
    expect(ambiguous.cover).toBeUndefined();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('normaliza la consola y conserva las ediciones, la secuela y el contenido adicional', () => {
    expect(coverQuery('Moon Grove Switch 2 edition + Forest')).toBe('Moon Grove + Forest');
    const candidate = { name: 'The Moon Grove VII', platforms: [123], cover: { image_id: 'co123' } };
    expect(igdbCover([candidate], 'Moon Grove 7', 123)).toContain('/co123.jpg');
    expect(igdbCover([candidate], 'Moon Grove 7', 456)).toBeUndefined();
    expect(igdbCover([candidate, candidate], 'Moon Grove 7', 123)).toBeUndefined();
    expect(igdbCover([{ ...candidate, cover: { image_id: '../test' } }], 'Moon Grove 7', 123)).toBeUndefined();
    expect(gridGameId(wrap({ id: 1, name: 'Moon Grove' }, { id: 2, name: 'Moon Grove: Nintendo Switch 2 Edition' }),
      'Moon Grove Switch 2')).toBe(2);
    expect(gridCover(wrap({ ...art, nsfw: true }, { ...art, width: 900 }, { ...art, url: local }))).toBeUndefined();
    expect(gridCover(wrap(art))).toBe(grid);
  });

  it('prueba IGDB antes de SteamGridDB, evita la red al repetir y nunca guarda las claves', async () => {
    vi.stubEnv('IGDB_CLIENT_ID', 'client').stubEnv('IGDB_CLIENT_SECRET', 'secret-test').stubEnv('STEAMGRIDDB_API_KEY', 'grid-test');
    const replies = [{ access_token: 'token-test' }, [{ id: 123 }], [], wrap({ id: 42, name: 'Moon Grove' }), wrap(art)];
    const fetchImpl = vi.fn(async (_url: URL | RequestInfo, init?: RequestInit) => init?.method === 'HEAD'
      ? new Response(null, { headers: { 'content-type': 'image/png' } })
      : Response.json(replies.shift()));
    const first = game();
    await fillSwitch2Covers([first, original()], dir, fetchImpl, write);
    expect(first.cover).toBe(grid);
    expect(fetchImpl.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
      '/oauth2/token', '/v4/platforms', '/v4/games', '/api/v2/search/autocomplete/Moon%20Grove', '/api/v2/grids/game/42',
      '/grid/abc123.png'
    ]);
    expect(fetchImpl.mock.calls[2][1]?.body).toContain('platforms = (123)');
    const cached = game();
    await fillSwitch2Covers([cached], dir, fetchImpl, write);
    expect(cached.cover).toBe(grid);
    const fromTopic = game({ cover: local });
    await fillSwitch2Covers([fromTopic], dir, fetchImpl, write);
    expect(fromTopic.cover).toBe(local);
    expect(fetchImpl).toHaveBeenCalledTimes(6);
    expect(fetchImpl.mock.calls[5][1]?.headers).toBeUndefined();
    expect(await readFile(join(dir, 'switch2-covers.json'), 'utf8')).not.toContain('-test');
  });

  it('descarta una URL rota y deja que una portada del tema sustituya al respaldo local', async () => {
    vi.stubEnv('IGDB_CLIENT_ID', 'client').stubEnv('IGDB_CLIENT_SECRET', 'secret-test');
    const replies = [{ access_token: 'token' }, [{ id: 123 }],
      [{ name: 'Moon Grove', platforms: [123], cover: { image_id: 'broken' } }]];
    const fetchImpl = vi.fn(async (_url: URL | RequestInfo, init?: RequestInit) => init?.method === 'HEAD'
      ? new Response(null, { status: 404 }) : Response.json(replies.shift()));
    const first = game();
    await fillSwitch2Covers([first, original()], dir, fetchImpl, write);
    expect(first.cover).toBe(local);
    const second = game({ cover: 'https://example.test/from-topic.png' });
    await fillSwitch2Covers([second, original()], dir, fetchImpl, write);
    expect(second.cover).toBe('https://example.test/from-topic.png');
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it('una caída mantiene las entradas válidas, sin reutilizar la portada si cambia el título', async () => {
    vi.stubEnv('STEAMGRIDDB_API_KEY', 'grid-test');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await write(join(dir, 'switch2-covers.json'), [
      ['grid:401', { checked: 1, title: game().title, url: grid }],
      ['grid:402', { checked: 1, title: 'Different', url: grid }]
    ]);
    const games = [game(), game({ topicId: '402' })];
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
    await fillSwitch2Covers([...games, original()], dir, fetchImpl, write);
    expect(games.map(g => g.cover)).toEqual([grid, local]);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
