
import hashlib
import json
import signal
import struct
import subprocess
import time

from datetime import datetime
from pathlib import Path

from lab_control import (
    ALGORITHMS,
    PROJECT_DIR,
    set_mode,
    run_command
)


RESULTS_DIR = PROJECT_DIR / 'results' / 'experiments'
TRAFFIC_DIR = Path('/tmp/smartwan-http')

SERVER_IP = '10.20.20.10'
WAN_INTERFACE = 'gA-eth1'

ALLOWED_FILES = (
    'reporte.txt',
    'enterprise.json'
)


def sha256_file(path):

    digest = hashlib.sha256()

    with open(path, 'rb') as file:

        for chunk in iter(
            lambda: file.read(65536), b''
        ):
            digest.update(chunk)

    return digest.hexdigest()


def read_pcap(path):

    total_bytes = 0
    total_packets = 0

    with open(path, 'rb') as file:

        header = file.read(24)

        if len(header) != 24:
            raise ValueError('PCAP incompleto')

        magic = header[:4]

        if magic in (
            b'\xd4\xc3\xb2\xa1',
            b'\x4d\x3c\xb2\xa1'
        ):
            endian = '<'

        elif magic in (
            b'\xa1\xb2\xc3\xd4',
            b'\xa1\xb2\x3c\x4d'
        ):
            endian = '>'

        else:
            raise ValueError('Formato PCAP desconocido')

        while True:

            packet_header = file.read(16)

            if not packet_header:
                break

            if len(packet_header) != 16:
                raise ValueError('Cabecera PCAP incompleta')

            _, _, captured, original = struct.unpack(
                endian + 'IIII',
                packet_header
            )

            if len(file.read(captured)) != captured:
                raise ValueError('Paquete PCAP incompleto')

            total_bytes += original
            total_packets += 1

    return total_bytes, total_packets


def run_experiment(net, algorithm, filename, output_dir):

    if algorithm not in ALGORITHMS:
        raise ValueError('Algoritmo no soportado')

    if filename not in ALLOWED_FILES:
        raise ValueError('Archivo no permitido')

    output_dir = Path(output_dir)

    output_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    original_file = TRAFFIC_DIR / filename

    if not original_file.is_file():
        raise FileNotFoundError(original_file)

    received_file = output_dir / f'{algorithm}-received'
    pcap_file = output_dir / f'{algorithm}.pcap'
    capture_log = output_dir / f'{algorithm}-capture.log'

    print(f'\n=== EXPERIMENTO {algorithm.upper()} ===')

    set_mode(net, algorithm)

    # Calentar las rutas antes de medir
    run_command(
        net['c1'],
        [
            'ping', '-c', '2',
            '-W', '2', SERVER_IP
        ]
    )

    gateway = net['gA']

    with open(capture_log, 'w') as log:

        capture = gateway.popen(
            [
                'tcpdump',
                '-i', WAN_INTERFACE,
                '-nn',
                '-s', '0',
                '-U',
                '-w', str(pcap_file),
                'ip'
            ],
            stdout=log,
            stderr=subprocess.STDOUT
        )

    try:

        # Verificar que tcpdump este listo
        for _ in range(50):

            if capture.poll() is not None:
                raise RuntimeError(
                    'Error al iniciar tcpdump'
                )

            if 'listening on' in capture_log.read_text():
                break

            time.sleep(0.1)

        else:
            raise RuntimeError('Captura no disponible')

        # Transferencia HTTP real
        output = run_command(
            net['c1'],
            [
                'curl',
                '--max-time', '60',
                '-f', '-sS',
                '-o', str(received_file),
                '-w',
                '%{size_download} %{time_total}',
                f'http://{SERVER_IP}:8000/{filename}'
            ]
        )

        downloaded, duration = output.strip().split()

        downloaded = int(downloaded)
        duration = float(duration)

        # Permitir que terminen los ACK pendientes
        time.sleep(0.3)

    finally:

        if capture.poll() is None:

            capture.send_signal(signal.SIGINT)

            try:
                capture.wait(timeout=5)

            except subprocess.TimeoutExpired:
                capture.kill()
                capture.wait()

    if capture.returncode != 0:
        raise RuntimeError('Captura PCAP no finalizada correctamente')

    if '0 packets dropped by kernel' not in capture_log.read_text():
        raise RuntimeError('Revisar perdida de paquetes de captura')

    wan_bytes, wan_packets = read_pcap(pcap_file)

    if wan_bytes == 0:
        raise RuntimeError('No se capturo trafico WAN')

    original_hash = sha256_file(original_file)
    received_hash = sha256_file(received_file)

    integrity = (
        original_hash == received_hash
        and downloaded == original_file.stat().st_size
    )

    if not integrity:
        raise RuntimeError('Error de integridad')

    effective_mbps = (
        downloaded * 8 / duration / 1_000_000
    )

    result = {
        'algorithm': algorithm,
        'filename': filename,
        'original_bytes': downloaded,
        'wan_bytes': wan_bytes,
        'wan_packets': wan_packets,
        'duration_seconds': duration,
        'effective_mbps': effective_mbps,
        'integrity': integrity,
        'sha256': original_hash,
        'pcap': str(pcap_file)
    }

    if algorithm != 'baseline':

        for name in ('gA', 'gB'):

            source = Path(f'/tmp/smartwan-{name}.log')

            if source.exists():

                destination = (
                    output_dir / f'{algorithm}-{name}.log'
                )

                destination.write_text(
                    source.read_text()
                )

    print(f'Archivo: {filename}')
    print(f'Bytes originales: {downloaded}')
    print(f'Bytes WAN: {wan_bytes}')
    print(f'Paquetes WAN: {wan_packets}')
    print(f'Tiempo: {duration:.4f} segundos')
    print(f'Rendimiento: {effective_mbps:.2f} Mbps')
    print('Integridad: OK')

    return result


def run_benchmark(net, filename='enterprise.json'):

    timestamp = datetime.now().strftime(
        '%Y%m%d-%H%M%S-%f'
    )

    output_dir = RESULTS_DIR / timestamp

    output_dir.mkdir(
        parents=True,
        exist_ok=False
    )

    results = []

    try:

        for algorithm in ALGORITHMS:

            result = run_experiment(
                net,
                algorithm,
                filename,
                output_dir
            )

            results.append(result)

            # Guardar avances de cada experimento
            (output_dir / 'partial.json').write_text(
                json.dumps(results, indent=4)
            )

        baseline = results[0]

        for result in results:

            result['wan_saving_percent'] = (
                1 - result['wan_bytes']
                / baseline['wan_bytes']
            ) * 100

            result['speedup'] = (
                baseline['duration_seconds']
                / result['duration_seconds']
            )

            result['time_reduction_percent'] = (
                1 - result['duration_seconds']
                / baseline['duration_seconds']
            ) * 100

        summary = {
            'timestamp': timestamp,
            'filename': filename,
            'results': results
        }

        summary_file = output_dir / 'summary.json'

        summary_file.write_text(
            json.dumps(summary, indent=4)
        )

        print('\n' + '=' * 76)
        print('RESULTADOS SMARTWAN 360')
        print('=' * 76)

        print(
            f'{"ALGORITMO":<14}'
            f'{"BYTES WAN":>12}'
            f'{"TIEMPO":>10}'
            f'{"AHORRO":>11}'
            f'{"MBPS":>9}'
            f'{"FACTOR":>9}'
        )

        for result in results:

            print(
                f'{result["algorithm"].upper():<14}'
                f'{result["wan_bytes"]:>12}'
                f'{result["duration_seconds"]:>9.3f}s'
                f'{result["wan_saving_percent"]:>10.2f}%'
                f'{result["effective_mbps"]:>9.2f}'
                f'{result["speedup"]:>8.2f}x'
            )

        print('=' * 76)
        print(f'Resultados guardados en: {summary_file}')

    finally:

        # Dejar el laboratorio en modo adaptativo
        set_mode(net, 'adaptive')

    return summary