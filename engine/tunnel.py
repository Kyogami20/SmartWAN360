
import argparse
import fcntl
import json
import os
import select
import signal
import socket
import struct
import time

import adaptive

from packet import encode_packet, decode_packet
from compression import MODE_NAMES


TUNSETIFF = 0x400454ca
IFF_TUN = 0x0001
IFF_NO_PI = 0x1000

PORT = 5000

STATS_INTERVAL = 0.25
REPORT_INTERVAL = 2


def write_stats(path, stats):

    """Escritura atomica: nunca se lee un JSON a medias."""

    temporary = f'{path}.tmp'

    with open(temporary, 'w') as file:
        json.dump(stats, file)

    os.replace(temporary, path)


def handle_sigterm(signum, frame):

    # Convertir SIGTERM en salida ordenada para que el bloque
    # finally escriba las estadisticas finales
    raise SystemExit(0)


def create_tun(name):

    fd = os.open('/dev/net/tun', os.O_RDWR)

    request = struct.pack(
        '16sH22x',
        name.encode(),
        IFF_TUN | IFF_NO_PI
    )

    fcntl.ioctl(fd, TUNSETIFF, request)

    return fd


def run_tunnel(
    local_ip,
    peer_ip,
    algorithm,
    bandwidth_mbps=5,
    stats_file=None
):

    signal.signal(signal.SIGTERM, handle_sigterm)

    adaptive.set_bandwidth(bandwidth_mbps * 1_000_000)

    tun_fd = create_tun('sw0')

    sock = socket.socket(
        socket.AF_INET,
        socket.SOCK_DGRAM
    )

    sock.bind((local_ip, PORT))

    peer = (peer_ip, PORT)

    sent_packets = 0
    received_packets = 0

    original_bytes = 0
    compressed_bytes = 0
    sent_bytes = 0
    received_bytes = 0
    restored_bytes = 0

    # Costo de procesamiento del agente
    compress_seconds = 0.0
    decompress_seconds = 0.0
    cpu_start = time.process_time()

    mode_counts = {
        'RAW': 0,
        'LZ4': 0,
        'ZSTD': 0,
        'ZSTD_DICT': 0
    }

    last_report = time.monotonic()
    last_stats = 0.0
    stats_dirty = True

    def snapshot():

        return {
            'algorithm': algorithm,
            'bandwidth_mbps': bandwidth_mbps,
            'sent_packets': sent_packets,
            'received_packets': received_packets,
            'original_bytes': original_bytes,
            'compressed_bytes': compressed_bytes,
            'sent_bytes': sent_bytes,
            'received_bytes': received_bytes,
            'restored_bytes': restored_bytes,
            'compress_seconds': compress_seconds,
            'decompress_seconds': decompress_seconds,
            'cpu_seconds': time.process_time() - cpu_start,
            'mode_counts': dict(mode_counts),
            'decision_counts': dict(adaptive.decision_counts)
        }

    print('SmartWAN 360 iniciado', flush=True)
    print(f'Local: {local_ip}:{PORT}', flush=True)
    print(f'Remoto: {peer_ip}:{PORT}', flush=True)
    print(f'Algoritmo: {algorithm.upper()}', flush=True)

    try:

        while True:

            # Timeout corto para volcar las estadisticas finales
            # poco despues del ultimo paquete
            readable, _, _ = select.select(
                [tun_fd, sock], [], [], STATS_INTERVAL
            )

            for source in readable:

                if source == tun_fd:

                    packet = os.read(tun_fd, 65535)

                    start = time.perf_counter()

                    try:
                        encoded = encode_packet(
                            packet,
                            algorithm
                        )
                    except ValueError:
                        continue

                    compress_seconds += (
                        time.perf_counter() - start
                    )

                    sock.sendto(encoded, peer)

                    mode = encoded[4]
                    mode_name = MODE_NAMES[mode]

                    mode_counts[mode_name] += 1

                    sent_packets += 1
                    original_bytes += len(packet)
                    compressed_bytes += len(encoded) - 7
                    sent_bytes += len(encoded)
                    stats_dirty = True

                elif source == sock:

                    data, address = sock.recvfrom(65535)

                    if address != peer:
                        continue

                    start = time.perf_counter()

                    try:
                        packet = decode_packet(data)
                    except ValueError:
                        continue

                    decompress_seconds += (
                        time.perf_counter() - start
                    )

                    os.write(tun_fd, packet)

                    received_packets += 1
                    received_bytes += len(data)
                    restored_bytes += len(packet)
                    stats_dirty = True

            now = time.monotonic()

            if (
                stats_file
                and stats_dirty
                and now - last_stats >= STATS_INTERVAL
            ):
                write_stats(stats_file, snapshot())
                last_stats = now
                stats_dirty = False

            if now - last_report >= REPORT_INTERVAL:

                saved_bytes = (
                    original_bytes - compressed_bytes
                )

                saving = (
                    saved_bytes / original_bytes * 100
                    if original_bytes > 0 else 0
                )

                print(
                    f'TX: {sent_packets} paquetes | '
                    f'RX: {received_packets} paquetes | '
                    f'Original: {original_bytes} bytes | '
                    f'Payload: {compressed_bytes} bytes | '
                    f'UDP payload TX: {sent_bytes} bytes | '
                    f'UDP payload RX: {received_bytes} bytes | '
                    f'Ahorro compresion: {saving:.2f}% | '
                    f'RAW: {mode_counts["RAW"]} | '
                    f'LZ4: {mode_counts["LZ4"]} | '
                    f'ZSTD: {mode_counts["ZSTD"]} | '
                    f'ZSTD_DICT: {mode_counts["ZSTD_DICT"]} | '
                    f'T compresion: {compress_seconds * 1000:.1f} ms | '
                    f'T descompresion: '
                    f'{decompress_seconds * 1000:.1f} ms | '
                    f'Decisiones: {adaptive.decision_counts}',
                    flush=True
                )

                last_report = now

    except (KeyboardInterrupt, SystemExit):
        print('SmartWAN detenido', flush=True)

    finally:
        if stats_file:
            write_stats(stats_file, snapshot())

        sock.close()
        os.close(tun_fd)


if __name__ == '__main__':

    parser = argparse.ArgumentParser()

    parser.add_argument('--local', required=True)
    parser.add_argument('--peer', required=True)

    parser.add_argument(
        '--algorithm',
        choices=[
            'raw',
            'lz4',
            'zstd',
            'zstd_dict',
            'adaptive'
        ],
        default='raw'
    )

    parser.add_argument(
        '--bandwidth-mbps',
        type=float,
        default=5,
        help='Ancho de banda WAN para el modelo de costo adaptativo'
    )

    parser.add_argument(
        '--stats-file',
        default=None,
        help='Archivo JSON con estadisticas acumuladas del motor'
    )

    args = parser.parse_args()

    run_tunnel(
        args.local,
        args.peer,
        args.algorithm,
        args.bandwidth_mbps,
        args.stats_file
    )
