import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { coverQuery, eligibleForCover, gridCover, gridGameId, igdbCover, localSwitchCovers, validCover } from '../src/data/adapters/switch2-covers';
import type { Game } from '../src/data/schema';

type Provider = 'igdb' | 'grid';
type Lookup = (title: string) => Promise<string | undefined>;
type Entry = { title: string; checked: number; url?: string };
const DAY = 86_400_000;

export function coverCredentials() {
  const client = process.env.IGDB_CLIENT_ID?.trim();
  const secret = process.env.IGDB_CLIENT_SECRET?.trim();
  return {
    igdb: client && secret ? { client, secret } : undefined,
    grid: process.env.STEAMGRIDDB_API_KEY?.trim() || undefined
  };
}

function providers(fetchImpl: typeof fetch) {
  const { igdb, grid } = coverCredentials();
  const lookups = new Map<Provider, Lookup>();
  let lastCall = 0;
  async function json(url: string, init: RequestInit) {
    // Menos de cuatro peticiones por segundo, incluidos los pasos de autenticación.
    const delay = lastCall + 350 - Date.now();
    if (delay > 0) await wait(delay);
    lastCall = Date.now();
    const response = await fetchImpl(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('Proveedor no disponible');
    return response.json() as Promise<unknown>;
  }
  if (igdb) {
    let token: string;
    let platform: number;
    const query = (endpoint: string, body: string) => json('https://api.igdb.com/v4/' + endpoint, {
      method: 'POST', headers: { 'Client-ID': igdb.client, Authorization: 'Bearer ' + token }, body
    });
    lookups.set('igdb', async title => {
      if (!token) {
        const auth = await json('https://id.twitch.tv/oauth2/token', {
          method: 'POST', body: new URLSearchParams({
            client_id: igdb.client, client_secret: igdb.secret, grant_type: 'client_credentials'
          })
        });
        if (!auth || typeof auth !== 'object' || !('access_token' in auth)
          || typeof auth.access_token !== 'string' || !auth.access_token) throw new Error('Token no válido');
        token = auth.access_token;
        const rows = await query('platforms', 'fields id; where slug = "switch-2"; limit 1;');
        if (!Array.isArray(rows) || !Number.isSafeInteger(rows[0]?.id) || rows[0].id <= 0) throw new Error('Plataforma no disponible');
        platform = rows[0].id;
      }
      const body = 'search ' + JSON.stringify(coverQuery(title)) +
        '; fields name,platforms,cover.image_id; where platforms = (' + platform + '); limit 20;';
      return igdbCover(await query('games', body), title, platform);
    });
  }
  if (grid) {
    const get = (path: string) => json('https://www.steamgriddb.com/api/v2/' + path,
      { headers: { Authorization: 'Bearer ' + grid } });
    lookups.set('grid', async title => {
      const search = await get('search/autocomplete/' + encodeURIComponent(coverQuery(title)));
      const id = gridGameId(search, title);
      if (!id) return;
      return gridCover(await get('grids/game/' + id + '?dimensions=600x900&types=static&nsfw=false&humor=false'));
    });
  }
  return lookups;
}

async function available(url: string, fetchImpl: typeof fetch) {
  const response = await fetchImpl(url, {
    method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(5000)
  });
  if (response.status === 404 || response.status === 410) return false;
  if (!response.ok) throw new Error('Imagen no disponible');
  return /^image\/(?:jpeg|png|webp)\b/i.test(response.headers.get('content-type') ?? '');
}

async function load(path: string) {
  try {
    const rows: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (Array.isArray(rows)) return new Map<string, Entry>(rows);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Map<string, Entry>();
  }
  console.warn('[catalog] caché de portadas ilegible, se conserva sin modificar');
}

export function fillLocalCovers(games: Game[]) {
  const pending = games.filter(g => g.platform === 'switch2' && !g.cover && eligibleForCover(g));
  if (!pending.length) return false;
  const local = localSwitchCovers(games);
  for (const game of pending) {
    const cover = local(game.title);
    if (cover) game.cover = cover;
  }
  return pending.some(game => game.cover);
}

export async function fillSwitch2Covers(
  games: Game[], cacheDir: string, fetchImpl: typeof fetch,
  writeAtomic: (path: string, value: unknown) => Promise<void>
) {
  const pending = games.filter(g => g.platform === 'switch2' && !g.cover && eligibleForCover(g));
  if (!pending.length) return;
  const lookups = providers(fetchImpl);
  const path = resolve(cacheDir, 'switch2-covers.json');
  const cache = lookups.size ? await load(path) : undefined;
  const now = Date.now();
  let changed = false;
  if (cache) for (const [provider, lookup] of lookups) {
    let remaining = 12;
    for (const game of pending) {
      if (game.cover) continue;
      const id = provider + ':' + (game.topicId || game.id);
      const entry = cache.get(id);
      if (entry?.title === game.title && Number.isFinite(entry.checked) && entry.checked <= now) {
        if (typeof entry.url === 'string' && validCover(provider, entry.url)) {
          game.cover = entry.url;
          if (now - entry.checked < 30 * DAY) continue;
        } else if (!entry.url && now - entry.checked < 3 * DAY) continue;
      }
      if (!remaining) continue;
      remaining--;
      try {
        const url = await lookup(game.title);
        if (url && await available(url, fetchImpl)) game.cover = url;
        else if (url && url === game.cover) delete game.cover;
        cache.set(id, { title: game.title, checked: now, url: game.cover });
        changed = true;
      } catch {
        // Un fallo de red o de cuota no invalida el resto de la caché ni bloquea otras fuentes.
        remaining = 0;
        console.warn('[catalog] proveedor de portadas no disponible: ' + provider);
      }
    }
  }
  if (cache && changed) {
    try { await writeAtomic(path, [...cache]); }
    catch { console.warn('[catalog] no se pudo guardar la caché de portadas'); }
  }
  fillLocalCovers(games);
}
