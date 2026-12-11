import sys

from mininet.net import Mininet
from mininet.link import TCLink
from mininet.cli import CLI
from mininet.log import setLogLevel, info
from lab_server import LabServer

from lab_control import initialize_lab, shutdown_lab
from wan_profile import (
    WAN_BANDWIDTH_MBPS,
    WAN_DELAY_MS,
    WAN_LOSS_PERCENT
)

def create_network():

    net = Mininet(controller=None)

    # 1. Crear cliente, routers y servidor
    c1 = net.addHost(
        'c1',
        ip='10.10.10.10/24',
        defaultRoute='via 10.10.10.1'
    )

    gA = net.addHost('gA', ip=None)
    gB = net.addHost('gB', ip=None)

    s1 = net.addHost(
        's1',
        ip='10.20.20.10/24',
        defaultRoute='via 10.20.20.1'
    )

    # 2. Crear los enlaces de red
    net.addLink(c1, gA)

    net.addLink(
        gA, gB,
        cls=TCLink,
        bw=WAN_BANDWIDTH_MBPS,
        delay=f'{WAN_DELAY_MS}ms',
        loss=WAN_LOSS_PERCENT
    )

    net.addLink(gB, s1)

    try:
        net.start()

        # 3. Configurar las interfaces de los routers
        gA.setIP('10.10.10.1/24', intf='gA-eth0')
        gA.setIP('10.0.0.1/30', intf='gA-eth1')

        gB.setIP('10.0.0.2/30', intf='gB-eth0')
        gB.setIP('10.20.20.1/24', intf='gB-eth1')

        # 4. Habilitar el enrutamiento IPv4
        gA.cmd('sysctl -w net.ipv4.ip_forward=1')
        gB.cmd('sysctl -w net.ipv4.ip_forward=1')

        # 5. Configurar las rutas entre las sedes
        gA.cmd(
            'ip route replace 10.20.20.0/24 via 10.0.0.2'
        )

        gB.cmd(
            'ip route replace 10.10.10.0/24 via 10.0.0.1'
        )

        # 6. Reducir MTU de las LAN a 1400 B: el tunel agrega
        #    35 B (IPv4 20 + UDP 8 + cabecera SWAN 7) y asi el
        #    paquete encapsulado nunca supera 1500 B en la WAN
        #    (sin fragmentacion IP)
        c1.cmd('ip link set c1-eth0 mtu 1400')
        gA.cmd('ip link set gA-eth0 mtu 1400')
        gB.cmd('ip link set gB-eth1 mtu 1400')
        s1.cmd('ip link set s1-eth0 mtu 1400')

        info('\n*** SmartWAN 360 Lab ***\n')
        info('*** Red virtual iniciada\n')
        info(
            f'*** WAN: {WAN_BANDWIDTH_MBPS} Mbps | '
            f'{WAN_DELAY_MS} ms por sentido | '
            f'{WAN_LOSS_PERCENT}% perdida\n\n'
        )

        # 7. Abrir consola interactiva
        initialize_lab(net, 'adaptive')

        if '--api' in sys.argv:

            server = LabServer(net, 'adaptive')
            server.serve()

        else:

            CLI(net)

    finally:
        try:
            shutdown_lab(net)
        finally:
            net.stop()


if __name__ == '__main__':
    setLogLevel('info')
    create_network()
