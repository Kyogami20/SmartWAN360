"""
Agrega los resultados reales de results/experiments/*/summary.json.

Agrupa por (archivo de carga, perfil WAN, algoritmo) y calcula
promedio y desviacion estandar muestral de cada metrica.

Salidas:
    docs/resultados.csv     tabla completa para graficos
    docs/resultados.md      tablas listas para el informe

Uso:
    python3 tools/aggregate_results.py
"""

import csv
import json
import re
import statistics

from collections import defaultdict
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parents[1]
RESULTS_DIR = PROJECT_DIR / 'results' / 'experiments'
CSV_PATH = PROJECT_DIR / 'docs' / 'resultados.csv'
MD_PATH = PROJECT_DIR / 'docs' / 'resultados.md'

# Todos los experimentos anteriores a que el perfil se guardara en
# summary.json usaron este enlace (sin cambios en el historial git
# de network/topology.py)
DEFAULT_PROFILE = {
    'bandwidth_mbps': 5,
    'delay_ms': 25,
    'loss_percent': 0
}

ALGORITHM_ORDER = [
    'baseline', 'raw', 'lz4', 'zstd', 'zstd_dict', 'adaptive'
]

ALGORITHM_NAMES = {
    'baseline': 'Baseline (sin tunel)',
    'raw': 'Tunel sin compresion',
    'lz4': 'LZ4',
    'zstd': 'Zstandard (nivel 3)',
    'zstd_dict': 'Zstandard + diccionario',
    'adaptive': 'SmartWAN adaptativo'
}

ENGINE_VERSIONS = {
    1: 'v1: prueba los 3 algoritmos por paquete',
    2: 'v2: por flujo + entropia en cada paquete',
    3: 'v3: la cabecera HTTP fijaba la decision del flujo',
    4: 'v4: final'
}


def engine_version(summary):

    """
    Version del motor adaptativo de una corrida. Las corridas
    anteriores a que se registrara el campo se identifican por los
    campos que si tienen (sin wan_profile = v1, con wan_profile = v2).
    """

    if 'engine_version' in summary:
        return summary['engine_version']

    return 2 if 'wan_profile' in summary else 1


METRICS = [
    ('wan_bytes', 'Bytes WAN'),
    ('wan_saving_percent', 'Ahorro WAN (%)'),
    ('compression_ratio', 'Ratio'),
    ('duration_seconds', 'Tiempo (s)'),
    ('effective_mbps', 'Goodput (Mbps)'),
    ('compress_ms', 'T. compresion (ms)'),
    ('decompress_ms', 'T. descompresion (ms)'),
    ('agent_cpu_ms', 'CPU agente (ms)')
]


def profile_label(profile):

    return (
        f'{profile["bandwidth_mbps"]} Mbps, '
        f'{profile["delay_ms"]} ms, '
        f'{profile["loss_percent"]}% perdida'
    )


def missing_capture_packets(run_dir):

    """
    Paquetes que tcpdump recibio pero no escribio en el pcap, sumando
    todos los modos de la corrida (segun los *-capture.log).
    Si es > 0, los bytes WAN de la corrida estan subestimados.
    """

    missing = 0
    logs = list(run_dir.glob('*-capture.log'))

    # Sin logs no se puede verificar la captura: se descarta
    if not logs:
        return None

    for log in logs:

        text = log.read_text()

        captured = re.search(r'(\d+) packets? captured', text)
        received = re.search(r'(\d+) packets? received by filter', text)

        if not (captured and received):
            return None

        missing += int(received[1]) - int(captured[1])

    return missing


def load_runs():

    groups = defaultdict(lambda: defaultdict(list))
    runs = defaultdict(list)
    excluded = []

    for path in sorted(RESULTS_DIR.glob('*/summary.json')):

        summary = json.loads(path.read_text())

        # Corridas nuevas: verificacion guardada en el propio resumen
        flags = [
            r.get('capture_missing_packets')
            for r in summary['results']
        ]

        if all(isinstance(flag, int) for flag in flags):
            missing = sum(flags)
        else:
            missing = missing_capture_packets(path.parent)

        if missing != 0:
            excluded.append((summary['timestamp'], summary['filename'], missing))
            continue

        profile = summary.get('wan_profile', DEFAULT_PROFILE)
        key = (summary['filename'], profile_label(profile))

        runs[key].append(summary['timestamp'])

        baseline = next(
            r for r in summary['results']
            if r['algorithm'] == 'baseline'
        )

        version = engine_version(summary)

        for result in summary['results']:

            row = dict(result)

            # Solo la politica adaptativa cambio entre versiones; los
            # demas modos usan el mismo codigo y se agrupan juntos
            algorithm = result['algorithm']

            if algorithm == 'adaptive':
                algorithm = f'adaptive@{version}'

            # Ratio respecto al trafico WAN del baseline
            row['compression_ratio'] = (
                baseline['wan_bytes'] / result['wan_bytes']
            )

            groups[key][algorithm].append(row)

    return groups, runs, excluded


def stats(values):

    if not values:
        return None, None

    mean = statistics.fmean(values)

    std = (
        statistics.stdev(values)
        if len(values) > 1 else 0.0
    )

    return mean, std


def fmt(mean, std, decimals):

    if mean is None:
        return 'n/d'

    if decimals == 0:
        return f'{mean:,.0f} ± {std:,.0f}'

    return f'{mean:.{decimals}f} ± {std:.{decimals}f}'


def main():

    groups, runs, excluded = load_runs()

    csv_rows = []

    md = [
        '# Resultados experimentales de SmartWAN 360',
        '',
        '> Documento **generado automaticamente** por '
        '`tools/aggregate_results.py` a partir de los archivos '
        '`results/experiments/*/summary.json`. No editar a mano: '
        'volver a ejecutar el script tras nuevos experimentos.',
        '',
        'Formato de cada celda: **promedio ± desviacion estandar '
        'muestral** sobre *n* corridas independientes. '
        '"n/d" = metrica no registrada en esas corridas (se agrego '
        'despues de ejecutarlas).',
        '',
        'Definiciones:',
        '',
        '- **Bytes WAN**: longitud de las tramas capturadas con '
        'tcpdump en la interfaz WAN `gA-eth1` (Ethernet 14 B + IP + '
        'UDP + SWAN + carga), ambos sentidos: datos y ACK.',
        '- **Ahorro WAN** = (1 − Bytes WAN / Bytes WAN del baseline) '
        '× 100. Negativo = la estrategia aumento el trafico.',
        '- **Ratio** = Bytes WAN baseline / Bytes WAN del algoritmo.',
        '- **Goodput** = bytes del archivo entregado × 8 / tiempo de '
        'descarga. Mide datos utiles por segundo; puede superar el '
        'ancho de banda del enlace porque por la WAN viajan menos '
        'bytes. No es un aumento de la capacidad fisica.',
        '- **T. compresion / descompresion**: tiempo total dentro '
        'del motor en gA y gB (incluye los sondeos del modo '
        'adaptativo).',
        '- **CPU agente**: tiempo de CPU de los dos procesos del '
        'tunel durante la corrida.',
        '- **Integridad**: SHA-256 del archivo recibido igual al '
        'original en todas las corridas.',
        ''
    ]

    if excluded:

        md += [
            '## Corridas descartadas',
            '',
            'Corridas con **captura incompleta**: tcpdump recibio '
            'paquetes que no llego a escribir en el pcap (sin '
            '`--immediate-mode`, libpcap entrega los paquetes por '
            'bloques y el ultimo se perdia al detener la captura). '
            'Sus bytes WAN estan subestimados, por eso no se usan. '
            'Los tiempos y la integridad de esas corridas eran '
            'correctos, pero se descartan completas para no mezclar '
            'mediciones.',
            '',
            '| Corrida | Carga | Paquetes no escritos (suma de modos) |',
            '|---|---|---|'
        ]

        md += [
            f'| `{t}` | `{f}` | '
            f'{m if m is not None else "log no disponible"} |'
            for t, f, m in excluded
        ]

        md.append('')

    if not groups:

        md += [
            '## Resultados validos',
            '',
            '**Pendiente:** todavia no hay corridas con captura '
            'completa. Ejecutar nuevos benchmarks.',
            ''
        ]

    for (filename, profile), algorithms in sorted(groups.items()):

        timestamps = runs[(filename, profile)]

        md += [
            f'## Carga `{filename}` — WAN {profile}',
            '',
            f'Corridas (n = {len(timestamps)}): '
            + ', '.join(f'`{t}`' for t in timestamps),
            '',
            '| Algoritmo | n | '
            + ' | '.join(label for _, label in METRICS)
            + ' | Integridad |',
            '|' + '---|' * (len(METRICS) + 3)
        ]

        order = [a for a in ALGORITHM_ORDER if a != 'adaptive']
        order += sorted(a for a in algorithms if a.startswith('adaptive@'))

        for algorithm in order:

            rows = algorithms.get(algorithm)

            if not rows:
                continue

            cells = []
            csv_row = {
                'filename': filename,
                'wan_profile': profile,
                'algorithm': algorithm,
                'runs': len(rows)
            }

            for metric, _ in METRICS:

                values = [
                    r[metric] for r in rows if metric in r
                ]

                mean, std = stats(values)

                decimals = (
                    0 if metric == 'wan_bytes'
                    else 3 if metric == 'duration_seconds'
                    else 2
                )

                cells.append(fmt(mean, std, decimals))

                csv_row[f'{metric}_mean'] = mean
                csv_row[f'{metric}_std'] = std
                csv_row[f'{metric}_n'] = len(values)

            integrity = all(r['integrity'] for r in rows)
            csv_row['integrity_all'] = integrity

            csv_rows.append(csv_row)

            if algorithm.startswith('adaptive@'):
                version = int(algorithm.split('@')[1])
                name = (
                    f'{ALGORITHM_NAMES["adaptive"]} '
                    f'({ENGINE_VERSIONS.get(version, f"v{version}")})'
                )
            else:
                name = ALGORITHM_NAMES[algorithm]

            md.append(
                f'| {name} | {len(rows)} | '
                + ' | '.join(cells)
                + f' | {"OK" if integrity else "FALLO"} |'
            )

        # Decisiones del motor adaptativo, si se registraron
        for algorithm in order:

            if not algorithm.startswith('adaptive@'):
                continue

            decisions = [
                r['decision_counts']
                for r in algorithms[algorithm]
                if 'decision_counts' in r
            ]

            if not decisions:
                continue

            total = defaultdict(int)

            for item in decisions:
                for key, value in item.items():
                    total[key] += value

            version = int(algorithm.split('@')[1])

            md += [
                '',
                f'Decisiones del adaptativo v{version} '
                '(suma de corridas, paquetes): '
                + ', '.join(
                    f'{k} = {v}' for k, v in total.items() if v
                )
            ]

        md.append('')

    CSV_PATH.parent.mkdir(parents=True, exist_ok=True)

    fieldnames = sorted(
        {key for row in csv_rows for key in row},
        key=lambda k: (
            k not in ('filename', 'wan_profile', 'algorithm', 'runs'),
            k
        )
    )

    with CSV_PATH.open('w', newline='', encoding='utf-8') as file:

        writer = csv.DictWriter(file, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(csv_rows)

    MD_PATH.parent.mkdir(parents=True, exist_ok=True)
    MD_PATH.write_text('\n'.join(md), encoding='utf-8')

    print(f'Grupos validos: {len(groups)}')
    print(f'Corridas descartadas: {len(excluded)}')
    print(f'CSV: {CSV_PATH}')
    print(f'Markdown: {MD_PATH}')


if __name__ == '__main__':

    main()
