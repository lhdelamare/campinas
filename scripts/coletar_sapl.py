#!/usr/bin/env python3
"""
Coletor oficial de dados do SAPL da Câmara Municipal de Campinas-SP.
Fonte: https://sapl.campinas.sp.leg.br/api/

Modos:
  --mode=full         Coleta todas as tabelas de referência e todos os dados da 19ª Legislatura (2025-2026).
  --mode=incremental  Atualiza tabelas de referência, sessões, presenças, pautas, votações e matérias de 2026 (mais rápido).
"""

import argparse
import http.client
import json
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE_HOST = "sapl.campinas.sp.leg.br"
BASE_URL = f"https://{BASE_HOST}/api/"
LEGISLATURA_ID = 19
LEGISLATURA_NUM = 19

OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "sapl"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "RadarCampinas-DataCollector/1.0 (+dados-abertos-cmc)",
    "Accept": "application/json",
    "Connection": "keep-alive",
}

_thread_local = threading.local()


def _get_conn() -> http.client.HTTPSConnection:
    conn = getattr(_thread_local, "conn", None)
    if conn is None:
        conn = http.client.HTTPSConnection(BASE_HOST, timeout=35)
        _thread_local.conn = conn
    return conn


def _reset_conn():
    conn = getattr(_thread_local, "conn", None)
    if conn is not None:
        try:
            conn.close()
        except Exception:
            pass
    _thread_local.conn = None


def fetch_json(url: str, retries: int = 5):
    parsed = urllib.parse.urlsplit(url)
    path_and_query = parsed.path + (f"?{parsed.query}" if parsed.query else "")
    last_err = None
    for attempt in range(retries):
        try:
            conn = _get_conn()
            conn.request("GET", path_and_query, headers=HEADERS)
            resp = conn.getresponse()
            body = resp.read()
            if resp.status >= 400:
                raise RuntimeError(f"HTTP {resp.status}: {body[:200].decode('utf-8', errors='replace')}")
            return json.loads(body.decode("utf-8"))
        except Exception as e:
            last_err = e
            _reset_conn()
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"Falha ao baixar {url}: {last_err}")


def fetch_paginated(
    endpoint: str,
    extra_params: str = "",
    page_size: int = 100,
    max_workers: int = 4,
    order_by_id: bool = True,
):
    """
    Baixa todas as páginas de um endpoint paginado do SAPL.
    Usa `o=id` por padrão para garantir ordenação determinística no PostgreSQL/DRF
    (evitando registros duplicados ou pulados entre páginas).
    """
    params = extra_params.strip("&")
    if order_by_id and "o=" not in params:
        params = f"{params}&o=id" if params else "o=id"
    sep = "&" if params else ""
    first_url = f"{BASE_URL}{endpoint}?{params}{sep}page_size={page_size}&page=1"
    first = fetch_json(first_url)
    if isinstance(first, list):
        return first
    results = list(first.get("results", []))
    total_pages = first.get("pagination", {}).get("total_pages", 1)
    if total_pages <= 1:
        return results

    page_results = {1: results}

    def _get_page(p):
        u = f"{BASE_URL}{endpoint}?{params}{sep}page_size={page_size}&page={p}"
        data = fetch_json(u)
        return p, data.get("results", [])

    if max_workers <= 1:
        for p in range(2, total_pages + 1):
            _, rows = _get_page(p)
            page_results[p] = rows
    else:
        with ThreadPoolExecutor(max_workers=max_workers) as ex:
            futs = [ex.submit(_get_page, p) for p in range(2, total_pages + 1)]
            for fut in as_completed(futs):
                p, rows = fut.result()
                page_results[p] = rows

    all_rows = []
    for p in range(1, total_pages + 1):
        all_rows.extend(page_results[p])

    # Deduplica por id se presente
    if all_rows and isinstance(all_rows[0], dict) and "id" in all_rows[0]:
        seen = set()
        deduped = []
        for r in all_rows:
            rid = r.get("id")
            if rid not in seen:
                seen.add(rid)
                deduped.append(r)
        return deduped
    return all_rows


def fetch_recent_matching(
    endpoint: str,
    fk_field: str,
    target_ids: set,
    min_target_id: int,
    page_size: int = 100,
    max_workers: int = 4,
    empty_pages_stop: int = 6,
):
    """
    Pagina um endpoint ordenado por id decrescente (?o=-id) em lotes, mantendo apenas
    os registros cujo fk_field pertence a target_ids, e para assim que todos os fks
    estão abaixo de min_target_id por várias páginas seguidas.
    """
    if not target_ids:
        return []

    first = fetch_json(f"{BASE_URL}{endpoint}?o=-id&page_size={page_size}&page=1")
    if isinstance(first, list):
        return [r for r in first if r.get(fk_field) in target_ids]

    total_pages = first.get("pagination", {}).get("total_pages", 1)
    matched = [r for r in first.get("results", []) if r.get(fk_field) in target_ids]
    if total_pages <= 1:
        return matched

    page = 2
    below_streak = 0
    batch_size = max(max_workers * 2, 4)

    def _get_page(p):
        data = fetch_json(f"{BASE_URL}{endpoint}?o=-id&page_size={page_size}&page={p}")
        return p, data.get("results", [])

    with ThreadPoolExecutor(max_workers=max_workers) as ex:
        while page <= total_pages and below_streak < empty_pages_stop:
            end_page = min(page + batch_size - 1, total_pages)
            futs = [ex.submit(_get_page, p) for p in range(page, end_page + 1)]
            batch_rows = {}
            for fut in as_completed(futs):
                p, rows = fut.result()
                batch_rows[p] = rows

            for p in range(page, end_page + 1):
                rows = batch_rows[p]
                page_hits = [r for r in rows if r.get(fk_field) in target_ids]
                matched.extend(page_hits)
                fk_vals = [r.get(fk_field) for r in rows if isinstance(r.get(fk_field), int)]
                if not page_hits and fk_vals and max(fk_vals) < min_target_id:
                    below_streak += 1
                else:
                    below_streak = 0

            page = end_page + 1

    dedup = {r["id"]: r for r in matched}
    return sorted(dedup.values(), key=lambda r: r["id"], reverse=True)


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


def is_sessao_leg_atual(s: dict) -> bool:
    if s.get("legislatura_numero") == LEGISLATURA_NUM:
        return True
    if s.get("legislatura") == LEGISLATURA_ID:
        return True
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["full", "incremental"], default="full")
    args = parser.parse_args()

    t0 = time.time()
    print(f"=== Iniciando coleta SAPL Campinas (modo: {args.mode}) ===", flush=True)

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
        ("tipos_expediente.json", "sessao/tipoexpediente/", ""),
        ("tipos_resultado_votacao.json", "sessao/tiporesultadovotacao/", ""),
        ("tipos_justificativa.json", "sessao/tipojustificativa/", ""),
        ("comissoes.json", "comissoes/comissao/", ""),
        ("composicoes_comissao.json", "comissoes/composicao/", ""),
        ("participacoes_comissao.json", "comissoes/participacao/", ""),
    ]
    for fname, ep, params in ref_jobs:
        data = fetch_paginated(ep, params)
        save_json(fname, data)

    print("\n[Etapa 2/5] Sessões plenárias, detalhes de solenes e justificativas...", flush=True)
    sessoes = fetch_paginated("sessao/sessaoplenaria/", order_by_id=False)
    save_json("sessoes_plenarias.json", sessoes)

    justificativas = fetch_paginated("sessao/justificativaausencia/")
    save_json("justificativas_ausencia.json", justificativas)

    sessoes_leg19 = [s for s in sessoes if is_sessao_leg_atual(s)]
    all_leg19_sids = {s["id"] for s in sessoes_leg19}
    min_leg19_sid = min(all_leg19_sids) if all_leg19_sids else 0

    # Detalhes completos das sessões da 19ª Legislatura (iniciada, finalizada, hora_fim, tema_solene, vídeo/áudio)
    existing_detalhes = {d["id"]: d for d in load_existing("sessoes_leg19_detalhes.json")}
    # Aproveita cache antigo de solenes se existir
    if not existing_detalhes and (OUT_DIR / "sessoes_solenes_detalhes.json").exists():
        existing_detalhes = {d["id"]: d for d in load_existing("sessoes_solenes_detalhes.json")}

    all_leg19_sorted = sorted(all_leg19_sids)
    if args.mode == "full":
        detalhes_to_fetch = all_leg19_sorted
    else:
        detalhes_to_fetch = [
            sid
            for sid in all_leg19_sorted
            if sid not in existing_detalhes
            or not existing_detalhes[sid].get("finalizada")
            or (existing_detalhes[sid].get("data_inicio") or "") >= "2026-01-01"
        ]
    if detalhes_to_fetch:
        def _fetch_sess_detail(sid):
            try:
                return fetch_json(f"{BASE_URL}sessao/sessaoplenaria/{sid}/")
            except Exception:
                return None

        with ThreadPoolExecutor(max_workers=4) as ex:
            for item in ex.map(_fetch_sess_detail, detalhes_to_fetch):
                if item and item.get("id"):
                    existing_detalhes[item["id"]] = item
    save_json("sessoes_leg19_detalhes.json", sorted(existing_detalhes.values(), key=lambda x: x["id"], reverse=True))

    if args.mode == "incremental" and (OUT_DIR / "presencas_sessao_leg19.json").exists():
        sids_to_fetch = sorted(
            s["id"] for s in sessoes_leg19 if (s.get("data_inicio") or "") >= "2026-01-01"
        )
        print(f"Sessões a atualizar (2026+): {len(sids_to_fetch)} de {len(sessoes_leg19)}", flush=True)
    else:
        sids_to_fetch = sorted(s["id"] for s in sessoes_leg19)
        print(f"Sessões da 19ª Legislatura: {len(sids_to_fetch)}", flush=True)

    print("\n[Etapa 3/5] Presenças na Sessão e na Ordem do Dia...", flush=True)

    def _fetch_presencas(ep, sids):
        rows = []
        with ThreadPoolExecutor(max_workers=4) as ex:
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
        old_ps = [r for r in load_existing("presencas_sessao_leg19.json") if r.get("sessao_plenaria") not in sids_set]
        pres_sessao = old_ps + new_ps
    else:
        pres_sessao = new_ps
    pres_sessao.sort(key=lambda r: (r.get("sessao_plenaria", 0), r.get("parlamentar", 0)))
    save_json("presencas_sessao_leg19.json", pres_sessao)

    new_pod = _fetch_presencas("sessao/presencaordemdia/", sids_to_fetch)
    if args.mode == "incremental":
        old_pod = [r for r in load_existing("presencas_ordem_dia_leg19.json") if r.get("sessao_plenaria") not in sids_set]
        pres_od = old_pod + new_pod
    else:
        pres_od = new_pod
    pres_od.sort(key=lambda r: (r.get("sessao_plenaria", 0), r.get("parlamentar", 0)))
    save_json("presencas_ordem_dia_leg19.json", pres_od)

    print("\n[Etapa 4/5] Pautas (Ordem do Dia e Expediente), Votações e Votos Nominais...", flush=True)
    if args.mode == "incremental" and (OUT_DIR / "ordem_dia_2025_2026.json").exists():
        od_old = [r for r in load_existing("ordem_dia_2025_2026.json") if (r.get("data_ordem") or "") < "2026-01-01"]
        od_2026 = fetch_paginated("sessao/ordemdia/", "data_ordem__year=2026")
        od_dedup = {r["id"]: r for r in (od_old + od_2026)}
        ordem_dia_all = sorted(od_dedup.values(), key=lambda r: r["id"])
    else:
        od_2025 = fetch_paginated("sessao/ordemdia/", "data_ordem__year=2025")
        od_2026 = fetch_paginated("sessao/ordemdia/", "data_ordem__year=2026")
        od_dedup = {r["id"]: r for r in (od_2025 + od_2026)}
        ordem_dia_all = sorted(od_dedup.values(), key=lambda r: r["id"])
    save_json("ordem_dia_2025_2026.json", ordem_dia_all)

    if args.mode == "incremental" and (OUT_DIR / "expediente_materias_2025_2026.json").exists():
        em_old = [r for r in load_existing("expediente_materias_2025_2026.json") if (r.get("data_ordem") or "") < "2026-01-01"]
        em_2026 = fetch_paginated("sessao/expedientemateria/", "data_ordem__year=2026")
        em_dedup = {r["id"]: r for r in (em_old + em_2026)}
        exp_mat_all = sorted(em_dedup.values(), key=lambda r: r["id"])
    else:
        em_2025 = fetch_paginated("sessao/expedientemateria/", "data_ordem__year=2025")
        em_2026 = fetch_paginated("sessao/expedientemateria/", "data_ordem__year=2026")
        em_dedup = {r["id"]: r for r in (em_2025 + em_2026)}
        exp_mat_all = sorted(em_dedup.values(), key=lambda r: r["id"])
    save_json("expediente_materias_2025_2026.json", exp_mat_all)

    exp_sess = fetch_recent_matching(
        "sessao/expedientesessao/",
        "sessao_plenaria",
        all_leg19_sids,
        min_leg19_sid,
    )
    save_json("expedientes_sessao_leg19.json", exp_sess)

    od_ids = {o["id"] for o in ordem_dia_all if o.get("id")}
    min_od_id = min(od_ids) if od_ids else 0
    if args.mode == "incremental" and (OUT_DIR / "registros_votacao_2025_2026.json").exists():
        od_2026_ids = {o["id"] for o in ordem_dia_all if (o.get("data_ordem") or "") >= "2026-01-01"}
        rv_old = [r for r in load_existing("registros_votacao_2025_2026.json") if r.get("ordem") not in od_2026_ids]
        rv_new = fetch_recent_matching(
            "sessao/registrovotacao/",
            "ordem",
            od_2026_ids,
            min(od_2026_ids) if od_2026_ids else min_od_id,
        )
        rv_dedup = {r["id"]: r for r in (rv_old + rv_new)}
        reg_vot_all = sorted(rv_dedup.values(), key=lambda r: r["id"], reverse=True)
    else:
        reg_vot_all = fetch_recent_matching(
            "sessao/registrovotacao/",
            "ordem",
            od_ids,
            min_od_id,
        )
    save_json("registros_votacao_2025_2026.json", reg_vot_all)

    rv_ids = {r["id"] for r in reg_vot_all if r.get("id")}
    min_rv_id = min(rv_ids) if rv_ids else 0
    if args.mode == "incremental" and (OUT_DIR / "votos_parlamentares_2025_2026.json").exists():
        od_2026_ids = {o["id"] for o in ordem_dia_all if (o.get("data_ordem") or "") >= "2026-01-01"}
        rv_2026_ids = {r["id"] for r in reg_vot_all if r.get("ordem") in od_2026_ids}
        vp_old = [v for v in load_existing("votos_parlamentares_2025_2026.json") if v.get("votacao") not in rv_2026_ids]
        vp_new = fetch_recent_matching(
            "sessao/votoparlamentar/",
            "votacao",
            rv_2026_ids,
            min(rv_2026_ids) if rv_2026_ids else min_rv_id,
        )
        vp_dedup = {v["id"]: v for v in (vp_old + vp_new)}
        votos_nominais = sorted(vp_dedup.values(), key=lambda v: v["id"], reverse=True)
    else:
        votos_nominais = fetch_recent_matching(
            "sessao/votoparlamentar/",
            "votacao",
            rv_ids,
            min_rv_id,
        )
    save_json("votos_parlamentares_2025_2026.json", votos_nominais)

    print("\n[Etapa 5/5] Propostas / Matérias Legislativas...", flush=True)
    if args.mode == "full" or not (OUT_DIR / "materias_2025.json").exists():
        mat_2025 = fetch_paginated("materia/materialegislativa/", "ano=2025")
        save_json("materias_2025.json", mat_2025)
    else:
        mat_2025 = load_existing("materias_2025.json")
        print("[SKIP] materias_2025.json mantido do cache (modo incremental)", flush=True)

    mat_2026 = fetch_paginated("materia/materialegislativa/", "ano=2026")
    save_json("materias_2026.json", mat_2026)

    # Busca metadados de matérias de anos anteriores presentes na pauta ou votadas em 2025-2026
    known_mat_ids = {m["id"] for m in mat_2025} | {m["id"] for m in mat_2026}
    existing_extras = {m["id"]: m for m in load_existing("materias_votadas_extras.json")}
    ref_mat_ids = (
        {r.get("materia") for r in reg_vot_all if r.get("materia")}
        | {o.get("materia") for o in ordem_dia_all if o.get("materia")}
        | {e.get("materia") for e in exp_mat_all if e.get("materia")}
    )
    missing_mat_ids = sorted(mid for mid in ref_mat_ids if mid not in known_mat_ids and mid not in existing_extras)
    if missing_mat_ids:
        print(f"Buscando {len(missing_mat_ids)} matérias de anos anteriores da pauta/votações 2025-2026...", flush=True)

        def _fetch_mat(mid):
            try:
                return fetch_json(f"{BASE_URL}materia/materialegislativa/{mid}/")
            except Exception:
                return None

        with ThreadPoolExecutor(max_workers=4) as ex:
            for item in ex.map(_fetch_mat, missing_mat_ids):
                if item and item.get("id"):
                    existing_extras[item["id"]] = item
    save_json("materias_votadas_extras.json", list(existing_extras.values()))

    print(f"\nColeta SAPL Campinas concluída em {time.time() - t0:.1f}s.", flush=True)


if __name__ == "__main__":
    main()
