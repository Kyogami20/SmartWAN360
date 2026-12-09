
import time

from classifier import classify_packet


WAN_BPS = 5_000_000

MODE_RAW = 0

# Cabeceras IPv4, UDP y SmartWAN
OVERHEAD = 20 + 8 + 7


def transmission_time(size, bandwidth):

    return ((size + OVERHEAD) * 8) / bandwidth


def choose_compression(
    packet,
    compress_function,
    bandwidth=WAN_BPS
):

    traffic_type = classify_packet(packet)

    if traffic_type in (
        'INVALID',
        'UNSUPPORTED',
        'SMALL',
        'ICMP'
    ):
        return MODE_RAW, packet

    best_mode = MODE_RAW
    best_payload = packet

    best_cost = transmission_time(
        len(packet),
        bandwidth
    )

    for algorithm in ['lz4', 'zstd', 'zstd_dict']:

        start = time.perf_counter()

        mode, compressed = compress_function(
            packet,
            algorithm
        )

        processing_time = (
            time.perf_counter() - start
        )

        if mode == MODE_RAW:
            continue

        estimated_cost = (
            processing_time
            + transmission_time(
                len(compressed),
                bandwidth
            )
        )

        if estimated_cost < best_cost:

            best_cost = estimated_cost
            best_mode = mode
            best_payload = compressed

    return best_mode, best_payload
