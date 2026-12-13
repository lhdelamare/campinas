import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  Fuel,
  Info,
  Mail,
  Package,
  Plane,
  Printer,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { loadGastosDetalhe } from '../lib/dataLoader';
import { formatCurrency, formatDate, formatMonth, formatNumber } from '../lib/format';
import type { GastoTotais, Vereador, VereadorGastoDetalhe } from '../types/dados';
import { Badge } from './Badge';

interface VereadorGastosSectionProps {
  vereador: Vereador;
}

type PeriodoKey = 'todos' | '2026' | '2025';
type SubTabKey = 'mensal' | 'cargos' | 'salarios' | 'operacional';

const MESES_CURTOS = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez', '13º'];

function toYm(ano: number, mes: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}`;
}

function getTotaisPeriodo(d: VereadorGastoDetalhe, periodo: PeriodoKey): GastoTotais {
  if (periodo === '2025' || periodo === '2026') {
    return d.por_ano[periodo] ?? d.totais;
  }
  return d.totais;
}

export function VereadorGastosSection({ vereador }: VereadorGastosSectionProps) {
  const [detalhe, setDetalhe] = useState<VereadorGastoDetalhe | null>(null);
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState<PeriodoKey>('todos');
  const [mesSelecionado, setMesSelecionado] = useState<string>('todos');
  const [cargoFiltro, setCargoFiltro] = useState<string>('todos');
  const [subTab, setSubTab] = useState<SubTabKey>('mensal');
  const [combLimit, setCombLimit] = useState(20);
  const [matLimit, setMatLimit] = useState(20);
  const [cargosMesLimit, setCargosMesLimit] = useState(25);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setMesSelecionado('todos');
    setCargoFiltro('todos');
    loadGastosDetalhe()
      .then((all) => {
        if (!cancelled) {
          setDetalhe(all[String(vereador.id)] ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setDetalhe(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [vereador.id]);

  // Lista de meses disponíveis no período selecionado (mais recente primeiro)
  const mesesDisponiveis = useMemo(() => {
    if (!detalhe) return [];
    const set = new Set<string>();
    const acceptAno = (ano: number) => periodo === 'todos' || ano === Number(periodo);
    for (const m of detalhe.mensal) {
      if (acceptAno(m.ano)) set.add(m.ym);
    }
    for (const c of detalhe.cargos_mensal) {
      if (acceptAno(c.ano)) set.add(c.ym);
    }
    for (const c of detalhe.combustivel_itens) {
      if (acceptAno(c.ano) && c.mes >= 1 && c.mes <= 12) set.add(toYm(c.ano, c.mes));
    }
    for (const m of detalhe.material_itens) {
      if (acceptAno(m.ano) && m.mes >= 1 && m.mes <= 12) set.add(toYm(m.ano, m.mes));
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [detalhe, periodo]);

  // Se o mês selecionado não pertence mais ao período (ex.: trocou 2026 -> 2025), limpa
  useEffect(() => {
    if (mesSelecionado !== 'todos' && !mesesDisponiveis.includes(mesSelecionado)) {
      setMesSelecionado('todos');
    }
  }, [mesesDisponiveis, mesSelecionado]);

  const ultimoMesDisponivel = mesesDisponiveis[0] ?? null;

  const filterByPeriodo = <T extends { ano: number }>(arr: T[]): T[] => {
    if (periodo === 'todos') return arr;
    const anoNum = Number(periodo);
    return arr.filter((x) => x.ano === anoNum);
  };

  const filterByPeriodoEMes = <T extends { ano: number; mes: number }>(arr: T[]): T[] => {
    const byAno = filterByPeriodo(arr);
    if (mesSelecionado === 'todos') return byAno;
    return byAno.filter((x) => toYm(x.ano, x.mes) === mesSelecionado);
  };

  const mensalFiltrado = useMemo(() => (detalhe ? filterByPeriodo(detalhe.mensal) : []), [detalhe, periodo]);

  const cargosMensalPeriodo = useMemo(
    () => (detalhe ? filterByPeriodo(detalhe.cargos_mensal) : []),
    [detalhe, periodo],
  );

  const cargosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const c of cargosMensalPeriodo) set.add(c.cargo);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [cargosMensalPeriodo]);

  const cargosMensalFiltrado = useMemo(() => {
    return cargosMensalPeriodo.filter((cm) => {
      if (mesSelecionado !== 'todos' && cm.ym !== mesSelecionado) return false;
      if (cargoFiltro !== 'todos' && cm.cargo !== cargoFiltro) return false;
      return true;
    });
  }, [cargosMensalPeriodo, mesSelecionado, cargoFiltro]);

  // Resumo por cargo recalculado dinamicamente conforme o período / mês selecionado
  const cargosCards = useMemo(() => {
    if (!detalhe) return [];
    const refMap = new Map<string, number | null | undefined>();
    const ultimoVagasMap = new Map<string, number>();
    for (const cr of detalhe.cargos_resumo) {
      refMap.set(cr.cargo, cr.referencia_oficial);
      ultimoVagasMap.set(cr.cargo, cr.vagas_ultimo);
    }

    const byCargo = new Map<
      string,
      { cargo: string; total: number; somaVagasMeses: number; meses: number; vagasNoMes: number }
    >();
    const rows = cargosMensalPeriodo.filter((cm) => mesSelecionado === 'todos' || cm.ym === mesSelecionado);
    for (const r of rows) {
      const cur = byCargo.get(r.cargo) ?? {
        cargo: r.cargo,
        total: 0,
        somaVagasMeses: 0,
        meses: 0,
        vagasNoMes: 0,
      };
      cur.total += r.total;
      cur.somaVagasMeses += r.vagas;
      cur.meses += 1;
      if (mesSelecionado !== 'todos') {
        cur.vagasNoMes += r.vagas;
      }
      byCargo.set(r.cargo, cur);
    }

    return [...byCargo.values()]
      .map((item) => ({
        ...item,
        vagasExibidas: mesSelecionado !== 'todos' ? item.vagasNoMes : (ultimoVagasMap.get(item.cargo) ?? 0),
        mediaPorVagaMes: item.somaVagasMeses > 0 ? item.total / item.somaVagasMeses : 0,
        referencia_oficial: refMap.get(item.cargo) ?? null,
      }))
      .sort((a, b) => b.total - a.total);
  }, [detalhe, cargosMensalPeriodo, mesSelecionado]);

  const salariosFiltrados = useMemo(() => {
    if (!detalhe) return [];
    const byAno = filterByPeriodo(detalhe.salarios);
    if (mesSelecionado === 'todos') return byAno;
    const [anoStr, mesStr] = mesSelecionado.split('-');
    const anoN = Number(anoStr);
    const mesN = Number(mesStr);
    // Se selecionou Dezembro, mostra também o 13º daquele ano se existir
    return byAno.filter((s) => s.ano === anoN && (s.mes === mesN || (mesN === 12 && s.mes === 13)));
  }, [detalhe, periodo, mesSelecionado]);

  const combFiltrado = useMemo(
    () => (detalhe ? filterByPeriodoEMes(detalhe.combustivel_itens) : []),
    [detalhe, periodo, mesSelecionado],
  );
  const matFiltrado = useMemo(
    () => (detalhe ? filterByPeriodoEMes(detalhe.material_itens) : []),
    [detalhe, periodo, mesSelecionado],
  );
  const honrFiltradas = useMemo(
    () => (detalhe ? filterByPeriodoEMes(detalhe.honrarias_itens) : []),
    [detalhe, periodo, mesSelecionado],
  );
  const viagFiltradas = useMemo(
    () => (detalhe ? filterByPeriodoEMes(detalhe.viagens_itens) : []),
    [detalhe, periodo, mesSelecionado],
  );
  const reproFiltrada = useMemo(
    () => (detalhe ? filterByPeriodoEMes(detalhe.reprografia_mensal) : []),
    [detalhe, periodo, mesSelecionado],
  );
  const correspFiltrada = useMemo(
    () => (detalhe ? filterByPeriodoEMes(detalhe.correspondencia_mensal) : []),
    [detalhe, periodo, mesSelecionado],
  );

  // Resumo mensal da aba operacional (combustível + material + impressões + correios + viagens + honrarias)
  const operacionalMensal = useMemo(() => {
    if (!detalhe) return [];
    const map = new Map<
      string,
      {
        ym: string;
        combustivel: number;
        litros: number;
        abastecimentos: number;
        material: number;
        retiradasMat: number;
        reprografia: number;
        correspondencia: number;
        outros: number;
        totalValor: number;
      }
    >();

    const ensure = (ym: string) => {
      let row = map.get(ym);
      if (!row) {
        row = {
          ym,
          combustivel: 0,
          litros: 0,
          abastecimentos: 0,
          material: 0,
          retiradasMat: 0,
          reprografia: 0,
          correspondencia: 0,
          outros: 0,
          totalValor: 0,
        };
        map.set(ym, row);
      }
      return row;
    };

    for (const c of filterByPeriodo(detalhe.combustivel_itens)) {
      if (c.mes < 1 || c.mes > 12) continue;
      const r = ensure(toYm(c.ano, c.mes));
      r.combustivel += c.custo_total;
      r.litros += c.litros;
      r.abastecimentos += 1;
      r.totalValor += c.custo_total;
    }
    for (const m of filterByPeriodo(detalhe.material_itens)) {
      if (m.mes < 1 || m.mes > 12) continue;
      const r = ensure(toYm(m.ano, m.mes));
      r.material += m.custo_total;
      r.retiradasMat += 1;
      r.totalValor += m.custo_total;
    }
    for (const rp of filterByPeriodo(detalhe.reprografia_mensal)) {
      if (rp.mes < 1 || rp.mes > 12) continue;
      const r = ensure(toYm(rp.ano, rp.mes));
      r.reprografia += rp.quantidade;
    }
    for (const cr of filterByPeriodo(detalhe.correspondencia_mensal)) {
      if (cr.mes < 1 || cr.mes > 12) continue;
      const r = ensure(toYm(cr.ano, cr.mes));
      r.correspondencia += cr.quantidade;
    }
    for (const v of filterByPeriodo(detalhe.viagens_itens)) {
      if (v.mes < 1 || v.mes > 12) continue;
      const r = ensure(toYm(v.ano, v.mes));
      r.outros += v.valor_total;
      r.totalValor += v.valor_total;
    }
    for (const h of filterByPeriodo(detalhe.honrarias_itens)) {
      if (h.mes < 1 || h.mes > 12) continue;
      const r = ensure(toYm(h.ano, h.mes));
      r.outros += h.valor_total;
      r.totalValor += h.valor_total;
    }

    return [...map.values()].sort((a, b) => b.ym.localeCompare(a.ym));
  }, [detalhe, periodo]);

  // Navegação anterior/próximo mês (mesesDisponiveis está em ordem decrescente: índice 0 = mais recente)
  const mesIndex = mesSelecionado === 'todos' ? -1 : mesesDisponiveis.indexOf(mesSelecionado);
  const irMesAnterior = () => {
    if (mesesDisponiveis.length === 0) return;
    if (mesIndex === -1) {
      setMesSelecionado(mesesDisponiveis[0]);
    } else if (mesIndex < mesesDisponiveis.length - 1) {
      setMesSelecionado(mesesDisponiveis[mesIndex + 1]);
    }
  };
  const irProximoMes = () => {
    if (mesIndex > 0) {
      setMesSelecionado(mesesDisponiveis[mesIndex - 1]);
    }
  };

  // Totais dos 4 KPIs (acompanham o mês selecionado quando ativo!)
  const kpiTotais = useMemo(() => {
    if (!detalhe) return null;
    if (mesSelecionado === 'todos') {
      const tot = getTotaisPeriodo(detalhe, periodo);
      return {
        total_geral: tot.total_geral,
        total_gabinete: tot.total_gabinete,
        funcionarios: tot.funcionarios,
        subsidio_bruto: tot.subsidio_bruto,
        combustivel: tot.combustivel,
        combustivel_litros: tot.combustivel_litros,
        material: tot.material,
        honrarias: tot.honrarias,
        viagens: tot.viagens,
        reprografia_qtd: tot.reprografia_qtd,
        correspondencia_qtd: tot.correspondencia_qtd,
        vagas: detalhe.vagas_atual,
      };
    }
    const rowMes = detalhe.mensal.find((m) => m.ym === mesSelecionado);
    const combTotal = combFiltrado.reduce((acc, x) => acc + x.custo_total, 0);
    const combLitros = combFiltrado.reduce((acc, x) => acc + x.litros, 0);
    const matTotal = matFiltrado.reduce((acc, x) => acc + x.custo_total, 0);
    const honrTotal = honrFiltradas.reduce((acc, x) => acc + x.valor_total, 0);
    const viagTotal = viagFiltradas.reduce((acc, x) => acc + x.valor_total, 0);
    const reproQtd = reproFiltrada.reduce((acc, x) => acc + x.quantidade, 0);
    const correspQtd = correspFiltrada.reduce((acc, x) => acc + x.quantidade, 0);
    const funcTotal = rowMes?.funcionarios ?? cargosMensalFiltrado.reduce((acc, x) => acc + x.total, 0);
    const subBruto = rowMes?.subsidio_bruto ?? 0;
    const totalGab = funcTotal + combTotal + matTotal + honrTotal + viagTotal;
    return {
      total_geral: rowMes?.total_geral ?? totalGab + subBruto,
      total_gabinete: rowMes?.total_gabinete ?? totalGab,
      funcionarios: funcTotal,
      subsidio_bruto: subBruto,
      combustivel: combTotal,
      combustivel_litros: combLitros,
      material: matTotal,
      honrarias: honrTotal,
      viagens: viagTotal,
      reprografia_qtd: reproQtd,
      correspondencia_qtd: correspQtd,
      vagas: rowMes?.vagas ?? cargosMensalFiltrado.reduce((acc, x) => acc + x.vagas, 0),
    };
  }, [
    detalhe,
    periodo,
    mesSelecionado,
    combFiltrado,
    matFiltrado,
    honrFiltradas,
    viagFiltradas,
    reproFiltrada,
    correspFiltrada,
    cargosMensalFiltrado,
  ]);

  if (loading) {
    return (
      <section
        id="gastos"
        className="bg-white border border-slate-200/90 rounded-3xl p-6 animate-pulse flex flex-col gap-4"
      >
        <div className="h-7 w-64 bg-slate-100 rounded-xl" />
        <div className="h-32 w-full bg-slate-100 rounded-2xl" />
      </section>
    );
  }

  if (!detalhe || detalhe.totais.total_geral === 0 || !kpiTotais) {
    return (
      <section
        id="gastos"
        className="bg-slate-50 border border-slate-200/80 rounded-3xl p-6 flex flex-col gap-2"
      >
        <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
          <Wallet className="w-5 h-5 text-blue-600" />
          <span>Gastos do gabinete e salário</span>
        </h2>
        <p className="font-body text-body-sm text-slate-600">
          Não há registros de gastos de gabinete ou folha de pagamento para {vereador.nome} em 2025–2026 no Portal da
          Transparência.
        </p>
      </section>
    );
  }

  const opTotal = kpiTotais.combustivel + kpiTotais.material + kpiTotais.honrarias + kpiTotais.viagens;
  const maxMesTotal = Math.max(...mensalFiltrado.map((m) => m.total_geral), 1);
  const labelPeriodoAtivo =
    mesSelecionado !== 'todos'
      ? formatMonth(mesSelecionado)
      : periodo === 'todos'
        ? '2025–2026'
        : periodo;

  const somaCargosFiltrados = cargosMensalFiltrado.reduce((acc, x) => acc + x.total, 0);
  const somaVagasCargosFiltrados = cargosMensalFiltrado.reduce((acc, x) => acc + x.vagas, 0);
  const somaCombLitros = combFiltrado.reduce((acc, x) => acc + x.litros, 0);
  const somaCombCusto = combFiltrado.reduce((acc, x) => acc + x.custo_total, 0);
  const somaMatCusto = matFiltrado.reduce((acc, x) => acc + x.custo_total, 0);

  // Componente reutilizável de barra de filtro de mês (usado no topo e destacado dentro das abas de detalhe)
  const renderSeletorMes = (compact = false) => (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-xs">
        <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
        <label htmlFor={compact ? 'gastos-mes-aba' : 'gastos-mes-topo'} className="sr-only">
          Filtrar por mês
        </label>
        <select
          id={compact ? 'gastos-mes-aba' : 'gastos-mes-topo'}
          value={mesSelecionado}
          onChange={(e) => {
            setMesSelecionado(e.target.value);
            setCombLimit(20);
            setMatLimit(20);
            setCargosMesLimit(25);
          }}
          className="bg-transparent border-0 font-mono text-[12px] font-semibold text-slate-900 focus:outline-none pr-1 cursor-pointer"
        >
          <option value="todos">
            Todos os meses ({mesesDisponiveis.length})
          </option>
          {mesesDisponiveis.map((ym) => (
            <option key={ym} value={ym}>
              {formatMonth(ym)}
            </option>
          ))}
        </select>
      </div>

      {mesesDisponiveis.length > 0 && (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={irMesAnterior}
            disabled={mesIndex === mesesDisponiveis.length - 1}
            title="Mês anterior"
            className="p-1.5 rounded-full border border-slate-200 bg-white text-slate-700 hover:border-slate-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={irProximoMes}
            disabled={mesIndex <= 0}
            title="Próximo mês"
            className="p-1.5 rounded-full border border-slate-200 bg-white text-slate-700 hover:border-slate-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {mesSelecionado === 'todos' && ultimoMesDisponivel && (
        <button
          type="button"
          onClick={() => setMesSelecionado(ultimoMesDisponivel)}
          className="px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100/80 border border-blue-200/70 font-label text-[11.5px] font-semibold text-blue-700 transition-colors"
        >
          Ver último mês ({formatMonth(ultimoMesDisponivel)})
        </button>
      )}

      {mesSelecionado !== 'todos' && (
        <button
          type="button"
          onClick={() => setMesSelecionado('todos')}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 font-label text-[11.5px] font-semibold text-slate-700 transition-colors"
        >
          <X className="w-3 h-3" />
          <span>Ver todos os meses</span>
        </button>
      )}
    </div>
  );

  return (
    <section
      id="gastos"
      className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
    >
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-blue-600" />
              <span>Gastos do gabinete e salário</span>
            </h2>
            {detalhe.posicao_ativos != null && (
              <Link to="/gastos">
                <Badge variant="neutral" dot={false}>
                  #{detalhe.posicao_ativos}º no ranking de gastos
                </Badge>
              </Link>
            )}
          </div>
          <p className="font-body text-body-sm text-slate-600">
            Dados oficiais do Portal da Transparência da Câmara de Campinas. Escolha o ano ou filtre um{' '}
            <strong className="text-slate-900">mês específico</strong> para ver quanto custou cada cargo e cada despesa
            naquele mês.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/gastos"
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100/80 font-label text-label-sm font-semibold text-blue-700 transition-colors"
          >
            <span>Ver ranking completo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <a
            href={detalhe.url_transparencia}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-600 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Fonte oficial</span>
          </a>
        </div>
      </div>

      {/* Barra de filtros: Período (ano) + Mês específico */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3">
        <div className="inline-flex items-center gap-1 bg-white border border-slate-200/80 p-1 rounded-full">
          {(
            [
              ['todos', '2025 + 2026'],
              ['2026', '2026'],
              ['2025', '2025'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPeriodo(k)}
              className={`px-3.5 py-1.5 rounded-full font-mono text-[12px] transition-colors ${
                periodo === k ? 'bg-slate-900 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {renderSeletorMes(false)}
      </div>

      {/* 4 KPI cards (acompanham o mês ou período selecionado) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 text-white rounded-2xl p-4 flex flex-col gap-0.5">
          <span className="font-label text-[10.5px] uppercase tracking-wider text-emerald-300">
            Total ({labelPeriodoAtivo})
          </span>
          <span className="font-headline text-[21px] font-bold tabular-nums">
            {formatCurrency(kpiTotais.total_geral)}
          </span>
          <span className="font-body text-[11.5px] text-slate-300">
            Gabinete: {formatCurrency(kpiTotais.total_gabinete)}
          </span>
        </div>

        <div className="bg-blue-50/70 border border-blue-200/70 rounded-2xl p-4 flex flex-col gap-0.5">
          <span className="font-label text-[10.5px] uppercase tracking-wider text-blue-800">
            Assessores ({labelPeriodoAtivo})
          </span>
          <span className="font-headline text-[20px] font-bold text-blue-950 tabular-nums">
            {formatCurrency(kpiTotais.funcionarios)}
          </span>
          <span className="font-body text-[11.5px] text-blue-900/75">
            {kpiTotais.vagas} {kpiTotais.vagas === 1 ? 'vaga ocupada' : 'vagas ocupadas'}
            {mesSelecionado === 'todos' ? ' no último mês' : ` em ${labelPeriodoAtivo}`}
          </span>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-2xl p-4 flex flex-col gap-0.5">
          <span className="font-label text-[10.5px] uppercase tracking-wider text-emerald-800">
            Subsídio ({labelPeriodoAtivo})
          </span>
          <span className="font-headline text-[20px] font-bold text-emerald-950 tabular-nums">
            {formatCurrency(kpiTotais.subsidio_bruto)}
          </span>
          <span className="font-body text-[11.5px] text-emerald-900/75">
            Último: {formatCurrency(detalhe.ultimo_salario_bruto)} bruto
          </span>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-4 flex flex-col gap-0.5">
          <span className="font-label text-[10.5px] uppercase tracking-wider text-amber-900">
            Combustível e material
          </span>
          <span className="font-headline text-[20px] font-bold text-amber-950 tabular-nums">
            {formatCurrency(opTotal)}
          </span>
          <span className="font-body text-[11.5px] text-amber-900/80">
            {formatNumber(Math.round(kpiTotais.combustivel_litros))} L · {formatNumber(kpiTotais.reprografia_qtd)} cópias
          </span>
        </div>
      </div>

      {/* Sub-abas detalhadas */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" role="tablist">
        {(
          [
            ['mensal', `Resumo mensal (${mensalFiltrado.length})`],
            ['cargos', `Assessores por cargo (${cargosCards.length})`],
            ['salarios', `Salário do vereador (${salariosFiltrados.length})`],
            ['operacional', `Combustível, material e outros (${combFiltrado.length + matFiltrado.length})`],
          ] as [SubTabKey, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={subTab === k}
            onClick={() => setSubTab(k)}
            className={`shrink-0 px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
              subTab === k
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ABA 1: RESUMO MENSAL */}
      {subTab === 'mensal' && (
        <div className="flex flex-col gap-5">
          {mensalFiltrado.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="font-body text-[12px] text-slate-500">
                Toque em qualquer mês no gráfico ou na tabela para filtrar os detalhes (assessores, combustível e
                material) daquele mês.
              </p>
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[520px] flex items-end gap-2 h-36 pt-4">
                  {[...mensalFiltrado].reverse().map((m) => {
                    const pct = (m.total_geral / maxMesTotal) * 100;
                    const active = mesSelecionado === m.ym;
                    return (
                      <button
                        key={m.ym}
                        type="button"
                        onClick={() => setMesSelecionado(active ? 'todos' : m.ym)}
                        className="flex-1 flex flex-col items-center gap-1 group cursor-pointer"
                        title={`${formatMonth(m.ym)}: ${formatCurrency(m.total_geral)} (Assessores: ${formatCurrency(m.funcionarios)}, Subsídio: ${formatCurrency(m.subsidio_bruto)}, Combustível: ${formatCurrency(m.combustivel)}) — clique para filtrar este mês`}
                      >
                        <span
                          className={`font-mono text-[9.5px] tabular-nums ${
                            active ? 'text-blue-700 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {Math.round(m.total_geral / 1000)}k
                        </span>
                        <div
                          className={`w-full h-24 rounded-xl flex items-end overflow-hidden p-0.5 transition-colors ${
                            active ? 'bg-blue-100 ring-2 ring-blue-600' : 'bg-slate-100 group-hover:bg-slate-200/70'
                          }`}
                        >
                          <div
                            className={`w-full rounded-lg transition-colors ${
                              active ? 'bg-blue-700' : 'bg-[#1D63DC] group-hover:bg-blue-700'
                            }`}
                            style={{ height: `${Math.max(pct, 8)}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono text-[10px] ${
                            active ? 'text-blue-700 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {formatMonth(m.ym)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Painel de detalhes gerais do mês selecionado */}
          {mesSelecionado !== 'todos' && (
            <div
              id="gastos-detalhe-mes"
              className="bg-slate-50/90 border border-blue-200/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 scroll-mt-24"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
                <div className="flex flex-col">
                  <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-blue-700">
                    Detalhes gerais do mês
                  </span>
                  <h3 className="font-headline text-title-lg font-bold text-slate-950">
                    {formatMonth(mesSelecionado)} · Total {formatCurrency(kpiTotais.total_geral)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMesSelecionado('todos')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:border-slate-400 font-label text-[11.5px] font-semibold text-slate-700 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Fechar detalhes</span>
                </button>
              </div>

              {/* 1. Assessores por cargo no mês */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-headline text-[14px] font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-600" />
                    <span>Assessores por cargo ({cargosCards.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setSubTab('cargos')}
                    className="font-label text-[11.5px] font-semibold text-blue-700 hover:underline"
                  >
                    Abrir aba de assessores →
                  </button>
                </div>

                {cargosCards.length === 0 ? (
                  <p className="font-body text-[12.5px] text-slate-500">
                    Sem registro de assessores neste mês.
                  </p>
                ) : (
                  <div className="overflow-x-auto bg-white border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                          <th className="py-2 px-3">Cargo</th>
                          <th className="py-2 px-2.5 text-center">Vagas</th>
                          <th className="py-2 px-2.5 text-right">Média / assessor</th>
                          <th className="py-2 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[12px]">
                        {cargosCards.map((c) => (
                          <tr key={c.cargo}>
                            <td className="py-2 px-3 font-body font-medium text-slate-900">{c.cargo}</td>
                            <td className="py-2 px-2.5 text-center font-mono text-slate-700">{c.vagasExibidas}</td>
                            <td className="py-2 px-2.5 text-right font-mono text-emerald-800 whitespace-nowrap">
                              {formatCurrency(c.mediaPorVagaMes)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {formatCurrency(c.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-slate-200 bg-slate-50/80 font-mono text-[11.5px] font-bold text-slate-950">
                          <td className="py-2 px-3">Total assessores</td>
                          <td className="py-2 px-2.5 text-center">{kpiTotais.vagas}</td>
                          <td className="py-2 px-2.5 text-right text-emerald-800">
                            {kpiTotais.vagas > 0 ? formatCurrency(kpiTotais.funcionarios / kpiTotais.vagas) : '—'}
                          </td>
                          <td className="py-2 px-3 text-right">{formatCurrency(kpiTotais.funcionarios)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              {/* 2. Salário do vereador no mês */}
              <div className="flex flex-col gap-2">
                <h4 className="font-headline text-[14px] font-bold text-slate-900 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-emerald-600" />
                  <span>Salário do vereador</span>
                </h4>
                {salariosFiltrados.length === 0 ? (
                  <p className="font-body text-[12.5px] text-slate-500">
                    Folha salarial ainda não publicada ou sem lançamento para este mês.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {salariosFiltrados.map((s) => (
                      <div
                        key={`${s.ano}-${s.mes}`}
                        className="bg-white border border-slate-200/80 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[12px]"
                      >
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">
                            {MESES_CURTOS[s.mes] ?? s.mes}/{s.ano}
                            {s.mes === 13 ? ' (13º salário)' : ''}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Bruto: {formatCurrency(s.bruto)} · Desc.: -{formatCurrency(s.descontos_legais)}
                          </span>
                        </div>
                        <span className="font-bold text-emerald-800 text-[13px]">
                          Líq. {formatCurrency(s.liquido)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Combustível, material, cópias e outras despesas do mês */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-headline text-[14px] font-bold text-slate-900 flex items-center gap-1.5">
                    <Fuel className="w-4 h-4 text-amber-600" />
                    <span>Combustível, material e outras despesas</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setSubTab('operacional')}
                    className="font-label text-[11.5px] font-semibold text-blue-700 hover:underline"
                  >
                    Ver todos os lançamentos →
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3">
                    <span className="font-label text-[10.5px] text-slate-500 block">Combustível</span>
                    <span className="font-mono text-[13px] font-bold text-slate-900 block">
                      {formatCurrency(kpiTotais.combustivel)}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-500">
                      {formatNumber(Math.round(kpiTotais.combustivel_litros))} L ({combFiltrado.length} abast.)
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3">
                    <span className="font-label text-[10.5px] text-slate-500 block">Material escritório</span>
                    <span className="font-mono text-[13px] font-bold text-slate-900 block">
                      {formatCurrency(kpiTotais.material)}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-500">{matFiltrado.length} retiradas</span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3">
                    <span className="font-label text-[10.5px] text-slate-500 block">Impressões / Cópias</span>
                    <span className="font-mono text-[13px] font-bold text-slate-900 block">
                      {formatNumber(kpiTotais.reprografia_qtd)}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-500">
                      {kpiTotais.correspondencia_qtd} correspond.
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-xl p-3">
                    <span className="font-label text-[10.5px] text-slate-500 block">Viagens / Honrarias</span>
                    <span className="font-mono text-[13px] font-bold text-slate-900 block">
                      {formatCurrency(kpiTotais.viagens + kpiTotais.honrarias)}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-500">
                      {viagFiltradas.length + honrFiltradas.length} registros
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-2.5">Mês</th>
                  <th className="py-2.5 px-2 text-center">Vagas</th>
                  <th className="py-2.5 px-2 text-right">Assessores</th>
                  <th className="py-2.5 px-2 text-right">Subsídio</th>
                  <th className="py-2.5 px-2 text-right">Combustível</th>
                  <th className="py-2.5 px-2 text-right">Outros</th>
                  <th className="py-2.5 px-2 text-right">Total</th>
                  <th className="py-2.5 px-2.5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11.5px]">
                {mensalFiltrado.map((m) => {
                  const active = mesSelecionado === m.ym;
                  return (
                    <tr
                      key={m.ym}
                      className={active ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-2.5 px-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {formatMonth(m.ym)}
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-600">{m.vagas}</td>
                      <td className="py-2.5 px-2 text-right text-blue-800 whitespace-nowrap">
                        {formatCurrency(m.funcionarios)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-emerald-800 whitespace-nowrap">
                        {formatCurrency(m.subsidio_bruto)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(m.combustivel)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(m.material + m.honrarias + m.viagens)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-slate-950 whitespace-nowrap">
                        {formatCurrency(m.total_geral)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (active) {
                              setMesSelecionado('todos');
                            } else {
                              setMesSelecionado(m.ym);
                              requestAnimationFrame(() => {
                                document
                                  .getElementById('gastos-detalhe-mes')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                              });
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          }`}
                        >
                          {active ? 'Fechar' : 'Ver detalhes'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 2: ASSESSORES POR CARGO */}
      {subTab === 'cargos' && (
        <div className="flex flex-col gap-4">
          {/* Barra de filtros dedicada da aba Assessores por cargo */}
          <div className="flex flex-col gap-3 bg-blue-50/50 border border-blue-200/70 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 font-label text-[12px] font-bold text-blue-950">
                <Filter className="w-3.5 h-3.5 text-blue-700" />
                <span>
                  Filtrar assessores por mês e cargo{' '}
                  {mesSelecionado !== 'todos' && (
                    <span className="font-mono text-blue-700">· Exibindo {formatMonth(mesSelecionado)}</span>
                  )}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-xs">
                <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <label htmlFor="gastos-cargo-filtro" className="sr-only">
                  Filtrar por cargo
                </label>
                <select
                  id="gastos-cargo-filtro"
                  value={cargoFiltro}
                  onChange={(e) => {
                    setCargoFiltro(e.target.value);
                    setCargosMesLimit(25);
                  }}
                  className="bg-transparent border-0 font-label text-[12px] text-slate-800 focus:outline-none max-w-[240px] cursor-pointer"
                >
                  <option value="todos">Todos os cargos ({cargosDisponiveis.length})</option>
                  {cargosDisponiveis.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {renderSeletorMes(true)}
          </div>

          <div className="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-3.5 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="font-body text-[12.5px] text-slate-700 leading-relaxed">
              O Portal da Transparência divulga por gabinete o gasto mensal e o número de vagas ocupadas por cargo. A
              média por assessor divide o total gasto no cargo pelo número de vagas naquele mês. A lista nominal dos
              comissionados da Câmara está em{' '}
              <Link to="/gastos" className="text-blue-700 font-semibold hover:underline">
                Gastos → Folha de assessores
              </Link>
              .
            </p>
          </div>

          {/* Cards de resumo por cargo (filtrados pelo mês selecionado ou pelo período) */}
          {cargosCards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cargosCards
                .filter((c) => cargoFiltro === 'todos' || c.cargo === cargoFiltro)
                .map((c) => (
                  <div
                    key={c.cargo}
                    className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-[12px] font-bold text-slate-900 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="leading-snug">{c.cargo}</span>
                      </span>
                      <span className="font-headline text-[20px] font-bold text-blue-800 tabular-nums">
                        {formatCurrency(c.total)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {mesSelecionado !== 'todos'
                          ? `Total em ${formatMonth(mesSelecionado)} · ${c.vagasExibidas} ${c.vagasExibidas === 1 ? 'vaga' : 'vagas'}`
                          : `Acumulado (${c.meses} ${c.meses === 1 ? 'mês' : 'meses'}) · ${c.vagasExibidas} ${c.vagasExibidas === 1 ? 'vaga' : 'vagas'} no último mês`}
                      </span>
                    </div>

                    <div className="pt-2 mt-1 border-t border-slate-200/70 flex flex-col gap-0.5 font-mono text-[11px]">
                      <span className="text-emerald-800 font-semibold">
                        ~{formatCurrency(c.mediaPorVagaMes)} / assessor por mês
                      </span>
                      {c.referencia_oficial != null && (
                        <span className="text-slate-500">
                          Salário-base ref.: {formatCurrency(c.referencia_oficial)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* Tabela mês × cargo com Média por assessor e rodapé de soma */}
          {cargosMensalFiltrado.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 text-center font-body text-body-sm text-slate-500">
              Nenhum registro de assessores encontrado para esse filtro.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-label text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3.5">Mês</th>
                    <th className="py-2.5 px-3">Cargo no gabinete</th>
                    <th className="py-2.5 px-3 text-center">Vagas</th>
                    <th className="py-2.5 px-3 text-right">Média / assessor</th>
                    <th className="py-2.5 px-3.5 text-right">Total no mês</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-body text-body-sm">
                  {cargosMensalFiltrado.slice(0, cargosMesLimit).map((cm, idx) => {
                    const mediaVaga = cm.vagas > 0 ? cm.total / cm.vagas : cm.total;
                    return (
                      <tr key={`${cm.ym}-${cm.cargo}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5 font-mono text-[12px] text-slate-600 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setMesSelecionado(mesSelecionado === cm.ym ? 'todos' : cm.ym)}
                            className="hover:text-blue-700 hover:underline"
                            title="Clique para filtrar este mês"
                          >
                            {formatMonth(cm.ym)}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{cm.cargo}</td>
                        <td className="py-2.5 px-3 text-center font-mono text-[12px] text-slate-700">{cm.vagas}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-[12px] text-emerald-800 whitespace-nowrap">
                          {formatCurrency(mediaVaga)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(cm.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50/90 font-mono text-[12px] font-bold text-slate-950">
                    <td colSpan={2} className="py-2.5 px-3.5">
                      Total filtrado ({cargosMensalFiltrado.length}{' '}
                      {cargosMensalFiltrado.length === 1 ? 'linha' : 'linhas'})
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {mesSelecionado !== 'todos' ? somaVagasCargosFiltrados : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-800">
                      {somaVagasCargosFiltrados > 0
                        ? formatCurrency(somaCargosFiltrados / somaVagasCargosFiltrados)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-right">{formatCurrency(somaCargosFiltrados)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {cargosMensalFiltrado.length > cargosMesLimit && (
            <button
              type="button"
              onClick={() => setCargosMesLimit((n) => n + 30)}
              className="self-center px-5 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-800 transition-colors"
            >
              Ver mais linhas ({cargosMensalFiltrado.length - cargosMesLimit} restantes)
            </button>
          )}
        </div>
      )}

      {/* ABA 3: SALÁRIO DO VEREADOR */}
      {subTab === 'salarios' && (
        <div className="flex flex-col gap-3">
          {mesSelecionado !== 'todos' && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/60 border border-emerald-200/70 rounded-2xl px-4 py-2.5 text-[12.5px]">
              <span className="font-body text-emerald-950">
                Filtrado para <strong>{formatMonth(mesSelecionado)}</strong>
              </span>
              <button
                type="button"
                onClick={() => setMesSelecionado('todos')}
                className="font-label text-[12px] font-semibold text-emerald-800 hover:underline"
              >
                Mostrar todos os meses da folha
              </button>
            </div>
          )}

          {salariosFiltrados.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 text-center font-body text-body-sm text-slate-500">
              Nenhum pagamento registrado na folha para {labelPeriodoAtivo}.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-label text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3.5">Competência</th>
                    <th className="py-2.5 px-3 text-right">Bruto</th>
                    <th className="py-2.5 px-3 text-right">Eventuais / 13º</th>
                    <th className="py-2.5 px-3 text-right">Auxílios</th>
                    <th className="py-2.5 px-3 text-right">Descontos</th>
                    <th className="py-2.5 px-3.5 text-right">Líquido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[12px]">
                  {salariosFiltrados.map((s) => (
                    <tr key={`${s.ano}-${s.mes}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3.5 font-semibold text-slate-900">
                        {MESES_CURTOS[s.mes] ?? s.mes}/{s.ano}
                        {s.mes === 13 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px]">
                            13º salário
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-900">{formatCurrency(s.bruto)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {formatCurrency(s.eventuais + s.ferias + s.antecipacao_13)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{formatCurrency(s.auxilios)}</td>
                      <td className="py-2.5 px-3 text-right text-rose-700">-{formatCurrency(s.descontos_legais)}</td>
                      <td className="py-2.5 px-3.5 text-right font-bold text-emerald-800">
                        {formatCurrency(s.liquido)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ABA 4: COMBUSTÍVEL, MATERIAL, IMPRESSÕES, CORREIOS, VIAGENS E HONRARIAS */}
      {subTab === 'operacional' && (
        <div className="flex flex-col gap-5">
          {/* Barra de filtro de mês da aba operacional */}
          <div className="flex flex-col gap-2.5 bg-amber-50/50 border border-amber-200/70 rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 font-label text-[12px] font-bold text-amber-950">
              <Filter className="w-3.5 h-3.5 text-amber-700" />
              <span>
                Filtrar combustível, material e despesas por mês{' '}
                {mesSelecionado !== 'todos' && (
                  <span className="font-mono text-amber-800">· Exibindo {formatMonth(mesSelecionado)}</span>
                )}
              </span>
            </div>
            {renderSeletorMes(true)}
          </div>

          {/* Resumo de quantidades (acompanha o mês selecionado!) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
              <span className="font-label text-[11px] text-slate-500 flex items-center gap-1">
                <Fuel className="w-3.5 h-3.5 text-amber-600" />
                Combustível ({labelPeriodoAtivo})
              </span>
              <span className="font-headline text-[17px] font-bold text-slate-900 block mt-0.5 tabular-nums">
                {formatCurrency(kpiTotais.combustivel)}
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {formatNumber(Math.round(kpiTotais.combustivel_litros))} litros ({combFiltrado.length} abast.)
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
              <span className="font-label text-[11px] text-slate-500 flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-slate-600" />
                Material ({labelPeriodoAtivo})
              </span>
              <span className="font-headline text-[17px] font-bold text-slate-900 block mt-0.5 tabular-nums">
                {formatCurrency(kpiTotais.material)}
              </span>
              <span className="font-mono text-[11px] text-slate-500">{matFiltrado.length} retiradas</span>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
              <span className="font-label text-[11px] text-slate-500 flex items-center gap-1">
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                Impressões ({labelPeriodoAtivo})
              </span>
              <span className="font-headline text-[17px] font-bold text-slate-900 block mt-0.5 tabular-nums">
                {formatNumber(kpiTotais.reprografia_qtd)}
              </span>
              <span className="font-mono text-[11px] text-slate-500">{reproFiltrada.length} registros</span>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
              <span className="font-label text-[11px] text-slate-500 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-600" />
                Correspondências
              </span>
              <span className="font-headline text-[17px] font-bold text-slate-900 block mt-0.5 tabular-nums">
                {formatNumber(kpiTotais.correspondencia_qtd)}
              </span>
              <span className="font-mono text-[11px] text-slate-500">{correspFiltrada.length} registros</span>
            </div>
          </div>

          {/* Tabela comparativa mês a mês (quando está em "Todos os meses", facilita ver o gasto mensal de cada item e clicar para abrir) */}
          {mesSelecionado === 'todos' && operacionalMensal.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-headline text-title-md font-bold text-slate-900">
                  Quanto gastou por mês (combustível, material e cópias)
                </h3>
                <span className="font-body text-[12px] text-slate-500">
                  Clique em um mês para ver apenas os lançamentos daquele mês
                </span>
              </div>
              <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-label text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3.5">Mês</th>
                      <th className="py-2.5 px-3 text-right">Combustível</th>
                      <th className="py-2.5 px-3 text-right">Litros</th>
                      <th className="py-2.5 px-3 text-right">Material</th>
                      <th className="py-2.5 px-3 text-right">Viag./Honr.</th>
                      <th className="py-2.5 px-3 text-right">Cópias</th>
                      <th className="py-2.5 px-3.5 text-right">Total (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[12px]">
                    {operacionalMensal.map((row) => (
                      <tr
                        key={row.ym}
                        onClick={() => setMesSelecionado(row.ym)}
                        className="hover:bg-amber-50/50 cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-3.5 font-semibold text-blue-700 hover:underline whitespace-nowrap">
                          {formatMonth(row.ym)}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-900 whitespace-nowrap">
                          {formatCurrency(row.combustivel)}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600 whitespace-nowrap">
                          {row.litros > 0 ? `${row.litros.toFixed(1).replace('.', ',')} L` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-800 whitespace-nowrap">
                          {formatCurrency(row.material)}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600 whitespace-nowrap">
                          {row.outros > 0 ? formatCurrency(row.outros) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600 whitespace-nowrap">
                          {row.reprografia > 0 ? formatNumber(row.reprografia) : '—'}
                        </td>
                        <td className="py-2 px-3.5 text-right font-bold text-slate-950 whitespace-nowrap">
                          {formatCurrency(row.totalValor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Viagens e Honrarias (se houver) */}
          {viagFiltradas.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-headline text-title-md font-bold text-slate-900 flex items-center gap-1.5">
                <Plane className="w-4 h-4 text-blue-600" />
                Viagens e hospedagens ({viagFiltradas.length})
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                {viagFiltradas.map((v, i) => (
                  <div key={i} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-body-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{v.evento}</p>
                      <p className="font-mono text-[11.5px] text-slate-500">
                        {formatDate(v.data_inicio)}
                        {v.local ? ` · ${v.local}` : ''}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(v.valor_total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {honrFiltradas.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-headline text-title-md font-bold text-slate-900 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-pink-600" />
                Despesas com honrarias ({honrFiltradas.length})
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                {honrFiltradas.map((h, i) => (
                  <div key={i} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-body-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{h.nome}</p>
                      <p className="font-mono text-[11.5px] text-slate-500">
                        {formatDate(h.data)} · Qtd: {h.quantidade}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(h.valor_total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Abastecimentos */}
          {combFiltrado.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <h3 className="font-headline text-title-md font-bold text-slate-900 flex items-center gap-1.5">
                <Fuel className="w-4 h-4 text-amber-600" />
                Abastecimentos de combustível — {labelPeriodoAtivo} ({combFiltrado.length})
              </h3>
              <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-label text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3.5">Data</th>
                      <th className="py-2.5 px-3">Tipo</th>
                      <th className="py-2.5 px-3 text-right">Litros</th>
                      <th className="py-2.5 px-3 text-right">Preço/L</th>
                      <th className="py-2.5 px-3.5 text-right">Custo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[12px]">
                    {combFiltrado.slice(0, combLimit).map((c, i) => (
                      <tr key={i} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3.5 text-slate-700">{formatDate(c.data)}</td>
                        <td className="py-2 px-3 font-body text-slate-800">{c.tipo}</td>
                        <td className="py-2 px-3 text-right text-slate-700">
                          {c.litros.toFixed(2).replace('.', ',')} L
                        </td>
                        <td className="py-2 px-3 text-right text-slate-500">{formatCurrency(c.preco_litro)}</td>
                        <td className="py-2 px-3.5 text-right font-bold text-slate-900">
                          {formatCurrency(c.custo_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50/90 font-mono text-[12px] font-bold text-slate-950">
                      <td colSpan={2} className="py-2.5 px-3.5">
                        Total ({combFiltrado.length}{' '}
                        {combFiltrado.length === 1 ? 'abastecimento' : 'abastecimentos'})
                      </td>
                      <td className="py-2.5 px-3 text-right">{somaCombLitros.toFixed(2).replace('.', ',')} L</td>
                      <td className="py-2.5 px-3 text-right text-slate-500">
                        {somaCombLitros > 0 ? formatCurrency(somaCombCusto / somaCombLitros) : '—'}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">{formatCurrency(somaCombCusto)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {combFiltrado.length > combLimit && (
                <button
                  type="button"
                  onClick={() => setCombLimit((n) => n + 25)}
                  className="self-center px-5 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-800"
                >
                  Carregar mais abastecimentos ({combFiltrado.length - combLimit} restantes)
                </button>
              )}
            </div>
          )}

          {/* Material de escritório */}
          {matFiltrado.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <h3 className="font-headline text-title-md font-bold text-slate-900 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-slate-600" />
                Material de escritório — {labelPeriodoAtivo} ({matFiltrado.length})
              </h3>
              <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-label text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3.5">Data</th>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3 text-right">Qtd.</th>
                      <th className="py-2.5 px-3.5 text-right">Custo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[12px]">
                    {matFiltrado.slice(0, matLimit).map((m, i) => (
                      <tr key={i} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                          {formatDate(m.data)}
                        </td>
                        <td className="py-2 px-3 font-body text-slate-900">{m.descricao}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                          {m.quantidade} {m.unidade}
                        </td>
                        <td className="py-2 px-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(m.custo_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50/90 font-mono text-[12px] font-bold text-slate-950">
                      <td colSpan={3} className="py-2.5 px-3.5">
                        Total em material ({matFiltrado.length}{' '}
                        {matFiltrado.length === 1 ? 'retirada' : 'retiradas'})
                      </td>
                      <td className="py-2.5 px-3.5 text-right">{formatCurrency(somaMatCusto)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {matFiltrado.length > matLimit && (
                <button
                  type="button"
                  onClick={() => setMatLimit((n) => n + 25)}
                  className="self-center px-5 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-800"
                >
                  Carregar mais itens de material ({matFiltrado.length - matLimit} restantes)
                </button>
              )}
            </div>
          )}

          {/* Impressões e Correspondências detalhadas quando um mês específico está selecionado */}
          {mesSelecionado !== 'todos' && (reproFiltrada.length > 0 || correspFiltrada.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reproFiltrada.length > 0 && (
                <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
                  <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 font-label text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5" />
                    <span>Impressões / Cópias em {labelPeriodoAtivo}</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-[12px]">
                    {reproFiltrada.map((r, i) => (
                      <div key={i} className="px-3.5 py-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-700">{r.tipo}</span>
                        <span className="font-mono font-bold text-slate-900">{formatNumber(r.quantidade)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {correspFiltrada.length > 0 && (
                <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
                  <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 font-label text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Correspondências em {labelPeriodoAtivo}</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-[12px]">
                    {correspFiltrada.map((c, i) => (
                      <div key={i} className="px-3.5 py-2 flex items-center justify-between gap-2">
                        <span className="font-body text-slate-700">{c.tipo}</span>
                        <span className="font-mono font-bold text-slate-900">{formatNumber(c.quantidade)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Caso o mês filtrado não tenha nenhum gasto operacional */}
          {mesSelecionado !== 'todos' &&
            combFiltrado.length === 0 &&
            matFiltrado.length === 0 &&
            viagFiltradas.length === 0 &&
            honrFiltradas.length === 0 &&
            reproFiltrada.length === 0 &&
            correspFiltrada.length === 0 && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 text-center font-body text-body-sm text-slate-500">
                Nenhum gasto registrado com combustível, material, impressões, viagens ou honrarias em{' '}
                <strong>{formatMonth(mesSelecionado)}</strong>.
              </div>
            )}
        </div>
      )}
    </section>
  );
}
