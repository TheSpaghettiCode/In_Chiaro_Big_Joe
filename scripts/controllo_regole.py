"""Controllo automatico dei testi di IN_CHIARO.

Cerca nei file del progetto (html, js, json, md) le parole a rischio indicate dal regolamento
e stampa file, riga e parola trovata per una revisione umana. Non blocca nulla: segnala soltanto.

Uso (dalla radice del progetto):
    python3 scripts/controllo_regole.py            # esclude la specifica di sviluppo
    python3 scripts/controllo_regole.py --tutti    # controlla anche la specifica
"""

import re
import sys
import unicodedata
from pathlib import Path

PAROLE_A_RISCHIO = [
    "falso",
    "illegale",
    "truffa",
    "acquista",
    "compra",
    "prezzo",
    "sconto",
    "offerta",
    "diagnosi",
    "dose",
    "dosaggio",
    "sospendi",
]

ESTENSIONI = {".html", ".js", ".json", ".md"}
CARTELLE_ESCLUSE = {".git", ".claude", "node_modules"}
# Parole tecniche del codice (inglese) che somigliano a parole a rischio
PAROLE_TECNICHE = {"false"}
# La specifica contiene l'elenco stesso delle parole: si controlla solo con --tutti
FILE_ESCLUSI = {"IN_CHIARO_prompt_sviluppo.md"}


def senza_accenti(testo):
    return "".join(c for c in unicodedata.normalize("NFD", testo) if unicodedata.category(c) != "Mn")


def radice(parola):
    """Toglie la vocale finale, così 'falso' trova anche 'falsi', 'falsa', 'falsità'."""
    return parola[:-1] if len(parola) > 4 and parola[-1] in "aeio" else parola


# Una parola a rischio all'inizio di una parola del testo (es. "acquista" trova "acquistare")
MODELLI = {p: re.compile(r"\b" + re.escape(radice(p)) + r"\w*", re.IGNORECASE) for p in PAROLE_A_RISCHIO}


def file_da_controllare(radice_progetto, tutti):
    for percorso in sorted(radice_progetto.rglob("*")):
        if not percorso.is_file() or percorso.suffix.lower() not in ESTENSIONI:
            continue
        if any(parte in CARTELLE_ESCLUSE for parte in percorso.relative_to(radice_progetto).parts):
            continue
        if not tutti and percorso.name in FILE_ESCLUSI:
            continue
        yield percorso


def controlla(radice_progetto, tutti=False):
    segnalazioni = []
    for percorso in file_da_controllare(radice_progetto, tutti):
        try:
            righe = percorso.read_text(encoding="utf-8").splitlines()
        except (UnicodeDecodeError, OSError):
            continue
        for numero, riga in enumerate(righe, start=1):
            pulita = senza_accenti(riga)
            for parola, modello in MODELLI.items():
                for trovata in modello.finditer(pulita):
                    if trovata.group(0).lower() in PAROLE_TECNICHE:
                        continue
                    segnalazioni.append((percorso.relative_to(radice_progetto), numero, parola, trovata.group(0), riga.strip()))
    return segnalazioni


def main():
    tutti = "--tutti" in sys.argv[1:]
    radice_progetto = Path(__file__).resolve().parent.parent
    segnalazioni = controlla(radice_progetto, tutti)

    if not segnalazioni:
        print("Nessuna parola a rischio trovata.")
        return

    for percorso, numero, parola, trovata, riga in segnalazioni:
        estratto = riga if len(riga) <= 140 else riga[:137] + "..."
        print(f"{percorso}:{numero}: [{parola}] «{trovata}» → {estratto}")

    print()
    print(f"{len(segnalazioni)} segnalazioni da rivedere a mano.")
    print("Non tutte sono errori: verificate che il contesto rispetti le regole inviolabili.")


if __name__ == "__main__":
    main()
