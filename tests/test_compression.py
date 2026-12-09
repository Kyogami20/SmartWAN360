
import os
import sys
from pathlib import Path

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / 'engine')
)

from compression import (
    compress_packet,
    decompress_packet,
    MODE_NAMES
)


samples = {
    'Texto repetitivo': (
        b'SmartWAN Registro empresarial ' * 100
    )[:1400],

    'Datos aleatorios': os.urandom(1400)
}


for name, original in samples.items():

    print(f'\n--- {name} ---')

    for algorithm in ['raw', 'lz4', 'zstd']:

        mode, compressed = compress_packet(
            original,
            algorithm
        )

        recovered = decompress_packet(
            compressed,
            mode,
            len(original)
        )

        saving = (
            1 - len(compressed) / len(original)
        ) * 100

        assert recovered == original

        print(
            f'Solicitado: {algorithm.upper()} | '
            f'Utilizado: {MODE_NAMES[mode]} | '
            f'Original: {len(original)} B | '
            f'Comprimido: {len(compressed)} B | '
            f'Ahorro: {saving:.2f}% | '
            f'Integridad: OK'
        )

print('\nTodas las pruebas superadas.')