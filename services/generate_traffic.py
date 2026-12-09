
import sys
import json

from pathlib import Path

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / 'engine')
)

from dictionary import generate_samples


OUTPUT_DIR = Path('/tmp/smartwan-http')

OUTPUT_DIR.mkdir(
    parents=True,
    exist_ok=True
)

samples = generate_samples(
    count=10000,
    seed=2028
)

records = [
    json.loads(sample)
    for sample in samples
]

output_file = OUTPUT_DIR / 'enterprise.json'

with output_file.open('w', encoding='utf-8') as file:

    json.dump(
        records,
        file,
        ensure_ascii=True
    )

print('Archivo empresarial generado')
print(f'Registros: {len(records)}')
print(f'Tamano: {output_file.stat().st_size} bytes')
print(f'Ruta: {output_file}')
