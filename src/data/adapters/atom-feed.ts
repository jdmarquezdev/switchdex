import sax from 'sax';
import { classifyRelease } from '../classification';
import { adaptLangegenSwitchGames } from './langegen-switch-games';
import type { CompatibleCatalogEntry } from '../schema';

export interface FeedEntry { topicId: string; title: string; updated: string; magnet?: string; }

/** Analiza Atom sin resolver entidades externas ni aceptar documentos con DTD. */
export function parseAtomFeed(xml: string): FeedEntry[] {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Atom contiene una declaración no permitida.');
  const parser = sax.parser(true, { trim: true });
  const entries: FeedEntry[] = [];
  let item: { title: string; id: string; updated: string; magnet?: string } | undefined;
  const stack: string[] = [];
  let feed = false;
  parser.onopentag = (tag) => {
    const name = tag.name.split(':').pop()!.toLowerCase();
    stack.push(name);
    if (stack.length === 1 && name === 'feed') feed = true;
    if (name === 'entry' && stack.length === 2 && feed) item = { title: '', id: '', updated: '' };
    if (item && name === 'link' && stack.length === 3) {
      const href = tag.attributes.href;
      if (typeof href === 'string' && href.startsWith('magnet:?')) item.magnet = href;
    }
  };
  const append = (text: string) => {
    if (!item || stack.length !== 3) return;
    const name = stack[2];
    if (name === 'title' || name === 'id' || name === 'updated') item[name] += text;
  };
  parser.ontext = append;
  parser.oncdata = append;
  parser.onclosetag = () => {
    if (stack.at(-1) === 'entry' && item) {
      const id = item.id.match(/(?:\/t\/|[?&]t=)(\d+)(?:\D|$)/)?.[1];
      if (id && item.title.trim() && Number.isFinite(Date.parse(item.updated))) {
        entries.push({ topicId: id, title: item.title.trim(), updated: new Date(item.updated).toISOString(), magnet: item.magnet });
      }
      item = undefined;
    }
    stack.pop();
  };
  parser.write(xml).close();
  if (!feed || entries.length === 0) throw new Error('Atom no contiene entradas compatibles.');
  return entries;
}

export function adaptAtomEntries(entries: FeedEntry[]): CompatibleCatalogEntry[] {
  return entries.map((item) => {
    const size = item.title.match(/\[([\d.,]+\s*(?:TB|GB|MB|KB))\]/i)?.[1];
    const title = item.title.replace(/^\[(?:Обновлено|Новое|Updated|New)\]\s*/iu, '')
      .replace(/^\[(?:Nintendo Switch(?:\s*2)?|NSW2)\]\s*/i, '');
    const [entry] = adaptLangegenSwitchGames([{ id: `topic-${item.topicId}`, topic_id: item.topicId, title, size, magnet: item.magnet }]);
    return { ...entry, ...classifyRelease(item.title) };
  });
}
