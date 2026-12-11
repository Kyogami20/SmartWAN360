
import {
  CheckCircle2,
  XCircle,
  Table2,
} from 'lucide-react'

import type {
  ExperimentResult,
} from '../../types/smartwan'

import {
  algorithmNames,
  formatBytes,
  formatDuration,
  formatMbps,
  formatPercent,
} from '../../utils/format'

interface ResultsTableProps {
  results: ExperimentResult[]
}

export default function ResultsTable({
  results,
}: ResultsTableProps) {

  return (
    <section className="min-w-0 overflow-hidden
                        rounded-2xl border border-slate-800
                        bg-[#111a29]">

      <div className="flex items-center gap-3 p-6">

        <Table2 size={20} className="text-blue-400" />

        <div>
          <h3 className="font-semibold text-white">
            Resultados detallados
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Métricas registradas durante el benchmark.
          </p>
        </div>

      </div>

      <div className="overflow-x-auto">

        <table className="w-full min-w-[920px]
                          border-collapse text-left text-sm">

          <thead className="border-y border-slate-800
                            bg-[#0d1421]">

            <tr className="text-xs text-slate-400">

              {[
                'Algoritmo',
                'Tráfico WAN',
                'Paquetes',
                'Tiempo',
                'Ahorro WAN',
                'Goodput',
                'T. compresión',
                'Aceleración',
                'Integridad',
              ].map(header => (
                <th
                  key={header}
                  scope="col"
                  className="whitespace-nowrap
                             px-4 py-4 font-medium"
                >
                  {header}
                </th>
              ))}

            </tr>

          </thead>

          <tbody>

            {results.map(result => (
              <tr
                key={result.algorithm}
                className={`border-b border-slate-800/70
                            transition-colors
                  ${result.algorithm === 'adaptive'
                    ? 'bg-emerald-500/5'
                    : 'hover:bg-slate-800/30'
                  }`}
              >

                <td className="whitespace-nowrap px-4 py-4">

                  <span className={
                    result.algorithm === 'adaptive'
                      ? 'font-medium text-emerald-400'
                      : 'font-medium text-slate-200'
                  }>
                    {algorithmNames[result.algorithm]}
                  </span>

                </td>

                <td className="whitespace-nowrap
                               px-4 py-4 text-slate-300">
                  {formatBytes(result.wan_bytes)}
                </td>

                <td className="px-4 py-4 text-slate-300">
                  {result.wan_packets.toLocaleString('en-US')}
                </td>

                <td className="whitespace-nowrap
                               px-4 py-4 text-slate-300">
                  {formatDuration(result.duration_seconds)}
                </td>

                <td className={`whitespace-nowrap px-4 py-4
                  ${result.wan_saving_percent < 0
                    ? 'text-red-400'
                    : result.wan_saving_percent > 0
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                  }`}>
                  {formatPercent(result.wan_saving_percent)}
                </td>

                <td className="whitespace-nowrap
                               px-4 py-4 text-slate-300">
                  {formatMbps(result.effective_mbps)}
                </td>

                <td className="whitespace-nowrap
                               px-4 py-4 text-slate-300">
                  {result.compress_ms === undefined
                    ? '—'
                    : `${result.compress_ms.toFixed(1)} ms`}
                </td>

                <td className="whitespace-nowrap
                               px-4 py-4 text-slate-300">
                  {result.speedup.toFixed(2)}×
                </td>

                <td className="px-4 py-4">

                  <div className={`flex items-center gap-2
                    ${result.integrity
                      ? 'text-emerald-400'
                      : 'text-red-400'
                    }`}>

                    {result.integrity ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <XCircle size={16} />
                    )}

                    <span className="text-xs">
                      {result.integrity
                        ? 'Verificada'
                        : 'Error'}
                    </span>

                  </div>

                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      <div className="p-4 text-xs leading-relaxed
                      text-slate-500">
        La integridad se verifica mediante SHA-256.
        Goodput = datos útiles entregados por segundo; puede
        superar los Mbps del enlace porque por la WAN viajan
        menos bytes, pero no aumenta su capacidad física.
        T. compresión = tiempo total del motor en gA y gB
        (— en experimentos anteriores a esta métrica).
      </div>

    </section>
  )
}
