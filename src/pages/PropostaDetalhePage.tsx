import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  MapPin,
  Repeat2,
  Scale,
  Tag,
  Users,
} from 'lucide-react';
import {
  findPropostaById,
  loadPedidosRepetidos,
  loadVereadores,
  loadVotacoes,
} from '../lib/dataLoader';
import { formatDate, situacaoMeta, temaLabel, tipoSimples } from '../lib/format';
import { GRUPOS_VISUAL } from '../lib/grupoColors';
import { saplLinks } from '../lib/saplLinks';
import type { GrupoSlug, PedidoRepetidoGrupo, PropostaItem, Vereador, Votacao } from '../types/dados';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { PedidoRepetidoCard } from '../components/PedidoRepetidoCard';
import { VotacaoCard } from '../components/VotacaoCard';

const VALID_GRUPOS: GrupoSlug[] = [
  'melhorias_bairros',
  'perguntas_cobrancas',
  'homenagens',
  'propostas_lei',
  'outros',
];

export function PropostaDetalhePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const propostaId = Number(id);

  const rawGrupo = searchParams.get('grupo') as GrupoSlug | null;
  const grupoHint = rawGrupo && VALID_GRUPOS.includes(rawGrupo) ? rawGrupo : null;

  const [proposta, setProposta] = useState<PropostaItem | null>(null);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [votacoes, setVotacoes] = useState<Votacao[]>([]);
  const [pedidoRepetido, setPedidoRepetido] = useState<PedidoRepetidoGrupo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);
    setLoading(true);
    let cancelled = false;

    Promise.all([
      findPropostaById(propostaId, grupoHint),
      loadVereadores(),
      loadVotacoes(),
    ])
      .then(async ([found, ver, vots]) => {
        if (cancelled) return;
        setProposta(found?.proposta ?? null);
        setVereadores(ver);
        setVotacoes(vots.filter((v) => v.materia_id === propostaId));

        if (found?.proposta.grupo === 'melhorias_bairros' && found.proposta.rua) {
          try {
            const reps = await loadPedidosRepetidos();
            if (!cancelled) {
              const match = reps.find((g) => g.pedidos.some((p) => p.id === propostaId)) ?? null;
              setPedidoRepetido(match);
            }
          } catch {
            // opcional
          }
        } else {
          setPedidoRepetido(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [propostaId, grupoHint]);

  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-5">
          <div className="h-8 w-44 bg-slate-100 rounded-full" />
          <div className="h-48 w-full bg-slate-100 rounded-3xl" />
          <div className="h-32 w-full bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!proposta) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md text-slate-900">Proposta não encontrada</h1>
        <p className="font-body text-body-md text-slate-600">
          Esta matéria pode pertencer a um ano anterior que ainda não foi importado para o acervo local.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/projetos"
            className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-md hover:bg-slate-800"
          >
            Voltar para propostas
          </Link>
          {Number.isFinite(propostaId) && propostaId > 0 && (
            <a
              href={saplLinks.materia(propostaId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-md text-slate-800"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Abrir fonte oficial no SAPL</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  const vis = GRUPOS_VISUAL[proposta.grupo];
  const sit = situacaoMeta(proposta.situacao);
  const tSimp = tipoSimples(proposta.sigla);
  const autoresParl = proposta.autores_parl_ids
    .map((pid) => vereadoresMap.get(pid))
    .filter((v): v is Vereador => Boolean(v));

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-7">
      {/* Navegação superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 font-label text-label-md font-semibold text-blue-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>

        <Link
          to={`/projetos?grupo=${proposta.grupo}`}
          style={{ backgroundColor: vis.bgSoft, borderColor: vis.borderSoft, color: vis.textColor }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-label text-label-sm font-semibold hover:opacity-85 transition-opacity"
        >
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: vis.dotColor }} />
          <span>{vis.titulo}</span>
        </Link>
      </div>

      {/* Card principal da proposta */}
      <article className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 flex flex-col gap-6 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-slate-500">
            <span className="font-label font-semibold" style={{ color: vis.textColor }}>
              {tSimp.label}
            </span>
            <span className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {formatDate(proposta.data)}
            </span>
            <span className="text-slate-300">·</span>
            <span>{proposta.tipo}</span>
          </div>
          <Badge variant={sit.variant}>{sit.label}</Badge>
        </div>

        <h1 className="font-headline text-headline-lg-mobile sm:text-[32px] leading-tight font-bold tracking-tight text-slate-950">
          {proposta.titulo}
        </h1>

        {/* Ementa oficial */}
        <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-5 flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-wider text-slate-500">
            Resumo oficial da proposta (ementa)
          </span>
          <p className="font-body text-[16px] leading-relaxed text-slate-800">{proposta.ementa}</p>
        </div>

        {/* Metadados clicáveis (Tema, Bairro, Rua, Tipo de serviço) */}
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/projetos?grupo=${proposta.grupo}&tema=${proposta.tema}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-700 transition-colors"
          >
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span>{temaLabel(proposta.tema)}</span>
          </Link>

          {proposta.bairro && (
            <Link
              to={`/bairros?q=${encodeURIComponent(proposta.bairro)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-blue-200 bg-blue-50/70 hover:border-blue-400 font-label text-label-sm text-blue-800 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>Bairro: {proposta.bairro}</span>
            </Link>
          )}

          {proposta.rua && (
            <Link
              to={`/bairros?q=${encodeURIComponent(proposta.rua)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-blue-200 bg-white hover:border-blue-400 font-label text-label-sm text-blue-700 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-500" />
              <span>Ver todos os pedidos para {proposta.rua}</span>
            </Link>
          )}

          {proposta.tipo_pedido_label && (
            <Badge variant="neutral" dot={false}>
              {proposta.tipo_pedido_label}
            </Badge>
          )}
        </div>

        {/* Autoria */}
        {(autoresParl.length > 0 || proposta.autores_nomes.length > 0) && (
          <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Quem apresentou
            </span>

            {autoresParl.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {autoresParl.map((v) => (
                  <Link
                    key={v.id}
                    to={`/vereadores/${v.id}`}
                    className="inline-flex items-center gap-2.5 pr-4 pl-1.5 py-1.5 rounded-full border border-slate-200 bg-slate-50/70 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                  >
                    <Avatar src={v.foto} name={v.nome} size="sm" />
                    <span className="font-label text-label-md text-slate-900">{v.nome}</span>
                    <span className="font-mono text-[11px] text-slate-500">({v.partido})</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-md font-medium text-slate-900">
                {proposta.autores_nomes.join(', ')}
              </p>
            )}
          </div>
        )}

        {/* Ações: PDF + Fonte Oficial no SAPL */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {proposta.pdf && (
              <a
                href={proposta.pdf}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-label text-label-sm transition-colors"
              >
                <FileText className="w-4 h-4" />
                <span>Abrir texto completo (PDF)</span>
              </a>
            )}
          </div>

          <a
            href={proposta.url_sapl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-slate-50 hover:border-slate-400 hover:bg-white font-label text-label-sm text-slate-700 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Fonte oficial (SAPL)</span>
          </a>
        </div>
      </article>

      {/* Votações em plenário desta matéria */}
      {votacoes.length > 0 && (
        <section id="votacoes" className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-700" />
            <span>
              Votações em plenário ({votacoes.length})
            </span>
          </h2>
          <div className="flex flex-col gap-4">
            {votacoes.map((v) => (
              <VotacaoCard key={v.id} votacao={v} vereadoresMap={vereadoresMap} defaultExpanded />
            ))}
          </div>
        </section>
      )}

      {/* Pedidos repetidos para a mesma rua + tipo */}
      {pedidoRepetido && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
            <Repeat2 className="w-5 h-5 text-amber-600" />
            <span>Outros pedidos parecidos para esta mesma rua</span>
          </h2>
          <PedidoRepetidoCard grupo={pedidoRepetido} defaultOpen />
        </section>
      )}
    </div>
  );
}
