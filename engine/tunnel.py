
import argparse
import fcntl
import os
import select
import socket
import struct
import time

from packet import encode_packet, decode_packet
from compression import MODE_NAMES


TUNSETIFF = 0x400454ca
IFF_TUN = 0x0001
IFF_NO_PI = 0x1000

PORT = 5000


def create_tun(name):

    fd = os.open('/dev/net/tun', os.O_RDWR)

    request = struct.pack(
        '16sH22x',
        name.encode(),
        IFF_TUN | IFF_NO_PI
    )

    fcntl.ioctl(fd, TUNSETIFF, request)

    return fd


def run_tunnel(local_ip, peer_ip, algorithm):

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

    mode_counts = {
        'RAW': 0,
        'LZ4': 0,
        'ZSTD': 0,
        'ZSTD_DICT': 0
    }

    last_report = time.monotonic()

    print('SmartWAN 360 iniciado', flush=True)
    print(f'Local: {local_ip}:{PORT}', flush=True)
    print(f'Remoto: {peer_ip}:{PORT}', flush=True)
    print(f'Algoritmo: {algorithm.upper()}', flush=True)

    try:

        while True:

            readable, _, _ = select.select(
                [tun_fd, sock], [], [], 1
            )

            for source in readable:

                if source == tun_fd:

                    packet = os.read(tun_fd, 65535)

                    try:
                        encoded = encode_packet(
                            packet,
                            algorithm
                        )
                    except ValueError:
                        continue

                    sock.sendto(encoded, peer)

                    mode = encoded[4]
                    mode_name = MODE_NAMES[mode]

                    mode_counts[mode_name] += 1

                    sent_packets += 1
                    original_bytes += len(packet)
                    compressed_bytes += len(encoded) - 7
                    sent_bytes += len(encoded)

                elif source == sock:

                    data, address = sock.recvfrom(65535)

                    if address != peer:
                        continue

                    try:
                        packet = decode_packet(data)
                    except ValueError:
                        continue

                    os.write(tun_fd, packet)

                    received_packets += 1
                    received_bytes += len(data)

            now = time.monotonic()

            if now - last_report >= 2:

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
                    f'ZSTD_DICT: {mode_counts["ZSTD_DICT"]}',
                    flush=True
                )

                last_report = now

    except KeyboardInterrupt:
        print('SmartWAN detenido', flush=True)

    finally:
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

    args = parser.parse_args()

    run_tunnel(
        args.local,
        args.peer,
        args.algorithm
    )
