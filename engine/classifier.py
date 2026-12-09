
def classify_packet(packet):

    if len(packet) < 20:
        return 'INVALID'

    if packet[0] >> 4 != 4:
        return 'UNSUPPORTED'

    protocol = packet[9]

    if protocol == 1:
        return 'ICMP'

    if len(packet) <= 80:
        return 'SMALL'

    if protocol == 6:
        return 'TCP_DATA'

    if protocol == 17:
        return 'UDP_DATA'

    return 'OTHER_DATA'
