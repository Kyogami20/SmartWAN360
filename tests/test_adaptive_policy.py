"""
Pruebas de la politica adaptativa:
- clasificacion por entropia
- decision por flujo con re-sondeo periodico
- sensibilidad del modelo de costo al ancho de banda WAN
"""

import random
import struct
import sys

from pathlib import Path

sys.dont_write_bytecode = True

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / 'engine')
)

import adaptive

from classifier import classify_packet, shannon_entropy
from compression import compress_packet, decompress_packet, MODE_RAW
from packet import encode_packet, decode_packet


def make_ipv4(payload, protocol=6, sport=40000, dport=8000):

    header = bytearray(20)
    header[0] = 0x45
    struct.pack_into('!H', header, 2, len(payload) + 40)
    header[8] = 64
    header[9] = protocol
    header[12:16] = bytes([10, 20, 20, 10])
    header[16:20] = bytes([10, 10, 10, 10])

    tcp = bytearray(20)
    struct.pack_into('!HH', tcp, 0, sport, dport)
    tcp[12] = 5 << 4

    return bytes(header) + bytes(tcp) + payload


rng = random.Random(7)

text = (
    b'{"sede": "Lima", "estado": "operativo", "registro": 1234}, '
    * 40
)[:1340]

noise = rng.randbytes(1340)


# 1. Entropia
assert shannon_entropy(text) < 6, shannon_entropy(text)
assert shannon_entropy(noise) > 7.5, shannon_entropy(noise)
print(f'Entropia texto: {shannon_entropy(text):.2f} bits/byte')
print(f'Entropia aleatoria: {shannon_entropy(noise):.2f} bits/byte')


# 2. Clasificacion
assert classify_packet(make_ipv4(text)) == 'TCP_DATA'
assert classify_packet(make_ipv4(noise)) == 'HIGH_ENTROPY'
assert classify_packet(make_ipv4(b'x' * 10)) == 'SMALL'
assert classify_packet(make_ipv4(text, protocol=1)) == 'ICMP'
print('Clasificacion: OK')


# 3. Datos de alta entropia: RAW sin intentar comprimir
adaptive.set_bandwidth(5_000_000)
adaptive.reset_state()

mode, payload = compress_packet(make_ipv4(noise), 'adaptive')
assert mode == MODE_RAW
assert adaptive.decision_counts['HIGH_ENTROPY'] == 1
assert adaptive.decision_counts['PROBE'] == 0
# Los siguientes paquetes del mismo flujo reutilizan la decision
# sin volver a calcular la entropia
for _ in range(5):
    mode, _ = compress_packet(make_ipv4(noise), 'adaptive')
    assert mode == MODE_RAW

assert adaptive.decision_counts['HIGH_ENTROPY'] == 1
assert adaptive.decision_counts['CACHED'] == 5
print('Alta entropia -> RAW sin sondeo: OK')


# 4. Decision por flujo: 1 sondeo y luego cache hasta re-sondear
adaptive.reset_state()

packet = make_ipv4(text)
total = adaptive.PROBE_INTERVAL + 2

for _ in range(total):

    mode, payload = compress_packet(packet, 'adaptive')
    assert mode != MODE_RAW
    assert decompress_packet(payload, mode, len(packet)) == packet

assert adaptive.decision_counts['PROBE'] == 2, adaptive.decision_counts
assert adaptive.decision_counts['CACHED'] == total - 2
print(f'Decisiones por flujo: {adaptive.decision_counts}')


# 5. Flujos distintos se deciden por separado
adaptive.reset_state()

compress_packet(make_ipv4(text, sport=1111), 'adaptive')
compress_packet(make_ipv4(text, sport=2222), 'adaptive')

assert adaptive.decision_counts['PROBE'] == 2
print('Flujos independientes: OK')


# 6. El ancho de banda cambia la decision: con un enlace
#    practicamente infinito, comprimir cuesta mas de lo que ahorra
adaptive.reset_state()
adaptive.set_bandwidth(10 ** 15)

mode, _ = compress_packet(make_ipv4(text), 'adaptive')
assert mode == MODE_RAW

adaptive.reset_state()
adaptive.set_bandwidth(5_000_000)

mode, _ = compress_packet(make_ipv4(text), 'adaptive')
assert mode != MODE_RAW
print('Sensibilidad al ancho de banda: OK')


# 7. Un pico de lentitud durante el sondeo (planificador de la VM)
#    no debe llevar a elegir RAW: el costo de CPU es un promedio
#    movil calibrado y los picos se recortan
import time as _time

calls = {'n': 0}

def slow_once(packet, algorithm):
    calls['n'] += 1
    if calls['n'] <= 3:
        _time.sleep(0.005)  # 5 ms: mas que el ahorro de transmision
    return compress_packet(packet, algorithm)

adaptive.reset_state()
adaptive.calibrate(compress_packet)

mode, _ = adaptive.choose_compression(make_ipv4(text), slow_once)
assert mode != MODE_RAW, 'Un pico de CPU no debe forzar RAW'
print('Robustez ante picos de CPU: OK')


# 8. Un paquete pequeno al inicio del flujo (cabecera HTTP) no fija
#    la decision para los paquetes de datos siguientes
adaptive.reset_state()
adaptive.set_bandwidth(5_000_000)

http_header = (
    b'HTTP/1.0 200 OK\r\nServer: SimpleHTTP/0.6 Python/3.12.3\r\n'
    b'Date: Fri, 11 Dec 2026 00:35:37 GMT\r\n'
    b'Content-type: application/json\r\nContent-Length: 3405101\r\n'
    b'Last-Modified: Thu, 10 Dec 2026 21:10:00 GMT\r\n\r\n'
)

compress_packet(make_ipv4(http_header), 'adaptive')
assert adaptive.decision_counts['PROBE'] == 1

compress_packet(make_ipv4(text), 'adaptive')
assert adaptive.decision_counts['PROBE'] == 2, (
    'El primer paquete grande debe sondearse de nuevo'
)
assert adaptive.decision_counts['CACHED'] == 0
print('Cabecera pequena no fija la decision del flujo: OK')


# 9. Ida y vuelta completa con cabecera SWAN
for data in (text, noise):

    original = make_ipv4(data)
    assert decode_packet(encode_packet(original, 'adaptive')) == original

print('Integridad encode/decode: OK')

print('\nPolitica adaptativa: pruebas superadas.')
