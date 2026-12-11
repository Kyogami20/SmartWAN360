
import {
  Activity,
  Gauge,
  Zap,
  ShieldCheck,
  Server,
  ArrowRight,
  Network,
  FileJson,
} from 'lucide-react'

import { motion } from 'motion/react'

import MetricCard from '../components/dashboard/MetricCard'
import AlgorithmChart from '../components/charts/AlgorithmChart'

import type {
  DashboardData,
  LabStatus,
} from '../types/smartwan'

import {
  formatBytes,
  formatDuration,
  formatPercent,
  formatMbps,
  algorithmNames,
} from '../utils/format'

interface DashboardProps {
  data: DashboardData
  lab: LabStatus | null
}

export default function Dashboard({
  data,
  lab,
}: DashboardProps) {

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
          NETWORK OVERVIEW
        </p>

        <h2 className="text-3xl font-semibold
                       tracking-tight text-white">
          Resumen de red
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          Monitoreo y rendimiento de la optimización WAN.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4
                      sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Ahorro WAN"
          value={formatPercent(data.wan_saving_percent)}
          description="Reducción del tráfico respecto al modo baseline."
          icon={Activity}
          color="green"
        />

        <MetricCard
          title="Goodput"
          value={formatMbps(data.effective_mbps)}
          description="Datos útiles entregados por segundo (no es la capacidad del enlace)."
          icon={Gauge}
        />

        <MetricCard
          title="Aceleración"
          value={`${data.speedup.toFixed(2)}×`}
          description="Velocidad relativa a la transferencia baseline."
          icon={Zap}
          color="purple"
        />

        <MetricCard
          title="Integridad"
          value={data.integrity ? 'Verificada' : 'Error'}
          description="Validación de los archivos mediante SHA-256."
          icon={ShieldCheck}
          color={data.integrity ? 'green' : 'red'}
        />

      </div>

      <div className="grid gap-5 xl:grid-cols-3">

        <section className="rounded-2xl border
                            border-slate-800 bg-[#111a29]
                            p-6 xl:col-span-2">

          <div className="mb-6 flex items-center gap-3">
            <Activity size={20} className="text-blue-400" />

            <div>
              <h3 className="font-semibold text-white">
                Impacto de la optimización
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Comparación del último benchmark
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3
                          sm:grid-cols-[1fr_auto_1fr]
                          sm:items-center">

            <div className="rounded-xl border
                            border-slate-800
                            bg-[#0d1421] p-5">

              <p className="text-xs text-slate-400">
                Sin optimización
              </p>

              <p className="mt-3 text-2xl
                            font-semibold text-white">
                {formatBytes(data.baseline_wan_bytes)}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {formatDuration(data.baseline_duration)}
              </p>

            </div>

            <ArrowRight
              size={20}
              className="hidden text-slate-600 sm:block"
            />

            <div className="rounded-xl border
                            border-emerald-500/20
                            bg-emerald-500/5 p-5">

              <p className="text-xs text-emerald-400">
                SmartWAN Adaptive
              </p>

              <p className="mt-3 text-2xl font-semibold
                            text-emerald-400">
                {formatBytes(data.optimized_wan_bytes)}
              </p>

              <p className="mt-2 text-xs text-slate-400">
                {formatDuration(data.optimized_duration)}
              </p>

            </div>

          </div>

          <div className="mt-7 space-y-4">

            <div>
              <div className="mb-2 flex justify-between
                              text-xs text-slate-400">
                <span>Baseline</span>
                <span>100%</span>
              </div>

              <div className="h-3 rounded-full bg-slate-700" />
            </div>

            <div>
              <div className="mb-2 flex justify-between
                              text-xs text-slate-400">
                <span>Adaptive</span>

                <span>
                  {formatPercent(100 - data.wan_saving_percent)}
                </span>
              </div>

              <div className="h-3 overflow-hidden
                              rounded-full bg-slate-800">

                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.max(0, Math.min(
                      100,
                      100 - data.wan_saving_percent
                    ))}%`,
                  }}
                  transition={{ duration: 0.7 }}
                  className="h-full rounded-full bg-emerald-500"
                />

              </div>
            </div>

          </div>

          <div className="mt-6 border-t
                          border-slate-800 pt-5">

            <p className="text-sm text-slate-400">
              Tráfico WAN ahorrado:
              <span className="ml-2 font-semibold
                               text-emerald-400">
                {formatBytes(data.saved_bytes)}
              </span>
            </p>

          </div>

        </section>

        <section className="rounded-2xl border
                            border-slate-800 bg-[#111a29] p-6">

          <div className="mb-6 flex items-center gap-3">

            <Server size={20} className="text-blue-400" />

            <h3 className="font-semibold text-white">
              Infraestructura
            </h3>

          </div>

          <div className="space-y-4">

            <StatusRow
              label="Laboratorio"
              value={lab?.status === 'running'
                ? 'Operativo'
                : 'Sin confirmar'}
              positive={lab?.status === 'running'}
            />

            <StatusRow
              label="Modo activo"
              value={lab
                ? algorithmNames[lab.algorithm]
                : 'Sin confirmar'}
            />

            <StatusRow
              label="Capacidad WAN"
              value="5 Mbps"
            />

            <StatusRow
              label="Latencia por sentido"
              value="25 ms"
            />

            <StatusRow
              label="Servidor HTTP"
              value={lab
                ? lab.http_active ? 'Activo' : 'Inactivo'
                : 'Sin confirmar'}
              positive={lab?.http_active}
            />

            <StatusRow
              label="Túneles activos"
              value={lab
                ? `${lab.gateways.filter(
                    gateway => gateway.tunnel_active
                  ).length}/${lab.gateways.length}`
                : 'Sin confirmar'}
            />

          </div>

          <div className="mt-6 flex items-center gap-2
                          rounded-xl border border-slate-800
                          bg-[#0d1421] p-3">

            <Network size={17} className="text-blue-400" />

            <p className="text-xs text-slate-400">
              Entorno virtual Mininet
            </p>

          </div>

        </section>

      </div>
            <AlgorithmChart
        results={data.results}
        metric="wan"
        />
      <section className="rounded-2xl border
                          border-slate-800 bg-[#111a29] p-6">

        <div className="mb-5 flex items-center gap-3">
          <FileJson size={21} className="text-blue-400" />

          <div>
            <h3 className="font-semibold text-white">
              Último experimento
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {data.experiment_id}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5
                        sm:grid-cols-3">

          <div>
            <p className="text-xs text-slate-500">
              Archivo de prueba
            </p>

            <p className="mt-2 font-medium text-slate-200">
              {data.filename}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Tamaño original
            </p>

            <p className="mt-2 font-medium text-slate-200">
              {formatBytes(data.original_bytes)}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Reducción de tiempo
            </p>

            <p className="mt-2 font-medium text-emerald-400">
              {formatPercent(data.time_reduction_percent)}
            </p>
          </div>

        </div>

      </section>

    </motion.div>
  )
}

function StatusRow({
  label,
  value,
  positive = false,
}: {
  label: string
  value: string
  positive?: boolean
}) {
  return (
    <div className="flex items-center justify-between
                    gap-3 border-b border-slate-800/70 pb-3">

      <span className="text-xs text-slate-400">
        {label}
      </span>

      <span className={`text-right text-xs font-medium
        ${positive ? 'text-emerald-400' : 'text-slate-200'}`}>
        {value}
      </span>

    </div>
  )
}
