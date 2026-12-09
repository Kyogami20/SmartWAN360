
import json
import random
from pathlib import Path

import zstandard as zstd


DICT_PATH = (
    Path(__file__).resolve().parents[1]
    / 'engine'
    / 'dictionaries'
    / 'enterprise.dict'
)

DICT_SIZE = 8192


def generate_samples(count=2000, seed=42):

    rng = random.Random(seed)

    locations = [
        'Lima',
        'Cusco',
        'Arequipa',
        'Trujillo'
    ]

    departments = [
        'Sistemas',
        'Finanzas',
        'Logistica',
        'Administracion'
    ]

    states = [
        'Operativo',
        'Pendiente',
        'Completado',
        'En revision'
    ]

    samples = []

    for i in range(count):

        record = {
            'id': rng.randint(100000, 999999),
            'empresa': 'SmartWAN Corporation',
            'sede': rng.choice(locations),
            'departamento': rng.choice(departments),
            'estado': rng.choice(states),
            'tipo_evento': 'Registro empresarial',
            'servicio': 'Sistema de gestion corporativa',
            'usuario': f'empleado_{rng.randint(1, 500)}',
            'transaccion': rng.randint(1000, 9999),
            'descripcion': (
                'Registro de actividad empresarial '
                'procesado por el sistema central'
            )
        }

        sample = json.dumps(
            record,
            ensure_ascii=True
        ).encode('utf-8')

        samples.append(sample)

    return samples


def train_dictionary():

    samples = generate_samples()

    dictionary = zstd.train_dictionary(
        DICT_SIZE,
        samples
    )

    DICT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    DICT_PATH.write_bytes(
        dictionary.as_bytes()
    )

    print('Diccionario entrenado correctamente')
    print(f'Muestras: {len(samples)}')
    print(f'Tamano: {len(dictionary)} bytes')
    print(f'ID: {dictionary.dict_id()}')
    print(f'Ruta: {DICT_PATH}')


def load_dictionary():

    return zstd.ZstdCompressionDict(
        DICT_PATH.read_bytes()
    )


if __name__ == '__main__':

    train_dictionary()
