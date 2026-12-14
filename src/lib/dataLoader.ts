import type {
  EmendasData,
  GastosData,
  GrupoSlug,
  IndexData,
  MetadataData,
  PedidoRepetidoGrupo,
  PropostaItem,
  ResumoData,
  Sessao,
  Vereador,
  VereadorGastoDetalhe,
  Votacao,
} from '../types/dados';

const GESTAO_ATUAL = 'leg-19';
const cache = new Map<string, Promise<unknown>>();
let cacheVersion = 0;

const ALL_GRUPOS_BY_SIZE: GrupoSlug[] = [
  'propostas_lei',
  'homenagens',
  'perguntas_cobrancas',
  'outros',
  'melhorias_bairros',
];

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

export function loadGastos(gestao = GESTAO_ATUAL): Promise<GastosData> {
  return fetchJsonCached<GastosData>(`/data/gestoes/${gestao}/gastos.json`);
}

export function loadGastosDetalhe(gestao = GESTAO_ATUAL): Promise<Record<string, VereadorGastoDetalhe>> {
  return fetchJsonCached<Record<string, VereadorGastoDetalhe>>(`/data/gestoes/${gestao}/gastos_detalhe.json`);
}

export function loadEmendas(gestao = GESTAO_ATUAL): Promise<EmendasData> {
  return fetchJsonCached<EmendasData>(`/data/gestoes/${gestao}/emendas.json`);
}

/**
 * Localiza uma proposta pelo ID sem precisar baixar todos os grupos de uma vez.
 * Se `grupoHint` for informado, consulta esse grupo primeiro; depois grupos já em cache;
 * depois os demais grupos (do menor para o maior) e por fim `votacoes.json` (matérias de anos anteriores votadas em 2025–2026).
 */
export async function findPropostaById(
  id: number,
  grupoHint?: GrupoSlug | null,
  gestao = GESTAO_ATUAL,
): Promise<{ proposta: PropostaItem; fromVotacoesFallback: boolean } | null> {
  const ordered: GrupoSlug[] = [];
  if (grupoHint && ALL_GRUPOS_BY_SIZE.includes(grupoHint)) {
    ordered.push(grupoHint);
  }
  // Grupos já em cache vêm primeiro para resposta instantânea
  for (const g of ALL_GRUPOS_BY_SIZE) {
    if (!ordered.includes(g) && cache.has(`${cacheVersion}:/data/gestoes/${gestao}/grupos/${g}.json`)) {
      ordered.push(g);
    }
  }
  for (const g of ALL_GRUPOS_BY_SIZE) {
    if (!ordered.includes(g)) {
      ordered.push(g);
    }
  }

  for (const g of ordered) {
    try {
      const list = await loadGrupoPropostas(g, gestao);
      const found = list.find((item) => item.id === id);
      if (found) return { proposta: found, fromVotacoesFallback: false };
    } catch {
      // continua buscando nos demais grupos
    }
  }

  // Fallback: matéria de ano anterior (ex.: 2023/2024) que foi votada em plenário em 2025–2026
  try {
    const votacoes = await loadVotacoes(gestao);
    const v = votacoes.find((item) => item.materia_id === id);
    if (v) {
      const anoMatch = v.materia_titulo.match(/\b(20\d{2})\b/);
      const numMatch = v.materia_titulo.match(/n[º°]\s*(\d+)/i);
      const resNorm = v.resultado.toLowerCase();
      const situacao: PropostaItem['situacao'] =
        resNorm.includes('aprovad') || resNorm.includes('procedente')
          ? 'aprovado'
          : resNorm.includes('rejeitad') || resNorm.includes('improcedente')
            ? 'rejeitado_vetado'
            : 'concluido';

      return {
        fromVotacoesFallback: true,
        proposta: {
          id: v.materia_id,
          grupo: 'propostas_lei',
          sigla: v.materia_sigla || 'MAT',
          tipo: v.materia_sigla || 'Matéria Legislativa',
          numero: numMatch ? Number(numMatch[1]) : 0,
          ano: anoMatch ? Number(anoMatch[1]) : Number(v.data.slice(0, 4)) || 2025,
          titulo: v.materia_titulo,
          data: v.data,
          ementa: v.materia_ementa || v.movimento || 'Ementa registrada no SAPL.',
          autores_nomes: v.materia_autores,
          autores_parl_ids: v.materia_autores_parl_ids,
          tema: v.tema,
          bairro: null,
          rua: null,
          tipo_pedido_slug: null,
          tipo_pedido_label: null,
          em_tramitacao: false,
          situacao,
          ultima_votacao: {
            votacao_id: v.id,
            data: v.data,
            resultado: v.resultado,
            sim: v.sim,
            nao: v.nao,
            abstencoes: v.abstencoes,
            observacao: v.observacao,
          },
          pdf: v.materia_pdf,
          url_sapl: v.materia_url_sapl,
        },
      };
    }
  } catch {
    // ignore
  }

  // Fallback 2: matéria presente na pauta (Ordem do Dia ou Expediente) de uma sessão de 2025–2026
  try {
    const sessoes = await loadSessoes(gestao);
    for (const s of sessoes) {
      const pautaAll = [...(s.pauta_ordem_dia ?? []), ...(s.pauta_expediente ?? [])];
      const item = pautaAll.find((p) => p.materia_id === id);
      if (item) {
        const anoMatch = item.titulo.match(/\b(20\d{2})\b/);
        const numMatch = item.titulo.match(/n[º°]\s*(\d+)/i);
        const resNorm = (item.resultado ?? '').toLowerCase();
        const situacao: PropostaItem['situacao'] =
          resNorm.includes('aprovad') || resNorm.includes('procedente')
            ? 'aprovado'
            : resNorm.includes('rejeitad') || resNorm.includes('improcedente')
              ? 'rejeitado_vetado'
              : 'tramitacao';
        return {
          fromVotacoesFallback: true,
          proposta: {
            id: item.materia_id,
            grupo: 'propostas_lei',
            sigla: item.sigla || 'MAT',
            tipo: item.sigla || 'Matéria Legislativa',
            numero: numMatch ? Number(numMatch[1]) : 0,
            ano: anoMatch ? Number(anoMatch[1]) : Number((s.data ?? '').slice(0, 4)) || 2025,
            titulo: item.titulo,
            data: s.data,
            ementa: item.ementa || item.observacao || 'Ementa registrada no SAPL.',
            autores_nomes: item.autores_nomes,
            autores_parl_ids: item.autores_parl_ids,
            tema: 'outros',
            bairro: null,
            rua: null,
            tipo_pedido_slug: null,
            tipo_pedido_label: null,
            em_tramitacao: situacao === 'tramitacao',
            situacao,
            ultima_votacao: null,
            pdf: item.pdf,
            url_sapl: item.url_sapl,
          },
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}
