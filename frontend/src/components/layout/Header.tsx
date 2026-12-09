
import { RefreshCw, Circle } from 'lucide-react'

interface HeaderProps {
  title: string
  labOnline: boolean
  refreshing: boolean
  onRefresh: () => void
}

export default function Header({
  title,
  labOnline,
  refreshing,
  onRefresh,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 flex
                       h-20 items-center justify-between
                       border-b border-slate-800
                       bg-[#090e19]/95 px-4
                       backdrop-blur-md lg:px-8">

      <div className="flex items-center gap-2 text-sm">
        <span className="hidden text-slate-500 sm:inline">
          Workspace /
        </span>

        <span className="font-medium text-slate-200">
          {title}
        </span>
      </div>

      <div className="flex items-center gap-3">

        <div className="flex items-center gap-2
                        rounded-lg border border-slate-800
                        px-3 py-2">

          <Circle
            size={8}
            fill="currentColor"
            className={labOnline
              ? 'text-emerald-400'
              : 'text-slate-500'}
          />

          <span className="hidden text-xs
                           text-slate-300 sm:inline">
            {labOnline
              ? 'Laboratorio activo'
              : 'Estado sin confirmar'}
          </span>

        </div>

        <button
          onClick={onRefresh}
          disabled={refreshing}
          title="Actualizar información"
          aria-label="Actualizar información"
          className="rounded-lg border border-slate-800
                     p-2.5 text-slate-400
                     transition-colors hover:bg-slate-800
                     hover:text-white
                     disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={refreshing ? 'animate-spin' : ''}
          />
        </button>

      </div>

    </header>
  )
}
