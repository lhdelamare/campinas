const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(n);
}

export function formatPercent(n: number): string {
  return `${n.toFixed(1).replace('.', ',')}%`;
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n || 0);
}

export function formatCurrencyCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) {
    return `R$ ${(n / 1_000_000).toFixed(2).replace('.', ',')} mi`;
  }
  if (Math.abs(n) >= 1_000) {
    return `R$ ${(n / 1_000).toFixed(1).replace('.', ',')} mil`;
  }
  return formatCurrency(n);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso;
  const [, y, m, d] = match;
  const mIdx = Number(m) - 1;
  return `${d} ${MESES_CURTOS[mIdx] ?? m} ${y}`;
}

export function formatMonth(ym: string): string {
  const [y, m] = ym.split('-');
  const mIdx = Number(m) - 1;
  return `${MESES_CURTOS[mIdx] ?? m}/${y.slice(2)}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const d = String(dt.getDate()).padStart(2, '0');
  const m = MESES_CURTOS[dt.getMonth()];
  const y = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y} às ${hh}:${mm}`;
}

export function normalizeText(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const TEMAS_LABELS: Record<string, string> = {
  infraestrutura: 'Ruas, asfalto e bueiros',
  limpeza: 'Limpeza, lixo e poda',
  iluminacao: 'Iluminação e praças',
  transito: 'Trânsito e ônibus',
  saude: 'Saúde',
  educacao: 'Escolas e creches',
  saneamento: 'Água e esgoto',
  seguranca: 'Segurança',
  orcamento: 'Dinheiro público e impostos',
  direitos: 'Direitos, cultura e esporte',
  homenagens: 'Homenagens e datas',
  outros: 'Outros assuntos',
};

export function temaLabel(slug: string): string {
  return TEMAS_LABELS[slug] ?? 'Outros assuntos';
}

export function tipoSimples(sigla: string): { label: string; explicacao: string } {
  switch (sigla) {
    case 'PL':
    case 'PLO':
    case 'PLC':
    case 'PELO':
    case 'PELOM':
    case 'PLSUB':
    case 'SUBST':
      return { label: 'Proposta de lei', explicacao: 'Texto que pode virar lei na cidade' };
    case 'PDL':
    case 'PR':
    case 'PRE':
      return { label: 'Decreto / Regra interna', explicacao: 'Decisão da Câmara ou título oficial' };
    case 'IND':
    case 'ID':
    case 'SIGAI':
      return { label: 'Indicação (pedido de serviço)', explicacao: 'Pedido oficial enviado à Prefeitura' };
    case 'REQ':
      return { label: 'Requerimento', explicacao: 'Pedido de informação, audiência, voto ou providência' };
    case 'MOC':
    case 'Moção':
      return { label: 'Moção', explicacao: 'Manifestação formal de apoio, aplauso, pesar ou repúdio' };
    case 'EMEMD':
    case 'EMPPA':
    case 'EImp':
    case 'EMIMP':
    case 'EIEXE':
      return { label: 'Mudança no orçamento', explicacao: 'Indica onde aplicar recursos da cidade' };
    case 'EMEND':
    case 'EMADI':
    case 'EMMOD':
    case 'EMSUB':
    case 'EMSUP':
    case 'EMMEN':
    case 'EMDF':
    case 'EMDA':
    case 'EMSU':
    case 'EMDS':
      return { label: 'Ajuste em projeto', explicacao: 'Altera trecho de uma proposta de lei' };
    default:
      return { label: 'Documento legislativo', explicacao: 'Registro oficial no sistema da Câmara' };
  }
}

export function situacaoMeta(situacao: string): {
  label: string;
  variant: 'success' | 'warning' | 'error' | 'neutral';
} {
  switch (situacao) {
    case 'aprovado':
      return { label: 'Aprovado', variant: 'success' };
    case 'tramitacao':
      return { label: 'Em análise', variant: 'warning' };
    case 'rejeitado_vetado':
      return { label: 'Não aprovado / Vetado', variant: 'error' };
    default:
      return { label: 'Encerrado', variant: 'neutral' };
  }
}

export function resultadoVotacaoVariant(
  resultado: string,
  natureza?: string,
): 'success' | 'warning' | 'error' | 'neutral' {
  const r = normalizeText(resultado);
  if (r.includes('aprovad') || r.includes('derrubado')) return 'success';
  if (r.includes('rejeitad') || r.includes('veto mantido')) return 'error';
  if (r.includes('adiad') || r.includes('quorum') || r.includes('retirad')) return 'warning';
  if (natureza === 'A') return 'success';
  if (natureza === 'R') return 'error';
  return 'neutral';
}

export function resolveSessaoStatus(s: {
  status?: string;
  iniciada?: boolean | null;
  finalizada?: boolean | null;
  data?: string | null;
  presentes_sessao: number[];
  presentes_ordem_dia: number[];
  ata_pdf: string | null;
}): 'agendada' | 'em_andamento' | 'nao_iniciada' | 'realizada' {
  const temPresenca = s.presentes_sessao.length > 0 || s.presentes_ordem_dia.length > 0;
  if (s.iniciada === false && s.finalizada === false && !temPresenca && !s.ata_pdf) {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const todayIso = `${y}-${m}-${d}`;
    if (s.data && s.data >= todayIso) return 'agendada';
    return 'nao_iniciada';
  }
  if (s.iniciada === true && s.finalizada === false) return 'em_andamento';
  if (s.status === 'agendada' || s.status === 'em_andamento' || s.status === 'nao_iniciada' || s.status === 'realizada') {
    return s.status;
  }
  return 'realizada';
}
