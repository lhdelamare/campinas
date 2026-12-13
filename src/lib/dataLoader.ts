import type {
  GrupoSlug,
  IndexData,
  MetadataData,
  PedidoRepetidoGrupo,
  PropostaItem,
  ResumoData,
  Sessao,
  Vereador,
  Votacao,
} from '../types/dados';

const GESTAO_ATUAL = 'leg-19';
const cache = new Map<string, Promise<unknown>>();
let cacheVersion = 0;

export function clearDataCache() {
  cache.clear();
  cacheVersion += 1;
}

function fetchJsonCached<T>(path: string): Promise<T> {
  const key = `${cacheVersion}:${path}`;
  const existing = cache.get(key);
  if (existing) return existing as Promise<T>;

  const sep = path.includes('?') ? '&' : '?';
  const req = fetch(`${path}${sep}v=${cacheVersion}`, { cache: 'no-cache' }).then((res) => {
    if (!res.ok) {
      throw new Error(`Falha ao carregar ${path} (HTTP ${res.status})`);
    }
    return res.json() as Promise<T>;
  });

  cache.set(key, req);
  req.catch(() => cache.delete(key));
  return req;
}

export function loadIndex(): Promise<IndexData> {
  return fetchJsonCached<IndexData>('/data/index.json');
}

export function loadMetadata(gestao = GESTAO_ATUAL): Promise<MetadataData> {
  return fetchJsonCached<MetadataData>(`/data/gestoes/${gestao}/metadata.json`);
}

export function loadResumo(gestao = GESTAO_ATUAL): Promise<ResumoData> {
  return fetchJsonCached<ResumoData>(`/data/gestoes/${gestao}/resumo.json`);
}

export function loadVereadores(gestao = GESTAO_ATUAL): Promise<Vereador[]> {
  return fetchJsonCached<Vereador[]>(`/data/gestoes/${gestao}/vereadores.json`);
}

export function loadSessoes(gestao = GESTAO_ATUAL): Promise<Sessao[]> {
  return fetchJsonCached<Sessao[]>(`/data/gestoes/${gestao}/sessoes.json`);
}

export function loadVotacoes(gestao = GESTAO_ATUAL): Promise<Votacao[]> {
  return fetchJsonCached<Votacao[]>(`/data/gestoes/${gestao}/votacoes.json`);
}

export function loadGrupoPropostas(grupo: GrupoSlug, gestao = GESTAO_ATUAL): Promise<PropostaItem[]> {
  return fetchJsonCached<PropostaItem[]>(`/data/gestoes/${gestao}/grupos/${grupo}.json`);
}

export function loadPedidosRepetidos(gestao = GESTAO_ATUAL): Promise<PedidoRepetidoGrupo[]> {
  return fetchJsonCached<PedidoRepetidoGrupo[]>(`/data/gestoes/${gestao}/pedidos_repetidos.json`);
}
