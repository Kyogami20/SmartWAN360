
import lz4.block
import zstandard as zstd

from dictionary import load_dictionary


MODE_RAW = 0
MODE_LZ4 = 1
MODE_ZSTD = 2
MODE_ZSTD_DICT = 3

MODE_NAMES = {
    MODE_RAW: 'RAW',
    MODE_LZ4: 'LZ4',
    MODE_ZSTD: 'ZSTD',
    MODE_ZSTD_DICT: 'ZSTD_DICT'
}


zstd_compressor = zstd.ZstdCompressor(level=3)
zstd_decompressor = zstd.ZstdDecompressor()

enterprise_dictionary = load_dictionary()

dict_compressor = zstd.ZstdCompressor(
    level=3,
    dict_data=enterprise_dictionary
)

dict_decompressor = zstd.ZstdDecompressor(
    dict_data=enterprise_dictionary
)


def compress_packet(packet, algorithm):

    if algorithm == 'adaptive':

        from adaptive import choose_compression

        return choose_compression(
            packet,
            compress_packet
        )

    if algorithm == 'raw':
        return MODE_RAW, packet

    elif algorithm == 'lz4':

        compressed = lz4.block.compress(
            packet,
            store_size=False
        )

        mode = MODE_LZ4

    elif algorithm == 'zstd':

        compressed = zstd_compressor.compress(
            packet
        )

        mode = MODE_ZSTD

    elif algorithm == 'zstd_dict':

        compressed = dict_compressor.compress(
            packet
        )

        mode = MODE_ZSTD_DICT

    else:
        raise ValueError('Algoritmo no soportado')

    if len(compressed) >= len(packet):
        return MODE_RAW, packet

    return mode, compressed


def decompress_packet(data, mode, original_size):

    if not 20 <= original_size <= 1400:
        raise ValueError('Longitud original invalida')

    if mode == MODE_RAW:

        packet = data

    elif mode == MODE_LZ4:

        packet = lz4.block.decompress(
            data,
            uncompressed_size=original_size
        )

    elif mode == MODE_ZSTD:

        if zstd.frame_content_size(data) != original_size:
            raise ValueError('Longitud ZSTD incorrecta')

        packet = zstd_decompressor.decompress(
            data,
            max_output_size=original_size
        )

    elif mode == MODE_ZSTD_DICT:

        if zstd.frame_content_size(data) != original_size:
            raise ValueError('Longitud ZSTD_DICT incorrecta')

        packet = dict_decompressor.decompress(
            data,
            max_output_size=original_size
        )

    else:

        raise ValueError('Modo desconocido')

    if len(packet) != original_size:
        raise ValueError('Error de integridad de longitud')

    return packet
