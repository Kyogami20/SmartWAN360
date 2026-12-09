
import {
  Network,
  LayoutDashboard,
  FlaskConical,
  BarChart3,
  History,
  Server,
} from 'lucide-react'

export type Page =
  | 'dashboard'
  | 'topology'
  | 'experiments'
  | 'analytics'
  | 'history'

interface SidebarProps {
  activePage: Page
  onNavigate: (page: Page) => void
  labOnline: boolean
}

const navigation = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'topology',
    label: 'Topología',
    icon: Network,
  },
  {
    id: 'experiments',
    label: 'Experimentos',
    icon: FlaskConical,
  },
  {
    id: 'analytics',
    label: 'Analíticas',
    icon: BarChart3,
  },
  {
    id: 'history',
    label: 'Historial',
    icon: History,
  },
] as const

export default function Sidebar({
  activePage,
  onNavigate,
  labOnline,
}: SidebarProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20
                      flex w-16 flex-col border-r
                      border-slate-800 bg-[#0d1421]
                      lg:w-64">

      <div className="flex h-24 items-center
                      justify-center gap-3 lg:justify-start
                      lg:px-6">

        <div className="rounded-xl bg-blue-600 p-2.5">
          <Network size={25} className="text-white" />
        </div>

        <div className="hidden lg:block">
          <h1 className="text-lg font-bold text-white">
            SmartWAN 360
          </h1>
          <p className="text-[10px] tracking-widest
                        text-slate-500">
            OPTIMIZATION PLATFORM
          </p>
        </div>
      </div>

      <div className="flex-1 px-2 lg:px-4">

        <p className="mb-4 hidden px-3 text-[10px]
                      font-semibold tracking-widest
                      text-slate-500 lg:block">
          WORKSPACE
        </p>

        <nav className="space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon
            const active = activePage === item.id

            return (
              <button
                key={item.id}
                title={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={`flex w-full items-center
                  justify-center gap-3 rounded-lg
                  px-3 py-3 text-sm transition-colors
                  lg:justify-start
                  ${active
                    ? 'bg-blue-500/10 text-blue-400'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
              >
                <Icon size={19} />

                <span className="hidden lg:inline">
                  {item.label}
                </span>
              </button>
            )
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800
                      p-3 lg:p-5">

        <div className="flex items-center
                        justify-center gap-3
                        lg:justify-start">

          <Server
            size={20}
            className={labOnline
              ? 'text-emerald-400'
              : 'text-slate-500'}
          />

          <div className="hidden lg:block">
            <p className="text-xs font-medium text-slate-200">
              Laboratorio Mininet
            </p>

            <p className={`mt-1 text-xs ${labOnline
              ? 'text-emerald-400'
              : 'text-slate-500'}`}>
              {labOnline ? 'Operativo' : 'Sin confirmar'}
            </p>
          </div>

        </div>

        <p className="mt-5 hidden text-[10px]
                      text-slate-600 lg:block">
          SmartWAN 360 · v1.0.0
        </p>
      </div>

    </aside>
  )
}
