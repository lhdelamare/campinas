import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Database,
  ExternalLink,
  FileText,
  Home,
  Landmark,
  MapPin,
  Scale,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { loadResumo, loadVereadores } from '../lib/dataLoader';
import { formatDateTime, normalizeText } from '../lib/format';
import type { ResumoData, Vereador } from '../types/dados';

interface LayoutProps {
  children: ReactNode;
  updatedAt?: string;
}

const NAV_ITEMS = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/vereadores', label: 'Vereadores', icon: Users, end: false },
  { to: '/gastos', label: 'Gastos', icon: Wallet, end: false },
  { to: '/emendas', label: 'Emendas', icon: Landmark, end: false },
  { to: '/bairros', label: 'Bairros', icon: MapPin, end: false },
  { to: '/projetos', label: 'Propostas', icon: FileText, end: false },
  { to: '/votacoes', label: 'Votações', icon: Scale, end: false },
  { to: '/sessoes', label: 'Reuniões', icon: Calendar, end: false },
];

export function Layout({ children, updatedAt }: LayoutProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [resumo, setResumo] = useState<ResumoData | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  useEffect(() => {
    loadVereadores().then(setVereadores).catch(() => {});
    loadResumo().then(setResumo).catch(() => {});
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const quickResults = useMemo(() => {
    const q = normalizeText(query);
    if (q.length < 2) return { vereadores: [], bairros: [] };
    const matchedV = vereadores
      .filter((v) => v.ativo && (normalizeText(v.nome).includes(q) || normalizeText(v.partido).includes(q)))
      .slice(0, 5);
    const matchedB = (resumo?.bairros ?? [])
      .filter((b) => normalizeText(b.bairro).includes(q))
      .slice(0, 4);
    return { vereadores: matchedV, bairros: matchedB };
  }, [query, vereadores, resumo]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setShowDropdown(false);
    navigate(`/projetos?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 pb-16 md:pb-0">
      {/* Clean Modern White Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 rounded-xl"
          >
            <img
              src="/logo-solo.png"
              alt="Logo Radar Político Campinas"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div className="flex flex-col">
              <span className="font-headline text-title-md font-bold text-slate-950 leading-none tracking-tight">
                Radar Político Campinas
              </span>
              <span className="font-label text-[11px] text-slate-500 mt-0.5">
                Dados oficiais da Câmara de Campinas
              </span>
            </div>
          </Link>

          {/* Mobile Reuniões Quick Link */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              to="/sessoes"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 font-label text-label-sm text-slate-700 transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Reuniões</span>
            </Link>
          </div>

          {/* Rounded Pill Searchbar */}
          <div ref={searchRef} className="relative w-full lg:max-w-md order-3 lg:order-2">
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="flex items-center bg-slate-100/90 border border-transparent rounded-full p-1 pl-3.5 focus-within:bg-white focus-within:border-slate-300 focus-within:shadow-xs transition-all"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={query}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowDropdown(true);
                }}
                aria-label="Buscar vereador, bairro ou assunto"
                placeholder="Buscar vereador, bairro ou assunto..."
                className="w-full bg-transparent border-0 py-1.5 px-2.5 font-body text-body-md text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-label text-label-sm shrink-0 transition-colors"
              >
                Buscar
              </button>
            </form>

            {showDropdown && query.trim().length >= 2 && (
              <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                {quickResults.vereadores.length > 0 && (
                  <div className="p-2 border-b border-slate-100">
                    <span className="px-2.5 py-1 block font-label text-[11px] uppercase tracking-wider text-slate-400">
                      Vereadores
                    </span>
                    {quickResults.vereadores.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          setQuery('');
                          navigate(`/vereadores/${v.id}`);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between text-body-md transition-colors"
                      >
                        <span className="font-semibold text-slate-900">{v.nome}</span>
                        <span className="font-mono text-label-sm text-slate-500">
                          {v.partido} · {v.presenca.taxa_pct.toFixed(1).replace('.', ',')}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {quickResults.bairros.length > 0 && (
                  <div className="p-2 border-b border-slate-100">
                    <span className="px-2.5 py-1 block font-label text-[11px] uppercase tracking-wider text-slate-400">
                      Bairros de Campinas
                    </span>
                    {quickResults.bairros.map((b) => (
                      <button
                        key={b.bairro}
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          setQuery('');
                          navigate(`/bairros?q=${encodeURIComponent(b.bairro)}`);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between text-body-md transition-colors"
                      >
                        <span className="text-slate-800">{b.bairro}</span>
                        <span className="font-mono text-label-sm text-blue-700 font-semibold">
                          {b.total_pedidos} pedidos
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowDropdown(false);
                    navigate(`/projetos?q=${encodeURIComponent(query.trim())}`);
                  }}
                  className="w-full text-left px-4 py-3 bg-slate-50 hover:bg-blue-50 font-label text-label-md text-blue-700 flex items-center justify-between transition-colors"
                >
                  <span>Buscar “{query.trim()}” nas propostas</span>
                  <Search className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Desktop Pill Nav */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-1 order-2 lg:order-3 shrink-0"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-full font-label text-label-sm transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 bg-white">{children}</main>

      {/* Clean Modern Footer */}
      <footer className="border-t border-slate-200/80 bg-slate-50/70 mt-14">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <p className="font-headline text-label-lg font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-slate-700" />
              Radar Político Campinas · Somente dados oficiais da Câmara Municipal de Campinas
            </p>
            <p className="font-mono text-mono-sm text-slate-500 tabular-nums">
              Sem notas, rankings subjetivos ou opiniões · Navegue por todos os dados aqui ou consulte a fonte oficial
              {updatedAt && (
                <>
                  <br />
                  Atualizado em {formatDateTime(updatedAt)}
                </>
              )}
            </p>
            <p className="font-body text-[13px] text-slate-600 pt-1">
              Desenvolvido por um cidadão de Campinas baseado no projeto de Gabriel Damasceno{' '}
              <span className="font-semibold text-slate-800">@eugabrieldamasceno</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://sapl.campinas.sp.leg.br/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-slate-800 border border-slate-200 hover:border-slate-400 font-label text-label-sm transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>SAPL oficial</span>
            </a>
            <a
              href="https://transparencia.campinas.sp.leg.br/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-slate-800 border border-slate-200 hover:border-slate-400 font-label text-label-sm transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Transparência</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 grid grid-cols-5 px-1 py-1"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl min-h-[52px] font-label text-[11px] transition-colors ${
                  isActive ? 'text-slate-950 bg-slate-100 font-semibold' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
