#!/usr/bin/env python3
"""
Coletor oficial de dados do SAPL da Câmara Municipal de Natal-RN.
Fonte: https://sapl.natal.rn.leg.br/api/

Modos:
  --mode=full         Coleta todas as tabelas de referência e todos os dados da 20ª Legislatura (2025-2026).
  --mode=incremental  Atualiza tabelas de referência, sessões, presenças recentes e dados de 2026 (mais rápido).
"""

import argparse
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE_URL = "https://sapl.natal.rn.leg.br/api/"
OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "sapl"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "RadarNatal-DataCollector/1.0 (+dados-abertos-cmnat)",
    "Accept": "application/json",
}


def fetch_json(url: str, retries: int = 4):
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers=HEADERS)
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            last_err = e
            time.sleep(0.5 * (attempt + 1))
    raise RuntimeError(f"Falha ao baixar {url}: {last_err}")


def fetch_paginated(endpoint: str, extra_params: str = "", page_size: int = 100, max_workers: int = 6):
    sep = "&" if extra_params else ""
    first_url = f"{BASE_URL}{endpoint}?{extra_params}{sep}page_size={page_size}&page=1"
    first = fetch_json(first_url)
    if isinstance(first, list):
        return first
    results = list(first.get("results", []))
    total_pages = first.get("pagination", {}).get("total_pages", 1)
    if total_pages <= 1:
        return results

    page_results = {1: results}

    def _get_page(p):
        u = f"{BASE_URL}{endpoint}?{extra_params}{sep}page_size={page_size}&page={p}"
        data = fetch_json(u)
        return p, data.get("results", [])

    with ThreadPoolExecutor(max_workers=max_workers) as ex:
        futs = [ex.submit(_get_page, p) for p in range(2, total_pages + 1)]
        for fut in as_completed(futs):
            p, rows = fut.result()
            page_results[p] = rows

    all_rows = []
    for p in range(1, total_pages + 1):
        all_rows.extend(page_results[p])
    return all_rows


def save_json(filename: str, data):
    path = OUT_DIR / filename
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    size_kb = path.stat().st_size / 1024
    print(f"[OK] {filename:36s} | registros={len(data):6d} | {size_kb:8.1f} KB", flush=True)


def load_existing(filename: str):
    path = OUT_DIR / filename
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["full", "incremental"], default="full")
    args = parser.parse_args()

    t0 = time.time()
    print(f"=== Iniciando coleta SAPL (modo: {args.mode}) ===", flush=True)

    print("\n[Etapa 1/5] Tabelas de referência e parlamentares...", flush=True)
    ref_jobs = [
        ("legislaturas.json", "parlamentares/legislatura/", ""),
        ("sessoes_legislativas.json", "parlamentares/sessaolegislativa/", ""),
        ("parlamentares.json", "parlamentares/parlamentar/", ""),
        ("mandatos.json", "parlamentares/mandato/", ""),
        ("filiacoes.json", "parlamentares/filiacao/", ""),
        ("partidos.json", "parlamentares/partido/", ""),
        ("mesa_diretora.json", "parlamentares/mesadiretora/", ""),
        ("composicao_mesa.json", "parlamentares/composicaomesa/", ""),
        ("autores.json", "base/autor/", ""),
        ("tipos_autor.json", "base/tipoautor/", ""),
        ("tipos_materia.json", "materia/tipomaterialegislativa/", ""),
        ("tipos_sessao.json", "sessao/tiposessaoplenaria/", ""),
        ("tipos_resultado_votacao.json", "sessao/tiporesultadovotacao/", ""),
        ("tipos_justificativa.json", "sessao/tipojustificativa/", ""),
        ("comissoes.json", "comissoes/comissao/", ""),
        ("composicoes_comissao.json", "comissoes/composicao/", ""),
        ("participacoes_comissao.json", "comissoes/participacao/", ""),
    ]
    for fname, ep, params in ref_jobs:
        data = fetch_paginated(ep, params)
        save_json(fname, data)

    print("\n[Etapa 2/5] Sessões plenárias e justificativas de ausência...", flush=True)
    sessoes = fetch_paginated("sessao/sessaoplenaria/")
    save_json("sessoes_plenarias.json", sessoes)

    justificativas = fetch_paginated("sessao/justificativaausencia/")
    save_json("justificativas_ausencia.json", justificativas)

    sessoes_leg20 = [s for s in sessoes if s.get("legislatura") == 5]
    if args.mode == "incremental" and (OUT_DIR / "presencas_sessao_leg20.json").exists():
        # No modo incremental, rebaixa apenas sessões de 2026+ (ou novas sessões)
        sids_to_fetch = sorted(
            s["id"] for s in sessoes_leg20 if (s.get("data_inicio") or "") >= "2026-01-01"
        )
        print(f"Sessões a atualizar (2026+): {len(sids_to_fetch)} de {len(sessoes_leg20)}", flush=True)
    else:
        sids_to_fetch = sorted(s["id"] for s in sessoes_leg20)
        print(f"Sessões da 20ª Legislatura (legislatura=5): {len(sids_to_fetch)}", flush=True)

    print("\n[Etapa 3/5] Presenças na Sessão e na Ordem do Dia...", flush=True)

    def _fetch_presencas(ep, sids):
        rows = []
        with ThreadPoolExecutor(max_workers=6) as ex:
            futs = {
                ex.submit(fetch_paginated, ep, f"sessao_plenaria={sid}", 100, 1): sid
                for sid in sids
            }
            for fut in as_completed(futs):
                rows.extend(fut.result())
        return rows

    sids_set = set(sids_to_fetch)
    new_ps = _fetch_presencas("sessao/sessaoplenariapresenca/", sids_to_fetch)
    if args.mode == "incremental":
        old_ps = [r for r in load_existing("presencas_sessao_leg20.json") if r.get("sessao_plenaria") not in sids_set]
        pres_sessao = old_ps + new_ps
    else:
        pres_sessao = new_ps
    pres_sessao.sort(key=lambda r: (r.get("sessao_plenaria", 0), r.get("parlamentar", 0)))
    save_json("presencas_sessao_leg20.json", pres_sessao)

    new_pod = _fetch_presencas("sessao/presencaordemdia/", sids_to_fetch)
    if args.mode == "incremental":
        old_pod = [r for r in load_existing("presencas_ordem_dia_leg20.json") if r.get("sessao_plenaria") not in sids_set]
        pres_od = old_pod + new_pod
    else:
        pres_od = new_pod
    pres_od.sort(key=lambda r: (r.get("sessao_plenaria", 0), r.get("parlamentar", 0)))
    save_json("presencas_ordem_dia_leg20.json", pres_od)

    print("\n[Etapa 4/5] Votações e Ordem do Dia...", flush=True)
    votos_nominais = fetch_paginated("sessao/votoparlamentar/")
    save_json("votos_parlamentares_todos.json", votos_nominais)

    if args.mode == "incremental" and (OUT_DIR / "ordem_dia_2025_2026.json").exists():
        od_old = [r for r in load_existing("ordem_dia_2025_2026.json") if (r.get("data_ordem") or "") < "2026-01-01"]
        od_2026 = fetch_paginated("sessao/ordemdia/", "data_ordem__year=2026")
        save_json("ordem_dia_2025_2026.json", od_old + od_2026)

        rv_old = [r for r in load_existing("registros_votacao_2025_2026.json") if (r.get("data_hora") or "") < "2026-01-01"]
        rv_2026 = fetch_paginated("sessao/registrovotacao/", "data_hora__year=2026")
        save_json("registros_votacao_2025_2026.json", rv_old + rv_2026)
    else:
        od_2025 = fetch_paginated("sessao/ordemdia/", "data_ordem__year=2025")
        od_2026 = fetch_paginated("sessao/ordemdia/", "data_ordem__year=2026")
        save_json("ordem_dia_2025_2026.json", od_2025 + od_2026)

        rv_2025 = fetch_paginated("sessao/registrovotacao/", "data_hora__year=2025")
        rv_2026 = fetch_paginated("sessao/registrovotacao/", "data_hora__year=2026")
        save_json("registros_votacao_2025_2026.json", rv_2025 + rv_2026)

    print("\n[Etapa 5/5] Propostas / Matérias Legislativas...", flush=True)
    if args.mode == "full" or not (OUT_DIR / "materias_2025.json").exists():
        mat_2025 = fetch_paginated("materia/materialegislativa/", "ano=2025")
        save_json("materias_2025.json", mat_2025)
    else:
        print("[SKIP] materias_2025.json mantido do cache (modo incremental)", flush=True)

    mat_2026 = fetch_paginated("materia/materialegislativa/", "ano=2026")
    save_json("materias_2026.json", mat_2026)

    print(f"\nColeta SAPL concluída em {time.time() - t0:.1f}s.", flush=True)


if __name__ == "__main__":
    main()
