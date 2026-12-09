
import json
import socket
import threading

from fastapi import HTTPException


SOCKET_PATH = '/run/smartwan360/lab.sock'

LAB_LOCK = threading.Lock()


def request_lab(action, **parameters):

    if not LAB_LOCK.acquire(blocking=False):

        raise HTTPException(
            status_code=409,
            detail='El laboratorio esta ocupado'
        )

    try:

        request = {
            'action': action,
            **parameters
        }

        with socket.socket(
            socket.AF_UNIX,
            socket.SOCK_STREAM
        ) as connection:

            connection.settimeout(
                600 if action == 'benchmark' else 30
            )

            connection.connect(SOCKET_PATH)

            connection.sendall(
                json.dumps(request).encode()
                + b'\n'
            )

            with connection.makefile('rb') as stream:

                raw = stream.readline()

            if not raw:

                raise RuntimeError(
                    'Respuesta vacia del laboratorio'
                )

            response = json.loads(raw)

        if not response.get('ok'):

            raise HTTPException(
                status_code=500,
                detail=response.get(
                    'error',
                    'Error del laboratorio'
                )
            )

        return response['data']

    except (
        FileNotFoundError,
        ConnectionRefusedError,
        PermissionError
    ):

        raise HTTPException(
            status_code=503,
            detail=(
                'Laboratorio no disponible. '
                'Iniciar Mininet en modo API.'
            )
        )

    except socket.timeout:

        raise HTTPException(
            status_code=504,
            detail='Tiempo de respuesta agotado'
        )

    except (OSError, ValueError, RuntimeError) as error:

        raise HTTPException(
            status_code=502,
            detail=str(error)
        )

    finally:

        LAB_LOCK.release()
