
import json
import os
import socket
import stat

from pathlib import Path

from lab_control import (
    ALGORITHMS,
    GATEWAYS,
    set_mode
)

from experiment import (
    ALLOWED_FILES,
    run_benchmark
)


SOCKET_DIR = Path('/run/smartwan360')
SOCKET_PATH = SOCKET_DIR / 'lab.sock'


class LabServer:

    def __init__(self, net, algorithm='adaptive'):

        self.net = net
        self.algorithm = algorithm

    def get_status(self):

        gateways = []

        for name, local, peer, tun_ip, remote in GATEWAYS:

            node = self.net[name]

            route = node.cmd(
                f'ip route show {remote}'
            ).strip()

            sockets = node.cmd('ss -lun')

            tunnel_active = (
                f'{local}:5000' in sockets
                and 'dev sw0' in route
            )

            log_path = Path(
                f'/tmp/smartwan-{name}.log'
            )

            statistics = None

            if tunnel_active and log_path.exists():

                lines = log_path.read_text().splitlines()

                statistics = next(
                    (
                        line for line in reversed(lines)
                        if line.startswith('TX:')
                    ),
                    None
                )

            gateways.append({
                'id': name,
                'ip': local,
                'route': route,
                'tunnel_active': tunnel_active,
                'statistics': statistics
            })

        http_active = (
            '10.20.20.10:8000'
            in self.net['s1'].cmd('ss -ltn')
        )

        return {
            'status': 'running',
            'algorithm': self.algorithm,
            'http_active': http_active,
            'gateways': gateways,
            'wan': {
                'bandwidth_mbps': 5,
                'delay_ms': 25
            }
        }

    def change_mode(self, algorithm):

        if algorithm not in ALGORITHMS:
            raise ValueError('Algoritmo no permitido')

        self.algorithm = 'unknown'

        set_mode(self.net, algorithm)

        self.algorithm = algorithm

        return self.get_status()

    def benchmark(self, filename):

        if filename not in ALLOWED_FILES:
            raise ValueError('Archivo no permitido')

        self.algorithm = 'unknown'

        result = run_benchmark(
            self.net,
            filename
        )

        # run_benchmark restaura el modo adaptativo
        self.algorithm = 'adaptive'

        return result

    def handle_request(self, request):

        action = request.get('action')

        if action == 'status':

            return self.get_status()

        if action == 'set_mode':

            return self.change_mode(
                request.get('algorithm')
            )

        if action == 'benchmark':

            return self.benchmark(
                request.get(
                    'filename',
                    'enterprise.json'
                )
            )

        raise ValueError('Operacion no permitida')

    def serve(self):

        if os.geteuid() != 0:
            raise RuntimeError(
                'Mininet necesita privilegios root'
            )

        group_id = int(os.environ['SUDO_GID'])

        SOCKET_DIR.mkdir(
            mode=0o750,
            exist_ok=True
        )

        info = SOCKET_DIR.lstat()

        if (
            not stat.S_ISDIR(info.st_mode)
            or info.st_uid != 0
        ):
            raise RuntimeError(
                'Directorio de socket no seguro'
            )

        os.chown(SOCKET_DIR, 0, group_id)
        os.chmod(SOCKET_DIR, 0o750)

        if SOCKET_PATH.exists():
            raise RuntimeError(
                'Ya existe un socket del laboratorio'
            )

        server = socket.socket(
            socket.AF_UNIX,
            socket.SOCK_STREAM
        )

        try:

            server.bind(str(SOCKET_PATH))

            os.chown(SOCKET_PATH, 0, group_id)
            os.chmod(SOCKET_PATH, 0o660)

            server.listen(4)

            print('\n================================')
            print(' SMARTWAN 360 API MODE')
            print(f' Socket: {SOCKET_PATH}')
            print(' Esperando solicitudes de FastAPI')
            print(' CTRL+C para cerrar el laboratorio')
            print('================================\n')

            while True:

                connection, _ = server.accept()

                with connection:

                    connection.settimeout(5)

                    try:

                        with connection.makefile('rb') as stream:

                            raw = stream.readline(8193)

                        if len(raw) > 8192:
                            raise ValueError(
                                'Solicitud demasiado grande'
                            )

                        request = json.loads(raw)

                        if not isinstance(request, dict):
                            raise ValueError(
                                'Solicitud invalida'
                            )

                        result = self.handle_request(
                            request
                        )

                        response = {
                            'ok': True,
                            'data': result
                        }

                    except Exception as error:

                        response = {
                            'ok': False,
                            'error': str(error)
                        }

                    try:

                        connection.sendall(
                            json.dumps(response).encode()
                            + b'\n'
                        )

                    except OSError:

                        print(
                            'Cliente desconectado'
                        )

        finally:

            server.close()
            SOCKET_PATH.unlink(missing_ok=True)

            print('Servidor del laboratorio detenido')
