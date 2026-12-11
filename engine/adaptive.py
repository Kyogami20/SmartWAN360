"""
Motor adaptativo SmartWAN 360.

Politica de decision por paquete:

1. Cabecera (costo casi nulo): ICMP y paquetes pequenos -> RAW.
2. Decision *por flujo* (5-tupla IP), guardada en cache:
   - Sondeo: el primer paquete del flujo y luego uno cada
     PROBE_INTERVAL paquetes. En el sondeo:
       a) se estima la entropia de la carga; si es alta (datos
          cifrados o ya comprimidos) el flujo se marca RAW;
       b) si no, se comprime con todos los candidatos y se elige el
          de menor costo estimado
              costo = costo_cpu(algoritmo, tamano)
                      + tiempo_de_transmision(tamano_comprimido)
          usando el ancho de banda real del enlace WAN. RAW (sin
          comprimir) tambien es candidato.
   - Resto de paquetes: se aplica la decision guardada, sin calcular
     entropia ni probar otros algoritmos. En regimen el costo de CPU
     es el de un solo algoritmo.
   - Las decisiones RAW se re-evaluan antes (RAW_PROBE_INTERVAL) para
     recuperarse rapido si el contenido del flujo cambia.
   - Solo se guarda la decision si el paquete sondeado es
     representativo (>= MIN_DECISION_PACKET bytes). Medido en el
     laboratorio: el primer paquete de datos de una descarga HTTP es
     la cabecera de respuesta (~250 B de texto); decidir con ella
     aplicaba LZ4 a los 64 paquetes JSON siguientes, cuando el
     diccionario era 2,8 veces mejor, y la rafaga de paquetes grandes
     hacia que TCP saliera antes de slow start (+15 % de tiempo).

El costo de CPU de cada algoritmo NO se toma de una sola medicion
(que en una VM puede sufrir picos de planificacion y llevar a elegir
RAW por error), sino de un promedio movil por byte, calibrado al
iniciar y actualizado con cada compresion, con los picos recortados.

El costo de CPU *real* del motor (incluidos los sondeos) se mide en el
tunel alrededor de encode_packet, no aqui.
"""

import time

from classifier import classify_header, is_high_entropy


MODE_RAW = 0

# Cabeceras que se agregan por paquete en la WAN:
# IPv4 (20) + UDP (8) + cabecera SmartWAN (7)
OVERHEAD = 20 + 8 + 7

CANDIDATES = ('lz4', 'zstd', 'zstd_dict')

PROBE_INTERVAL = 64
RAW_PROBE_INTERVAL = 16
MIN_DECISION_PACKET = 512
MAX_FLOWS = 4096

DEFAULT_BANDWIDTH_BPS = 5_000_000

# Promedio movil del costo de CPU (segundos por byte)
EWMA_ALPHA = 0.1
SPIKE_FACTOR = 4

_bandwidth_bps = DEFAULT_BANDWIDTH_BPS

# flujo -> [algoritmo elegido, paquetes restantes hasta re-sondear]
_flow_cache = {}

# algoritmo -> segundos por byte (None = sin calibrar)
_cpu_cost = {algorithm: None for algorithm in CANDIDATES}

# Motivo de cada decision, para los logs y los resumenes
decision_counts = {
    'ICMP': 0,
    'SMALL': 0,
    'HIGH_ENTROPY': 0,
    'PROBE': 0,
    'CACHED': 0,
    'OTHER': 0
}


def set_bandwidth(bandwidth_bps):

    global _bandwidth_bps

    if bandwidth_bps <= 0:
        raise ValueError('Ancho de banda invalido')

    _bandwidth_bps = bandwidth_bps


def get_bandwidth():

    return _bandwidth_bps


def reset_state():

    _flow_cache.clear()

    for key in decision_counts:
        decision_counts[key] = 0


def transmission_time(size, bandwidth):

    return ((size + OVERHEAD) * 8) / bandwidth


def flow_key(packet):

    """5-tupla del paquete IPv4 (puertos solo para TCP/UDP)."""

    protocol = packet[9]
    ihl = (packet[0] & 0x0F) * 4

    ports = b''

    if protocol in (6, 17) and len(packet) >= ihl + 4:
        ports = packet[ihl:ihl + 4]

    return (packet[12:20], protocol, ports)


def _update_cpu_cost(algorithm, seconds, size):

    sample = seconds / size
    current = _cpu_cost[algorithm]

    if current is None:
        _cpu_cost[algorithm] = sample
        return

    # Recortar picos (planificador de la VM, interrupciones)
    sample = min(sample, current * SPIKE_FACTOR)

    _cpu_cost[algorithm] = (
        (1 - EWMA_ALPHA) * current + EWMA_ALPHA * sample
    )


def calibrate(compress_function, rounds=20):

    """
    Estima el costo de CPU de cada algoritmo antes de recibir trafico
    (mejor caso de varias repeticiones sobre un paquete de referencia).
    """

    sample = (
        b'E\x00\x05x' + bytes(16)
        + b'{"sede": "Lima", "estado": "Operativo", "id": 123456} '
        * 26
    )[:1400]

    for algorithm in CANDIDATES:

        best = None

        for _ in range(rounds):

            start = time.perf_counter()
            compress_function(sample, algorithm)
            elapsed = time.perf_counter() - start

            best = elapsed if best is None else min(best, elapsed)

        _cpu_cost[algorithm] = best / len(sample)


def _timed_compress(packet, algorithm, compress_function):

    start = time.perf_counter()
    mode, payload = compress_function(packet, algorithm)
    _update_cpu_cost(
        algorithm,
        time.perf_counter() - start,
        len(packet)
    )

    return mode, payload


def _probe(packet, compress_function, bandwidth):

    best_algorithm = 'raw'
    best_mode = MODE_RAW
    best_payload = packet
    best_cost = transmission_time(len(packet), bandwidth)

    for algorithm in CANDIDATES:

        mode, compressed = _timed_compress(
            packet,
            algorithm,
            compress_function
        )

        if mode == MODE_RAW:
            continue

        estimated_cost = (
            _cpu_cost[algorithm] * len(packet)
            + transmission_time(len(compressed), bandwidth)
        )

        if estimated_cost < best_cost:

            best_cost = estimated_cost
            best_algorithm = algorithm
            best_mode = mode
            best_payload = compressed

    return best_algorithm, best_mode, best_payload


def _remember(key, algorithm):

    if len(_flow_cache) >= MAX_FLOWS and key not in _flow_cache:
        _flow_cache.clear()

    _flow_cache[key] = [
        algorithm,
        RAW_PROBE_INTERVAL if algorithm == 'raw' else PROBE_INTERVAL
    ]


def choose_compression(
    packet,
    compress_function,
    bandwidth=None
):

    if bandwidth is None:
        bandwidth = _bandwidth_bps

    if any(cost is None for cost in _cpu_cost.values()):
        calibrate(compress_function)

    header_class = classify_header(packet)

    if header_class in ('INVALID', 'UNSUPPORTED'):
        decision_counts['OTHER'] += 1
        return MODE_RAW, packet

    if header_class in ('ICMP', 'SMALL'):
        decision_counts[header_class] += 1
        return MODE_RAW, packet

    key = flow_key(packet)
    entry = _flow_cache.get(key)

    # Paquete de un flujo ya decidido: aplicar la decision
    if entry is not None and entry[1] > 0:

        entry[1] -= 1
        decision_counts['CACHED'] += 1

        if entry[0] == 'raw':
            return MODE_RAW, packet

        return _timed_compress(packet, entry[0], compress_function)

    # Sondeo
    if is_high_entropy(packet):

        _remember(key, 'raw')
        decision_counts['HIGH_ENTROPY'] += 1

        return MODE_RAW, packet

    algorithm, mode, payload = _probe(
        packet,
        compress_function,
        bandwidth
    )

    # Un paquete pequeno (cabeceras de aplicacion, handshakes) no es
    # representativo del resto del flujo: se decide solo para el
    if len(packet) >= MIN_DECISION_PACKET:
        _remember(key, algorithm)

    decision_counts['PROBE'] += 1

    return mode, payload
