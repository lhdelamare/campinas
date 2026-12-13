#!/usr/bin/env python3
"""
Coletor oficial de dados do Portal da Transparência da Câmara Municipal de Campinas-SP.
Fonte: https://transparencia.campinas.sp.leg.br/api/v1/

Coleta dados de 2025 e 2026 (19ª Legislatura):
  - Despesas com funcionários por gabinete (por cargo e mês, com idSAPL do vereador)
  - Referência salarial dos cargos de gabinete
  - Remuneração mensal de vereadores e servidores/assessores (folha de pagamento)
  - Combustível, material de escritório, reprografia, correspondências, honrarias e viagens por vereador
"""

import argparse
import http.client
import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE_HOST = "transparencia.campinas.sp.leg.br"
API_PREFIX = "/api/v1/"
OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "transparencia"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "RadarCampinas-TransparenciaCollector/1.0 (+dados-abertos-cmc)",
    "Accept": "application/json",
    "Connection": "keep-alive",
}

_thread_local = threading.local()


def _get_conn() -> http.client.HTTPSConnection:
    conn = getattr(_thread_local, "conn", None)
    if conn is None:
        conn = http.client.HTTPSConnection(BASE_HOST, timeout=40)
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


def fetch_json(path: str, retries: int = 5):
    full_path = path if path.startswith("/") else f"{API_PREFIX}{path}"
    last_err = None
    for attempt in range(retries):
        try:
            conn = _get_conn()
            conn.request("GET", full_path, headers=HEADERS)
            resp = conn.getresponse()
            body = resp.read()
            if resp.status >= 400:
                raise RuntimeError(f"HTTP {resp.status}: {body[:200].decode('utf-8', errors='replace')}")
            return json.loads(body.decode("utf-8"))
        except Exception as e:
            last_err = e
            _reset_conn()
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"Falha ao baixar {full_path}: {last_err}")


def save_json(filename: str, data):
    path = OUT_DIR / filename
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    size_kb = path.stat().st_size / 1024
    cnt = len(data) if isinstance(data, (list, dict)) else 1
    print(f"[OK] {filename:40s} | registros={cnt:6d} | {size_kb:8.1f} KB", flush=True)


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
    print(f"=== Iniciando coleta Portal da Transparência Campinas (modo: {args.mode}) ===", flush=True)

    anos = [2025, 2026] if args.mode == "full" else [2026]

    print("\n[Etapa 1/3] Referência de gabinete e despesas com funcionários por gabinete...", flush=True)
    ref_gab = fetch_json("recursos-humanos/referencia-gabinete/")
    save_json("referencia_gabinete.json", ref_gab)

    for ano in anos:
        fname = f"funcionarios_gabinete_{ano}.json"
        if args.mode == "incremental" and ano == 2025 and (OUT_DIR / fname).exists():
            continue
        rows = fetch_json(f"recursos-humanos/despesas-com-funcionarios-por-gabinete/?ano={ano}")
        save_json(fname, rows)

    print("\n[Etapa 2/3] Despesas operacionais por vereador (combustível, material, reprografia, correios, honrarias, viagens)...", flush=True)
    despesa_jobs = [
        ("combustivel", "despesas-parlamentares-e-administrativas/despesas-com-combustivel-por-vereador/filtro-por-vereador-ano/?ano={ano}"),
        ("material_escritorio", "despesas-parlamentares-e-administrativas/despesas-com-material-de-escritorio-por-vereador/filtro-por-vereador-ano/?ano={ano}"),
        ("reprografia", "despesas-parlamentares-e-administrativas/despesas-com-reprografia-por-vereador/filtro-por-vereador-ano/?ano={ano}"),
        ("correspondencia", "despesas-parlamentares-e-administrativas/despesas-com-correspondencia-por-vereador/filtro-por-vereador-ano/?ano={ano}"),
        ("honrarias", "despesas-parlamentares-e-administrativas/despesas-com-honrarias/filtro-por-vereador-ano/?ano={ano}"),
        ("viagens", "despesas-parlamentares-e-administrativas/hospedagens-e-viagens-parlamentares/por-ano/?ano={ano}"),
    ]
    for ano in [2025, 2026]:
        for prefix, tpl in despesa_jobs:
            fname = f"{prefix}_{ano}.json"
            if args.mode == "incremental" and ano == 2025 and (OUT_DIR / fname).exists():
                continue
            rows = fetch_json(tpl.format(ano=ano))
            save_json(fname, rows)

    print("\n[Etapa 3/3] Folha de pagamento mensal (vereadores e assessores)...", flush=True)
    for ano in [2025, 2026]:
        fname_ver = f"remuneracao_vereadores_{ano}.json"
        fname_com = f"remuneracao_comissionados_ultimo_{ano}.json"
        if args.mode == "incremental" and ano == 2025 and (OUT_DIR / fname_ver).exists():
            print(f"[SKIP] {fname_ver} mantido do cache (modo incremental)", flush=True)
            continue

        meses_info = fetch_json(f"recursos-humanos/remuneracao-de-servidores/meses-disponiveis/?ano={ano}")
        meses = sorted({int(m["mes"]) for m in meses_info if m.get("mes") is not None})
        print(f"  Ano {ano}: {len(meses)} folhas disponíveis ({meses})", flush=True)

        def _fetch_mes(m):
            return m, fetch_json(f"recursos-humanos/remuneracao-de-servidores/?ano={ano}&mes={m}")

        by_mes = {}
        with ThreadPoolExecutor(max_workers=4) as ex:
            futs = [ex.submit(_fetch_mes, m) for m in meses]
            for fut in as_completed(futs):
                m, rows = fut.result()
                by_mes[m] = rows

        ver_rows = []
        for m in sorted(by_mes.keys()):
            for r in by_mes[m]:
                grp = (r.get("des_grupo") or "").upper()
                cargo = (r.get("nome_cargo") or "").upper()
                if "VEREADOR" in grp or cargo.startswith("VEREADOR "):
                    ver_rows.append(r)
        save_json(fname_ver, ver_rows)

        # Guarda a folha mais recente (excluindo mês 13 - 13º) dos comissionados de gabinete
        meses_regulares = [m for m in sorted(by_mes.keys()) if m <= 12]
        ultimo_mes = meses_regulares[-1] if meses_regulares else (sorted(by_mes.keys())[-1] if by_mes else None)
        if ultimo_mes is not None:
            com_rows = [
                r
                for r in by_mes[ultimo_mes]
                if "COMISS" in (r.get("des_grupo") or "").upper()
                and "GABINETE" in (r.get("nome_cargo") or "").upper()
            ]
            save_json(fname_com, {"ano": ano, "mes": ultimo_mes, "registros": com_rows})

    print(f"\nColeta Transparência concluída em {time.time() - t0:.1f}s.", flush=True)


if __name__ == "__main__":
    main()
