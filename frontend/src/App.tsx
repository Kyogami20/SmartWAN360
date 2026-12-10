
import { useCallback, useEffect, useState } from 'react'
import Analytics from './pages/Analytics'
import Topology from './pages/Topology'

import {
  FlaskConical,
  History,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react'

import Sidebar from './components/layout/Sidebar'
import type { Page } from './components/layout/Sidebar'

import Header from './components/layout/Header'
import Dashboard from './pages/Dashboard'

import { smartwanApi } from './services/api'

import type {
  DashboardData,
  LabStatus,
} from './types/smartwan'

const pageNames: Record<Page, string> = {
  dashboard: 'Dashboard',
  topology: 'Topología',
  experiments: 'Experimentos',
  analytics: 'Analíticas',
  history: 'Historial',
}

const pendingPages = {
  experiments: {
    icon: FlaskConical,
    description: 'Control de algoritmos y ejecución de benchmarks.',
  },
  history: {
    icon: History,
    description: 'Consulta de experimentos y resultados anteriores.',
  },
}

function App() {
  const [page, setPage] = useState<Page>('dashboard')

  const [data, setData] =
    useState<DashboardData | null>(null)

  const [lab, setLab] =
    useState<LabStatus | null>(null)

  const [loading, setLoading] = useState(true)

  const [dashboardError, setDashboardError] = useState('')
  const [labError, setLabError] = useState('')
  
  const loadData = useCallback(async () => {
    try {
      const [dashboardResult, labResult] =
        await Promise.allSettled([
          smartwanApi.getDashboard(),
          smartwanApi.getLabStatus(),
        ])

      if (dashboardResult.status === 'fulfilled') {
        setData(dashboardResult.value)
        setDashboardError('')
      } else {
        setDashboardError(
          dashboardResult.reason instanceof Error
            ? dashboardResult.reason.message
            : 'No se pudieron recuperar los resultados.'
        )
      }

      if (labResult.status === 'fulfilled') {
        setLab(labResult.value)
        setLabError('')
      } else {
        setLab(null)
        setLabError(
          labResult.reason instanceof Error
            ? labResult.reason.message
            : 'No se pudo consultar el laboratorio.'
        )
      }

    } finally {
      setLoading(false)
    }
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setDashboardError('')
    setLabError('')

    await loadData()
  }, [loadData])

  useEffect(() => {
    void loadData()
  }, [loadData])


  const labOnline = lab?.status === 'running'

  return (
    <div className="min-h-screen bg-[#090e19]">

      <Sidebar
        activePage={page}
        onNavigate={setPage}
        labOnline={labOnline}
      />

      <div className="ml-16 lg:ml-64">

        <Header
          title={pageNames[page]}
          labOnline={labOnline}
          refreshing={loading}
          onRefresh={refresh}
        />

        <main className="mx-auto max-w-[1600px]
                         p-4 sm:p-6 lg:p-8">

          {dashboardError && (
            <div className="mb-5 flex items-start gap-3
                            rounded-xl border border-red-500/20
                            bg-red-500/10 p-4
                            text-sm text-red-400">

              <AlertCircle size={18} />

              <span>
                Resultados: {dashboardError}
                {data && ' Se muestran los últimos datos recuperados.'}
              </span>
            </div>
          )}

          {labError && (
            <div className="mb-5 flex items-start gap-3
                            rounded-xl border border-amber-500/20
                            bg-amber-500/10 p-4
                            text-sm text-amber-400">

              <AlertCircle size={18} />

              <span>
                Estado del laboratorio: {labError}
              </span>
            </div>
          )}

          {page === 'dashboard' && (
            <>
              {loading && !data && (
                <div className="flex min-h-64 items-center
                                justify-center gap-3
                                text-slate-400">

                  <LoaderCircle
                    size={22}
                    className="animate-spin text-blue-400"
                  />

                  Recuperando resultados...
                </div>
              )}

              {data && (
                <Dashboard
                  data={data}
                  lab={lab}
                />
              )}

              {!loading && !data && !dashboardError && (
                <p className="text-slate-400">
                  No hay experimentos disponibles.
                </p>
              )}
            </>
          )}

          
          {page === 'analytics' && (
            <>
              {data ? (
                <Analytics data={data} />
              ) : (
                <div className="rounded-2xl border
                                border-slate-800 bg-[#111a29]
                                p-8 text-sm text-slate-400">

                  {loading
                    ? 'Recuperando resultados experimentales...'
                    : 'No hay resultados disponibles para analizar.'}

                </div>
              )}
            </>
          )}

          {page === 'topology' && (
            <Topology lab={lab} />
          )}

          {page !== 'dashboard' &&
          page !== 'analytics' &&
          page !== 'topology' && (
            <PendingPage page={page} />
          )}

        </main>

      </div>

    </div>
  )
}

function PendingPage({
  page,
}: {
  page: Exclude<Page, 'dashboard' | 'analytics' | 'topology'>
}) {
  const configuration = pendingPages[page]
  const Icon = configuration.icon

  return (
    <section className="flex min-h-[65vh] flex-col
                        items-center justify-center
                        rounded-2xl border border-slate-800
                        bg-[#111a29] p-8 text-center">

      <div className="mb-6 rounded-2xl
                      bg-blue-500/10 p-5">

        <Icon size={38} className="text-blue-400" />

      </div>

      <h2 className="text-2xl font-semibold text-white">
        {pageNames[page]}
      </h2>

      <p className="mt-3 max-w-md text-sm text-slate-400">
        {configuration.description}
      </p>

      <span className="mt-5 rounded-full
                       border border-blue-500/20
                       bg-blue-500/10 px-4 py-1.5
                       text-xs text-blue-400">
        Módulo en desarrollo
      </span>

    </section>
  )
}

export default App
