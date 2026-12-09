
import struct

from compression import (
    compress_packet,
    decompress_packet,
    MODE_RAW,
    MODE_LZ4,
    MODE_ZSTD,
    MODE_ZSTD_DICT
)


MAGIC = b'SWAN'
HEADER = struct.Struct('!4sBH')
MAX_PACKET_SIZE = 1400


def encode_packet(packet, algorithm='raw'):

    if not 20 <= len(packet) <= MAX_PACKET_SIZE:
        raise ValueError('Tamano de paquete invalido')

    if packet[0] >> 4 != 4:
        raise ValueError('Solo se admite IPv4')

    mode, payload = compress_packet(
        packet,
        algorithm
    )

    header = HEADER.pack(
        MAGIC,
        mode,
        len(packet)
    )

    return header + payload


def decode_packet(data):

    if len(data) < HEADER.size:
        raise ValueError('Cabecera incompleta')

    magic, mode, original_size = HEADER.unpack_from(data)

    if magic != MAGIC:
        raise ValueError('Paquete SmartWAN invalido')

    if mode not in (
        MODE_RAW,
        MODE_LZ4,
        MODE_ZSTD,
        MODE_ZSTD_DICT
    ):
        raise ValueError('Modo no soportado')

    if not 20 <= original_size <= MAX_PACKET_SIZE:
        raise ValueError('Tamano original invalido')

    payload = data[HEADER.size:]

    try:

        packet = decompress_packet(
            payload,
            mode,
            original_size
        )

    except Exception as error:

        raise ValueError(
            'Error de descompresion'
        ) from error

    if packet[0] >> 4 != 4:
        raise ValueError('Solo se admite IPv4')

    return packet
