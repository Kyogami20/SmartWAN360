
import {
  Terminal,
  Trash2,
  LoaderCircle,
} from 'lucide-react'

import type {
  LogEntry,
} from '../../hooks/useLabOperations'

interface OperationLogProps {
  logs: LogEntry[]
  busy: boolean
  onClear: () => void
}

const styles = {
  info: {
    label: 'INFO',
    color: 'text-blue-400',
  },
  success: {
    label: 'OK',
    color: 'text-emerald-400',
  },
  error: {
    label: 'ERROR',
    color: 'text-red-400',
  },
}

export default function OperationLog({
  logs,
  busy,
  onClear,
}: OperationLogProps) {

  return (
    <section className="overflow-hidden rounded-2xl
                        border border-slate-800
                        bg-[#111a29]">

      <header className="flex items-center
                         justify-between gap-3 p-5">

        <div className="flex items-center gap-3">

          <Terminal
            size={20}
            className="text-blue-400"
          />

          <div>

            <h3 className="font-semibold text-white">
              Registro de operaciones
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Actividad registrada por la interfaz.
            </p>

          </div>

        </div>

        <button
          type="button"
          disabled={busy || logs.length === 0}
          onClick={onClear}
          title="Limpiar registro"
          aria-label="Limpiar registro"
          className="rounded-lg border
                     border-slate-700 p-2
                     text-slate-400 hover:bg-slate-800
                     disabled:opacity-40"
        >

          <Trash2 size={16} />

        </button>

      </header>

      <div className="min-h-48 max-h-80
                      overflow-y-auto border-t
                      border-slate-800 bg-[#090e19]
                      p-5 font-mono text-xs">

        {logs.length === 0 && (
          <p className="text-slate-500">
            Esperando una operación...
          </p>
        )}

        <div
          role="log"
          aria-live="polite"
          className="space-y-3"
        >

          {logs.map(entry => (
            <div
              key={entry.id}
              className="flex flex-wrap items-start gap-2"
            >

              <span className="text-slate-600">
                [{entry.timestamp}]
              </span>

              <span className={styles[entry.level].color}>

                [{styles[entry.level].label}]

              </span>

              <span className="min-w-0 flex-1
                               break-words
                               text-slate-300">

                {entry.message}

              </span>

            </div>
          ))}

          {busy && (
            <div className="flex items-center
                            gap-2 text-blue-400">

              <LoaderCircle
                size={14}
                className="animate-spin"
              />

              Esperando respuesta del laboratorio...

            </div>
          )}

        </div>

      </div>

      <footer className="flex items-center
                         justify-between border-t
                         border-slate-800 p-4
                         text-xs text-slate-500">

        <span>
          {logs.length} eventos registrados
        </span>

        <span className={busy
          ? 'text-blue-400'
          : 'text-slate-500'}>

          {busy ? 'Procesando' : 'En espera'}

        </span>

      </footer>

    </section>
  )
}
