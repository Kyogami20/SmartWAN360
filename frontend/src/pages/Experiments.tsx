
import { useState } from 'react'

import {
  Server,
  Cpu,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Activity,
  Gauge,
  Zap,
} from 'lucide-react'

import { motion } from 'motion/react'

import AlgorithmSelector from
  '../components/experiments/AlgorithmSelector'

import BenchmarkControl from
  '../components/experiments/BenchmarkControl'

import OperationLog from
  '../components/experiments/OperationLog'

import MetricCard from
  '../components/dashboard/MetricCard'

import AlgorithmChart from
  '../components/charts/AlgorithmChart'

import ResultsTable from
  '../components/charts/ResultsTable'

import type {
  Algorithm,
  TrafficFile,
  LabStatus,
} from '../types/smartwan'

import type {
  useLabOperations,
} from '../hooks/useLabOperations'

import {
  algorithmNames,
  formatPercent,
  formatMbps,
} from '../utils/format'

interface ExperimentsProps {
  lab: LabStatus | null
  refreshing: boolean
  operations: ReturnType<typeof useLabOperations>
}

export default function Experiments({
  lab,
  refreshing,
  operations,
}: ExperimentsProps) {

  const [selected, setSelected] =
    useState<Algorithm>(
      lab?.algorithm && lab.algorithm !== 'unknown'
        ? lab.algorithm
        : 'adaptive'
    )

  const [filename, setFilename] =
    useState<TrafficFile>('enterprise.json')

  const {
    operation,
    busy,
    error,
    logs,
    result,
    applyMode,
    runBenchmark,
    clearLogs,
  } = operations

  const labOnline = lab?.status === 'running'

  const activeTunnels = lab?.gateways.filter(
    gateway => gateway.tunnel_active
  ).length ?? 0

  const disabled =
    busy || refreshing || !labOnline

  const benchmarkDisabled =
    disabled || !lab?.http_active

  const adaptive = result?.results.find(
    item => item.algorithm === 'adaptive'
  )

  const allVerified =
    result?.results.length === 6 &&
    result.results.every(item => item.integrity)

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

          EXPERIMENT CONTROL CENTER

        </p>

        <h2 className="text-3xl font-semibold
                       tracking-tight text-white">

          Centro de experimentación

        </h2>

        <p className="mt-2 text-sm text-slate-400">

          Controla los motores de optimización
          y ejecuta pruebas reales de rendimiento WAN.

        </p>

      </div>

      <div className="grid grid-cols-1
                      gap-4 sm:grid-cols-3">

        <MetricCard
          title="Laboratorio"
          value={busy
            ? 'Ocupado'
            : labOnline
              ? 'Operativo'
              : 'Sin confirmar'}
          description="Estado del entorno Mininet."
          icon={Server}
          color={labOnline ? 'green' : 'red'}
        />

        <MetricCard
          title="Modo activo"
          value={busy
            ? 'En transición'
            : lab
              ? algorithmNames[lab.algorithm]
              : 'Sin confirmar'}
          description="Configuración registrada por la API."
          icon={Cpu}
        />

        <MetricCard
          title="Extremos del túnel"
          value={busy || !lab
            ? '—'
            : `${activeTunnels}/2`}
          description="Estado de los gateways de optimización."
          icon={ShieldCheck}
          color={activeTunnels === 2 ? 'green' : 'blue'}
        />

      </div>

      {!labOnline && !busy && (
        <div className="flex items-start gap-3
                        rounded-xl border
                        border-amber-500/20
                        bg-amber-500/10 p-4
                        text-sm text-amber-400">

          <AlertCircle size={20} className="shrink-0" />

          <p>

            El laboratorio no está disponible.
            Comprueba Mininet y utiliza el botón
            de actualización del encabezado.

          </p>

        </div>
      )}

      {labOnline && !lab.http_active && !busy && (
        <div className="rounded-xl border
                        border-amber-500/20
                        bg-amber-500/10 p-4
                        text-sm text-amber-400">

          El servidor HTTP está inactivo.
          No se puede ejecutar el benchmark.

        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3
                     rounded-xl border border-red-500/20
                     bg-red-500/10 p-4
                     text-sm text-red-400"
        >

          <AlertCircle size={20} className="shrink-0" />

          <div>

            <p className="font-medium">
              Error de operación
            </p>

            <p className="mt-1 text-xs">
              {error}
            </p>

          </div>

        </div>
      )}

      <div className="grid items-start
                      gap-5 xl:grid-cols-[1.15fr_1fr]">

        <AlgorithmSelector
          selected={selected}
          active={busy ? null : lab?.algorithm ?? null}
          disabled={disabled}
          applying={operation === 'applying'}
          onSelect={setSelected}
          onApply={() => void applyMode(selected)}
        />

        <BenchmarkControl
          filename={filename}
          disabled={benchmarkDisabled}
          running={operation === 'benchmark'}
          onSelect={setFilename}
          onRun={() => void runBenchmark(filename)}
        />

      </div>

      <OperationLog
        logs={logs}
        busy={busy}
        onClear={clearLogs}
      />

      {result && (

        <section className="space-y-5">

          <div className={`flex items-start gap-3
                           rounded-xl border p-5
            ${allVerified
              ? 'border-emerald-500/20 bg-emerald-500/5'
              : 'border-red-500/20 bg-red-500/5'
            }`}>

            {allVerified ? (
              <CheckCircle2
                size={23}
                className="shrink-0 text-emerald-400"
              />
            ) : (
              <AlertCircle
                size={23}
                className="shrink-0 text-red-400"
              />
            )}

            <div>

              <h3 className="font-medium text-white">

                {allVerified
                  ? 'Benchmark completado correctamente'
                  : 'Benchmark finalizado con observaciones'}

              </h3>

              <p className="mt-2 text-xs text-slate-400">

                Archivo: {result.filename}

              </p>

              <p className="mt-1 text-xs text-slate-500">

                Experimento: {result.timestamp}

              </p>

            </div>

          </div>

          {adaptive && (

            <div className="grid gap-4 sm:grid-cols-3">

              <MetricCard
                title="Ahorro WAN Adaptive"
                value={formatPercent(
                  adaptive.wan_saving_percent
                )}
                description="Respecto al modo Baseline."
                icon={Activity}
                color="green"
              />

              <MetricCard
                title="Goodput"
                value={formatMbps(
                  adaptive.effective_mbps
                )}
                description="Datos útiles entregados por segundo (no es la capacidad del enlace)."
                icon={Gauge}
              />

              <MetricCard
                title="Aceleración"
                value={`${adaptive.speedup.toFixed(2)}×`}
                description="Respecto al tiempo de Baseline."
                icon={Zap}
                color="purple"
              />

            </div>

          )}

          <AlgorithmChart
            results={result.results}
            metric="wan"
          />

          <ResultsTable
            results={result.results}
          />

        </section>

      )}

    </motion.div>
  )
}
