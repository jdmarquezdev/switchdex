import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Game } from '../src/data/schema';
import { normalizeForSearch } from '../src/data/normalize';
import type { FeedEntry } from '../src/data/adapters/atom-feed';
import {
  adaptKnabenPage, adaptNxtor, adaptSwitch2Atom, adaptSwitch2Seed, KNABEN_PAGE_SIZE, type Switch2Release
} from '../src/data/adapters/switch2';

export interface Switch2Options {
  knabenUrl?: string;
  nxtorUrl?: string;
  seedUrl?: string;
}

export function switch2Sources(options: Switch2Options) {
  return {
    knabenUrl: options.knabenUrl ?? process.env.CATALOG_KNABEN_URL?.trim(),
    nxtorUrl: options.nxtorUrl ?? process.env.CATALOG_NXTOR_URL?.trim(),
    seedUrl: options.seedUrl ?? process.env.CATALOG_SWITCH2_SEED_URL?.trim()
  };
}

type Download = (url: string, body?: string) => Promise<unknown>;
type Cache = { checked: number; releases: Switch2Release[] };
const DAY = 24 * 60 * 60 * 1000;

async function readCache(path: string): Promise<Cache> {
  try {
    const data = JSON.parse(await readFile(path, 'utf8')) as Cache;
    if (!Number.isFinite(data.checked) || !Array.isArray(data.releases)
      || data.releases.some(r => !r?.game?.topicId || !r.game.magnet || !Number.isFinite(r.updated))) {
      throw new Error('Caché de Switch 2 no válida.');
    }
    return data;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { checked: 0, releases: [] };
    throw error;
  }
}

// Las páginas del índice pueden solaparse y un tema puede cambiar de hash.
function latest(releases: Switch2Release[]) {
  const topics = new Map<string, Switch2Release>();
  for (const release of releases) {
    const previous = topics.get(release.game.topicId);
    if (!previous || release.updated >= previous.updated) topics.set(release.game.topicId, release);
  }
  return [...topics.values()];
}

async function queryKnaben(url: string, download: Download) {
  const releases: Switch2Release[] = [];
  let from = 0;
  while (from < 10000) {
    const data = await download(url, JSON.stringify({
      query: 'NSW2', search_type: '100%', search_field: 'title', categories: [7009000],
      hide_unsafe: false, hide_xxx: true, size: KNABEN_PAGE_SIZE, from, order_by: 'date', order_direction: 'desc'
    }));
    const page = adaptKnabenPage(data);
    releases.push(...page.releases);
    from += page.count;
    if (from >= page.total) return releases;
    if (!page.count) break;
  }
  throw new Error('Paginación incompleta.');
}

function enrich(target: Game, source: Game) {
  target.cover ??= source.cover;
  target.description ??= source.description;
  target.publisher ??= source.publisher;
  target.developer ??= source.developer;
  target.year ??= source.year;
  target.releaseDate ??= source.releaseDate;
  target.titleId ??= source.titleId;
  if (!target.screenshots.length) target.screenshots = source.screenshots;
  if (!target.genres.length) target.genres = source.genres;
  if (!target.languages.length && source.languages.length) {
    target.languages = source.languages;
    target.generalLanguages = source.generalLanguages;
    target.interfaceLanguages = source.interfaceLanguages;
    target.voiceLanguages = source.voiceLanguages;
  }
  if (!target.sizeBytes && target.magnet && source.magnet
    && new URL(target.magnet).searchParams.get('xt')?.toLowerCase() === new URL(source.magnet).searchParams.get('xt')?.toLowerCase()) {
    target.sizeBytes = source.sizeBytes;
    target.sizeLabel = source.sizeLabel;
  }
}

export async function mergeSwitch2History(
  games: Game[], feed: FeedEntry[], options: Switch2Options, cacheDir: string,
  download: Download, writeAtomic: (path: string, data: unknown) => Promise<void>
): Promise<boolean> {
  const { seedUrl, knabenUrl, nxtorUrl } = switch2Sources(options);
  if (!seedUrl && !knabenUrl && !nxtorUrl) return false;
  let updated = false;
  async function cached(name: string, ttl: number, load: () => Promise<Switch2Release[]>) {
    const path = resolve(cacheDir, 'switch2-' + name + '.json');
    const previous = await readCache(path);
    if (previous.releases.length && Date.now() - previous.checked < ttl) return previous.releases;
    let incoming: Switch2Release[];
    try {
      incoming = await load();
      if (!incoming.length) throw new Error('Sin entradas válidas.');
    } catch {
      console.warn(`[catalog] ${name} no disponible, se conservan ${previous.releases.length} temas`);
      return previous.releases;
    }
    const releases = latest([...previous.releases, ...incoming]);
    await writeAtomic(path, { checked: Date.now(), releases });
    updated = true;
    return releases;
  }

  const seed = seedUrl ? await cached('seed', Infinity, async () => adaptSwitch2Seed(await download(seedUrl))) : [];
  const knaben = knabenUrl ? await cached('knaben', 0, () => queryKnaben(knabenUrl, download)) : [];
  const atom = adaptSwitch2Atom(feed);
  const known = new Set([...seed, ...knaben, ...atom].map(r => r.game.topicId));
  for (const game of games) if (game.platform === 'switch2' && game.topicId) known.add(game.topicId);
  const archive = nxtorUrl ? await cached('nxtor', DAY, async () => adaptNxtor(await download(nxtorUrl), known)) : [];

  const byTopic = new Map(games.filter(g => g.topicId).map(g => [g.topicId, g]));
  const ids = new Set(games.map(game => game.id));
  const sources = [...seed, ...knaben, ...archive, ...atom];
  for (const { game } of latest(sources)) {
    const existing = byTopic.get(game.topicId);
    if (existing) {
      existing.platform = 'switch2';
      existing.magnet = game.magnet;
      existing.sizeBytes = game.sizeBytes;
      existing.sizeLabel = game.sizeLabel;
    } else if (!ids.has(game.id)) {
      const added = { ...game };
      games.push(added);
      byTopic.set(game.topicId, added);
      ids.add(game.id);
    }
  }
  for (const { game } of sources) {
    const target = byTopic.get(game.topicId);
    if (target) enrich(target, game);
  }
  for (const game of byTopic.values()) {
    if (game.platform === 'switch2') {
      game.searchText = normalizeForSearch([game.title, game.titleId, game.developer, game.publisher, ...game.genres].filter(Boolean).join(' '));
    }
  }
  return updated;
}
