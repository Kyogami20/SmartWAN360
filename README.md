# SmartWAN 360

Prototipo de **compresión adaptativa de ancho de banda WAN**: dos sedes conectadas por un enlace WAN emulado, con gateways que encapsulan el tráfico IP en un túnel propio y comprimen cada paquete con LZ4, Zstandard o Zstandard con diccionario. También pueden enviarlo sin comprimir cuando no conviene.

Curso **Redes y Comunicaciones**, UNMSM – FISI, Grupo 13, 2026-II.

- Informe técnico: [`docs/informe.md`](docs/informe.md)
- Resultados agregados (generados a partir de corridas reales): [`docs/resultados.md`](docs/resultados.md)

## Arquitectura

```
 Sede A (10.10.10.0/24)                                     Sede B (10.20.20.0/24)
 c1 ── gA ══════════ WAN emulada (TCLink: 5 Mbps, 25 ms) ══════════ gB ── s1
 cliente  │  sw0 (TUN) ── túnel UDP:5000, cabecera SWAN ── sw0 (TUN) │  servidor HTTP
          └─ motor SmartWAN (engine/tunnel.py)  ─  motor SmartWAN ───┘
```

| Carpeta | Contenido |
|---|---|
| `engine/` | Motor: túnel TUN/UDP (`tunnel.py`), formato SWAN (`packet.py`), codecs (`compression.py`), clasificador por entropía (`classifier.py`), política adaptativa (`adaptive.py`), diccionario Zstd (`dictionary.py`) |
| `network/` | Topología Mininet (`topology.py`), perfil del enlace (`wan_profile.py`), control del laboratorio (`lab_control.py`), benchmark con captura pcap (`experiment.py`), servidor de control por socket Unix (`lab_server.py`) |
| `backend/` | API FastAPI: lee los resultados y controla el laboratorio |
| `frontend/` | Dashboard React + Vite: topología, benchmark, analítica, historial y exportación CSV |
| `services/` | Generador de la carga `enterprise.json` |
| `tools/` | `aggregate_results.py`: promedio ± desviación de todas las corridas |
| `tests/` | Pruebas del motor (ejecutables con `python3`) |
| `results/experiments/` | Una carpeta por benchmark: `summary.json`, pcap y estadísticas de cada gateway |

## 1. Instalación (Ubuntu Server 24.04)

```bash
sudo apt update
sudo apt install -y git curl tcpdump iperf3 iproute2 \
    mininet openvswitch-switch \
    python3 python3-venv python3-lz4 python3-zstandard \
    nodejs npm

git clone <repositorio> SmartWAN360
cd SmartWAN360

# Backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

# Frontend
cd frontend && npm install && cd ..
```

Verificación rápida del motor (no requiere root):

```bash
for t in tests/*.py; do python3 -B "$t" || break; done
```

## 2. Ejecución

Se usan tres terminales, todas desde la raíz del proyecto.

**Terminal 1: laboratorio de red (requiere root).** Crea la topología, genera las cargas de prueba en `/tmp/smartwan-http`, inicia el servidor HTTP en `s1` y los motores en modo adaptativo:

```bash
sudo python3 network/topology.py --api
```

Sin `--api` se abre la consola interactiva de Mininet (`mininet> c1 ping s1`, etc.).

**Terminal 2: API.**

```bash
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8001
```

**Terminal 3: dashboard.**

```bash
cd frontend && npm run dev      # http://127.0.0.1:5173
```

Si accedes por SSH desde el Mac, abre un túnel: `ssh -L 5173:127.0.0.1:5173 usuario@192.168.64.2`.

## 3. Ejecutar un benchmark

Cada benchmark descarga el mismo archivo por HTTP desde `s1` hasta `c1` con los 6 modos (`baseline`, `raw`, `lz4`, `zstd`, `zstd_dict`, `adaptive`). En cada modo captura el tráfico de la interfaz WAN con tcpdump, verifica el SHA-256 y guarda las estadísticas de los motores.

Desde el dashboard (página *Experimentos*), o con la API:

```bash
curl -X POST http://127.0.0.1:8001/api/lab/benchmark \
     -H 'Content-Type: application/json' \
     -d '{"filename": "aleatorio.bin"}'
```

| Carga | Tamaño | Representa |
|---|---|---|
| `enterprise.json` | 3,41 MB | Registros JSON de una aplicación empresarial (mismo esquema que el diccionario) |
| `reporte.txt` | 2,52 MB | Texto repetitivo (formato desconocido para el diccionario) |
| `aleatorio.bin` | 2,00 MB | Datos incompresibles: tráfico cifrado o ya comprimido |

Después de nuevas corridas, regenera las tablas del informe:

```bash
python3 -B tools/aggregate_results.py   # docs/resultados.md y docs/resultados.csv
```

## 4. Cambiar las condiciones del enlace WAN

Edita `network/wan_profile.py` (ancho de banda, retardo y pérdida) y reinicia el laboratorio. El mismo valor lo usan la topología, el modelo de costo del motor adaptativo, la API y los `summary.json`.

## 5. Evidencias

- `results/experiments/<fecha>/<modo>.pcap`: capturas del enlace WAN (abrir con Wireshark). No se versionan en git.
- `results/experiments/<fecha>/<modo>-gA-stats.json` y `<modo>-gB-stats.json`: contadores de cada motor (paquetes por algoritmo, motivos de decisión y tiempos de compresión).
- `results/experiments/<fecha>/summary.json`: resultados consolidados del benchmark.
