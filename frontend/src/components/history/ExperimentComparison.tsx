
import {
  ArrowLeftRight,
  Info,
} from 'lucide-react'

import type {
  ExperimentSummary,
} from '../../types/smartwan'

import {
  formatBytes,
  formatDuration,
  formatMbps,
  formatPercent,
} from '../../utils/format'

interface ExperimentComparisonProps {
  firstId: string
  secondId: string
  first: ExperimentSummary
  second: ExperimentSummary
}

export default function ExperimentComparison({
  firstId,
  secondId,
  first,
  second,
}: ExperimentComparisonProps) {

  if (first.filename !== second.filename) {
    return (
      <div className="rounded-xl border
                      border-amber-500/20
                      bg-amber-500/5 p-5
                      text-sm text-amber-400">

        Selecciona dos experimentos del mismo
        perfil de tráfico para compararlos.

      </div>
    )
  }

  const a = first.results.find(
    result => result.algorithm === 'adaptive'
  )

  const b = second.results.find(
    result => result.algorithm === 'adaptive'
  )

  if (!a || !b) {
    return (
      <div className="rounded-xl border
                      border-slate-800
                      bg-[#111a29] p-5
                      text-sm text-slate-400">

        No hay suficientes resultados Adaptive
        para realizar la comparación.

      </div>
    )
  }

  const rows = [
    {
      label: 'Tráfico WAN',
      first: formatBytes(a.wan_bytes),
      second: formatBytes(b.wan_bytes),
    },
    {
      label: 'Tiempo de transferencia',
      first: formatDuration(a.duration_seconds),
      second: formatDuration(b.duration_seconds),
    },
    {
      label: 'Ahorro WAN',
      first: formatPercent(a.wan_saving_percent),
      second: formatPercent(b.wan_saving_percent),
    },
    {
      label: 'Rendimiento efectivo',
      first: formatMbps(a.effective_mbps),
      second: formatMbps(b.effective_mbps),
    },
    {
      label: 'Aceleración',
      first: `${a.speedup.toFixed(2)}×`,
      second: `${b.speedup.toFixed(2)}×`,
    },
    {
      label: 'Integridad',
      first: a.integrity ? 'Verificada' : 'Error',
      second: b.integrity ? 'Verificada' : 'Error',
    },
  ]

  const comparable =
    a.integrity &&
    b.integrity &&
    a.sha256 === b.sha256 &&
    a.original_bytes === b.original_bytes

  const difference =
    Math.abs(
      a.wan_saving_percent - b.wan_saving_percent
    )

  return (
    <section className="rounded-2xl border
                        border-slate-800
                        bg-[#111a29] p-6">

      <div className="mb-6 flex items-center gap-3">

        <ArrowLeftRight
          size={22}
          className="text-blue-400"
        />

        <div>
          <h3 className="font-semibold text-white">
            Comparación de experimentos
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Resultados Adaptive · {first.filename}
          </p>
        </div>

      </div>

      <div className="overflow-x-auto">

        <table className="w-full min-w-[620px]
                          text-left text-sm">

          <thead>

            <tr className="border-b border-slate-800
                           text-xs text-slate-400">

              <th className="p-3">Métrica</th>

              <th className="p-3">
                Experimento A

                <p className="mt-2 font-mono
                              text-[10px] text-blue-400">
                  {firstId}
                </p>
              </th>

              <th className="p-3">
                Experimento B

                <p className="mt-2 font-mono
                              text-[10px] text-violet-400">
                  {secondId}
                </p>
              </th>

            </tr>

          </thead>

          <tbody>

            {rows.map(row => (
              <tr
                key={row.label}
                className="border-b border-slate-800/70"
              >

                <td className="p-3 text-slate-400">
                  {row.label}
                </td>

                <td className="p-3 text-slate-200">
                  {row.first}
                </td>

                <td className="p-3 text-slate-200">
                  {row.second}
                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      {comparable ? (

        <div className="mt-6 rounded-xl border
                        border-blue-500/20
                        bg-blue-500/5 p-4">

          <p className="text-xs text-slate-400">
            Diferencia absoluta de ahorro WAN
          </p>

          <p className="mt-2 text-2xl font-semibold
                        text-blue-400">

            {difference.toFixed(3)} pp

          </p>

          <p className="mt-2 text-xs
                        leading-relaxed text-slate-500">

            Diferencia expresada en puntos porcentuales.
            Ambos experimentos tienen el mismo
            contenido original e integridad verificada.

          </p>

        </div>

      ) : (

        <div className="mt-6 rounded-xl border
                        border-amber-500/20
                        bg-amber-500/5 p-4
                        text-xs text-amber-400">

          No se pudo confirmar que ambos resultados
          correspondan al mismo contenido íntegro.
          Interpreta la comparación con precaución.

        </div>

      )}

      <div className="mt-5 flex items-start
                      gap-2 text-xs text-slate-500">

        <Info size={16} className="shrink-0" />

        <p>
          Dos ejecuciones permiten observar variaciones,
          pero no son suficientes para demostrar
          significancia estadística ni estabilidad
          general del algoritmo.
        </p>

      </div>

    </section>
  )
}
