import { readFile } from 'node:fs/promises';
import { parseAtomFeed, type FeedEntry } from '../src/data/adapters/atom-feed';

export async function loadFeedCache(path: string): Promise<FeedEntry[]> {
  try {
    const value: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (!Array.isArray(value) || value.some((item) => !item || typeof item !== 'object'
      || !/^\d+$/.test(item.topicId) || typeof item.title !== 'string' || !item.title.trim()
      || typeof item.updated !== 'string' || !Number.isFinite(Date.parse(item.updated))
      || (item.magnet !== undefined && typeof item.magnet !== 'string'))) throw new Error('Caché Atom inválida.');
    return value as FeedEntry[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

export async function fetchFeed(url: string, options: { fetchImpl: typeof fetch; timeoutMs: number; maxBytes: number; allowHttp: boolean; userAgent: string }): Promise<FeedEntry[]> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' && !(options.allowHttp && parsed.protocol === 'http:')) throw new Error('La fuente Atom debe usar HTTPS.');
  const response = await options.fetchImpl(parsed, {
    headers: { accept: 'application/atom+xml, application/xml', 'user-agent': options.userAgent },
    signal: AbortSignal.timeout(options.timeoutMs)
  });
  if (!response.ok) throw new Error(`La fuente Atom respondió con HTTP ${response.status}.`);
  if (Number(response.headers.get('content-length') || 0) > options.maxBytes) throw new Error('La fuente Atom supera el límite de tamaño.');
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > options.maxBytes) throw new Error('La fuente Atom supera el límite de tamaño.');
  return parseAtomFeed(new TextDecoder().decode(bytes));
}

export function mergeFeedEntries(previous: FeedEntry[], incoming: FeedEntry[]): FeedEntry[] {
  const byId = new Map(previous.map((item) => [item.topicId, item]));
  for (const item of incoming) {
    const old = byId.get(item.topicId);
    if (!old || Date.parse(item.updated) >= Date.parse(old.updated)) byId.set(item.topicId, { ...old, ...item, magnet: item.magnet || old?.magnet });
  }
  return [...byId.values()];
}
