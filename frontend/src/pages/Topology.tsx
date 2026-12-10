
import { useState } from 'react'

import {
  Network,
  Gauge,
  Timer,
  ShieldCheck,
  ArrowLeftRight,
} from 'lucide-react'

import { motion } from 'motion/react'

import NetworkMap from
  '../components/topology/NetworkMap'

import DeviceDetails from
  '../components/topology/DeviceDetails'

import MetricCard from
  '../components/dashboard/MetricCard'

import type { DeviceId } from
  '../components/topology/NetworkNode'

import type { LabStatus } from
  '../types/smartwan'

interface TopologyProps {
  lab: LabStatus | null
}

export default function Topology({
  lab,
}: TopologyProps) {

  const [selected, setSelected] =
    useState<DeviceId>('gA')

  const activeTunnels = lab?.gateways.filter(
    gateway => gateway.tunnel_active
  ).length ?? 0

  const baseline = lab?.algorithm === 'baseline'

  const tunnelHealthy =
    lab?.status === 'running' &&
    activeTunnels === 2

  const tunnelRequired =
    lab?.status === 'running' &&
    lab.algorithm !== 'baseline' &&
    lab.algorithm !== 'unknown'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-7"
    >

      <div>
        <p className="mb-2 text-xs font-semibold
                      tracking-widest text-blue-400">
          NETWORK INFRASTRUCTURE
        </p>

        <h2 className="text-3xl font-semibold
                       tracking-tight text-white">
          Topología de red
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          Inspección de dispositivos, rutas y túneles
          de optimización WAN.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4
                      sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Dispositivos"
          value="4"
          description="Dos hosts y dos gateways."
          icon={Network}
        />

        <MetricCard
          title="Capacidad WAN"
          value="5 Mbps"
          description="Capacidad configurada del enlace."
          icon={Gauge}
        />

        <MetricCard
          title="Latencia WAN"
          value="25 ms"
          description="Retardo configurado por sentido."
          icon={Timer}
          color="purple"
        />

        <MetricCard
          title="Extremos del túnel"
          value={lab ? `${activeTunnels}/2` : '—'}
          description={
            baseline
              ? 'No requerido en modo baseline.'
              : tunnelHealthy
                ? 'Ambos extremos operativos.'
                : 'Comprueba el estado del laboratorio.'
          }
          icon={ShieldCheck}
          color={
            tunnelHealthy
              ? 'green'
              : tunnelRequired
                ? 'red'
                : 'blue'
          }
        />

      </div>

      <NetworkMap
        lab={lab}
        selected={selected}
        onSelect={setSelected}
      />

      <div className="grid gap-5 xl:grid-cols-2">

        <DeviceDetails
          selected={selected}
          lab={lab}
        />

        <section className="rounded-2xl border
                            border-slate-800
                            bg-[#111a29] p-6">

          <div className="mb-6 flex items-center gap-3">

            <ArrowLeftRight
              size={21}
              className="text-blue-400"
            />

            <div>
              <h3 className="font-semibold text-white">
                Flujo de comunicación
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Recorrido lógico de una transferencia.
              </p>
            </div>

          </div>

          <div className="space-y-2">

            {[
              {
                title: 'Solicitud HTTP',
                source: 'c1 → gA',
                description:
                  'El cliente solicita un archivo al servidor remoto.',
              },
              {
                title: baseline
                  ? 'Enrutamiento IP'
                  : 'Procesamiento SmartWAN',
                source: 'Gateway A',
                description: baseline
                  ? 'El router reenvía los paquetes IP sin optimización.'
                  : 'En modo optimizado, el motor encapsula y aplica el método de compresión configurado.',
              },
              {
                title: 'Transporte WAN',
                source: 'gA → gB',
                description: baseline
                  ? 'Los paquetes IP atraviesan el enlace WAN convencional.'
                  : 'El tráfico encapsulado se transporta mediante UDP por el enlace WAN.',
              },
              {
                title: baseline
                  ? 'Reenvío IP'
                  : 'Recuperación de paquetes',
                source: 'Gateway B',
                description: baseline
                  ? 'El router reenvía los paquetes hacia la red de destino.'
                  : 'El motor recupera los paquetes IP originales antes de reenviarlos.',
              },
              {
                title: 'Entrega y respuesta',
                source: 'gB ↔ s1',
                description:
                  'El servidor recibe la solicitud y envía el archivo. La respuesta sigue el recorrido inverso.',
              },
            ].map((step, index) => (
              <div
                key={step.title}
                className="flex items-start gap-4"
              >

                <div className="flex flex-col items-center">

                  <span className="flex h-8 w-8
                                   items-center justify-center
                                   rounded-full border
                                   border-blue-500/20
                                   bg-blue-500/10
                                   text-xs text-blue-400">

                    {index + 1}

                  </span>

                  {index < 4 && (
                    <div className="h-16 w-px
                                    bg-slate-700" />
                  )}

                </div>

                <div className="flex-1 rounded-lg
                                border border-slate-800
                                bg-[#0d1421] p-3">

                  <div className="flex flex-wrap
                                  items-center
                                  justify-between gap-2">

                    <p className="text-sm font-medium
                                  text-slate-200">
                      {step.title}
                    </p>

                    <span className="font-mono
                                     text-[10px]
                                     text-blue-400">
                      {step.source}
                    </span>

                  </div>

                  <p className="mt-2 text-xs
                                leading-relaxed
                                text-slate-400">

                    {step.description}

                  </p>

                </div>

              </div>
            ))}

          </div>

          <p className="mt-5 text-xs leading-relaxed
                        text-slate-500">

            Este recorrido explica la arquitectura
            lógica del sistema. No es una captura
            de paquetes en tiempo real.

          </p>

        </section>

      </div>

    </motion.div>
  )
}
