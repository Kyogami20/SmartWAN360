# SmartWAN 360: compresión adaptativa de ancho de banda WAN

**Curso:** Redes y Comunicaciones · UNMSM, Facultad de Ingeniería de Sistemas e Informática
**Grupo:** 13 · **Periodo:** 2026-II · **Docente:** Mg. Juan Carlos Gonzales Suárez

> Todas las cifras de este informe provienen de ejecuciones reales del laboratorio (11/12/2026), registradas en `results/experiments/*/summary.json` y consolidadas por `tools/aggregate_results.py` en [`resultados.md`](resultados.md). Solo se usan corridas con **captura completa** (ver la sección 6.1).

---

## 1. Problema

Las sedes de una organización se conectan mediante enlaces WAN, cuyo ancho de banda es limitado y caro comparado con el de una LAN. Una forma de aprovecharlo mejor es **reducir el número de bytes que cruzan el enlace** comprimiendo el tráfico en los extremos.

La compresión no es gratuita ni universal:

- consume CPU y añade latencia de procesamiento en los gateways;
- los datos cifrados o ya comprimidos (TLS, ZIP, JPEG, video) no se reducen; comprimirlos solo gasta CPU y puede *aumentar* el tamaño;
- ningún algoritmo es el mejor en todos los casos: unos son rápidos (LZ4) y otros comprimen más (Zstandard).

**Objetivo:** construir un prototipo que comprima el tráfico entre dos sedes sobre una WAN emulada y que **decida en cada caso** si conviene comprimir y con qué algoritmo. Además, debe medir el ahorro real de bytes en el enlace y verificar que los datos llegan intactos.

## 2. Marco teórico

### 2.1 Enlace WAN, ancho de banda y retardo

El tiempo para entregar un mensaje por un enlace es aproximadamente *retardo de propagación + tamaño / ancho de banda*. En un enlace de 5 Mbps, un paquete de 1435 B tarda 2,3 ms en serializarse. Si se reduce el tamaño, se reduce el tiempo de transmisión en la misma proporción. La compresión ataca ese segundo término, mientras que el retardo de propagación (25 ms por sentido en el laboratorio) no cambia.

### 2.2 Encapsulación y túneles

La solución funciona como un **túnel de capa 3**. En cada gateway, una interfaz virtual **TUN** (`sw0`) entrega al motor los paquetes IP completos que el kernel enruta hacia la otra sede. El motor los comprime y los transporta como carga útil de datagramas **UDP** (puerto 5000) hacia el otro gateway, que los descomprime y los reinyecta por su propia TUN. Es el mismo principio de encapsulación de GRE, IPsec o VXLAN: un paquete IP viaja dentro de otro.

Cada paquete del túnel lleva una cabecera propia **SWAN** de 7 bytes:

| Campo | Tamaño | Uso |
|---|---|---|
| `magic` = `SWAN` | 4 B | Identifica el protocolo y descarta datagramas ajenos |
| `mode` | 1 B | 0 = sin comprimir, 1 = LZ4, 2 = Zstd, 3 = Zstd con diccionario |
| `original_size` | 2 B | Longitud original: el receptor valida que la descompresión devuelva exactamente ese tamaño |

### 2.3 MTU y fragmentación

La encapsulación añade **35 bytes** por paquete: IPv4 (20) + UDP (8) + SWAN (7). Si un paquete LAN de 1500 B se encapsulara tal cual, saldría a la WAN con 1535 B, superaría la MTU y se fragmentaría. Por eso la MTU de las interfaces LAN y de la TUN se fijó en **1400 B**: el paquete encapsulado más grande (1435 B) nunca supera los 1500 B de la WAN. Es la misma razón por la que las VPN reducen la MTU o ajustan el MSS de TCP.

### 2.4 Enrutamiento

`gA` y `gB` son routers Linux (`net.ipv4.ip_forward = 1`) con **rutas estáticas**:

- **Modo convencional (baseline):** `10.20.20.0/24 via 10.0.0.2` en gA y su ruta simétrica en gB. El tráfico cruza la WAN sin túnel.
- **Modo SmartWAN:** la ruta hacia la sede remota se reemplaza por `dev sw0`. El kernel entrega el tráfico al túnel sin que el cliente ni el servidor cambien nada; para ellos la optimización es transparente.

### 2.5 Compresión sin pérdida

| Algoritmo | Familia | Característica |
|---|---|---|
| **LZ4** | LZ77 (diccionario deslizante) | Muy rápido, ratio moderado |
| **Zstandard** (nivel 3) | LZ77 + entropía (FSE/Huffman) | Más ratio, algo más de CPU |
| **Zstandard + diccionario** | Igual, con un diccionario preentrenado | Muy eficaz con mensajes pequeños de formato conocido |

La compresión es **por paquete y sin estado**: cada paquete se comprime de forma independiente. Esto hace al túnel robusto, porque la pérdida de un paquete no impide descomprimir los siguientes. A cambio, cada paquete tiene como máximo ~1400 B de contexto, y por eso el **diccionario** aporta tanto: le da al compresor el "contexto" que un paquete aislado no tiene.

### 2.6 Entropía de Shannon

La entropía *H* = −Σ p(b)·log₂ p(b) estima cuántos bits de información hay por byte (de 0 a 8). Los valores medidos en el laboratorio sobre fragmentos del tamaño de un paquete fueron:

| Contenido | Entropía (bits/byte) |
|---|---|
| `reporte.txt` (texto) | ≈ 4,15 |
| `enterprise.json` (JSON) | ≈ 4,49 |
| Salida de Zstd (ya comprimida) | ≥ 7,75 |
| Bytes aleatorios | ≈ 7,87 |

Una entropía cercana a 8 indica que no hay redundancia que comprimir. El clasificador usa esta propiedad (umbral de 7,0) para no gastar CPU en tráfico cifrado o ya comprimido.

### 2.7 Relación con otras técnicas del curso

- **IPComp (RFC 3173)** estandariza la compresión de la carga útil IP paquete por paquete. También envía el paquete sin comprimir cuando el resultado no es menor, igual que SmartWAN.
- **Optimizadores WAN comerciales** (WAN optimization / SD-WAN) combinan compresión, deduplicación y caché en los extremos. SmartWAN implementa solo la parte de compresión.
- **QoS** es complementaria y no la sustituye: QoS decide *qué* tráfico se envía primero; la compresión reduce *cuántos* bytes ocupa.
- **Separación entre plano de control y plano de datos**, como en SDN. El motor (plano de datos) reenvía y comprime de forma autónoma, y la API y el dashboard (plano de control) solo lo configuran y lo observan mediante un socket Unix. Es una analogía de diseño, no una implementación de SDN.

## 3. Diseño de la solución

### 3.1 Topología (Mininet)

| Nodo | Rol | Direcciones |
|---|---|---|
| `c1` | Cliente, sede A | 10.10.10.10/24 |
| `gA` | Gateway, sede A | LAN 10.10.10.1 · WAN 10.0.0.1/30 · TUN 10.255.0.1/30 |
| `gB` | Gateway, sede B | WAN 10.0.0.2/30 · LAN 10.20.20.1 · TUN 10.255.0.2/30 |
| `s1` | Servidor HTTP, sede B | 10.20.20.10/24 |

El enlace `gA–gB` es un `TCLink` (tc/HTB + NetEm) con el perfil definido en `network/wan_profile.py`: **5 Mbps, 25 ms por sentido y 0 % de pérdida**.

### 3.2 Política del motor adaptativo (versión final, v4)

Para cada paquete que sale por el túnel:

1. **Cabecera** (costo casi nulo). ICMP y paquetes pequeños (≤ 80 B, en la práctica los ACK de TCP) se envían **sin comprimir**.
2. **Decisión por flujo** (5-tupla IP), guardada en una caché:
   - **Sondeo.** Se hace con el primer paquete del flujo y luego con uno de cada 64. Primero se estima la **entropía de Shannon** de la carga (muestra de 512 B). Si supera **7,0 bits/byte**, el contenido es incompresible (cifrado o ya comprimido) y el flujo se marca "sin compresión". Si no, se comprime con LZ4, Zstd y Zstd con diccionario, y se elige el candidato de menor costo:
     `costo = costo de CPU estimado + (tamaño comprimido + 35 B) × 8 / ancho de banda WAN`.
     Enviar sin comprimir también es candidato, y el ancho de banda se toma del perfil real del enlace (`network/wan_profile.py`).
   - **Resto de paquetes.** Aplican la decisión guardada sin calcular la entropía ni probar otros algoritmos, de modo que en régimen el costo es el de un solo algoritmo.
   - Las decisiones "sin compresión" se reevalúan antes (cada 16 paquetes), por si el contenido del flujo cambia.
   - **Solo un paquete representativo (≥ 512 B) puede fijar la decisión del flujo.** Los pequeños, como las cabeceras HTTP, se sondean de forma individual (ver la sección 6.3).
3. El **costo de CPU** de cada algoritmo no sale de una única medición, porque en una VM un pico del planificador puede hacer que una compresión "parezca" lenta. Es un **promedio móvil por byte**, calibrado al arrancar y con los picos recortados.
4. En todos los modos, si el resultado comprimido no es menor que el original, se envía el original (igual que IPComp).

Una consecuencia es que **la decisión depende del ancho de banda**. En un enlace lento compensa gastar microsegundos de CPU para ahorrar milisegundos de transmisión; en uno muy rápido, el motor deja de comprimir. `tests/test_adaptive_policy.py` verifica este comportamiento, junto con la caché por flujo, la entropía, la robustez ante picos de CPU y el caso de la cabecera HTTP.

### 3.3 Métricas

| Métrica | Definición |
|---|---|
| Bytes WAN | Longitud de las tramas capturadas con tcpdump en `gA-eth1` (Ethernet + IP + UDP + SWAN + carga), en ambos sentidos: datos y ACK |
| Ahorro WAN | (1 − Bytes WAN / Bytes WAN del baseline) × 100. Negativo = más tráfico que el baseline |
| Ratio | Bytes WAN del baseline / Bytes WAN del algoritmo |
| Goodput | Bytes del archivo × 8 / tiempo de descarga (medido por curl). **No** es ancho de banda: mide datos útiles por segundo |
| T. compresión / descompresión | Tiempo dentro del motor en gA + gB, sondeos y clasificación incluidos |
| CPU del agente | Tiempo de CPU de los dos procesos del túnel durante la corrida |
| Integridad | SHA-256 del archivo recibido igual al del original |
| Decisiones | Paquetes por motivo: ICMP, SMALL, HIGH_ENTROPY, PROBE (sondeo), CACHED (decisión del flujo) |

## 4. Metodología experimental

1. Perfil WAN fijo para todas las corridas: **5 Mbps, 25 ms por sentido, 0 % de pérdida**.
2. Se descarga **el mismo archivo** por HTTP (`curl` desde `c1` hacia `s1`) en seis modos consecutivos: `baseline` (enrutamiento sin túnel), `raw` (túnel sin comprimir), `lz4`, `zstd` (nivel 3), `zstd_dict` y `adaptive`.
3. Antes de cada modo se reinician los motores, que empiezan con los contadores en cero, y se precalientan las rutas con `ping`.
4. tcpdump captura la interfaz WAN en **modo inmediato** (`--immediate-mode`). Al terminar se verifica que **paquetes capturados = paquetes recibidos por el filtro** y que el kernel no haya descartado ninguno. Si no se cumple, la corrida se descarta.
5. Se compara el SHA-256 del archivo recibido con el del original y la corrida se aborta si difieren.
6. Cada carga se ejecutó **6 veces** para los modos fijos y **3 veces** para el adaptativo final. Se reporta **promedio ± desviación estándar muestral**.

Cargas de prueba:

| Archivo | Tamaño | Representa |
|---|---|---|
| `enterprise.json` | 3 405 101 B | Registros JSON de una aplicación empresarial (mismo esquema que el diccionario) |
| `reporte.txt` | 2 520 000 B | Texto muy repetitivo, con un formato que el diccionario no conoce |
| `aleatorio.bin` | 2 000 000 B | Datos incompresibles, equivalentes a tráfico cifrado o ya comprimido |

## 5. Resultados

Las tablas completas, con todas las métricas y las corridas usadas, están en [`resultados.md`](resultados.md); aquí se resumen. El SHA-256 coincidió en **todas** las transferencias.

### 5.1 `enterprise.json`: datos estructurados conocidos (n = 6; adaptativo n = 3)

| Modo | Bytes WAN | Ahorro WAN | Tiempo (s) | Goodput (Mbps) | T. compresión (ms) |
|---|---|---|---|---|---|
| Baseline | 3 575 303 | 0 % | 5,861 ± 0,006 | 4,65 | — |
| Túnel sin compresión | 3 813 566 | **−6,66 %** | 6,001 ± 0,005 | 4,54 | 13,6 |
| LZ4 | 1 537 694 | 56,99 % | 2,427 ± 0,004 | 11,23 | 40,2 |
| Zstandard | 1 321 004 | 63,05 % | 2,215 ± 0,309* | 12,46 | 93,7 |
| Zstd + diccionario | 736 599 | 79,40 % | 1,376 ± 0,511* | 21,33 | 42,4 |
| **Adaptativo** | 743 685 | **79,20 %** | **1,159 ± 0,008** | **23,50** | 59,7 |

\* Una de las 6 corridas (`20261211-004453`) fue más lenta en Zstd (2,85 s) y en Zstd con diccionario (2,42 s), sin retransmisiones y con la captura completa (sección 6.4). Sin esa corrida, Zstd con diccionario tarda **1,167 s** de mediana.

### 5.2 `reporte.txt`: texto de formato desconocido (n = 6; adaptativo n = 3)

| Modo | Bytes WAN | Ahorro WAN | Tiempo (s) | Goodput (Mbps) | T. compresión (ms) |
|---|---|---|---|---|---|
| Baseline | 2 646 280 | 0 % | 4,372 ± 0,002 | 4,61 | — |
| Túnel sin compresión | 2 824 543 | −6,74 % | 4,585 ± 0,260 | 4,41 | 10,5 |
| LZ4 | 465 665 | 82,40 % | 0,837 ± 0,017 | 24,09 | 8,0 |
| Zstandard | 471 265 | 82,19 % | 0,844 ± 0,012 | 23,90 | 25,5 |
| Zstd + diccionario | 428 213 | 83,82 % | 0,781 ± 0,014 | 25,83 | 17,5 |
| **Adaptativo** | 431 179 | **83,71 %** | **0,777 ± 0,016** | **25,95** | 21,0 |

### 5.3 `aleatorio.bin`: datos incompresibles (n = 6; adaptativo n = 3)

| Modo | Ahorro WAN | Tiempo (s) | T. compresión (ms) | CPU agentes (ms) |
|---|---|---|---|---|
| Baseline | 0 % | 3,499 ± 0,006 | — | — |
| Túnel sin compresión | −6,80 % | 3,584 ± 0,003 | 8,0 | 258 |
| LZ4 | −6,79 % | 3,583 ± 0,004 | 24,7 | 280 |
| Zstandard | −6,78 % | 3,581 ± 0,003 | 52,1 | 303 |
| Zstd + diccionario | −6,80 % | 3,583 ± 0,005 | 69,6 | 320 |
| **Adaptativo** | **−6,79 %** | **3,580 ± 0,002** | 42,2 | 295 |

Decisiones del adaptativo en las 3 corridas: **HIGH_ENTROPY = 264, CACHED = 4 191, PROBE = 6** (más 2 752 ACK clasificados como SMALL). **No comprimió ningún paquete de datos.**

## 6. Discusión

### 6.1 Validación de la medición: captura incompleta (hallazgo)

Las primeras 18 corridas (09–11/12) **se descartaron**. Al contrastar dos fuentes independientes, los contadores de paquetes de los propios motores y el pcap, se vio que tcpdump había recibido paquetes que **no llegó a escribir**: entre el 4 % y el 30 % de los paquetes de cada captura.

La causa es que libpcap 1.10 (TPACKET_V3) entrega los paquetes en **bloques**, que se pasan a tcpdump cuando se llenan o tras un timeout. El experimento detenía la captura 0,6 s después de terminar la descarga y **el último bloque se perdía**. Esto subestimaba los bytes WAN sobre todo en las transferencias cortas, que son las comprimidas, e **inflaba el ahorro**: el ahorro de `reporte.txt` aparecía como 87 % y el real es 84 %.

La corrección fue usar `--immediate-mode`, esperar a que el pcap deje de crecer y verificar `capturados = recibidos` en cada modo. Los tiempos y la integridad de las corridas descartadas eran correctos, pero se descartaron completas para no mezclar mediciones.

### 6.2 El costo del túnel

Encapsular sin comprimir aumenta el tráfico un **6,7 %** en las tres cargas. Esto se debe a tres causas:

- los 35 B de cabecera por paquete (~2,5 %);
- más ACK cruzando la WAN (1 509 frente a 1 183 en una corrida típica de `enterprise.json`);
- en el baseline, Linux agrupa los segmentos TCP de dos en dos (GRO/GSO). La captura ve "superpaquetes" de 2 696 B con una sola cabecera, mientras que dentro del túnel cada segmento viaja por separado.

Esto último hace que el baseline tenga *menos* cabeceras que un enlace físico real. **Los ahorros reportados son, por tanto, conservadores.** Cualquier algoritmo tiene que superar este costo antes de ahorrar algo, y por eso conviene poder decidir no comprimir.

### 6.3 Interacción con el control de congestión de TCP (hallazgo)

La versión 3 del adaptativo transmitía los mismos bytes que el diccionario, pero tardaba un **16 % más** (1,347 ± 0,005 s frente a 1,159 s de la v4). Al decodificar las cabeceras SWAN del pcap se encontró la causa:

- El primer paquete de datos de cada descarga es la **cabecera HTTP** (249 B de texto). El sondeo eligió LZ4 con ella, porque el diccionario JSON no ayuda con cabeceras HTTP, y esa decisión se aplicó a los **64 paquetes JSON siguientes**, que salieron 2,8 veces más grandes que con el diccionario.
- Esa ráfaga llenó la cola del enlace justo durante el *slow start* de TCP. TCP interpretó el aumento de retardo como congestión, salió antes de *slow start* y tardó cerca de 1 s en volver a saturar el enlace.

Una decisión de ~0,2 s le costó 0,18 s a toda la transferencia. La corrección (v4) es que solo un paquete de ≥ 512 B puede fijar la decisión del flujo. Con ella, el adaptativo es **tan rápido como el mejor modo fijo** (1,159 s frente a 1,167 s de mediana del diccionario).

### 6.4 Variabilidad

La desviación es muy baja: menos del 1 % en tiempo y en bytes en casi todos los modos. La excepción es una corrida en la que Zstd y Zstd con diccionario tardaron ~2 veces más, sin retransmisiones ni pérdida de captura. El patrón (envío más lento y sostenido, sin huecos) coincide con una salida temprana de *slow start* provocada por fluctuaciones de retardo de la VM, compartida por 2 vCPU entre Mininet, los motores, tcpdump y curl. Se reporta sin descartarla.

### 6.5 Algoritmos

1. **Zstandard comprime más que LZ4 con datos variados** (63 % frente a 57 % en JSON), pero con texto muy repetitivo ambos rinden casi igual (≈ 82 %). LZ4 es el más barato en CPU, y Zstd cuesta de 2 a 3 veces más.
2. **El diccionario es el factor más importante, pero solo con datos de formato conocido.** En JSON pasa de 63 % a 79 % de ahorro; con `reporte.txt`, cuyo formato no conoce, la ganancia sobre Zstd es de apenas +1,6 puntos.
   *Advertencia metodológica:* el diccionario se entrenó con registros del **mismo esquema** que `enterprise.json`, aunque con otra semilla, así que los registros no se repiten. Así se usan los diccionarios en la práctica, entrenados con tráfico histórico de la misma aplicación, pero el 79 % es el **mejor caso** y no un resultado generalizable a cualquier tráfico.
3. **El adaptativo iguala al mejor algoritmo fijo en bytes** (79,2 % frente a 79,4 % en JSON; 83,7 % frente a 83,8 % en texto) **y es tan rápido como el mejor modo fijo** (diferencias < 1 %) en ambas cargas, sin saber de antemano qué datos recibirá.
4. **Con datos incompresibles el adaptativo se abstiene**: los 264 sondeos detectaron alta entropía y no se comprimió ningún paquete. Su costo de CPU (42 ms) es menor que el de intentar comprimir con Zstd (52 ms) o con el diccionario (70 ms), aunque mayor que el de LZ4 (25 ms) por la gestión de flujos en Python. En cualquier caso equivale a ~20 µs por paquete, frente a 2,2 ms de transmisión: menos del 1 %.

### 6.6 El goodput no es ancho de banda

Que se entreguen 23,5 Mbps de datos útiles por un enlace de 5 Mbps no significa que el enlace sea más rápido. Significa que el mismo archivo ocupa casi 5 veces menos bytes en la WAN. La capacidad física sigue siendo de 5 Mbps.

## 7. Evolución del motor adaptativo

| Versión | Política | Problema detectado y evidencia |
|---|---|---|
| v1 | Prueba los 3 algoritmos en cada paquete; ancho de banda fijo en el código | Hace 3 compresiones por paquete aunque solo envía una; el ancho de banda no sigue al enlace real. Sus corridas se descartaron por la captura incompleta (6.1) y su costo de CPU no se llegó a medir |
| v2 | Decisión por flujo + entropía en **cada** paquete | Según los contadores del motor, 313 ms de compresión en JSON frente a 60 ms de la v4. Una sonda afectada por un pico de CPU elegía "sin compresión" durante 64 paquetes |
| v3 | Entropía solo en sondeos + costo de CPU por promedio móvil | La cabecera HTTP fijaba la decisión del flujo: +16 % de tiempo (6.3) |
| **v4** | Solo un paquete ≥ 512 B fija la decisión | **Versión final** |

Otras mejoras de método aplicadas durante el trabajo:

| Debilidad | Corrección |
|---|---|
| Ancho de banda fijo en el código | Perfil único en `network/wan_profile.py`, pasado al motor y guardado en cada `summary.json` |
| Clasificador solo por protocolo y tamaño | Estimación de entropía de Shannon |
| Sesgo del diccionario sin documentar | Documentado en el código y en la sección 6.5 |
| "Mbps efectivos" se confundía con ancho de banda | Renombrado a **goodput** en el dashboard, el CSV y el informe |
| Sin carga incompresible | Se añadió `aleatorio.bin` |
| Logs de gateway incompletos (reporte cada 2 s) | Estadísticas en JSON cada 0,25 s y al terminar |
| No se medía el costo de CPU | Tiempo de compresión y descompresión y CPU de los agentes, por corrida |
| Captura incompleta | `--immediate-mode` + verificación de cada captura (6.1) |
| Copias recibidas de 2–3 MB versionadas en git | Se eliminan tras verificar el SHA-256 |

## 8. Limitaciones

- **Un solo perfil WAN** (5 Mbps, 25 ms, sin pérdida). No se evaluó cómo cambia el beneficio con más ancho de banda o con pérdida.
- **Un solo servicio (HTTP)** y un flujo a la vez. FTP, DNS y telemetría, de la propuesta inicial, quedaron fuera de alcance.
- **Compresión por paquete y sin estado**, con menos ratio que comprimir el flujo completo. Es la contrapartida de la robustez ante pérdidas.
- **Solo IPv4**, sin cifrado ni autenticación del túnel. El túnel UDP no retransmite: la fiabilidad la da el TCP extremo a extremo, como en GRE o IPsec.
- **Una sola VM** (2 vCPU, 3 GB). Los tiempos de CPU son relativos a ese entorno, y su variabilidad afecta a TCP (6.4).
- **Datos sintéticos**: `enterprise.json` comparte esquema con el diccionario (6.5).
- La caché de flujos se vacía completa al llegar a 4 096 flujos (no usa LRU).

## 9. Trabajo futuro

- Evaluar perfiles con más ancho de banda y con pérdida para hallar el punto en que comprimir deja de compensar. El modelo de costo ya lo contempla.
- Entrenar el diccionario dinámicamente con el tráfico de cada flujo.
- Añadir deduplicación entre paquetes (caché de bloques), como los optimizadores WAN comerciales.
- Probar con tráfico mixto y concurrente, y con servicios reales adicionales.

## 10. Conclusiones

1. **La compresión en los gateways reduce el tráfico WAN** entre un 57 % y un 84 % según el algoritmo y la carga, con integridad SHA-256 verificada en todas las transferencias. El mismo archivo se entrega hasta **5 veces más rápido** (enterprise.json: de 5,86 s a 1,16 s).
2. **Encapsular cuesta un 6,7 %** de tráfico adicional, que la compresión tiene que superar.
3. **El mejor algoritmo depende de los datos.** El diccionario de dominio es el más eficaz con tráfico estructurado conocido y aporta poco con formatos desconocidos.
4. **El motor adaptativo iguala al mejor algoritmo fijo en bytes y en tiempo** (diferencias < 1 %) en las cargas comprimibles y **se abstiene de comprimir** datos incompresibles, sin configuración manual.
5. **Medir bien es tan importante como optimizar.** Dos hallazgos del trabajo, la captura incompleta y la interacción con el *slow start* de TCP, solo aparecieron al contrastar fuentes de datos independientes. El primero inflaba los resultados y el segundo los empeoraba.
