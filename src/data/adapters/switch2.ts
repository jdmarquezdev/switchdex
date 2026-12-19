import type { CompatibleCatalogEntry, Game } from '../schema';
import { normalizeEntry } from '../normalize';
import { adaptAtomEntries, type FeedEntry } from './atom-feed';
import { adaptLangegenSwitchGames } from './langegen-switch-games';
import { pickArray, pickString } from './compatible-json';

export interface Switch2Release {
  updated: number;
  game: Game & { topicId: string; magnet: string };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function release(entry: CompatibleCatalogEntry, updated: number): Switch2Release[] {
  if (!Number.isFinite(updated) || updated < 0 || updated > Date.now() + 86400000) return [];
  const game = normalizeEntry(entry);
  if (!game?.topicId || !game.magnet || game.platform !== 'switch2') return [];
  // Un mismo Title ID puede aparecer en varios temas o ediciones.
  return [{ updated, game: { ...game, id: 'topic-' + game.topicId, topicId: game.topicId, magnet: game.magnet } }];
}

export function adaptSwitch2Seed(input: unknown): Switch2Release[] {
  if (!Array.isArray(input)) return [];
  return input.filter(record).flatMap(row => {
    if (!/\b(?:NSW2|NUP)\b/i.test([row.title, row.image_format].join(' '))) return [];
    const [entry] = adaptLangegenSwitchGames([row]);
    return release({ ...entry, platform: 'switch2', sourceUrl: undefined }, 0);
  });
}

export function adaptSwitch2Atom(entries: FeedEntry[]): Switch2Release[] {
  return entries.flatMap(item => release(adaptAtomEntries([item])[0], Date.parse(item.updated)));
}

export const KNABEN_PAGE_SIZE = 300;

export function adaptKnabenPage(input: unknown) {
  if (!record(input) || !Array.isArray(input.hits) || !record(input.total)
    || input.total.relation !== 'eq' || typeof input.total.value !== 'number'
    || !Number.isSafeInteger(input.total.value) || input.total.value < input.hits.length) {
    throw new Error('Respuesta de índice no válida.');
  }
  const releases = input.hits.filter(record).flatMap(row => {
    if (row.trackerId !== 'rutracker' || !Array.isArray(row.categoryId) || !row.categoryId.includes(7009000)
      || row.virusDetection !== 0 || typeof row.title !== 'string' || !/\b(?:NSW2|NUP)\b/i.test(row.title)
      || typeof row.details !== 'string' || typeof row.date !== 'string' || typeof row.hash !== 'string'
      || !/^[a-f0-9]{40}$/i.test(row.hash) || typeof row.magnetUrl !== 'string') return [];
    const topicId = row.details.match(/^https:\/\/rutracker\.org\/forum\/viewtopic\.php\?t=(\d+)$/i)?.[1];
    if (!topicId || !URL.canParse(row.magnetUrl)) return [];
    const magnet = new URL(row.magnetUrl);
    const hashes = magnet.searchParams.getAll('xt');
    if (magnet.protocol !== 'magnet:' || hashes.length !== 1 || hashes[0].toLowerCase() !== 'urn:btih:' + row.hash.toLowerCase()) return [];
    const [entry] = adaptAtomEntries([{ topicId, title: row.title, magnet: row.magnetUrl, updated: row.date }]);
    if (typeof row.bytes === 'number' && row.bytes > 0) entry.size = row.bytes;
    return release(entry, Date.parse(row.date));
  });
  return { releases, count: input.hits.length, total: input.total.value };
}

export function adaptNxtor(input: unknown, knownTopics: Set<string>): Switch2Release[] {
  if (!record(input) || !Array.isArray(input.games)) return [];
  return input.games.filter(record).flatMap(row => {
    const topicId = pickString(row, ['topic_id']);
    const title = pickString(row, ['title']);
    if (!topicId || !title || typeof row.published_date !== 'number') return [];
    // El volcado quita las etiquetas entre corchetes. No inferir consola por ausencia en Langegen.
    if (!knownTopics.has(topicId) && !/\b(?:NSW2|NUP|(?:Nintendo\s+)?Switch\s*2(?:\s+Edition)?)\b/i.test(title)) return [];
    const [entry] = adaptLangegenSwitchGames([{
      topic_id: topicId, title, magnet: row.magnetURI, cover: row.poster,
      size: typeof row.size === 'number' && row.size > 0 ? row.size : undefined,
      screenshots: pickArray(row, ['screenshots']), description: row.description
    }]);
    return release({ ...entry, platform: 'switch2' }, row.published_date * 1000);
  });
}
