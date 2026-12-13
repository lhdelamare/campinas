import type { GrupoSlug } from '../types/dados';

export interface GrupoVisual {
  slug: GrupoSlug;
  titulo: string;
  tituloCurto: string;
  descricaoCard: string;
  barColor: string;
  textColor: string;
  bgSoft: string;
  borderSoft: string;
  dotColor: string;
}

export const GRUPOS_VISUAL: Record<GrupoSlug, GrupoVisual> = {
  melhorias_bairros: {
    slug: 'melhorias_bairros',
    titulo: 'Pedidos de melhoria nos bairros',
    tituloCurto: 'Pedidos de melhoria nos bairros',
    descricaoCard:
      'Tapar buraco, podar árvore, trocar lâmpada, pintar lombada. É um pedido: a Prefeitura decide se faz.',
    barColor: '#1D63DC',
    textColor: '#1D63DC',
    bgSoft: '#EEF4FF',
    borderSoft: '#DCE7FE',
    dotColor: '#1D63DC',
  },
  perguntas_cobrancas: {
    slug: 'perguntas_cobrancas',
    titulo: 'Perguntas e cobranças',
    tituloCurto: 'Perguntas e cobranças',
    descricaoCard:
      'Pedidos de explicação à Prefeitura, audiências públicas, fiscalização e cobranças a secretarias.',
    barColor: '#D95D0D',
    textColor: '#D95D0D',
    bgSoft: '#FFF3E8',
    borderSoft: '#FDE4CC',
    dotColor: '#D95D0D',
  },
  homenagens: {
    slug: 'homenagens',
    titulo: 'Homenagens',
    tituloCurto: 'Homenagens',
    descricaoCard:
      'Parabéns, votos de pesar, título de cidadão campineiro, diplomas de mérito, nome de rua ou praça e datas comemorativas.',
    barColor: '#C81E6E',
    textColor: '#C81E6E',
    bgSoft: '#FCEBF4',
    borderSoft: '#F8D4E7',
    dotColor: '#C81E6E',
  },
  propostas_lei: {
    slug: 'propostas_lei',
    titulo: 'Propostas de lei',
    tituloCurto: 'Propostas de lei',
    descricaoCard:
      'Projetos que criam regra, programa ou obrigação na cidade (já descontando homenagens e datas).',
    barColor: '#227C4D',
    textColor: '#227C4D',
    bgSoft: '#E9F7F0',
    borderSoft: '#CBEBD9',
    dotColor: '#227C4D',
  },
  outros: {
    slug: 'outros',
    titulo: 'Outros',
    tituloCurto: 'Outros',
    descricaoCard:
      'Emendas ao orçamento ou a projetos, pareceres técnicos de comissões, vetos e atos internos da Câmara.',
    barColor: '#5B6573',
    textColor: '#4B5563',
    bgSoft: '#F2F4F7',
    borderSoft: '#E2E6EC',
    dotColor: '#5B6573',
  },
};

export const GRUPOS_ORDER: GrupoSlug[] = [
  'melhorias_bairros',
  'perguntas_cobrancas',
  'homenagens',
  'propostas_lei',
  'outros',
];

export function partyHeaderBg(partido: string): string {
  const p = (partido || '').toUpperCase().trim();
  if (p.includes('PL')) return '#EAF1FE';
  if (p.includes('PSDB')) return '#E6F4FE';
  if (p.includes('PT')) return '#FDECEF';
  if (p.includes('UNIÃO') || p.includes('UNIAO')) return '#EEF4FF';
  if (p.includes('REPUB')) return '#FEF8E4';
  if (p.includes('PV')) return '#E8F7EC';
  if (p.includes('PP')) return '#EDF0FE';
  if (p.includes('PSD')) return '#E7F5F4';
  if (p.includes('PODE')) return '#FCEEEB';
  if (p.includes('SD') || p.includes('SOLID')) return '#FFF1E5';
  if (p.includes('REDE')) return '#E6F8F0';
  if (p.includes('MDB')) return '#E8F6EE';
  if (p.includes('PSB')) return '#FEF3E6';
  if (p.includes('PSOL')) return '#FDF0F6';
  if (p.includes('PCDOB') || p.includes('PC DO B')) return '#FDECEF';
  if (p.includes('NOVO')) return '#FFF0E6';
  if (p.includes('CIDADANIA')) return '#F4EEFE';
  if (p.includes('AVANTE')) return '#FFF3E8';
  if (p.includes('PDT')) return '#EEF4FE';
  if (p.includes('PRD') || p.includes('AGIR') || p.includes('MOBILIZA')) return '#EFF3F8';
  if (p.includes('DC')) return '#F2EEFE';
  return '#F3F5F7';
}
