
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'

import type {
  ExperimentResult,
  Algorithm,
} from '../../types/smartwan'

export type ChartMetric =
  | 'wan'
  | 'duration'
  | 'saving'
  | 'throughput'

interface AlgorithmChartProps {
  results: ExperimentResult[]
  metric: ChartMetric
}

const colors: Record<Algorithm, string> = {
  baseline: '#64748b',
  raw: '#94a3b8',
  lz4: '#3b82f6',
  zstd: '#6366f1',
  zstd_dict: '#a78bfa',
  adaptive: '#10b981',
}

const labels: Record<Algorithm, string> = {
  baseline: 'Baseline',
  raw: 'RAW',
  lz4: 'LZ4',
  zstd: 'ZSTD',
  zstd_dict: 'Dictionary',
  adaptive: 'Adaptive',
}

const configuration = {
  wan: {
    title: 'Tráfico transmitido por la WAN',
    description: 'Menor cantidad de tráfico es mejor.',
    unit: 'MB',
    getValue: (r: ExperimentResult) =>
      r.wan_bytes / 1_000_000,
  },

  duration: {
    title: 'Tiempo de transferencia',
    description: 'Menor tiempo de transferencia es mejor.',
    unit: 's',
    getValue: (r: ExperimentResult) =>
      r.duration_seconds,
  },

  saving: {
    title: 'Ahorro de tráfico WAN',
    description: 'Un valor negativo indica tráfico adicional.',
    unit: '%',
    getValue: (r: ExperimentResult) =>
      r.wan_saving_percent,
  },

  throughput: {
    title: 'Goodput',
    description: 'Datos útiles entregados por segundo (no es la capacidad del enlace).',
    unit: 'Mbps',
    getValue: (r: ExperimentResult) =>
      r.effective_mbps,
  },
}

export default function AlgorithmChart({
  results,
  metric,
}: AlgorithmChartProps) {

  const config = configuration[metric]

  const chartData = results.map(result => ({
    algorithm: result.algorithm,
    name: labels[result.algorithm],
    value: config.getValue(result),
    color: colors[result.algorithm],
  }))

  const minimum = Math.min(
    0,
    ...chartData.map(item => item.value)
  )

  const maximum = Math.max(
    0,
    ...chartData.map(item => item.value)
  )

  return (
    <section className="min-w-0 rounded-2xl border
                        border-slate-800 bg-[#111a29] p-6">

      <div className="mb-6">
        <h3 className="font-semibold text-white">
          {config.title}
        </h3>

        <p className="mt-2 text-xs text-slate-400">
          {config.description}
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-80 items-center
                        justify-center text-sm text-slate-500">
          No hay resultados disponibles.
        </div>
      ) : (
        <div className="h-[320px] w-full min-w-0">

          <ResponsiveContainer width="100%" height="100%">

            <BarChart
              data={chartData}
              layout="vertical"
              margin={{
                top: 10,
                right: 20,
                left: 0,
                bottom: 10,
              }}
              barCategoryGap="30%"
            >

              <CartesianGrid
                stroke="#253247"
                strokeDasharray="4 4"
                horizontal={false}
              />

              <XAxis
                type="number"
                domain={[
                  minimum < 0 ? minimum * 1.15 : 0,
                  maximum > 0 ? maximum * 1.15 : 1,
                ]}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                tickFormatter={value =>
                  `${Number(value).toFixed(1)}`
                }
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                type="category"
                dataKey="name"
                width={90}
                tick={{ fill: '#cbd5e1', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                cursor={{ fill: '#ffffff08' }}
                contentStyle={{
                  background: '#0d1421',
                  border: '1px solid #334155',
                  borderRadius: '12px',
                  color: '#e2e8f0',
                }}
                labelStyle={{
                  color: '#cbd5e1',
                  marginBottom: 6,
                }}
                formatter={value => [
                  `${Number(value).toFixed(2)} ${config.unit}`,
                  config.title,
                ]}
              />

              <ReferenceLine
                x={0}
                stroke="#475569"
              />

              <Bar
                dataKey="value"
                radius={4}
                maxBarSize={32}
                animationDuration={700}
              >
                {chartData.map(item => (
                  <Cell
                    key={item.algorithm}
                    fill={item.color}
                  />
                ))}
              </Bar>

            </BarChart>

          </ResponsiveContainer>

        </div>
      )}

      <div className="mt-3 flex justify-end">
        <span className="text-xs text-slate-500">
          Unidad: {config.unit}
        </span>
      </div>

    </section>
  )
}
