const SAPL = 'https://sapl.natal.rn.leg.br';

export const saplLinks = {
  home: `${SAPL}/`,
  parlamentares: `${SAPL}/parlamentar/`,
  parlamentar: (id: number) => `${SAPL}/parlamentar/${id}`,
  parlamentarMaterias: (id: number) => `${SAPL}/parlamentar/${id}/materias`,
  parlamentarPorTipo: (autorId: number | null | undefined, parlId: number, tipoId: number) =>
    autorId
      ? `${SAPL}/materia/pesquisar-materia?autoria__autor=${autorId}&tipo=${tipoId}`
      : `${SAPL}/parlamentar/${parlId}/materias`,
  parlamentarTodasMaterias: (autorId: number | null | undefined, parlId: number) =>
    autorId
      ? `${SAPL}/materia/pesquisar-materia?autoria__autor=${autorId}`
      : `${SAPL}/parlamentar/${parlId}/materias`,
  presencaRelatorio: `${SAPL}/sistema/relatorios/presenca`,
  sessoesGestao: `${SAPL}/sessao/pesquisar-sessao?legislatura=5`,
  sessaoResumo: (sessaoId: number) => `${SAPL}/sessao/${sessaoId}/resumo`,
  sessaoPresenca: (sessaoId: number) => `${SAPL}/sessao/${sessaoId}/presenca`,
  sessaoPresencaOrdemDia: (sessaoId: number) => `${SAPL}/sessao/${sessaoId}/presencaordemdia`,
  sessaoOrdemDia: (sessaoId: number) => `${SAPL}/sessao/${sessaoId}/ordemdia`,
  materiasTodas: `${SAPL}/materia/pesquisar-materia`,
  materiasPorTipo: (tipoId: number) => `${SAPL}/materia/pesquisar-materia?tipo=${tipoId}`,
  materiasPorEmenta: (termo: string, tipoId?: number) => {
    const params = new URLSearchParams({ ementa: termo });
    if (tipoId) params.set('tipo', String(tipoId));
    return `${SAPL}/materia/pesquisar-materia?${params.toString()}`;
  },
  materia: (materiaId: number) => `${SAPL}/materia/${materiaId}`,
};
