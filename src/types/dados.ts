export type GrupoSlug =
  | 'melhorias_bairros'
  | 'perguntas_cobrancas'
  | 'homenagens'
  | 'propostas_lei'
  | 'outros';

export interface GrupoCatalogo {
  slug: GrupoSlug;
  titulo: string;
  resumo: string;
  regra: string;
  url_sapl: string;
  total: number;
}

export type GruposContagem = Record<GrupoSlug, number>;

export interface GestaoResumoIndex {
  id: string;
  legislatura: number;
  titulo: string;
  atual: boolean;
  periodo_dados: string;
  atualizado_em: string;
  kpis: KpisGerais;
}

export interface IndexData {
  cidade: string;
  camara: string;
  gestao_atual: string;
  atualizado_em: string;
  gestoes: GestaoResumoIndex[];
}

export interface KpisGerais {
  vereadores_ativos: number;
  sessoes_total: number;
  sessoes_ordinarias_com_presenca: number;
  media_presenca_pct: number;
  total_materias: number;
  total_projetos_lei: number;
  total_requerimentos: number;
  total_homenagens: number;
  total_perguntas_cobrancas?: number;
  total_outros?: number;
  total_votacoes: number;
  total_votacoes_divergentes: number;
  divergentes_com_vereador_identificado: number;
  total_pares_repetidos?: number;
  total_pares_repetidos_3plus?: number;
}

export interface TemaCatalogo {
  slug: string;
  label: string;
  total_materias: number;
  total_projetos: number;
}

export interface BairroResumo {
  bairro: string;
  total_pedidos: number;
  top_vereadores: {
    id: number;
    nome: string;
    partido: string;
    count: number;
  }[];
  top_temas: {
    slug: string;
    count: number;
  }[];
}

export interface RuaRecorrente {
  rua: string;
  bairro: string;
  vezes: number;
  tema: string;
  vereadores_distintos: number;
  primeira_data: string | null;
  ultima_data: string | null;
  exemplos: {
    id: number;
    titulo: string;
    data: string | null;
    ementa: string;
    autor: string;
  }[];
}

export interface TopPropositor {
  id: number;
  nome: string;
  partido: string;
  foto: string | null;
  total_materias: number;
  projetos_lei: number;
  requerimentos: number;
}

export interface PedidoRepetidoOcorrencia {
  id: number;
  titulo: string;
  data: string | null;
  autor_id: number | null;
  autor_nome: string;
  autor_partido: string;
  ementa: string;
  pdf: string | null;
  url_sapl: string;
}

export interface PedidoRepetidoGrupo {
  id: string;
  rua: string;
  bairro: string;
  bairros: string[];
  tipo_slug: string;
  tipo_label: string;
  contagem: number;
  vereadores_distintos: number;
  primeira_data: string | null;
  ultima_data: string | null;
  datas: string[];
  pedidos: PedidoRepetidoOcorrencia[];
}

export interface ResumoData {
  gestao: {
    id: string;
    legislatura_numero: number;
    titulo: string;
    periodo_dados: string;
    ultima_sessao: string | null;
  };
  kpis: KpisGerais;
  grupos: GrupoCatalogo[];
  temas: TemaCatalogo[];
  bairros: BairroResumo[];
  ruas_recorrentes: RuaRecorrente[];
  pedidos_repetidos_destaque?: PedidoRepetidoGrupo[];
  top_propositores: TopPropositor[];
  votacoes_destaque: Votacao[];
  partidos_ativos: [string, number][];
}

export interface ComissaoParticipacao {
  sigla: string;
  nome: string;
  cargo: string;
  titular: boolean;
}

export interface PresencaMensal {
  mes: string;
  presente: number;
  total: number;
  pct: number;
}

export interface Vereador {
  id: number;
  autor_id: number | null;
  nome: string;
  nome_completo: string;
  sexo: string;
  ativo: boolean;
  partido: string;
  partido_nome: string;
  foto: string | null;
  email: string;
  telefone: string;
  site: string;
  biografia: string;
  cargo_mesa: string | null;
  comissoes: ComissaoParticipacao[];
  url_sapl: string;
  presenca: {
    sessoes_total: number;
    sessoes_ordem_dia_total?: number;
    presente_qualquer: number;
    presente_abertura: number;
    presente_ordem_dia: number;
    ausencias: number;
    justificativas_registradas: number;
    taxa_pct: number;
    taxa_abertura_pct?: number;
    taxa_ordem_dia_pct: number;
    taxa_uniao_pct?: number;
    primeira_presenca?: string | null;
    ultima_presenca?: string | null;
    meses_sem_presenca?: number;
    mensal: PresencaMensal[];
  };
  producao: {
    total_materias: number;
    grupos: GruposContagem;
    projetos_lei: number;
    requerimentos: number;
    emendas: number;
    pareceres: number;
    mocoes_indicacoes: number;
    outros: number;
    por_ano: Record<string, number>;
    top_temas: { slug: string; count: number }[];
    top_bairros: { bairro: string; count: number }[];
  };
  votacoes: {
    presente_ordem_dia_votacoes: number;
    votos_contrarios_declarados: number;
    abstencoes_declaradas: number;
  };
}

export interface JustificativaItem {
  parlamentar_id: number;
  sessao_id: number;
  data: string | null;
  tipo: string;
  observacao: string;
}

export interface Sessao {
  id: number;
  numero: number;
  tipo: string;
  titulo: string;
  data: string | null;
  hora_inicio: string;
  presentes_sessao: number[];
  presentes_ordem_dia: number[];
  justificativas: JustificativaItem[];
  ata_pdf: string | null;
  pauta_pdf: string | null;
  url_sapl: string;
}

export interface Votacao {
  id: number;
  data: string;
  sessao_id: number;
  sessao_titulo: string;
  ata_pdf: string | null;
  materia_id: number;
  materia_titulo: string;
  materia_sigla: string;
  materia_ementa: string;
  materia_autores: string[];
  materia_autores_parl_ids: number[];
  materia_url_sapl: string;
  materia_pdf: string | null;
  movimento: string;
  tipo_votacao: string;
  resultado: string;
  natureza: string;
  sim: number;
  nao: number;
  abstencoes: number;
  observacao: string;
  votos_sim_ids?: number[];
  votos_contrarios_ids: number[];
  abstencoes_ids: number[];
  presentes_ordem_dia_ids: number[];
  divergente: boolean;
  tema: string;
}

export interface PropostaItem {
  id: number;
  grupo: GrupoSlug;
  sigla: string;
  tipo: string;
  numero: number;
  ano: number;
  titulo: string;
  data: string | null;
  ementa: string;
  autores_nomes: string[];
  autores_parl_ids: number[];
  tema: string;
  bairro: string | null;
  rua?: string | null;
  tipo_pedido_slug?: string | null;
  tipo_pedido_label?: string | null;
  em_tramitacao: boolean;
  situacao: 'aprovado' | 'tramitacao' | 'rejeitado_vetado' | 'concluido';
  ultima_votacao: {
    votacao_id: number;
    data: string;
    resultado: string;
    sim: number;
    nao: number;
    abstencoes: number;
    observacao: string;
  } | null;
  pdf: string | null;
  url_sapl: string;
}

export interface MetadataData {
  gestao_id: string;
  atualizado_em: string;
  fonte_oficial: string;
  portal_camara: string;
  nota_metodologica: string;
  regras_grupos?: GrupoCatalogo[];
  contagens: KpisGerais;
  historico_sincronizacoes: {
    timestamp: string;
    sessoes: number;
    materias: number;
    votacoes: number;
    divergentes_identificadas: string;
  }[];
}

export interface AdminStatusResponse {
  backendAvailable: boolean;
  sync: {
    status: 'idle' | 'running' | 'success' | 'error';
    mode: string | null;
    startedAt: string | null;
    finishedAt: string | null;
    exitCode: number | null;
    logs: string[];
  };
  metadata: MetadataData | null;
  files: {
    name: string;
    sizeKb: number;
    updatedAt: string;
    url: string;
  }[];
}
