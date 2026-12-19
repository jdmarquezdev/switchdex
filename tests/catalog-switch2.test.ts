import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adaptKnabenPage, adaptNxtor, adaptSwitch2Seed } from '../src/data/adapters/switch2';
import { runCatalogSyncCycle, startCatalogSyncScheduler } from '../server/catalog-scheduler';
import type { CatalogDocument } from '../src/data/schema';

const magnet = (digit: string) => 'magnet:?xt=urn:btih:' + digit.repeat(40);
const hit = {
  title: '[NSW2] Cloud Grove (порт) для Nintendo Switch 2 [NRO][ENG]', trackerId: 'rutracker', categoryId: [7009000],
  details: 'https://rutracker.org/forum/viewtopic.php?t=4001', virusDetection: 0, hash: 'a'.repeat(40),
  date: '2025-01-02T00:00:00Z', magnetUrl: magnet('a'), bytes: 42000
};
const page = (hits: unknown[], total = hits.length) => ({ total: { value: total, relation: 'eq' }, hits });
const seed = [
  { title: 'Winter Road [NUP]', topic_id: 4002, magnet: magnet('b'), year: '2024', title_id: '0100AABB11223344' },
  { title: 'Old game', topic_id: 4000, magnet: magnet('0') }
];
const archive = { games: [
  { title: 'Cloud Grove', topic_id: 4001, magnetURI: magnet('c'), size: 88000, published_date: Date.parse('2025-03-01') / 1000, poster: 'https://example.test/grove.jpg' },
  { title: 'Winter Road', topic_id: 4002, magnetURI: magnet('d'), published_date: Date.parse('2025-03-01') / 1000 },
  { title: 'Unknown', topic_id: 9000, magnetURI: magnet('e'), published_date: 100 },
] };
const dirs: string[] = [];
afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })));
});

describe('histórico de Switch 2', () => {
  it('solo acepta temas de la plataforma, procedencia y hash correctos', () => {
    const bad = [
      { trackerId: 'unknown' }, { categoryId: [123] }, { virusDetection: 1 }, { date: 'bad' },
      { title: 'Unmarked' }, { magnetUrl: magnet('f') }, { magnetUrl: magnet('a') + '&xt=extra' },
      { details: 'https://rutracker.org.example.test/forum/viewtopic.php?t=4001' }
    ];
    const result = adaptKnabenPage(page([hit, ...bad.map(change => ({ ...hit, ...change }))]));
    expect(result.releases.map(r => r.game.title)).toEqual(['Cloud Grove']);
    expect(result.releases[0].game).toMatchObject({ variant: 'homebrew', sizeBytes: 42000 });
    expect(adaptSwitch2Seed(seed).map(r => r.game.id)).toEqual(['topic-4002']);
    expect(adaptNxtor(archive, new Set(['4001'])).map(r => r.game.id)).toEqual(['topic-4001']);
    expect(() => adaptKnabenPage({ hits: [] })).toThrow();
  });

  it('deduplica por tema, prefiere la revisión más nueva y conserva la caché en fallos parciales', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-01T00:00:00Z'));
    const cacheDir = await mkdtemp(join(tmpdir(), 'switchdex-extra-'));
    dirs.push(cacheDir);
    const calls: string[] = [];
    let outage = false;
    const fetchImpl: typeof fetch = async (url, init) => {
      const path = new URL(String(url)).pathname;
      calls.push(path);
      if (path === '/sha') return Response.json({ sha: 'a'.repeat(40) });
      if (path === '/main') return Response.json([{ topic_id: 111, title: 'Plain' }]);
      if (path === '/seed') return Response.json(seed);
      if (path === '/archive') return Response.json(archive);
      if (path === '/feed') return new Response('<feed><entry><id>site:/t/4002</id><title>[NSW2] Winter Road [NUP]</title><updated>2025-04-02T00:00:00Z</updated><link href="' + magnet('f') + '"/></entry></feed>');
      const { from } = JSON.parse(String(init?.body));
      if (!from) return Response.json(page([hit], 2));
      if (outage) return new Response('', { status: 503 });
      return Response.json(page([{ ...hit, details: hit.details.replace('4001', '4003') }], 2));
    };
    const options = { cacheDir, sourceUrl: 'https://test/main', shaUrl: 'https://test/sha', feedUrl: 'https://test/feed',
      seedUrl: 'https://test/seed', knabenUrl: 'https://test/knaben', nxtorUrl: 'https://test/archive',
      fetchImpl, log: { log: vi.fn(), error: vi.fn() } };
    const games = async () => (JSON.parse(await readFile(join(cacheDir, 'normalized.json'), 'utf8')) as CatalogDocument).games;
    await runCatalogSyncCycle(options);
    const first = await games();
    expect(first).toHaveLength(4);
    expect(first.find(g => g.topicId === '4001')).toMatchObject({ magnet: magnet('c'), cover: 'https://example.test/grove.jpg', sizeBytes: 88000 });
    expect(first.find(g => g.topicId === '4002')).toMatchObject({ magnet: magnet('f'), year: 2024, id: 'topic-4002' });
    outage = true;
    calls.length = 0;
    vi.advanceTimersByTime(8 * 3600000);
    const second = await runCatalogSyncCycle(options);
    expect(second).toMatchObject({ status: 'synced', summary: { counts: { added: 0, updated: 0, removed: 0 } } });
    expect(calls).toEqual(['/sha', '/feed', '/knaben', '/knaben']);
    expect(await games()).toEqual(first);
    vi.advanceTimersByTime(16 * 3600000);
    await runCatalogSyncCycle(options);
    expect(calls.filter(p => p === '/archive')).toHaveLength(1);
    expect(calls).not.toContain('/seed');
  });

  it('inicia tres ciclos en 24 horas por defecto y los detiene al cancelar', async () => {
    vi.useFakeTimers();
    vi.stubEnv('CATALOG_SYNC_INTERVAL_MINUTES', '');
    vi.stubEnv('CATALOG_SYNC_ENABLED', 'true');
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    const scheduler = startCatalogSyncScheduler({ sourceUrl: 'https://test/main', shaUrl: 'https://test/sha',
      feedUrl: '', fetchImpl, log: { log: vi.fn(), error: vi.fn() } });
    await vi.advanceTimersByTimeAsync(24 * 3600000);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    scheduler.stop();
    await vi.advanceTimersByTimeAsync(8 * 3600000);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});
