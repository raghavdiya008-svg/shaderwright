import { getCaseBySlug } from '../data/cases';

export type ActivePage = 'stage' | 'studio' | 'colophon' | 'privacy' | 'terms' | 'not-found';
export type StageViewMode = 'orbit' | 'index';

export interface ParsedRoute {
  page: ActivePage;
  mode: StageViewMode;
  explicitViewMode: StageViewMode | null;
  projectIndex: number | null;
  startOpen: boolean;
}

export function normalizePathname(raw: string): string {
  if (!raw || raw === '/index.html') return '/';
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function buildStageUrl(mode: StageViewMode): string {
  return `/?view=${mode}`;
}

export function buildWorkUrl(slug: string, returnMode?: StageViewMode): string {
  if (returnMode) {
    return `/work/${slug}?view=${returnMode}`;
  }
  return `/work/${slug}`;
}

export interface ParseRouteOptions {
  defaultViewMode?: StageViewMode;
}

export function parseInitialRoute(options?: ParseRouteOptions): ParsedRoute {
  const path = normalizePathname(window.location.pathname);
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const modalStart = params.get('modal') === 'start';
  const explicitViewMode: StageViewMode | null =
    path === '/index' || viewParam === 'index'
      ? 'index'
      : viewParam === 'orbit'
        ? 'orbit'
        : null;

  let page: ActivePage = 'stage';
  let mode: StageViewMode = explicitViewMode ?? options?.defaultViewMode ?? 'orbit';
  let projectIndex: number | null = null;
  let startOpen = modalStart;

  if (path === '/' || path === '/index') {
    page = 'stage';
    mode = explicitViewMode ?? options?.defaultViewMode ?? 'orbit';
  } else if (path === '/start' || path === '/contact') {
    page = 'stage';
    startOpen = true;
  } else if (path === '/studio') {
    page = 'studio';
  } else if (path === '/colophon') {
    page = 'colophon';
  } else if (path === '/privacy') {
    page = 'privacy';
  } else if (path === '/terms') {
    page = 'terms';
  } else if (path.startsWith('/work/') || path.startsWith('/project/')) {
    const prefix = path.startsWith('/work/') ? '/work/' : '/project/';
    const slug = path.slice(prefix.length);
    const match = getCaseBySlug(slug);
    if (match) {
      projectIndex = match.id;
    } else {
      page = 'not-found';
    }
  } else {
    page = 'not-found';
  }

  return { page, mode, explicitViewMode, projectIndex, startOpen };
}
