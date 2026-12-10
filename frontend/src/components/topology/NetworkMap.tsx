
import {
  Network,
  Shield,
  ArrowLeftRight,
  AlertTriangle,
  Cable,
} from 'lucide-react'

import { motion } from 'motion/react'

import NetworkNode from './NetworkNode'

import type {
  Device,
  DeviceId,
  DeviceState,
} from './NetworkNode'

import type { LabStatus } from '../../types/smartwan'

import { algorithmNames } from '../../utils/format'

const devices: Device[] = [
  {
    id: 'c1',
    name: 'Cliente',
    type: 'client',
    ip: '10.10.10.10',
  },
  {
    id: 'gA',
    name: 'Gateway A',
    type: 'gateway',
    ip: '10.0.0.1',
  },
  {
    id: 'gB',
    name: 'Gateway B',
    type: 'gateway',
    ip: '10.0.0.2',
  },
  {
    id: 's1',
    name: 'Servidor',
    type: 'server',
    ip: '10.20.20.10',
  },
]

interface NetworkMapProps {
  lab: LabStatus | null
  selected: DeviceId
  onSelect: (id: DeviceId) => void
}

export default function NetworkMap({
  lab,
  selected,
  onSelect,
}: NetworkMapProps) {

  const online = lab?.status === 'running'

  const baseline = lab?.algorithm === 'baseline'

  const expectedTunnel =
    online &&
    lab !== null &&
    lab.algorithm !== 'baseline' &&
    lab.algorithm !== 'unknown'

  const activeCount = lab?.gateways.filter(
    gateway => gateway.tunnel_active
  ).length ?? 0

  const tunnelReady =
    expectedTunnel && activeCount === 2

  const degraded =
    expectedTunnel && activeCount !== 2

  function getDeviceState(
    id: DeviceId
  ): DeviceState {

    if (!online || !lab) {
      return 'unknown'
    }

    if (id === 'c1') {
      return 'unknown'
    }

    if (id === 's1') {
      return lab.http_active
        ? 'active'
        : 'inactive'
    }

    const gateway = lab.gateways.find(
      item => item.id === id
    )

    if (!gateway) {
      return 'unknown'
    }

    if (baseline) {
      return gateway.route.trim()
        ? 'active'
        : 'inactive'
    }

    if (lab.algorithm === 'unknown') {
      return 'unknown'
    }

    return gateway.tunnel_active
      ? 'active'
      : 'inactive'
  }

  return (
    <section className="overflow-hidden rounded-2xl
                        border border-slate-800
                        bg-[#111a29]">

      <header className="flex flex-wrap items-center
                         justify-between gap-3 border-b
                         border-slate-800 p-6">

        <div className="flex items-center gap-3">

          <Network size={21} className="text-blue-400" />

          <div>
            <h3 className="font-semibold text-white">
              Infraestructura de red
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Selecciona un dispositivo para inspeccionarlo.
            </p>
          </div>

        </div>

        <span className={`rounded-lg border px-3 py-2
                          text-xs font-medium
          ${tunnelReady
            ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
            : degraded
              ? 'border-red-500/20 bg-red-500/10 text-red-400'
              : 'border-slate-700 text-slate-400'
          }`}>

          {lab
            ? algorithmNames[lab.algorithm]
            : 'Estado sin confirmar'}

        </span>

      </header>

      <div
        className="overflow-x-auto bg-[#0d1421] p-6"
        style={{
          backgroundImage:
            'radial-gradient(#253247 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      >

        <div className="min-w-[780px] py-6">

          <div className="mb-8 grid
                          grid-cols-[1fr_2fr_1fr]
                          items-center gap-5">

            <div className="rounded-lg border
                            border-blue-500/15
                            bg-[#111a29] p-3 text-center">

              <p className="text-xs font-medium text-blue-400">
                LAN A
              </p>

              <p className="mt-1 font-mono
                            text-xs text-slate-400">
                10.10.10.0/24
              </p>

            </div>

            <div className={`rounded-xl border p-4
                            text-center
              ${tunnelReady
                ? 'border-emerald-500/25 bg-[#102720]'
                : degraded
                  ? 'border-red-500/25 bg-[#2a1922]'
                  : 'border-slate-700 bg-[#111a29]'
              }`}>

              <Shield
                size={22}
                className={`mx-auto mb-2
                  ${tunnelReady
                    ? 'text-emerald-400'
                    : degraded
                      ? 'text-red-400'
                      : 'text-slate-500'
                  }`}
              />

              <p className="text-sm font-medium text-white">
                {baseline
                  ? 'Enrutamiento convencional'
                  : 'Túnel SmartWAN'}
              </p>

              <p className="mt-2 text-xs text-slate-400">
                {baseline
                  ? 'Sin encapsulación SmartWAN'
                  : 'TUN sw0 · UDP 5000'}
              </p>

              <p className={`mt-2 text-xs
                ${tunnelReady
                  ? 'text-emerald-400'
                  : degraded
                    ? 'text-red-400'
                    : 'text-slate-500'
                }`}>

                {baseline
                  ? 'No requerido'
                  : tunnelReady
                    ? '2/2 extremos activos'
                    : degraded
                      ? `${activeCount}/2 extremos activos`
                      : 'Estado sin confirmar'}

              </p>

            </div>

            <div className="rounded-lg border
                            border-blue-500/15
                            bg-[#111a29] p-3 text-center">

              <p className="text-xs font-medium text-blue-400">
                LAN B
              </p>

              <p className="mt-1 font-mono
                            text-xs text-slate-400">
                10.20.20.0/24
              </p>

            </div>

          </div>

          <div className="grid
                          grid-cols-[1fr_40px_1fr_150px_1fr_40px_1fr]
                          items-center">

            <NetworkNode
              device={devices[0]}
              selected={selected === 'c1'}
              state={getDeviceState('c1')}
              onSelect={onSelect}
            />

            <LanConnection />

            <NetworkNode
              device={devices[1]}
              selected={selected === 'gA'}
              state={getDeviceState('gA')}
              onSelect={onSelect}
            />

            <WanConnection
              tunnelReady={tunnelReady}
              degraded={degraded}
            />

            <NetworkNode
              device={devices[2]}
              selected={selected === 'gB'}
              state={getDeviceState('gB')}
              onSelect={onSelect}
            />

            <LanConnection />

            <NetworkNode
              device={devices[3]}
              selected={selected === 's1'}
              state={getDeviceState('s1')}
              onSelect={onSelect}
            />

          </div>

          <div className="mt-8 grid grid-cols-3
                          gap-4 text-center">

            <div>
              <p className="text-xs text-slate-500">
                Red de origen
              </p>
              <p className="mt-1 font-mono
                            text-xs text-slate-400">
                10.10.10.0/24
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Transporte WAN
              </p>
              <p className="mt-1 text-xs text-slate-400">
                5 Mbps · 25 ms por sentido
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Red de destino
              </p>
              <p className="mt-1 font-mono
                            text-xs text-slate-400">
                10.20.20.0/24
              </p>
            </div>

          </div>

        </div>

      </div>

      <footer className="flex flex-wrap items-center
                         gap-5 border-t border-slate-800
                         p-5 text-xs text-slate-400">

        <span className="flex items-center gap-2">
          <Cable size={14} />
          Enlace LAN
        </span>

        <span className="flex items-center gap-2">
          <span className="h-1 w-5 rounded-full
                           bg-blue-500" />
          Enlace WAN
        </span>

        <span className="flex items-center gap-2">
          <span className="h-1 w-5 rounded-full
                           bg-emerald-500" />
          Túnel operativo
        </span>

        <span className="flex items-center gap-2">
          <span className="h-1 w-5 rounded-full
                           bg-red-500" />
          Túnel inactivo
        </span>

      </footer>

      {degraded && (
        <div className="flex items-start gap-3
                        border-t border-red-500/20
                        bg-red-500/5 p-4
                        text-xs text-red-400">

          <AlertTriangle size={18} className="shrink-0" />

          <p>
            El modo seleccionado requiere un túnel,
            pero no están activos ambos extremos.
            Comprueba el estado del laboratorio.
          </p>

        </div>
      )}

    </section>
  )
}

function LanConnection() {
  return (
    <div className="relative flex items-center
                    justify-center">

      <div className="h-[2px] w-full bg-slate-600" />

      <div className="absolute h-2 w-2 rounded-full
                      border border-slate-500
                      bg-slate-800" />

    </div>
  )
}

function WanConnection({
  tunnelReady,
  degraded,
}: {
  tunnelReady: boolean
  degraded: boolean
}) {
  return (
    <div className="relative flex h-24
                    items-center justify-center">

      <div className={`absolute h-[2px] w-full
        ${tunnelReady
          ? 'bg-emerald-500/60'
          : degraded
            ? 'bg-red-500/60'
            : 'bg-blue-500/60'
        }`} />

      {tunnelReady && (
        <motion.span
          initial={{ left: '0%', opacity: 0 }}
          animate={{
            left: ['0%', '95%'],
            opacity: [0, 1, 1, 0],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="absolute h-2 w-2 rounded-full
                     bg-emerald-400"
        />
      )}

      <div className="relative z-10 rounded-xl
                      border border-slate-700
                      bg-[#172438] px-3 py-3 text-center">

        <ArrowLeftRight
          size={22}
          className="mx-auto text-blue-400"
        />

        <p className="mt-1 text-xs font-medium text-white">
          WAN
        </p>

        <p className="mt-1 text-[10px] text-slate-400">
          5 Mbps
        </p>

      </div>

    </div>
  )
}
