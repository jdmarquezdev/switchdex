import type { CatalogIndexDocument, CatalogIndexItem } from '../data/schema';
import { catalogCategory, catalogFilters, catalogSortMode, cardMetadata, coverHue, selectCatalogGames } from '../data/catalog-list';

const grid = document.querySelector<HTMLElement>('[data-game-grid]');
const template = document.querySelector<HTMLTemplateElement>('[data-game-card-template]');
const search = document.querySelector<HTMLInputElement>('[data-search]')!;
const sort = document.querySelector<HTMLSelectElement>('[data-sort]')!;
const categories = document.querySelectorAll<HTMLButtonElement>('[data-category]');
const filters = document.querySelectorAll<HTMLSelectElement>('[data-filter]');
const menu = document.querySelector<HTMLDetailsElement>('.filter-menu')!;
const demos = document.querySelector<HTMLInputElement>('[data-show-demos]')!;
const filterCount = document.querySelector<HTMLElement>('[data-filter-count]')!;
const count = document.querySelector<HTMLElement>('[data-results-count]')!;
const live = document.querySelector<HTMLElement>('[data-results-live]')!;
const empty = document.querySelector<HTMLElement>('[data-empty-state]')!;
const loadMore = document.querySelector<HTMLButtonElement>('[data-load-more]')!;
const loadMoreWrap = document.querySelector<HTMLElement>('[data-load-more-wrap]')!;
const updated = document.querySelector<HTMLTimeElement>('[data-catalog-updated]')!;
const views = document.querySelectorAll<HTMLButtonElement>('[data-view]');

const PAGE_SIZE = 24;
let category = catalogCategory(new URLSearchParams(location.search).get('category'));
let games: CatalogIndexItem[] | undefined;
let matches: CatalogIndexItem[] = [];
let visible = 0;
let preferredView: string | null = null;

function showCards(start: number, end: number) {
  if (!grid || !template) return;
  const fragment = document.createDocumentFragment();
  for (const game of matches.slice(start, end)) {
    const card = template.content.cloneNode(true) as DocumentFragment;
    card.querySelector<HTMLAnchorElement>('[data-card-link]')!.href = `/game/${encodeURIComponent(game.id)}`;
    const cover = card.querySelector<HTMLImageElement>('[data-card-cover]')!;
    cover.src = game.cover || '/images/cover-placeholder.svg';
    cover.parentElement!.style.setProperty('--hue', coverHue(game.id) + 'deg');
    card.querySelector('.cover-title')!.textContent = game.title;
    card.querySelector('[data-card-title]')!.textContent = game.title;
    card.querySelector('[data-card-meta]')!.textContent = cardMetadata(game);
    fragment.append(card);
  }
  if (start === 0) grid.replaceChildren(fragment);
  else grid.append(fragment);
  visible = Math.min(end, matches.length);
  loadMoreWrap.hidden = visible >= matches.length;
}

function render(keepPage = false) {
  if (!grid) return;
  const params = new URLSearchParams();
  if (search.value.trim()) params.set('q', search.value.trim());
  if (sort.value !== 'newest') params.set('sort', sort.value);
  if (category !== 'all') params.set('category', category);
  if (demos.checked) params.set('demos', '1');
  let active = Number(demos.checked);
  for (const select of filters) {
    if (!select.value) continue;
    params.set(select.name, select.value);
    active++;
  }
  filterCount.hidden = !active;
  filterCount.textContent = String(active);
  for (const button of categories) button.setAttribute('aria-pressed', String(button.dataset.category === category));
  if (!games) return;
  const locale = document.documentElement.lang === 'en' ? 'en-GB' : 'es-ES';
  updated.textContent = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(updated.dateTime));
  matches = selectCatalogGames(games, search.value, catalogSortMode(sort.value), demos.checked, locale, category, catalogFilters(params));
  if (!preferredView) setView(matches.length && matches.slice(0, PAGE_SIZE).every(game => !game.cover) ? 'list' : 'grid');
  const size = matches.length.toLocaleString(locale, { useGrouping: 'always' });
  count.textContent = size;
  const unit = locale === 'en-GB' ? 'result' : 'resultado';
  live.textContent = `${size} ${unit}${matches.length === 1 ? '' : 's'}`;
  empty.hidden = matches.length !== 0;
  showCards(0, keepPage ? Math.max(PAGE_SIZE, visible) : PAGE_SIZE);
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
}

function setView(view: string | null) {
  if (!grid) return;
  grid.classList.toggle('is-list', view === 'list');
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === (view === 'list' ? 'list' : 'grid')));
}

function resetFilters() {
  demos.checked = false;
  for (const select of filters) select.value = '';
  render();
}

async function startCatalog() {
  try { preferredView = localStorage.getItem('catalog-view'); } catch { /* Optional preference. */ }
  setView(preferredView);
  for (const button of views) button.addEventListener('click', () => {
    preferredView = button.dataset.view!;
    setView(preferredView);
    try { localStorage.setItem('catalog-view', preferredView); } catch { /* Optional preference. */ }
  });
  document.addEventListener('click', event => {
    if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
  menu.addEventListener('focusout', event => {
    if (event.relatedTarget instanceof Node && !menu.contains(event.relatedTarget)) menu.open = false;
  });
  search.form?.addEventListener('submit', event => { if (games) event.preventDefault(); });
  search.addEventListener('input', () => render());
  sort.addEventListener('change', () => render());
  menu.addEventListener('change', () => render());
  for (const button of categories) button.addEventListener('click', () => {
    category = catalogCategory(button.dataset.category ?? null);
    render();
  });
  document.querySelector('[data-reset-filters]')?.addEventListener('click', resetFilters);
  document.querySelector('[data-clear-search]')?.addEventListener('click', () => {
    search.value = '';
    sort.value = 'newest';
    category = 'all';
    resetFilters();
    search.focus();
  });
  document.addEventListener('catalog:locale', () => render(true));
  try {
    const response = await fetch('/api/catalog');
    if (!response.ok) throw new Error();
    const catalog: CatalogIndexDocument = await response.json();
    if (!Array.isArray(catalog.games)) throw new Error();
    games = catalog.games;
    updated.dateTime = catalog.updatedAt;
    render();
  } catch {
    document.querySelector<HTMLElement>('[data-index-error]')!.hidden = false;
    for (const control of [...filters, ...categories, demos, sort]) control.disabled = true;
    loadMoreWrap.hidden = true;
    return;
  }
  const append = () => showCards(visible, visible + PAGE_SIZE);
  loadMore.addEventListener('click', append);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && visible < matches.length) append();
    }, { rootMargin: '400px 0px' });
    observer.observe(loadMoreWrap);
  }
}

if (grid) void startCatalog();
