
import sys
import os
import struct

from pathlib import Path

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / 'engine')
)

from dictionary import generate_samples
from compression import MODE_NAMES
from packet import encode_packet, decode_packet


def make_ipv4(payload):

    header = bytearray(20)

    header[0] = 0x45

    struct.pack_into(
        '!H',
        header,
        2,
        len(payload) + 20
    )

    header[8] = 64
    header[9] = 6

    return bytes(header) + payload


samples = generate_samples(
    count=500,
    seed=2027
)

packets = [
    make_ipv4(sample)
    for sample in samples
]

packets.extend(
    make_ipv4(os.urandom(1380))
    for _ in range(50)
)

algorithms = [
    'raw',
    'lz4',
    'zstd',
    'zstd_dict',
    'adaptive'
]


for algorithm in algorithms:

    original_bytes = 0
    encoded_bytes = 0

    mode_counts = {
        name: 0
        for name in MODE_NAMES.values()
    }

    for packet in packets:

        encoded = encode_packet(
            packet,
            algorithm
        )

        recovered = decode_packet(encoded)

        assert recovered == packet

        mode = encoded[4]

        mode_counts[MODE_NAMES[mode]] += 1

        original_bytes += len(packet)
        encoded_bytes += len(encoded)

    saving = (
        1 - encoded_bytes / original_bytes
    ) * 100

    print(f'\n--- {algorithm.upper()} ---')

    print(f'Paquetes: {len(packets)}')
    print(f'Original: {original_bytes} bytes')
    print(f'Encapsulado: {encoded_bytes} bytes')
    print(f'Ahorro neto: {saving:.2f}%')

    for name, count in mode_counts.items():
        print(f'{name}: {count}')

    print('Integridad: OK')


print('\nIntegracion SmartWAN: pruebas superadas.')