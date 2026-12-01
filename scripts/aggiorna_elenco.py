"""Converte un CSV scaricato manualmente dal team in data/elenco-ufficiale.json.

Uso:
    python scripts/aggiorna_elenco.py --csv percorso/file.csv --colonna nome_colonna
"""

from __future__ import annotations

import argparse
import csv
from datetime import date
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

REGEX_SCHEMA_HTTP = re.compile(r"^https?://", re.IGNORECASE)
REGEX_SCHEMA_GENERICO = re.compile(r"^[a-z][a-z\d+\-.]*:", re.IGNORECASE)
REGEX_DOMINIO_NUDO = re.compile(
    r"^(?:[\w-]+\.)+[a-z]{2,}(?::\d{1,5})?(?:/\S*)?$",
    re.IGNORECASE,
)


def pulisci_bordi(candidato: str) -> str:
    """Rimuove punteggiatura esterna accidentale da una cella CSV."""
    return candidato.strip().lstrip("(\"'«<").rstrip(".,;:!?\"')]>»")


def normalizza_dominio(valore: str) -> str | None:
    """Estrae e normalizza il primo dominio HTTP/HTTPS valido dal valore fornito."""
    if not valore or not isinstance(valore, str):
        return None

    for parte in valore.strip().split():
        candidato = pulisci_bordi(parte)
        if not candidato:
            continue

        if not REGEX_SCHEMA_HTTP.match(candidato):
            if REGEX_SCHEMA_GENERICO.match(candidato) or "@" in candidato:
                continue
            if not (candidato.lower().startswith("www.") or REGEX_DOMINIO_NUDO.match(candidato)):
                continue
            candidato = f"https://{candidato}"

        try:
            parsed = urlsplit(candidato)
        except ValueError:
            continue

        if parsed.scheme.lower() not in {"http", "https"}:
            continue
        if parsed.username or parsed.password or not parsed.hostname:
            continue

        try:
            host = parsed.hostname.encode("idna").decode("ascii").lower().rstrip(".")
        except UnicodeError:
            continue

        if host.startswith("www."):
            host = host[4:]

        if not host or "." not in host or any(c.isspace() for c in host):
            continue

        return host

    return None


def leggi_domini_da_csv(percorso_csv: Path, nome_colonna: str) -> list[str]:
    """Legge SOLO la colonna indicata dal CSV locale e restituisce i domini normalizzati unici."""
    contenuto = None
    for codifica in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            contenuto = percorso_csv.read_text(encoding=codifica)
            break
        except UnicodeDecodeError:
            continue

    if contenuto is None:
        raise ValueError("Impossibile decodificare il file CSV con UTF-8 o Latin-1.")

    campione = contenuto[:4096]
    try:
        dialetto = csv.Sniffer().sniff(campione, delimiters=",;\t")
    except csv.Error:
        dialetto = csv.excel

    righe = csv.DictReader(contenuto.splitlines(), dialect=dialetto)
    if not righe.fieldnames or nome_colonna not in righe.fieldnames:
        colonne = ", ".join(righe.fieldnames or [])
        raise KeyError(
            f"Colonna '{nome_colonna}' non trovata. Colonne disponibili: {colonne}"
        )

    domini_unici: set[str] = set()
    for riga in righe:
        valore = riga.get(nome_colonna, "")
        dominio = normalizza_dominio(valore)
        if dominio:
            domini_unici.add(dominio)

    return sorted(domini_unici)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Estrae e normalizza i domini da un CSV locale senza scaricare nulla dalla rete."
    )
    parser.add_argument(
        "--csv",
        required=True,
        type=Path,
        help="Percorso del file CSV scaricato manualmente",
    )
    parser.add_argument(
        "--colonna",
        required=True,
        help="Nome esatto della colonna che contiene gli indirizzi web",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "data" / "elenco-ufficiale.json",
        help="Percorso del file JSON di uscita",
    )
    args = parser.parse_args()

    domini = leggi_domini_da_csv(args.csv, args.colonna)
    risultato = {
        "fonte": "TODO_FONTE",
        "aggiornato_il": date.today().isoformat(),
        "domini": domini,
    }
    args.output.write_text(
        json.dumps(risultato, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Salvati {len(domini)} domini normalizzati in {args.output}")


if __name__ == "__main__":
    main()
