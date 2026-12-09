
import json

from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parents[1]

RESULTS_DIR = (
    PROJECT_DIR
    / 'results'
    / 'experiments'
)


def get_experiment_files():

    if not RESULTS_DIR.exists():
        return []

    return sorted(
        RESULTS_DIR.glob('*/summary.json'),
        reverse=True
    )


def read_experiment(path):

    with open(path, 'r', encoding='utf-8') as file:

        return json.load(file)


def get_experiments():

    experiments = []

    for path in get_experiment_files():

        data = read_experiment(path)

        experiments.append({
            'id': path.parent.name,
            'timestamp': data['timestamp'],
            'filename': data['filename'],
            'algorithms': len(data['results'])
        })

    return experiments


def get_latest_experiment():

    files = get_experiment_files()

    if not files:
        return None

    return read_experiment(files[0])


def get_experiment(experiment_id):

    for path in get_experiment_files():

        if path.parent.name == experiment_id:

            return read_experiment(path)

    return None


def get_dashboard():

    experiment = get_latest_experiment()

    if experiment is None:
        return None

    results = experiment['results']

    baseline = next(
        r for r in results
        if r['algorithm'] == 'baseline'
    )

    adaptive = next(
        r for r in results
        if r['algorithm'] == 'adaptive'
    )

    return {
        'experiment_id': experiment['timestamp'],
        'filename': experiment['filename'],
        'original_bytes': adaptive['original_bytes'],

        'baseline_wan_bytes': baseline['wan_bytes'],
        'optimized_wan_bytes': adaptive['wan_bytes'],

        'saved_bytes': (
            baseline['wan_bytes']
            - adaptive['wan_bytes']
        ),

        'wan_saving_percent': (
            adaptive['wan_saving_percent']
        ),

        'baseline_duration': (
            baseline['duration_seconds']
        ),

        'optimized_duration': (
            adaptive['duration_seconds']
        ),

        'effective_mbps': adaptive['effective_mbps'],

        'speedup': adaptive['speedup'],

        'time_reduction_percent': (
            adaptive['time_reduction_percent']
        ),

        'integrity': all(
            r['integrity'] for r in results
        ),

        'results': results
    }
