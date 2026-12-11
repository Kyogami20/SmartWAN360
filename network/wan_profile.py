"""
Perfil del enlace WAN emulado.

Fuente unica de verdad para las condiciones del enlace gA <-> gB.
La usan la topologia Mininet (TCLink), el motor adaptativo
(modelo de costo), el servidor del laboratorio, la API y los
resumenes de experimentos. Cambiar un valor aqui cambia todo el
laboratorio de forma consistente.
"""

WAN_BANDWIDTH_MBPS = 5
WAN_DELAY_MS = 25
WAN_LOSS_PERCENT = 0


def as_dict():

    return {
        'bandwidth_mbps': WAN_BANDWIDTH_MBPS,
        'delay_ms': WAN_DELAY_MS,
        'loss_percent': WAN_LOSS_PERCENT
    }
