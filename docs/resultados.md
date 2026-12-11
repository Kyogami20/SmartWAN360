# Resultados experimentales de SmartWAN 360

> Documento **generado automaticamente** por `tools/aggregate_results.py` a partir de los archivos `results/experiments/*/summary.json`. No editar a mano: volver a ejecutar el script tras nuevos experimentos.

Formato de cada celda: **promedio ± desviacion estandar muestral** sobre *n* corridas independientes. "n/d" = metrica no registrada en esas corridas (se agrego despues de ejecutarlas).

Definiciones:

- **Bytes WAN**: longitud de las tramas capturadas con tcpdump en la interfaz WAN `gA-eth1` (Ethernet 14 B + IP + UDP + SWAN + carga), ambos sentidos: datos y ACK.
- **Ahorro WAN** = (1 − Bytes WAN / Bytes WAN del baseline) × 100. Negativo = la estrategia aumento el trafico.
- **Ratio** = Bytes WAN baseline / Bytes WAN del algoritmo.
- **Goodput** = bytes del archivo entregado × 8 / tiempo de descarga. Mide datos utiles por segundo; puede superar el ancho de banda del enlace porque por la WAN viajan menos bytes. No es un aumento de la capacidad fisica.
- **T. compresion / descompresion**: tiempo total dentro del motor en gA y gB (incluye los sondeos del modo adaptativo).
- **CPU agente**: tiempo de CPU de los dos procesos del tunel durante la corrida.
- **Integridad**: SHA-256 del archivo recibido igual al original en todas las corridas.

## Corridas descartadas

Corridas con **captura incompleta**: tcpdump recibio paquetes que no llego a escribir en el pcap (sin `--immediate-mode`, libpcap entrega los paquetes por bloques y el ultimo se perdia al detener la captura). Sus bytes WAN estan subestimados, por eso no se usan. Los tiempos y la integridad de esas corridas eran correctos, pero se descartan completas para no mezclar mediciones.

| Corrida | Carga | Paquetes no escritos (suma de modos) |
|---|---|---|
| `20261209-002217-206499` | `enterprise.json` | 1480 |
| `20261209-022711-720110` | `enterprise.json` | 1461 |
| `20261210-002428-591404` | `enterprise.json` | 1493 |
| `20261210-041052-394174` | `enterprise.json` | 1449 |
| `20261210-042800-851567` | `reporte.txt` | 4036 |
| `20261211-001034-007219` | `aleatorio.bin` | 625 |
| `20261211-001318-546534` | `aleatorio.bin` | 629 |
| `20261211-001402-751997` | `enterprise.json` | 1552 |
| `20261211-001526-042916` | `reporte.txt` | 4071 |
| `20261211-002336-271208` | `aleatorio.bin` | 743 |
| `20261211-002410-875579` | `enterprise.json` | 1532 |
| `20261211-002442-210684` | `reporte.txt` | 3549 |
| `20261211-002508-800692` | `aleatorio.bin` | 858 |
| `20261211-002544-062928` | `enterprise.json` | 1504 |
| `20261211-002615-357075` | `reporte.txt` | 3935 |
| `20261211-002640-059340` | `aleatorio.bin` | 629 |
| `20261211-002714-128114` | `enterprise.json` | 1359 |
| `20261211-002745-588691` | `reporte.txt` | 3883 |

## Carga `aleatorio.bin` — WAN 5 Mbps, 25 ms, 0% perdida

Corridas (n = 6): `20261211-003320-483665`, `20261211-003500-503915`, `20261211-003639-983986`, `20261211-004237-039720`, `20261211-004416-210306`, `20261211-004557-381487`

| Algoritmo | n | Bytes WAN | Ahorro WAN (%) | Ratio | Tiempo (s) | Goodput (Mbps) | T. compresion (ms) | T. descompresion (ms) | CPU agente (ms) | Integridad |
|---|---|---|---|---|---|---|---|---|---|---|
| Baseline (sin tunel) | 6 | 2,100,633 ± 132 | 0.00 ± 0.00 | 1.00 ± 0.00 | 3.499 ± 0.006 | 4.57 ± 0.01 | n/d | n/d | n/d | OK |
| Tunel sin compresion | 6 | 2,243,454 ± 441 | -6.80 ± 0.02 | 0.94 ± 0.00 | 3.584 ± 0.003 | 4.46 ± 0.00 | 8.02 ± 0.52 | 20.35 ± 1.59 | 257.91 ± 10.71 | OK |
| LZ4 | 6 | 2,243,324 ± 462 | -6.79 ± 0.03 | 0.94 ± 0.00 | 3.583 ± 0.004 | 4.47 ± 0.00 | 24.66 ± 1.34 | 20.49 ± 2.20 | 279.96 ± 11.35 | OK |
| Zstandard (nivel 3) | 6 | 2,243,134 ± 274 | -6.78 ± 0.01 | 0.94 ± 0.00 | 3.581 ± 0.003 | 4.47 ± 0.00 | 52.09 ± 2.22 | 20.33 ± 1.91 | 303.26 ± 7.47 | OK |
| Zstandard + diccionario | 6 | 2,243,452 ± 442 | -6.80 ± 0.02 | 0.94 ± 0.00 | 3.583 ± 0.005 | 4.47 ± 0.01 | 69.55 ± 3.48 | 20.96 ± 1.36 | 320.34 ± 7.99 | OK |
| SmartWAN adaptativo (v3: la cabecera HTTP fijaba la decision del flujo) | 3 | 2,243,436 ± 155 | -6.79 ± 0.01 | 0.94 ± 0.00 | 3.587 ± 0.006 | 4.46 ± 0.01 | 42.54 ± 1.23 | 20.46 ± 0.81 | 290.83 ± 4.07 | OK |
| SmartWAN adaptativo (v4: final) | 3 | 2,243,133 ± 940 | -6.79 ± 0.05 | 0.94 ± 0.00 | 3.580 ± 0.002 | 4.47 ± 0.00 | 42.15 ± 3.87 | 21.01 ± 2.84 | 295.28 ± 29.33 | OK |

Decisiones del adaptativo v3 (suma de corridas, paquetes): ICMP = 12, SMALL = 2761, HIGH_ENTROPY = 252, PROBE = 6, CACHED = 4203

Decisiones del adaptativo v4 (suma de corridas, paquetes): ICMP = 12, SMALL = 2752, HIGH_ENTROPY = 264, PROBE = 6, CACHED = 4191

## Carga `enterprise.json` — WAN 5 Mbps, 25 ms, 0% perdida

Corridas (n = 6): `20261211-003357-602951`, `20261211-003537-632465`, `20261211-003717-062423`, `20261211-004314-116311`, `20261211-004453-274014`, `20261211-004634-407771`

| Algoritmo | n | Bytes WAN | Ahorro WAN (%) | Ratio | Tiempo (s) | Goodput (Mbps) | T. compresion (ms) | T. descompresion (ms) | CPU agente (ms) | Integridad |
|---|---|---|---|---|---|---|---|---|---|---|
| Baseline (sin tunel) | 6 | 3,575,303 ± 202 | 0.00 ± 0.00 | 1.00 ± 0.00 | 5.861 ± 0.006 | 4.65 ± 0.01 | n/d | n/d | n/d | OK |
| Tunel sin compresion | 6 | 3,813,566 ± 566 | -6.66 ± 0.02 | 0.94 ± 0.00 | 6.001 ± 0.005 | 4.54 ± 0.00 | 13.59 ± 0.60 | 32.07 ± 1.90 | 437.27 ± 15.64 | OK |
| LZ4 | 6 | 1,537,694 ± 1,220 | 56.99 ± 0.03 | 2.33 ± 0.00 | 2.427 ± 0.004 | 11.23 ± 0.02 | 40.18 ± 4.50 | 38.45 ± 3.05 | 406.65 ± 38.11 | OK |
| Zstandard (nivel 3) | 6 | 1,321,004 ± 3,110 | 63.05 ± 0.09 | 2.71 ± 0.01 | 2.215 ± 0.309 | 12.46 ± 1.42 | 93.65 ± 7.66 | 84.72 ± 6.85 | 484.47 ± 34.93 | OK |
| Zstandard + diccionario | 6 | 736,599 ± 15,149 | 79.40 ± 0.42 | 4.86 ± 0.10 | 1.376 ± 0.511 | 21.33 ± 4.93 | 42.39 ± 12.81 | 32.85 ± 8.17 | 258.65 ± 63.71 | OK |
| SmartWAN adaptativo (v3: la cabecera HTTP fijaba la decision del flujo) | 3 | 737,274 ± 1,074 | 79.38 ± 0.03 | 4.85 ± 0.01 | 1.347 ± 0.005 | 20.22 ± 0.07 | 60.65 ± 3.70 | 33.95 ± 1.37 | 288.69 ± 24.13 | OK |
| SmartWAN adaptativo (v4: final) | 3 | 743,685 ± 5,015 | 79.20 ± 0.14 | 4.81 ± 0.03 | 1.159 ± 0.008 | 23.50 ± 0.15 | 59.74 ± 3.09 | 39.40 ± 4.21 | 287.20 ± 20.41 | OK |

Decisiones del adaptativo v3 (suma de corridas, paquetes): ICMP = 12, SMALL = 4687, PROBE = 120, CACHED = 7470

Decisiones del adaptativo v4 (suma de corridas, paquetes): ICMP = 12, SMALL = 5566, PROBE = 123, CACHED = 7465

## Carga `reporte.txt` — WAN 5 Mbps, 25 ms, 0% perdida

Corridas (n = 6): `20261211-003432-146659`, `20261211-003612-225634`, `20261211-003751-588844`, `20261211-004348-481963`, `20261211-004529-670847`, `20261211-004708-799787`

| Algoritmo | n | Bytes WAN | Ahorro WAN (%) | Ratio | Tiempo (s) | Goodput (Mbps) | T. compresion (ms) | T. descompresion (ms) | CPU agente (ms) | Integridad |
|---|---|---|---|---|---|---|---|---|---|---|
| Baseline (sin tunel) | 6 | 2,646,280 ± 245 | 0.00 ± 0.00 | 1.00 ± 0.00 | 4.372 ± 0.002 | 4.61 ± 0.00 | n/d | n/d | n/d | OK |
| Tunel sin compresion | 6 | 2,824,543 ± 839 | -6.74 ± 0.04 | 0.94 ± 0.00 | 4.585 ± 0.260 | 4.41 ± 0.23 | 10.45 ± 0.46 | 25.31 ± 2.30 | 326.29 ± 15.11 | OK |
| LZ4 | 6 | 465,665 ± 3,168 | 82.40 ± 0.12 | 5.68 ± 0.04 | 0.837 ± 0.017 | 24.09 ± 0.49 | 7.98 ± 1.19 | 8.73 ± 1.50 | 103.54 ± 10.77 | OK |
| Zstandard (nivel 3) | 6 | 471,265 ± 5,871 | 82.19 ± 0.22 | 5.62 ± 0.07 | 0.844 ± 0.012 | 23.90 ± 0.34 | 25.47 ± 4.82 | 12.20 ± 2.55 | 131.46 ± 19.79 | OK |
| Zstandard + diccionario | 6 | 428,213 ± 2,790 | 83.82 ± 0.10 | 6.18 ± 0.04 | 0.781 ± 0.014 | 25.83 ± 0.45 | 17.47 ± 1.08 | 12.89 ± 0.72 | 124.62 ± 4.81 | OK |
| SmartWAN adaptativo (v3: la cabecera HTTP fijaba la decision del flujo) | 3 | 427,344 ± 4,206 | 83.85 ± 0.16 | 6.19 ± 0.06 | 0.771 ± 0.004 | 26.14 ± 0.13 | 22.69 ± 1.32 | 13.56 ± 1.88 | 129.89 ± 5.89 | OK |
| SmartWAN adaptativo (v4: final) | 3 | 431,179 ± 4,916 | 83.71 ± 0.19 | 6.14 ± 0.07 | 0.777 ± 0.016 | 25.95 ± 0.54 | 21.04 ± 3.28 | 12.86 ± 1.10 | 125.27 ± 15.97 | OK |

Decisiones del adaptativo v3 (suma de corridas, paquetes): ICMP = 12, SMALL = 3848, PROBE = 90, CACHED = 5527

Decisiones del adaptativo v4 (suma de corridas, paquetes): ICMP = 12, SMALL = 4000, PROBE = 93, CACHED = 5525
