
import sys
import time
from pathlib import Path

import zstandard as zstd
import lz4.block

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / 'engine')
)

from dictionary import (
    load_dictionary,
    generate_samples
)


dictionary = load_dictionary()

# Muestras diferentes a las del entrenamiento
samples = generate_samples(
    count=500,
    seed=2026
)

zstd_normal = zstd.ZstdCompressor(level=3)

zstd_dict = zstd.ZstdCompressor(
    level=3,
    dict_data=dictionary
)

zstd_decoder = zstd.ZstdDecompressor()

dict_decoder = zstd.ZstdDecompressor(
    dict_data=dictionary
)

algorithms = {
    'RAW': (
        lambda data: data,
        lambda data, size: data
    ),

    'LZ4': (
        lambda data: lz4.block.compress(
            data,
            store_size=False
        ),
        lambda data, size: lz4.block.decompress(
            data,
            uncompressed_size=size
        )
    ),

    'ZSTD': (
        zstd_normal.compress,
        lambda data, size:
            zstd_decoder.decompress(data)
    ),

    'ZSTD_DICT': (
        zstd_dict.compress,
        lambda data, size:
            dict_decoder.decompress(data)
    )
}

original_bytes = sum(
    len(sample) for sample in samples
)

print(f'Muestras de prueba: {len(samples)}')
print(f'Bytes originales: {original_bytes}')

for name, functions in algorithms.items():

    compress, decompress = functions

    total_bytes = 0
    compression_time = 0

    for original in samples:

        start = time.perf_counter()

        compressed = compress(original)

        compression_time += (
            time.perf_counter() - start
        )

        recovered = decompress(
            compressed,
            len(original)
        )

        assert recovered == original

        total_bytes += len(compressed)

    saving = (
        1 - total_bytes / original_bytes
    ) * 100

    print(f'\n--- {name} ---')
    print(f'Original: {original_bytes} bytes')
    print(f'Resultado: {total_bytes} bytes')
    print(f'Ahorro: {saving:.2f}%')
    print(
        f'Tiempo de compresion: '
        f'{compression_time * 1000:.3f} ms'
    )
    print('Integridad: OK')


print('\nPruebas de diccionario superadas.')
