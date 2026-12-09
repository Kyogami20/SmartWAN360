
import os
import sys
import struct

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

from classifier import classify_packet
from packet import encode_packet, decode_packet


def make_ipv4(payload, protocol=6):

    header = bytearray(20)

    header[0] = 0x45

    struct.pack_into(
        '!H',
        header,
        2,
        len(payload) + 20
    )

    header[8] = 64
    header[9] = protocol

    return bytes(header) + payload


samples = {

    'Texto empresarial repetitivo':
        make_ipv4(
            (b'SmartWAN Registro empresarial ' * 100)
            [:1380]
        ),

    'Datos aleatorios':
        make_ipv4(os.urandom(1380)),

    'Paquete pequeno':
        make_ipv4(os.urandom(40)),

    'Paquete ICMP':
        make_ipv4(os.urandom(64), protocol=1)
}


for name, original in samples.items():

    traffic_type = classify_packet(original)

    mode, compressed = compress_packet(
        original,
        'adaptive'
    )

    recovered = decompress_packet(
        compressed,
        mode,
        len(original)
    )

    assert recovered == original

    encoded = encode_packet(original, 'adaptive')

    assert decode_packet(encoded) == original

    saving = (
        1 - len(compressed) / len(original)
    ) * 100

    print(f'\n--- {name} ---')

    print(f'Tipo: {traffic_type}')
    print(f'Algoritmo: {MODE_NAMES[mode]}')
    print(f'Original: {len(original)} bytes')
    print(f'Resultado: {len(compressed)} bytes')
    print(f'Ahorro: {saving:.2f}%')
    print('Integridad: OK')


print('\nMotor adaptativo: pruebas superadas.')
