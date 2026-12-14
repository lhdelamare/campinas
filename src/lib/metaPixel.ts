declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export const META_PIXEL_ID = '1102085949547279';

export interface RouteMetaInfo {
  pageType: string;
  contentName: string;
  contentId?: string;
  title: string;
  skipTracking?: boolean;
}

const SITE_SUFFIX = ' — Radar Político Campinas';

export function resolveRouteMeta(pathname: string): RouteMetaInfo {
  if (pathname.startsWith('/admin-campinas')) {
    return {
      pageType: 'admin',
      contentName: 'Administração',
      title: `Administração${SITE_SUFFIX}`,
      skipTracking: true,
    };
  }
  if (pathname === '/' || pathname === '') {
    return {
      pageType: 'home',
      contentName: 'Página Inicial',
      title: 'Radar Político Campinas — Dados Oficiais da Câmara Municipal de Campinas',
    };
  }
  if (pathname === '/vereadores') {
    return {
      pageType: 'vereadores_lista',
      contentName: 'Lista de Vereadores',
      title: `Vereadores de Campinas${SITE_SUFFIX}`,
    };
  }
  const verMatch = pathname.match(/^\/vereadores\/([^/]+)$/);
  if (verMatch) {
    const id = decodeURIComponent(verMatch[1]);
    return {
      pageType: 'vereador_perfil',
      contentName: `Ficha do Vereador #${id}`,
      contentId: id,
      title: `Ficha do Vereador${SITE_SUFFIX}`,
    };
  }
  if (pathname === '/gastos') {
    return {
      pageType: 'gastos_ranking',
      contentName: 'Ranking de Gastos de Gabinete',
      title: `Gastos dos Vereadores${SITE_SUFFIX}`,
    };
  }
  if (pathname === '/emendas') {
    return {
      pageType: 'emendas_lista',
      contentName: 'Emendas Parlamentares em Campinas',
      title: `Emendas Parlamentares${SITE_SUFFIX}`,
    };
  }
  const emendaMatch = pathname.match(/^\/emendas\/(.+)$/);
  if (emendaMatch) {
    const cod = decodeURIComponent(emendaMatch[1]);
    return {
      pageType: 'emenda_detalhe',
      contentName: `Emenda ${cod}`,
      contentId: cod,
      title: `Emenda ${cod}${SITE_SUFFIX}`,
    };
  }
  if (pathname === '/bairros') {
    return {
      pageType: 'bairros',
      contentName: 'Pedidos por Bairro e Rua',
      title: `Pedidos por Bairro${SITE_SUFFIX}`,
    };
  }
  if (pathname === '/projetos') {
    return {
      pageType: 'propostas_lista',
      contentName: 'Propostas e Projetos',
      title: `Propostas e Projetos${SITE_SUFFIX}`,
    };
  }
  const propMatch = pathname.match(/^\/propostas\/([^/]+)$/);
  if (propMatch) {
    const id = decodeURIComponent(propMatch[1]);
    return {
      pageType: 'proposta_detalhe',
      contentName: `Proposta #${id}`,
      contentId: id,
      title: `Detalhes da Proposta${SITE_SUFFIX}`,
    };
  }
  if (pathname === '/votacoes') {
    return {
      pageType: 'votacoes',
      contentName: 'Votações em Plenário',
      title: `Votações em Plenário${SITE_SUFFIX}`,
    };
  }
  if (pathname === '/sessoes') {
    return {
      pageType: 'reunioes_lista',
      contentName: 'Reuniões da Câmara',
      title: `Reuniões da Câmara${SITE_SUFFIX}`,
    };
  }
  const sessMatch = pathname.match(/^\/sessoes\/([^/]+)$/);
  if (sessMatch) {
    const id = decodeURIComponent(sessMatch[1]);
    return {
      pageType: 'reuniao_detalhe',
      contentName: `Reunião #${id}`,
      contentId: id,
      title: `Detalhes da Reunião${SITE_SUFFIX}`,
    };
  }

  return {
    pageType: 'outra',
    contentName: pathname,
    title: `Radar Político Campinas`,
  };
}

export function trackMetaEvent(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    if (params) {
      window.fbq('track', eventName, params);
    } else {
      window.fbq('track', eventName);
    }
  } catch {
    // silencia caso bloqueador intercepte
  }
}

export function trackMetaCustom(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    if (params) {
      window.fbq('trackCustom', eventName, params);
    } else {
      window.fbq('trackCustom', eventName);
    }
  } catch {
    // silencia caso bloqueador intercepte
  }
}

export function trackRouteVisit(pathname: string, search: string, hash: string) {
  const info = resolveRouteMeta(pathname);
  if (typeof document !== 'undefined') {
    document.title = info.title;
  }
  if (info.skipTracking) return;

  const queryParams = new URLSearchParams(search);
  const searchQuery = queryParams.get('q')?.trim() || '';
  const grupo = queryParams.get('grupo')?.trim() || '';
  const section = hash ? hash.replace('#', '') : '';

  // 1. PageView padrão em cada navegação SPA
  trackMetaEvent('PageView');

  // 2. ViewContent estruturado por tipo de página e item visitado
  const viewParams: Record<string, unknown> = {
    content_category: info.pageType,
    content_name: info.contentName,
    content_type: 'page',
    page_path: pathname,
    city: 'Campinas',
  };
  if (info.contentId) {
    viewParams.content_ids = [info.contentId];
  }
  if (grupo) {
    viewParams.grupo = grupo;
  }
  if (section) {
    viewParams.section = section;
  }
  trackMetaEvent('ViewContent', viewParams);

  // 3. Evento Search quando o visitante busca por bairro, rua ou projeto via URL (?q=...)
  if (searchQuery) {
    trackMetaEvent('Search', {
      search_string: searchQuery,
      content_category: info.pageType,
      page_path: pathname,
    });
  }
}
