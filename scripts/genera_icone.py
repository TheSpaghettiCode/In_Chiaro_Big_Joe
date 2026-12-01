"""Genera le icone PNG di IN_CHIARO (stesso disegno di icone/logo.svg) senza librerie esterne.

Uso: python3 scripts/genera_icone.py   (dalla radice del progetto)
"""
import math
import struct
import zlib
from pathlib import Path

# Stessi colori e forme di icone/logo.svg (coordinate del logo divise per 64)
SFONDO = (22, 38, 58)       # inchiostro #16263A
CARTA = (247, 244, 236)     # #F7F4EC
GIALLO = (245, 196, 81)     # evidenziatore #F5C451
SCALA = 0.86  # riduce il disegno verso il centro: resta nella zona sicura delle icone "maskable"
CX = CY = 27 / 64


def distanza_segmento(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def colore_in(x, y):
    """Colore del logo nel punto (x, y), coordinate normalizzate 0..1."""
    x = 0.5 + (x - 0.5) / SCALA
    y = 0.5 + (y - 0.5) / SCALA
    d = math.hypot(x - CX, y - CY)
    if (14 - 2.5) / 64 <= d <= (14 + 2.5) / 64:  # anello della lente
        return CARTA
    if distanza_segmento(x, y, 37.5 / 64, 37.5 / 64, 49 / 64, 49 / 64) <= 3.25 / 64:  # manico
        return CARTA
    if d <= 11.5 / 64 and x >= CX:  # metà "in chiaro" della lente
        return GIALLO
    return SFONDO


def crea_png(lato):
    campioni = 4  # anti-aliasing 4x4
    righe = bytearray()
    for py in range(lato):
        righe.append(0)
        for px in range(lato):
            somma = [0, 0, 0]
            for sy in range(campioni):
                for sx in range(campioni):
                    x = (px + (sx + 0.5) / campioni) / lato
                    y = (py + (sy + 0.5) / campioni) / lato
                    c = colore_in(x, y)
                    for i in range(3):
                        somma[i] += c[i]
            righe.extend(round(v / (campioni * campioni)) for v in somma)

    def blocco(tipo, dati):
        return struct.pack(">I", len(dati)) + tipo + dati + struct.pack(">I", zlib.crc32(tipo + dati) & 0xFFFFFFFF)

    intestazione = struct.pack(">IIBBBBB", lato, lato, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + blocco(b"IHDR", intestazione)
        + blocco(b"IDAT", zlib.compress(bytes(righe), 9))
        + blocco(b"IEND", b"")
    )


if __name__ == "__main__":
    cartella = Path("icone")
    cartella.mkdir(exist_ok=True)
    for nome, lato in [("icona-192.png", 192), ("icona-512.png", 512), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)]:
        (cartella / nome).write_bytes(crea_png(lato))
        print("creato", cartella / nome)
