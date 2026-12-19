type Locale = 'es' | 'en';

const messages = {
  es: {
    'results.title': 'Catálogo de juegos',
    'results.unavailable': 'El catálogo no está disponible en este momento.',
    'results.retry': 'Reintentar',
    'sort.sizeDesc': 'Mayor tamaño',
    'sort.sizeAsc': 'Menor tamaño',
    'filters.label': 'Filtros',
    'filters.genre': 'Género',
    'filters.lang': 'Idioma',
    'filters.year': 'Año',
    'filters.type': 'Tipo',
    'filters.reset': 'Limpiar filtros',
    'filters.any': 'Cualquiera',
    'view.label': 'Vista',
    'view.grid': 'Cuadrícula',
    'view.list': 'Lista',
    'type.base': 'Juego base',
    'type.update': 'Actualización',
    'type.dlc': 'DLC',
    'type.homebrew': 'Homebrew',
    'meta.developer': 'Desarrollo',
    'meta.publisher': 'Publicación',
    'meta.date': 'Lanzamiento',
    'meta.size': 'Tamaño',
    'meta.version': 'Versión',
    'meta.region': 'Región',
    'skip.content': 'Saltar al contenido',
    'brand.home': 'SwitchDex, inicio',
    'nav.main': 'Navegación principal',
    'nav.catalog': 'Catálogo',
    'nav.about': 'Acerca de',
    'locale.label': 'Idioma',
    'theme.toggle': 'Cambiar tema',
    'footer.catalog': 'catálogo de títulos',
    'footer.disclaimer': 'Proyecto independiente. No afiliado ni respaldado por Nintendo.',
    'tools.label': 'Buscar y ordenar catálogo',
    'search.label': 'Buscar juegos por título, ID, género o estudio',
    'search.placeholder': 'Buscar juegos…',
    'sort.label': 'Ordenar',
    'sort.newest': 'Últimos añadidos',
    'sort.titleAsc': 'Título A–Z',
    'sort.titleDesc': 'Título Z–A',
    'sort.oldest': 'Primeros añadidos',
    'sort.releaseNewest': 'Lanzamiento reciente',
    'sort.releaseOldest': 'Lanzamiento antiguo',
    'filters.demos': 'Mostrar demos',
    'filters.category': 'Categoría',
    'filters.all': 'Todos',
    'results.updated': 'Actualizado',
    'results.error': 'No se ha podido cargar el índice de búsqueda.',
    'empty.title': 'Nada por aquí',
    'empty.body': 'Prueba con otro título o cambia los filtros.',
    'empty.action': 'Ver toda la colección',
    'load.more': 'Cargar más',
    'card.cover': 'Portada de',
    'breadcrumb.label': 'Migas de pan',
    'gallery.kicker': 'Galería',
    'gallery.title': 'Capturas',
    'gallery.capture': 'Captura',
    'gallery.of': 'de',
    'detail.descriptionKicker': 'Sinopsis',
    'detail.magnetAction': 'Abrir enlace magnet',
    'detail.copy': 'Copiar',
    'detail.languagesLabel': 'Idiomas del juego',
    'detail.unspecifiedLanguages': 'Idiomas',
    'detail.textLanguages': 'Texto',
    'detail.voiceLanguages': 'Voces',
    'detail.translateAction': 'Traducir ahora',
    'detail.back': 'Volver al catálogo',
    'about.kicker': 'Acerca de',
    'about.lead': 'Explora el catálogo de Switch y Switch 2, consulta los idiomas de cada juego y compara tamaños y fechas de lanzamiento.',
    'about.body1': 'Busca por título, género, estudio o Title ID. Puedes combinar los filtros y compartir la dirección de la página para volver a la misma selección.',
    'about.body2': 'Las fichas se actualizan desde fuentes externas. Los enlaces magnet requieren un cliente compatible. SwitchDex no aloja archivos de juegos.',
    'about.cta': 'Explorar catálogo',
    'notFound.kicker': '404 / Fuera de catálogo',
    'notFound.title': 'Esta historia no está',
    'notFound.emphasis': 'en la estantería.',
    'notFound.cta': 'Volver al catálogo'
  },
  en: {
    'results.title': 'Game catalog',
    'results.unavailable': 'The catalog is temporarily unavailable.',
    'results.retry': 'Retry',
    'sort.sizeDesc': 'Largest size',
    'sort.sizeAsc': 'Smallest size',
    'filters.label': 'Filters',
    'filters.genre': 'Genre',
    'filters.lang': 'Language',
    'filters.year': 'Year',
    'filters.type': 'Type',
    'filters.reset': 'Clear filters',
    'filters.any': 'Any',
    'view.label': 'View',
    'view.grid': 'Grid',
    'view.list': 'List',
    'type.base': 'Base game',
    'type.update': 'Update',
    'type.dlc': 'DLC',
    'type.homebrew': 'Homebrew',
    'meta.developer': 'Developer',
    'meta.publisher': 'Publisher',
    'meta.date': 'Release date',
    'meta.size': 'Size',
    'meta.version': 'Version',
    'meta.region': 'Region',
    'skip.content': 'Skip to content',
    'brand.home': 'SwitchDex, home',
    'nav.main': 'Main navigation',
    'nav.catalog': 'Catalog',
    'nav.about': 'About',
    'locale.label': 'Language',
    'theme.toggle': 'Change theme',
    'footer.catalog': 'title catalog',
    'footer.disclaimer': 'Independent project. Not affiliated with or endorsed by Nintendo.',
    'tools.label': 'Search and sort catalog',
    'search.label': 'Search games by title, ID, genre or studio',
    'search.placeholder': 'Search games…',
    'sort.label': 'Sort',
    'sort.newest': 'Recently added',
    'sort.titleAsc': 'Title A–Z',
    'sort.titleDesc': 'Title Z–A',
    'sort.oldest': 'First added',
    'sort.releaseNewest': 'Newest release',
    'sort.releaseOldest': 'Oldest release',
    'filters.demos': 'Show demos',
    'filters.category': 'Category',
    'filters.all': 'All',
    'results.updated': 'Updated',
    'results.error': 'The search index could not be loaded.',
    'empty.title': 'Nothing here',
    'empty.body': 'Try another title or change the filters.',
    'empty.action': 'View the full collection',
    'load.more': 'Load more',
    'card.cover': 'Cover for',
    'breadcrumb.label': 'Breadcrumb',
    'gallery.kicker': 'Gallery',
    'gallery.title': 'Screenshots',
    'gallery.capture': 'Screenshot',
    'gallery.of': 'of',
    'detail.descriptionKicker': 'Synopsis',
    'detail.magnetAction': 'Open magnet link',
    'detail.copy': 'Copy',
    'detail.languagesLabel': 'Game languages',
    'detail.unspecifiedLanguages': 'Languages',
    'detail.textLanguages': 'Text',
    'detail.voiceLanguages': 'Voices',
    'detail.translateAction': 'Translate now',
    'detail.back': 'Back to catalog',
    'about.kicker': 'About',
    'about.lead': 'Explore Switch and Switch 2 games, check their languages and compare sizes and release dates.',
    'about.body1': 'Search by title, genre, studio or Title ID. Combine filters and share the page address to return to the same selection.',
    'about.body2': 'Entries are updated from external sources. Magnet links require a compatible client. SwitchDex does not host game files.',
    'about.cta': 'Explore catalog',
    'notFound.kicker': '404 / Not in catalog',
    'notFound.title': 'This story is not',
    'notFound.emphasis': 'on the shelf.',
    'notFound.cta': 'Back to catalog'
  }
} as const;

type MessageKey = keyof typeof messages.es;

function currentLocale(): Locale {
  return document.documentElement.lang === 'en' ? 'en' : 'es';
}

function translate(locale: Locale, key: string): string | undefined {
  return messages[locale][key as MessageKey];
}

function applyLocale(locale: Locale): void {
  document.documentElement.lang = locale;

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    const value = translate(locale, element.dataset.i18n || '');
    if (value) element.textContent = value;
  });
  document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]').forEach((element) => {
    const value = translate(locale, element.dataset.i18nPlaceholder || '');
    if (value) element.placeholder = value;
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((element) => {
    const value = translate(locale, element.dataset.i18nAria || '');
    if (value) element.setAttribute('aria-label', value);
  });
  document.querySelectorAll<HTMLImageElement>('[data-game-cover]').forEach((element) => {
    element.alt = `${messages[locale]['card.cover']} ${element.dataset.gameTitle || ''}`;
  });
  document.querySelectorAll<HTMLImageElement>('[data-game-screenshot]').forEach((element) => {
    element.alt = `${messages[locale]['gallery.capture']} ${element.dataset.screenshotIndex || ''} ${messages[locale]['gallery.of']} ${element.dataset.gameTitle || ''}`;
  });

  const selector = document.querySelector<HTMLSelectElement>('[data-locale-select]');
  if (selector) selector.value = locale;
  try { localStorage.setItem('catalog-locale', locale); } catch { /* storage can be disabled */ }
  document.dispatchEvent(new CustomEvent('catalog:locale', { detail: { locale } }));
}

document.querySelector<HTMLSelectElement>('[data-locale-select]')?.addEventListener('change', (event) => {
  applyLocale((event.currentTarget as HTMLSelectElement).value === 'en' ? 'en' : 'es');
});

applyLocale(currentLocale());
