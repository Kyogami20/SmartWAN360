
import random
import subprocess
import time
import re

from pathlib import Path

from wan_profile import (
    WAN_BANDWIDTH_MBPS,
    WAN_DELAY_MS,
    WAN_LOSS_PERCENT
)


PROJECT_DIR = Path(__file__).resolve().parents[1]
ENGINE_PATH = PROJECT_DIR / 'engine' / 'tunnel.py'

ALGORITHMS = (
    'baseline',
    'raw',
    'lz4',
    'zstd',
    'zstd_dict',
    'adaptive'
)

GATEWAYS = [
    (
        'gA',
        '10.0.0.1',
        '10.0.0.2',
        '10.255.0.1/30',
        '10.20.20.0/24'
    ),
    (
        'gB',
        '10.0.0.2',
        '10.0.0.1',
        '10.255.0.2/30',
        '10.10.10.0/24'
    )
]

PROCESSES = {}


def stats_path(name):

    return Path(f'/tmp/smartwan-{name}-stats.json')


def run_command(node, arguments):

    process = node.popen(
        arguments,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True
    )

    output, error = process.communicate()

    if process.returncode != 0:
        raise RuntimeError(
            f'{node.name}: {error.strip()}'
        )

    return output


def restore_routes(net):

    for name, local, peer, tun_ip, remote in GATEWAYS:

        run_command(
            net[name],
            ['ip', 'route', 'replace',
             remote, 'via', peer]
        )


def stop_engines(net):

    restore_routes(net)

    for name, local, peer, tun_ip, remote in GATEWAYS:

        node = net[name]

        process = PROCESSES.pop(name, None)

        if process is not None:
            if process.poll() is None:
                process.terminate()

                try:
                    process.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()

        # Detener tambien los motores iniciados manualmente
        pattern = (
            f'^python3 -u {re.escape(str(ENGINE_PATH))} '
            f'--local {re.escape(local)} '
        )

        node.popen(
            ['pkill', '-TERM', '-f', pattern]
        ).wait()

    # Esperar a que desaparezcan las interfaces TUN
    for _ in range(50):

        active = any(
            'sw0:' in net[name].cmd(
                'ip link show sw0 2>/dev/null'
            )
            for name, *_ in GATEWAYS
        )

        if not active:
            break

        time.sleep(0.1)

    else:
        raise RuntimeError(
            'No se pudieron detener los motores anteriores'
        )

    print('Motores anteriores detenidos')


def start_engines(net, algorithm):

    for name, local, peer, tun_ip, remote in GATEWAYS:

        node = net[name]

        log_path = f'/tmp/smartwan-{name}.log'

        # Cada arranque del motor empieza con contadores en cero
        stats_path(name).unlink(missing_ok=True)

        with open(log_path, 'w') as log:

            process = node.popen(
                [
                    'python3',
                    '-u',
                    str(ENGINE_PATH),
                    '--local', local,
                    '--peer', peer,
                    '--algorithm', algorithm,
                    '--bandwidth-mbps', str(WAN_BANDWIDTH_MBPS),
                    '--stats-file', str(stats_path(name))
                ],
                stdout=log,
                stderr=subprocess.STDOUT
            )

        PROCESSES[name] = process

        # Verificar interfaz y socket UDP
        for _ in range(50):

            if process.poll() is not None:
                raise RuntimeError(
                    f'Error en {name}. Revisar {log_path}'
                )

            interface = node.cmd(
                'ip link show sw0 2>/dev/null'
            )

            sockets = node.cmd('ss -lun')

            if 'sw0:' in interface and f'{local}:5000' in sockets:
                break

            time.sleep(0.1)

        else:
            raise RuntimeError(
                f'El motor {name} no pudo iniciar'
            )

        run_command(
            node,
            ['ip', 'link', 'set', 'dev',
             'sw0', 'mtu', '1400', 'up']
        )

        run_command(
            node,
            ['ip', 'addr', 'replace',
             tun_ip, 'dev', 'sw0']
        )

        print(
            f'{name}: motor {algorithm.upper()} iniciado'
        )

    # Cambiar rutas cuando ambos motores esten listos
    for name, local, peer, tun_ip, remote in GATEWAYS:

        run_command(
            net[name],
            ['ip', 'route', 'replace',
             remote, 'dev', 'sw0']
        )


def set_mode(net, algorithm):

    if algorithm not in ALGORITHMS:
        raise ValueError('Algoritmo no soportado')

    print(f'\nConfigurando modo: {algorithm.upper()}')

    stop_engines(net)

    if algorithm == 'baseline':

        print('Enrutamiento convencional activo')
        return

    try:

        start_engines(net, algorithm)

    except Exception:

        stop_engines(net)
        raise

    print(f'Modo {algorithm.upper()} configurado')


def show_status(net):

    print('\n--- ESTADO SMARTWAN ---')

    for name, local, peer, tun_ip, remote in GATEWAYS:

        node = net[name]

        print(f'\nGateway: {name}')

        print(node.cmd(f'ip route show {remote}'))

        print(node.cmd('ss -lun'))

        print(node.cmd(
            f'tail -n 1 /tmp/smartwan-{name}.log'
        ))

    print('\nServidor HTTP:')

    print(net['s1'].cmd('ss -ltn'))


# ==========================================
# INICIO Y CIERRE AUTOMATICO DEL LABORATORIO
# ==========================================

TRAFFIC_DIR = Path('/tmp/smartwan-http')

HTTP_PROCESS = None


def prepare_traffic():

    TRAFFIC_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    report = TRAFFIC_DIR / 'reporte.txt'

    if not report.exists():

        report.write_text(
            'SmartWAN - Registro empresarial - '
            'Estado operativo - Sede Lima\n' * 40000,
            encoding='utf-8'
        )

    # Carga incompresible: bytes pseudoaleatorios con semilla fija
    # (reproducible). Representa trafico cifrado o ya comprimido
    # (ZIP, JPEG, video, TLS), donde comprimir no aporta nada.
    random_file = TRAFFIC_DIR / 'aleatorio.bin'

    if not random_file.exists():

        random_file.write_bytes(
            random.Random(2026).randbytes(2_000_000)
        )

    enterprise = TRAFFIC_DIR / 'enterprise.json'

    if not enterprise.exists():

        subprocess.run(
            [
                'python3',
                str(
                    PROJECT_DIR
                    / 'services'
                    / 'generate_traffic.py'
                )
            ],
            check=True
        )

    print('Archivos de prueba disponibles')


def start_http(net):

    global HTTP_PROCESS

    node = net['s1']

    if HTTP_PROCESS is not None:

        if HTTP_PROCESS.poll() is None:
            return

    with open('/tmp/smartwan-http.log', 'w') as log:

        HTTP_PROCESS = node.popen(
            [
                'python3',
                '-m',
                'http.server',
                '8000',
                '--bind',
                '10.20.20.10',
                '--directory',
                str(TRAFFIC_DIR)
            ],
            stdout=log,
            stderr=subprocess.STDOUT
        )

    for _ in range(50):

        if HTTP_PROCESS.poll() is not None:

            raise RuntimeError(
                'Error al iniciar el servidor HTTP'
            )

        sockets = node.cmd('ss -ltn')

        if '10.20.20.10:8000' in sockets:

            print('Servidor HTTP iniciado')
            return

        time.sleep(0.1)

    raise RuntimeError(
        'El servidor HTTP no responde'
    )


def stop_http():

    global HTTP_PROCESS

    if HTTP_PROCESS is not None:

        if HTTP_PROCESS.poll() is None:

            HTTP_PROCESS.terminate()

            try:
                HTTP_PROCESS.wait(timeout=3)

            except subprocess.TimeoutExpired:
                HTTP_PROCESS.kill()
                HTTP_PROCESS.wait()

        HTTP_PROCESS = None

    print('Servidor HTTP detenido')


def initialize_lab(net, algorithm='adaptive'):

    print('\n=== INICIANDO SMARTWAN 360 ===')

    try:

        prepare_traffic()

        start_http(net)

        set_mode(net, algorithm)

        run_command(
            net['c1'],
            ['ping', '-c', '2', '-W', '2',
             '10.20.20.10']
        )

        print('\n================================')
        print(' SMARTWAN 360 LISTO PARA OPERAR')
        print(f' Modo: {algorithm.upper()}')
        print(f' WAN: {WAN_BANDWIDTH_MBPS} Mbps')
        print(f' Latencia: {WAN_DELAY_MS} ms por sentido')
        print(f' Perdida: {WAN_LOSS_PERCENT}%')
        print('================================\n')

    except Exception:

        shutdown_lab(net)
        raise


def shutdown_lab(net):

    print('\nCerrando SmartWAN 360...')

    try:

        stop_engines(net)

    finally:

        stop_http()

    print('Servicios SmartWAN detenidos')
