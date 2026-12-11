from typing import Literal
from pydantic import BaseModel
from backend.lab_client import request_lab
from fastapi import FastAPI, HTTPException

from network.wan_profile import as_dict as wan_profile

from backend.repository import (
    get_experiments,
    get_latest_experiment,
    get_experiment,
    get_dashboard
)


app = FastAPI(
    title='SmartWAN 360 API',
    description=(
        'Plataforma de optimizacion '
        'adaptativa de redes WAN'
    ),
    version='1.0.0'
)


@app.get('/')
def root():

    return {
        'project': 'SmartWAN 360',
        'version': '1.0.0',
        'status': 'online'
    }


@app.get('/api/health')
def health():

    return {
        'api': 'online'
    }


@app.get('/api/algorithms')
def algorithms():

    return [
        {
            'id': 'baseline',
            'name': 'Convencional',
            'description': 'Enrutamiento sin tunel'
        },
        {
            'id': 'raw',
            'name': 'RAW',
            'description': 'Tunel sin compresion'
        },
        {
            'id': 'lz4',
            'name': 'LZ4',
            'description': 'Compresion de alta velocidad'
        },
        {
            'id': 'zstd',
            'name': 'Zstandard',
            'description': 'Compresion general'
        },
        {
            'id': 'zstd_dict',
            'name': 'Zstandard Dictionary',
            'description': 'Compresion especializada'
        },
        {
            'id': 'adaptive',
            'name': 'SmartWAN Adaptive',
            'description': 'Seleccion automatica'
        }
    ]


@app.get('/api/topology')
def topology():

    return {
        'configuration': 'nominal',
        'wan': wan_profile(),
        'nodes': [
            {
                'id': 'c1',
                'name': 'Cliente',
                'type': 'client',
                'ip': '10.10.10.10'
            },
            {
                'id': 'gA',
                'name': 'Gateway A',
                'type': 'router',
                'ip': '10.0.0.1'
            },
            {
                'id': 'gB',
                'name': 'Gateway B',
                'type': 'router',
                'ip': '10.0.0.2'
            },
            {
                'id': 's1',
                'name': 'Servidor',
                'type': 'server',
                'ip': '10.20.20.10'
            }
        ],
        'links': [
            {
                'source': 'c1',
                'target': 'gA',
                'type': 'lan'
            },
            {
                'source': 'gA',
                'target': 'gB',
                'type': 'wan'
            },
            {
                'source': 'gB',
                'target': 's1',
                'type': 'lan'
            }
        ]
    }


@app.get('/api/experiments')
def experiments():

    return get_experiments()


@app.get('/api/experiments/latest')
def latest_experiment():

    result = get_latest_experiment()

    if result is None:

        raise HTTPException(
            status_code=404,
            detail='No existen experimentos'
        )

    return result


@app.get('/api/experiments/{experiment_id}')
def experiment_detail(experiment_id: str):

    result = get_experiment(experiment_id)

    if result is None:

        raise HTTPException(
            status_code=404,
            detail='Experimento no encontrado'
        )

    return result


@app.get('/api/dashboard')
def dashboard():

    result = get_dashboard()

    if result is None:

        raise HTTPException(
            status_code=404,
            detail='No existen resultados'
        )

    return result


# ==========================================
# CONTROL ACTIVO DEL LABORATORIO SMARTWAN
# ==========================================


class ModeRequest(BaseModel):

    algorithm: Literal[
        'baseline',
        'raw',
        'lz4',
        'zstd',
        'zstd_dict',
        'adaptive'
    ]


class BenchmarkRequest(BaseModel):

    filename: Literal[
        'reporte.txt',
        'enterprise.json',
        'aleatorio.bin'
    ] = 'enterprise.json'


@app.get('/api/lab/status')
def lab_status():

    return request_lab('status')


@app.post('/api/lab/mode')
def lab_mode(request: ModeRequest):

    return request_lab(
        'set_mode',
        algorithm=request.algorithm
    )


@app.post('/api/lab/benchmark')
def lab_benchmark(request: BenchmarkRequest):

    return request_lab(
        'benchmark',
        filename=request.filename
    )
