import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { CatalogDocument } from '../src/data/schema';
import { catalogHealth } from './catalog-api';
import { fillLocalCovers } from './catalog-covers';
import { syncCatalog, writeAtomic, type CatalogSyncOptions, type CatalogSyncSummary } from './catalog-sync';

/** Actualiza también el formato de cachés heredadas aunque el SHA no haya cambiado. */
export async function prepareCatalog(options: CatalogSyncOptions = {}): Promise<CatalogSyncSummary | undefined> {
  const health = await catalogHealth({ cacheDir: options.cacheDir });
  if (!health.ready || health.needsNormalization) return syncCatalog(options);
  // Completar la caché preexistente sin adelantar el siguiente ciclo de red.
  const path = resolve(options.cacheDir || process.env.CATALOG_CACHE_DIR || '.cache/catalog', 'normalized.json');
  try {
    const document = JSON.parse(await readFile(path, 'utf8')) as CatalogDocument;
    if (fillLocalCovers(document.games)) await writeAtomic(path, document);
  } catch {
    console.warn('[catalog] no se pudieron completar las portadas al arrancar, se conserva la caché actual');
  }
}
