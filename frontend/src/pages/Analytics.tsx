
import { useState } from 'react'

import {
  Layers,
  ShieldCheck,
  Trophy,
  FileJson,
  Activity,
  Info,
} from 'lucide-react'

import { motion } from 'motion/react'

import AlgorithmChart from
  '../components/charts/AlgorithmChart'

import type { ChartMetric } from
  '../components/charts/AlgorithmChart'

import ResultsTable from
  '../components/charts/ResultsTable'

import MetricCard from
  '../components/dashboard/MetricCard'

import type { DashboardData } from
  '../types/smartwan'

import {
  algorithmNames,
  formatPercent,
} from '../utils/format'

interface AnalyticsProps {
  data: DashboardData
}

const metrics: {
  id: ChartMetric
  label: string
}[] = [
  { id: 'wan', label: 'Tráfico WAN' },
  { id: 'duration', label: 'Tiempo' },
  { id: 'saving', label: 'Ahorro' },
  { id: 'throughput', label: 'Rendimiento' },
]

export default function Analytics({
  data,
}: AnalyticsProps) {

  const [metric, setMetric] =
    useState<ChartMetric>('wan')

  const results = data.results

  const verified = results.filter(
    result => result.integrity
  ).length

  const bestSaving = [...results]
    .filter(result => result.integrity)
    .sort(
      (a, b) =>
        b.wan_saving_percent - a.wan_saving_percent
    )[0]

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
          PERFORMANCE ANALYTICS
        </p>

        <h2 className="text-3xl font-semibold
                       tracking-tight text-white">
          Analíticas de rendimiento
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          Comparación experimental de los algoritmos
          de optimización WAN.
        </p>
      </div>

      <section className="flex flex-wrap items-center
                          justify-between gap-4 rounded-xl
                          border border-slate-800
                          bg-[#111a29] p-4">

        <div className="flex items-center gap-3">

          <div className="rounded-lg
                          bg-blue-500/10 p-3">
            <FileJson
              size={22}
              className="text-blue-400"
            />
          </div>

          <div>
            <p className="text-sm font-medium
                          text-slate-200">
              {data.filename}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Experimento: {data.experiment_id}
            </p>
          </div>

        </div>

        <span className="flex items-center gap-2
                         text-xs text-emerald-400">

          <span className="h-2 w-2 rounded-full
                           bg-emerald-400" />

          Último benchmark registrado

        </span>

      </section>

      <div className="grid grid-cols-1 gap-4
                      sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Modos evaluados"
          value={String(results.length)}
          description="Algoritmos y modos de referencia."
          icon={Layers}
        />

        <MetricCard
          title="Mayor ahorro"
          value={bestSaving
            ? formatPercent(bestSaving.wan_saving_percent)
            : 'Sin datos'}
          description={bestSaving
            ? algorithmNames[bestSaving.algorithm]
            : 'No hay resultados íntegros.'}
          icon={Trophy}
          color="green"
        />

        <MetricCard
          title="Ahorro Adaptive"
          value={formatPercent(data.wan_saving_percent)}
          description="Reducción obtenida por SmartWAN."
          icon={Activity}
          color="purple"
        />

        <MetricCard
          title="Integridad verificada"
          value={`${verified}/${results.length}`}
          description="Validaciones SHA-256 correctas."
          icon={ShieldCheck}
          color={
            verified === results.length && results.length > 0
              ? 'green'
              : 'red'
          }
        />

      </div>

      <div className="flex flex-wrap items-center
                      gap-2 rounded-xl border
                      border-slate-800 bg-[#0d1421] p-2">

        {metrics.map(item => (
          <button
            key={item.id}
            aria-pressed={metric === item.id}
            onClick={() => setMetric(item.id)}
            className={`rounded-lg px-4 py-2.5
                        text-xs font-medium
                        transition-colors
              ${metric === item.id
                ? 'bg-blue-500/15 text-blue-400'
                : 'text-slate-400 hover:bg-slate-800'
              }`}
          >
            {item.label}
          </button>
        ))}

      </div>

      <AlgorithmChart
        results={results}
        metric={metric}
      />

      <div className="grid gap-5 xl:grid-cols-2">

        <AlgorithmChart
          results={results}
          metric="duration"
        />

        <AlgorithmChart
          results={results}
          metric="saving"
        />

      </div>

      <ResultsTable results={results} />

      <div className="flex items-start gap-3
                      rounded-xl border border-blue-500/15
                      bg-blue-500/5 p-4">

        <Info
          size={20}
          className="shrink-0 text-blue-400"
        />

        <div>
          <p className="text-sm font-medium
                        text-blue-400">
            Interpretación de los resultados
          </p>

          <p className="mt-2 text-xs leading-relaxed
                        text-slate-400">
            El ahorro depende del contenido del archivo,
            el algoritmo seleccionado y la sobrecarga
            de encapsulación. Un ahorro negativo significa
            que se transmitieron más bytes que en Baseline.
            Los resultados corresponden al experimento
            seleccionado y no garantizan el mismo
            rendimiento para cualquier tipo de tráfico.
          </p>
        </div>

      </div>

    </motion.div>
  )
}
