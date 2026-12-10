
import {
  Network,
  Package,
  Zap,
  Archive,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Settings2,
  LoaderCircle,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'
import type { Algorithm } from '../../types/smartwan'
import { algorithmNames } from '../../utils/format'

interface AlgorithmOption {
  id: Algorithm
  name: string
  category: string
  description: string
  icon: LucideIcon
}

const algorithms: AlgorithmOption[] = [
  {
    id: 'baseline',
    name: 'Baseline',
    category: 'Referencia',
    description:
      'Enrutamiento IP convencional sin túnel ni compresión.',
    icon: Network,
  },
  {
    id: 'raw',
    name: 'RAW',
    category: 'Encapsulación',
    description:
      'Transporte mediante el túnel SmartWAN sin compresión.',
    icon: Package,
  },
  {
    id: 'lz4',
    name: 'LZ4',
    category: 'Velocidad',
    description:
      'Compresión rápida orientada a reducir el procesamiento.',
    icon: Zap,
  },
  {
    id: 'zstd',
    name: 'Zstandard',
    category: 'Compresión',
    description:
      'Compresión de propósito general con buen equilibrio de rendimiento.',
    icon: Archive,
  },
  {
    id: 'zstd_dict',
    name: 'ZSTD + Dictionary',
    category: 'Especializado',
    description:
      'Compresión mediante un diccionario entrenado para el perfil de datos.',
    icon: BookOpen,
  },
  {
    id: 'adaptive',
    name: 'Adaptive',
    category: 'SmartWAN',
    description:
      'Selección dinámica del método de compresión según el tráfico.',
    icon: BrainCircuit,
  },
]

interface AlgorithmSelectorProps {
  selected: Algorithm
  active: Algorithm | 'unknown' | null
  disabled: boolean
  applying: boolean
  onSelect: (algorithm: Algorithm) => void
  onApply: () => void
}

export default function AlgorithmSelector({
  selected,
  active,
  disabled,
  applying,
  onSelect,
  onApply,
}: AlgorithmSelectorProps) {

  return (
    <section className="rounded-2xl border
                        border-slate-800
                        bg-[#111a29] p-6">

      <div className="mb-6 flex items-center gap-3">

        <Settings2
          size={22}
          className="text-blue-400"
        />

        <div>
          <h3 className="font-semibold text-white">
            Configuración del motor
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Selecciona el modo de operación del laboratorio.
          </p>
        </div>

      </div>

      <div className="grid gap-3 sm:grid-cols-2">

        {algorithms.map(algorithm => {
          const Icon = algorithm.icon
          const isSelected = selected === algorithm.id
          const isActive = active === algorithm.id

          return (
            <button
              key={algorithm.id}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelect(algorithm.id)}
              className={`relative flex min-h-40
                flex-col rounded-xl border p-4
                text-left transition-colors
                disabled:opacity-60
                ${isSelected
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-800 bg-[#0d1421] hover:border-slate-600'
                }`}
            >

              <div className="mb-3 flex w-full
                              items-center justify-between">

                <div className="rounded-lg
                                bg-blue-500/10 p-2">

                  <Icon
                    size={21}
                    className="text-blue-400"
                  />

                </div>

                {isSelected && (
                  <CheckCircle2
                    size={19}
                    className="text-blue-400"
                  />
                )}

              </div>

              <p className="text-sm font-semibold
                            text-slate-200">
                {algorithm.name}
              </p>

              <p className="mt-1 text-[10px]
                            font-medium uppercase
                            tracking-wider text-blue-400">
                {algorithm.category}
              </p>

              <p className="mt-3 flex-1 text-xs
                            leading-relaxed text-slate-400">
                {algorithm.description}
              </p>

              {isActive && (
                <span className="mt-3 flex items-center
                                 gap-2 text-xs
                                 text-emerald-400">

                  <span className="h-1.5 w-1.5
                                   rounded-full
                                   bg-emerald-400" />

                  Modo configurado

                </span>
              )}

            </button>
          )
        })}

      </div>

      <div className="mt-6 flex flex-wrap items-center
                      justify-between gap-4
                      border-t border-slate-800 pt-5">

        <div>

          <p className="text-xs text-slate-500">
            Modo seleccionado
          </p>

          <p className="mt-1 text-sm font-medium
                        text-slate-200">
            {algorithmNames[selected]}
          </p>

        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onApply}
          className="flex items-center justify-center
                     gap-2 rounded-lg bg-blue-600
                     px-5 py-3 text-sm font-medium
                     text-white transition-colors
                     hover:bg-blue-500
                     disabled:opacity-50"
        >

          {applying ? (
            <LoaderCircle
              size={17}
              className="animate-spin"
            />
          ) : (
            <Settings2 size={17} />
          )}

          {applying
            ? 'Configurando...'
            : 'Aplicar configuración'}

        </button>

      </div>

      <p className="mt-4 text-xs leading-relaxed
                    text-slate-500">

        Aplicar un modo reinicia los motores necesarios
        y configura las rutas de los gateways.
        Puedes volver a aplicar el mismo modo para
        recuperar los túneles.

      </p>

    </section>
  )
}
