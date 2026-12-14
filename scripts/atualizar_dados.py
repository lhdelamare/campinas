#!/usr/bin/env python3
"""
Script unificado de atualização (usado tanto pelo cron semanal quanto pela tela /admin).

Exemplos de uso:
  python3 scripts/atualizar_dados.py --mode incremental   # Atualiza dados de 2026 + reprocessa JSONs (~1 min)
  python3 scripts/atualizar_dados.py --mode full          # Coleta completa 2025-2026 + reprocessa JSONs (~4 min)
  python3 scripts/atualizar_dados.py --mode reprocess     # Apenas reprocessa os JSONs locais em data/sapl/ (~2s)
"""

import argparse
import subprocess
import sys
import time
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent


def run_step(cmd):
    print(f"\n>>> Executando: {' '.join(cmd)}", flush=True)
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    assert proc.stdout is not None
    for line in proc.stdout:
        print(line, end="", flush=True)
    code = proc.wait()
    if code != 0:
        raise SystemExit(code)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--mode",
        choices=["incremental", "full", "reprocess"],
        default="incremental",
    )
    args = parser.parse_args()
    t0 = time.time()

    if args.mode in ("incremental", "full"):
        run_step([sys.executable, str(SCRIPTS_DIR / "coletar_sapl.py"), "--mode", args.mode])
        run_step([sys.executable, str(SCRIPTS_DIR / "coletar_transparencia.py"), "--mode", args.mode])
        run_step([sys.executable, str(SCRIPTS_DIR / "coletar_emendas.py")])

    run_step([sys.executable, str(SCRIPTS_DIR / "processar_dados.py")])
    print(f"\n=== Sincronização ({args.mode}) finalizada com sucesso em {time.time() - t0:.1f}s ===", flush=True)


if __name__ == "__main__":
    main()
