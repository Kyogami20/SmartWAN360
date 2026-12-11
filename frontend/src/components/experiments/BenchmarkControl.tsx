
import {
  FlaskConical,
  FileJson,
  FileText,
  FileLock,
  ShieldCheck,
  Play,
  LoaderCircle,
  Activity,
  Clock,
} from 'lucide-react'

import type { TrafficFile } from '../../types/smartwan'

interface BenchmarkControlProps {
  filename: TrafficFile
  disabled: boolean
  running: boolean
  onSelect: (filename: TrafficFile) => void
  onRun: () => void
}

const profiles = [
  {
    id: 'enterprise.json',
    name: 'Enterprise JSON',
    size: '3.41 MB',
    description:
      'Registros empresariales sintéticos con estructuras repetidas.',
    icon: FileJson,
  },
  {
    id: 'reporte.txt',
    name: 'Reporte de texto',
    size: '2.52 MB',
    description:
      'Archivo de texto repetitivo de alta compresibilidad.',
    icon: FileText,
  },
  {
    id: 'aleatorio.bin',
    name: 'Datos incompresibles',
    size: '2.00 MB',
    description:
      'Bytes aleatorios: simula tráfico cifrado o ya comprimido.',
    icon: FileLock,
  },
] as const

export default function BenchmarkControl({
  filename,
  disabled,
  running,
  onSelect,
  onRun,
}: BenchmarkControlProps) {

  return (
    <section className="rounded-2xl border
                        border-slate-800
                        bg-[#111a29] p-6">

      <div className="mb-6 flex items-center gap-3">

        <FlaskConical
          size={22}
          className="text-blue-400"
        />

        <div>

          <h3 className="font-semibold text-white">
            Benchmark de rendimiento
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Evaluación experimental de los seis modos.
          </p>

        </div>

      </div>

      <p className="mb-3 text-xs font-semibold
                    tracking-wider text-slate-500">

        PERFIL DE TRÁFICO

      </p>

      <div className="space-y-3">

        {profiles.map(profile => {
          const Icon = profile.icon
          const selected = filename === profile.id

          return (
            <button
              key={profile.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onSelect(profile.id)}
              className={`flex w-full items-start
                          gap-3 rounded-xl border p-4
                          text-left transition-colors
                          disabled:opacity-60
                ${selected
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-800 bg-[#0d1421] hover:border-slate-600'
                }`}
            >

              <div className="rounded-lg
                              bg-slate-800 p-3">

                <Icon
                  size={21}
                  className="text-blue-400"
                />

              </div>

              <div className="min-w-0 flex-1">

                <p className="text-sm font-medium
                              text-slate-200">

                  {profile.name}

                </p>

                <p className="mt-1 break-all font-mono
                              text-xs text-blue-400">

                  {profile.id}

                </p>

                <p className="mt-2 text-xs
                              leading-relaxed
                              text-slate-500">

                  {profile.description}

                </p>

                <p className="mt-2 text-xs text-slate-300">
                  {profile.size}
                </p>

              </div>

              <div className={`mt-1 flex h-4 w-4
                               shrink-0 items-center
                               justify-center rounded-full border
                ${selected
                  ? 'border-blue-400'
                  : 'border-slate-600'
                }`}>

                {selected && (
                  <span className="h-2 w-2
                                   rounded-full
                                   bg-blue-400" />
                )}

              </div>

            </button>
          )
        })}

      </div>

      <div className="mt-6 space-y-4 rounded-xl
                      border border-slate-800
                      bg-[#0d1421] p-4">

        <ConfigRow
          icon={<Activity size={17} />}
          label="Modos evaluados"
          value="6"
        />

        <ConfigRow
          icon={<ShieldCheck size={17} />}
          label="Validación"
          value="SHA-256"
        />

        <ConfigRow
          icon={<Activity size={17} />}
          label="Captura WAN"
          value="PCAP"
        />

        <ConfigRow
          icon={<Clock size={17} />}
          label="Ejecución"
          value="Secuencial"
        />

      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={onRun}
        className="mt-6 flex w-full items-center
                   justify-center gap-2 rounded-lg
                   bg-blue-600 px-4 py-3
                   text-sm font-medium text-white
                   transition-colors hover:bg-blue-500
                   disabled:opacity-50"
      >

        {running ? (
          <LoaderCircle
            size={18}
            className="animate-spin"
          />
        ) : (
          <Play size={18} />
        )}

        {running
          ? 'Benchmark en ejecución...'
          : 'Ejecutar benchmark'}

      </button>

      {running && (
        <div
          role="status"
          className="mt-5 rounded-lg border
                     border-blue-500/20
                     bg-blue-500/5 p-4"
        >

          <div className="flex items-center gap-3">

            <LoaderCircle
              size={20}
              className="animate-spin text-blue-400"
            />

            <p className="text-xs font-medium
                          text-blue-400">
              Mininet está ejecutando las pruebas.
            </p>

          </div>

          <p className="mt-3 text-xs leading-relaxed
                        text-slate-400">

            Se están evaluando los algoritmos,
            capturando tráfico WAN y comprobando
            la integridad de los archivos.
            No cierres la aplicación durante la prueba.

          </p>

        </div>
      )}

      <p className="mt-4 text-xs leading-relaxed
                    text-slate-500">

        El benchmark evalúa todos los modos,
        independientemente del modo seleccionado.
        Al finalizar correctamente, el laboratorio
        vuelve a Adaptive.

      </p>

    </section>
  )
}

function ConfigRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-center
                    justify-between gap-3">

      <div className="flex items-center
                      gap-2 text-slate-400">

        <span className="text-blue-400">
          {icon}
        </span>

        <span className="text-xs">
          {label}
        </span>

      </div>

      <span className="text-xs font-medium
                       text-slate-200">

        {value}

      </span>

    </div>
  )
}
