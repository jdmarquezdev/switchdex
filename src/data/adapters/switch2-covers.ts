import { normalizeForSearch } from '../normalize';
import type { Game } from '../schema';

// El foro a veces usa el número de la saga en lugar del nombre comercial.
const aliases = new Map([
  ['mario odyssey', 'Super Mario Odyssey'],
  ['resident evil 8 gold edition', 'Resident Evil Village Gold Edition'],
  ['resident evil 9 requiem', 'Resident Evil Requiem'],
  ['resident evil 7 gold edition', 'Resident Evil 7 Biohazard Gold Edition'],
  ['devil may cry 5 devil hunter', 'Devil May Cry 5 Devil Hunter Edition']
]);

export function coverQuery(title: string) {
  const clean = title.replace(/\b(?:nintendo\s+)?switch\s*2(?:\s+edition)?\b/gi, ' ')
    .replace(/[\s™®]+/g, ' ').trim().replace(/\s*[-–—:]+$/, '').trim();
  return aliases.get(normalizeForSearch(clean)) ?? clean;
}

function key(title: string) {
  return normalizeForSearch(coverQuery(title))
    .replace(/^the\s+/, '').replace(/\bvii\b/g, '7').replace(/\biii\b/g, '3')
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function eligibleForCover(game: Game) {
  return !game.isDemo && game.variant === 'standard' && game.contentType === 'base'
    && !/\b(?:mods?|dlc|demo|repack|homebrew|patch)\b/i.test(game.title) && !!key(game.title);
}

export function localSwitchCovers(games: Game[]) {
  const covers = new Map<string, string | undefined>();
  for (const game of games) {
    if (game.platform !== 'switch' || !game.cover || !eligibleForCover(game)) continue;
    const name = key(game.title);
    if (!covers.has(name)) covers.set(name, game.cover);
    else if (covers.get(name) !== game.cover) covers.set(name, undefined);
  }
  return (title: string) => covers.get(key(title));
}

function record(row: unknown): row is Record<string, unknown> {
  return !!row && typeof row === 'object' && !Array.isArray(row);
}

function uniqueMatch(rows: unknown, title: string) {
  if (!Array.isArray(rows)) throw new Error('Respuesta de búsqueda no válida');
  const expected = key(title);
  const matches = rows.filter(record).filter(row => typeof row.name === 'string' && key(row.name) === expected);
  // No elegir la primera edición ni usar coincidencias parciales.
  const editions = matches.filter(row => /\bswitch\s*2\b/i.test(String(row.name)));
  if (editions.length) return editions.length === 1 ? editions[0] : undefined;
  return matches.length === 1 ? matches[0] : undefined;
}

export function igdbCover(data: unknown, title: string, platform: number) {
  if (!Array.isArray(data)) throw new Error('Respuesta de IGDB no válida');
  const games = data.filter(record).filter(row => Array.isArray(row.platforms) && row.platforms.includes(platform));
  const cover = uniqueMatch(games, title)?.cover;
  if (record(cover) && typeof cover.image_id === 'string' && /^[a-z0-9]+$/i.test(cover.image_id)) {
    return 'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/' + cover.image_id + '.jpg';
  }
}

function gridRows(data: unknown) {
  if (!record(data) || data.success !== true || !Array.isArray(data.data)) throw new Error('Respuesta de SteamGridDB no válida');
  return data.data.filter(record);
}

export function gridGameId(data: unknown, title: string) {
  const id = uniqueMatch(gridRows(data), title)?.id;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function gridCover(data: unknown) {
  for (const row of gridRows(data)) {
    if (row.width !== 600 || row.height !== 900 || row.nsfw || row.humor || row.epilepsy || row.animated) continue;
    if (typeof row.url === 'string' && validCover('grid', row.url)) return row.url;
  }
}

export function validCover(provider: 'igdb' | 'grid', url: string) {
  return provider === 'igdb'
    ? /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_cover_big_2x\/[a-z0-9]+\.jpg$/i.test(url)
    : /^https:\/\/cdn[0-9]*\.steamgriddb\.com\/grid\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(url);
}
