import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adaptAtomEntries, parseAtomFeed } from '../src/data/adapters/atom-feed';
import { adaptLangegenSwitchGames } from '../src/data/adapters/langegen-switch-games';
import { normalizeCatalog } from '../src/data/normalize';
import { syncCatalog } from '../server/catalog-sync';
import { runCatalogSyncCycle } from '../server/catalog-scheduler';

const dirs: string[] = [];
afterEach(async () => { await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))); });

describe('Atom source', () => {
  it('clasifica antes de limpiar el título y conserva ID, magnet y tamaño', async () => {
    const xml = await readFile('tests/fixtures/feed.xml', 'utf8');
    const games = normalizeCatalog(adaptAtomEntries(parseAtomFeed(xml))).games;
    expect(Object.fromEntries(games.map((game) => [game.id, [game.platform, game.variant]]))).toEqual({
      'topic-1001': ['switch', 'homebrew'], 'topic-1002': ['switch2', 'standard'],
      'topic-1003': ['switch', 'recomp'], 'topic-1004': ['switch', 'decomp']
    });
    expect(games.find((game) => game.id === 'topic-1001')).toMatchObject({ sizeBytes: 1_500_000_000, magnet: expect.stringContaining('&dn=Forest') });
    expect(adaptLangegenSwitchGames([{ title: 'Demo (порт Project Recompiled) [NRO]' }])[0].variant).toBe('recomp');
    expect(adaptLangegenSwitchGames([{ title: 'Sample (Ship of Harkinian) [NRO]' }])[0].variant).toBe('decomp');
    expect(normalizeCatalog(adaptLangegenSwitchGames([{ title: 'Unknown game [NUP]' }])).games[0].platform).toBe('switch2');
  });

  it('rechaza documentos incorrectos y DTD', () => {
    expect(() => parseAtomFeed('<feed><entry>')).toThrow();
    expect(() => parseAtomFeed('<!DOCTYPE feed><feed/>')).toThrow();
    expect(() => parseAtomFeed('<feed/>')).toThrow();
  });

  it('quita el prefijo técnico de Switch 2 sin perder la clasificación', () => {
    const [entry] = adaptAtomEntries([{ topicId: '222', title: '[NSW2] Sky Racers [NUP][ENG]', updated: '2026-01-02T10:00:00Z' }]);
    expect(entry).toMatchObject({ title: 'Sky Racers', platform: 'switch2' });
  });

  it('acumula novedades, evita duplicar publicaciones y conserva la copia si falla el feed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'switchdex-feed-')); dirs.push(dir);
    const xml = await readFile('tests/fixtures/feed.xml', 'utf8');
    const source = JSON.stringify([{ topic_id: '1001', title: 'Forest Homebrew [NRO]', description: 'Texto completo.' }]);
    let feed = xml;
    const fetchImpl: typeof fetch = async (url) => String(url).includes('/feed')
      ? new Response(feed, { status: 200 }) : new Response(source, { status: 200 });
    const options = { cacheDir: dir, sourceUrl: 'https://example.test/catalog', feedUrl: 'https://example.test/feed', sourceType: 'langegen-switch-games', fetchImpl };
    await syncCatalog(options);
    let catalog = JSON.parse(await readFile(join(dir, 'normalized.json'), 'utf8'));
    expect(catalog.games).toHaveLength(4);
    expect(catalog.games.find((game: { topicId: string }) => game.topicId === '1001')).toMatchObject({ description: 'Texto completo.', variant: 'homebrew' });
    const oldFeed = await readFile(join(dir, 'feed-entries.json'), 'utf8');
    feed = '<feed><broken>';
    await syncCatalog(options);
    catalog = JSON.parse(await readFile(join(dir, 'normalized.json'), 'utf8'));
    expect(catalog.games).toHaveLength(4);
    expect(await readFile(join(dir, 'feed-entries.json'), 'utf8')).toBe(oldFeed);
  });

  it('revisa Atom aunque el SHA del catálogo principal no cambie', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'switchdex-feed-')); dirs.push(dir);
    const syncImpl = vi.fn().mockResolvedValue({ source: 'remote', counts: { previous: 0, current: 1, added: 1, updated: 0, removed: 0, skipped: 0 } });
    const options = { cacheDir: dir, shaUrl: 'https://example.test/sha', feedUrl: 'https://example.test/feed', syncImpl,
      fetchImpl: vi.fn().mockResolvedValue(new Response(JSON.stringify({ sha: 'a'.repeat(40) }))), log: { log: vi.fn(), error: vi.fn() } };
    await runCatalogSyncCycle(options);
    await runCatalogSyncCycle(options);
    expect(syncImpl).toHaveBeenCalledTimes(2);
  });
});
