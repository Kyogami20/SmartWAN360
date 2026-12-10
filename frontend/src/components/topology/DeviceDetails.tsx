
import {
  Monitor,
  Router,
  Server,
  Info,
  Terminal,
} from 'lucide-react'

import type { DeviceId } from './NetworkNode'

import type { LabStatus } from '../../types/smartwan'

import { algorithmNames } from '../../utils/format'

interface DeviceDetailsProps {
  selected: DeviceId
  lab: LabStatus | null 
}

const deviceInformation = {
  c1: {
    name: 'Cliente',
    role: 'Host de origen',
    icon: Monitor,
    description:
      'Genera solicitudes HTTP y recibe los archivos del servidor remoto.',
    interfaces: [
      ['c1-eth0', '10.10.10.10/24'],
    ],
    gateway: '10.10.10.1',
  },

  gA: {
    name: 'Gateway A',
    role: 'Router de optimización',
    icon: Router,
    description:
      'Enruta paquetes entre LAN A y WAN. Comprime y encapsula el tráfico saliente del túnel.',
    interfaces: [
      ['gA-eth0', '10.10.10.1/24'],
      ['gA-eth1', '10.0.0.1'],
    ],
    tunnelIp: '10.255.0.1/30',
    gateway: 'No aplica',
  },

  gB: {
    name: 'Gateway B',
    role: 'Router de optimización',
    icon: Router,
    description:
      'Enruta paquetes entre WAN y LAN B. Recupera el tráfico recibido y optimiza el tráfico de retorno.',
    interfaces: [
      ['gB-eth0', '10.0.0.2'],
      ['gB-eth1', '10.20.20.1/24'],
    ],
    tunnelIp: '10.255.0.2/30',
    gateway: 'No aplica',
  },

  s1: {
    name: 'Servidor',
    role: 'Servidor HTTP',
    icon: Server,
    description:
      'Aloja los archivos de prueba utilizados en los benchmarks de SmartWAN 360.',
    interfaces: [
      ['s1-eth0', '10.20.20.10/24'],
    ],
    gateway: '10.20.20.1',
  },
}

export default function DeviceDetails({
  selected,
  lab,
}: DeviceDetailsProps) {

  const device = deviceInformation[selected]
  const Icon = device.icon

  const gatewayStatus = lab?.gateways.find(
    gateway => gateway.id === selected
  )

  const isGateway =
    selected === 'gA' || selected === 'gB'

  const interfaces = [
    ...device.interfaces,
    ...(
      gatewayStatus?.tunnel_active &&
      'tunnelIp' in device
        ? [['sw0', device.tunnelIp]]
        : []
    ),
  ]

  return (
    <section className="rounded-2xl border
                        border-slate-800
                        bg-[#111a29] p-6">

      <div className="mb-6 flex items-center gap-4">

        <div className="rounded-xl
                        bg-blue-500/10 p-4">

          <Icon
            size={30}
            className="text-blue-400"
          />

        </div>

        <div>
          <p className="text-xs text-slate-500">
            Dispositivo seleccionado
          </p>

          <h3 className="mt-1 text-xl font-semibold
                         text-white">
            {device.name}
          </h3>

          <p className="mt-1 text-xs text-slate-400">
            {selected} · {device.role}
          </p>
        </div>

      </div>

      <p className="mb-6 text-sm leading-relaxed
                    text-slate-400">
        {device.description}
      </p>

      <div className="border-t border-slate-800 pt-5">

        <h4 className="mb-4 text-xs font-semibold
                       tracking-widest text-slate-500">
          INTERFACES CONFIGURADAS
        </h4>

        <div className="space-y-3">

          {interfaces.map(([name, ip]) => (
            <div
              key={name}
              className="flex flex-wrap items-center
                         justify-between gap-3
                         rounded-lg border
                         border-slate-800
                         bg-[#0d1421] p-3"
            >

              <span className="font-mono
                               text-xs text-blue-400">
                {name}
              </span>

              <span className="font-mono
                               text-xs text-slate-300">
                {ip}
              </span>

            </div>
          ))}

        </div>

        {!isGateway && (
          <DetailRow
            label="Gateway predeterminado"
            value={device.gateway}
          />
        )}

      </div>

      {isGateway && (
        <div className="mt-6 border-t
                        border-slate-800 pt-5">

          <h4 className="mb-3 text-xs font-semibold
                         tracking-widest text-slate-500">
            ESTADO OPERATIVO
          </h4>

          <DetailRow
            label="Modo seleccionado"
            value={lab
              ? algorithmNames[lab.algorithm]
              : 'Sin confirmar'}
          />

          <DetailRow
            label="Interfaz del túnel"
            value={gatewayStatus
              ? gatewayStatus.tunnel_active
                ? 'Activa'
                : lab?.algorithm === 'baseline'
                  ? 'No requerida'
                  : 'Inactiva'
              : 'Sin confirmar'}
          />

          <DetailRow
            label="Transporte del túnel"
            value="UDP 5000"
          />

          <div className="mt-5">

            <p className="mb-3 flex items-center gap-2
                          text-xs text-slate-400">

              <Terminal size={15} />
              Ruta remota detectada

            </p>

            <div className="overflow-x-auto
                            rounded-lg border
                            border-slate-800
                            bg-[#090e19] p-4">

              <code className="break-all font-mono
                               text-xs text-emerald-400">

                {gatewayStatus?.route ||
                  'No se detectó una ruta remota.'}

              </code>

            </div>

          </div>

          <div className="mt-5">

            <p className="mb-3 text-xs text-slate-400">
              Últimas estadísticas del motor
            </p>

            <div className="rounded-lg border
                            border-slate-800
                            bg-[#090e19] p-4">

              <pre className="whitespace-pre-wrap
                              break-all font-mono
                              text-[11px] text-slate-400">

                {gatewayStatus?.statistics ||
                  'Sin estadísticas disponibles.'}

              </pre>

            </div>

          </div>

        </div>
      )}

      {selected === 's1' && (
        <div className="mt-6 border-t
                        border-slate-800 pt-4">

          <DetailRow
            label="Servicio"
            value="HTTP"
          />

          <DetailRow
            label="Puerto"
            value="TCP 8000"
          />

          <DetailRow
            label="Estado del servicio"
            value={lab
              ? lab.http_active ? 'Activo' : 'Inactivo'
              : 'Sin confirmar'}
          />

        </div>
      )}

      {selected === 'c1' && (
        <div className="mt-6 rounded-lg
                        border border-slate-800
                        bg-[#0d1421] p-4">

          <p className="text-xs text-slate-400">
            La API actual no realiza una comprobación
            continua de conectividad del cliente.
          </p>

        </div>
      )}

      <div className="mt-6 flex items-start
                      gap-2 text-xs text-slate-500">

        <Info size={15} className="shrink-0" />

        <p>
          Las direcciones corresponden a la topología
          configurada. El estado de los túneles,
          las rutas y las estadísticas se consultan
          mediante FastAPI.
        </p>

      </div>

    </section>
  )
}

function DetailRow({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="flex items-center justify-between
                    gap-4 border-b border-slate-800/70
                    py-3">

      <span className="text-xs text-slate-400">
        {label}
      </span>

      <span className="text-right text-xs
                       font-medium text-slate-200">
        {value}
      </span>

    </div>
  )
}
