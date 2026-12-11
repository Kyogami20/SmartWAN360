"""
Clasificador de paquetes IPv4 del motor SmartWAN.

Decide, sin comprimir, si vale la pena *intentar* comprimir un
paquete. Usa dos tipos de senales:

1. Cabecera IP/transporte: protocolo (ICMP), tamano del paquete.
2. Contenido: entropia de Shannon de la carga util (bits/byte).
   El texto, JSON, HTML o logs tienen entropia baja (~4-5 bits/byte)
   y comprimen bien. Los datos cifrados, aleatorios o ya comprimidos
   (ZIP, JPEG, MP4, TLS) se acercan a 8 bits/byte y no comprimen: el
   motor los envia sin comprimir y se ahorra el costo de CPU.
"""

import math

from collections import Counter


# Por encima de este valor la carga se considera incompresible.
# Medido en el laboratorio: enterprise.json ~4.5, reporte.txt ~4.2,
# datos aleatorios o salida de Zstd > 7.6 bits/byte.
ENTROPY_THRESHOLD = 7.0

# Con pocas muestras la entropia estimada queda acotada por
# log2(n), por eso solo se evalua con cargas de al menos 512 B.
# Se usa una muestra de ese tamano: basta para distinguir datos
# aleatorios (~7.6 bits/byte con 512 B) de texto (~4-5) y cuesta
# menos de la mitad que analizar el paquete completo.
MIN_ENTROPY_SAMPLE = 512
ENTROPY_SAMPLE = 512

SMALL_PACKET = 80


def payload_offset(packet):

    """Desplazamiento de la carga util (tras cabeceras IP y TCP/UDP)."""

    ihl = (packet[0] & 0x0F) * 4
    protocol = packet[9]

    if protocol == 6 and len(packet) >= ihl + 20:
        return ihl + (packet[ihl + 12] >> 4) * 4

    if protocol == 17:
        return ihl + 8

    return ihl


def shannon_entropy(data):

    """Entropia de Shannon en bits por byte (0 a 8)."""

    if not data:
        return 0.0

    total = len(data)
    entropy = 0.0

    # Counter esta implementado en C: mucho mas rapido que un
    # bucle Python sobre cada byte
    for count in Counter(data).values():
        p = count / total
        entropy -= p * math.log2(p)

    return entropy


def classify_header(packet):

    """Clasificacion barata: solo mira la cabecera IP."""

    if len(packet) < 20:
        return 'INVALID'

    if packet[0] >> 4 != 4:
        return 'UNSUPPORTED'

    if packet[9] == 1:
        return 'ICMP'

    if len(packet) <= SMALL_PACKET:
        return 'SMALL'

    return None


def is_high_entropy(packet):

    payload = packet[payload_offset(packet):]

    return (
        len(payload) >= MIN_ENTROPY_SAMPLE
        and shannon_entropy(payload[:ENTROPY_SAMPLE])
        > ENTROPY_THRESHOLD
    )


def classify_packet(packet):

    if len(packet) < 20:
        return 'INVALID'

    if packet[0] >> 4 != 4:
        return 'UNSUPPORTED'

    protocol = packet[9]

    if protocol == 1:
        return 'ICMP'

    if len(packet) <= SMALL_PACKET:
        return 'SMALL'

    if is_high_entropy(packet):
        return 'HIGH_ENTROPY'

    if protocol == 6:
        return 'TCP_DATA'

    if protocol == 17:
        return 'UDP_DATA'

    return 'OTHER_DATA'
