
import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  Database,
  Files,
  Layers,
  Search,
  RefreshCw,
  FileJson,
  Download,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
  Activity,
  Gauge,
  Zap,
  ShieldCheck,
  ArrowLeftRight,
} from 'lucide-react'

import { motion } from 'motion/react'

import { smartwanApi } from '../services/api'

import MetricCard from
  '../components/dashboard/MetricCard'

import AlgorithmChart from
  '../components/charts/AlgorithmChart'

import ResultsTable from
  '../components/charts/ResultsTable'

import ExperimentComparison from
  '../components/history/ExperimentComparison'

import {
  exportExperimentCSV,
  exportExperimentJSON,
} from '../utils/export'

import {
  formatPercent,
  formatMbps,
  formatBytes,
} from '../utils/format'

import type {
  ExperimentItem,
  ExperimentSummary,
} from '../types/smartwan'

type Filter =
  | 'all'
  | 'enterprise.json'
  | 'reporte.txt'
  | 'aleatorio.bin'

interface LoadedExperiment {
  id: string
  summary: ExperimentSummary
}

interface DetailError {
  id: string
  message: string
}

export default function History() {

  const [experiments, setExperiments] =
    useState<ExperimentItem[]>([])

  const [search, setSearch] = useState('')

  const [filter, setFilter] =
    useState<Filter>('all')

  const [selectedId, setSelectedId] =
    useState('')

  const [comparisonId, setComparisonId] =
    useState('')

  const [detail, setDetail] =
    useState<LoadedExperiment | null>(null)

  const [comparison, setComparison] =
    useState<LoadedExperiment | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] = useState('')

  const [detailError, setDetailError] =
    useState<DetailError | null>(null)

  const [comparisonError, setComparisonError] =
    useState<DetailError | null>(null)

  const [revision, setRevision] = useState(0)


const loadExperiments = useCallback(() => {

  return smartwanApi.getExperiments()
    .then(items => {

      setExperiments(items)
      setError('')

      setSelectedId(previous =>
        items.some(item => item.id === previous)
          ? previous
          : items[0]?.id ?? ''
      )

    })
    .catch(err => {

      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo recuperar el historial.'
      )

    })
    .finally(() => {

      setLoading(false)

    })

}, [])

useEffect(() => {
  void loadExperiments()
}, [loadExperiments])

  
  useEffect(() => {

    if (!selectedId) return

    let cancelled = false

    smartwanApi.getExperiment(selectedId)
      .then(summary => {

        if (!cancelled) {

          setDetail({
            id: selectedId,
            summary,
          })

          setDetailError(null)

        }

      })
      .catch(err => {

        if (!cancelled) {

          setDetail(null)

          setDetailError({
            id: selectedId,
            message: err instanceof Error
              ? err.message
              : 'No se pudo cargar el experimento.',
          })

        }

      })

    return () => {
      cancelled = true
    }

  }, [selectedId, revision])

  useEffect(() => {

    if (!comparisonId) return

    let cancelled = false

    smartwanApi.getExperiment(comparisonId)
      .then(summary => {

        if (!cancelled) {

          setComparison({
            id: comparisonId,
            summary,
          })

          setComparisonError(null)

        }

      })
      .catch(err => {

        if (!cancelled) {

          setComparison(null)

          setComparisonError({
            id: comparisonId,
            message: err instanceof Error
              ? err.message
              : 'No se pudo cargar la comparación.',
          })

        }

      })

    return () => {
      cancelled = true
    }

  }, [comparisonId, revision])

  function refreshHistory() {

    setLoading(true)
    setError('')

    setDetail(null)
    setDetailError(null)

    setComparison(null)
    setComparisonError(null)

    setRevision(previous => previous + 1)

    void loadExperiments()

  }

  function selectExperiment(id: string) {

    setSelectedId(id)
    setComparisonId('')

  }

  const filtered = experiments.filter(item => {

    const query = search.trim().toLowerCase()

    const matchesSearch =
      item.id.toLowerCase().includes(query) ||
      item.filename.toLowerCase().includes(query) ||
      item.timestamp.toLowerCase().includes(query)

    const matchesFilter =
      filter === 'all' ||
      item.filename === filter

    return matchesSearch && matchesFilter

  })

  const selectedItem = experiments.find(
    item => item.id === selectedId
  )

  const summary =
    selectedId && detail?.id === selectedId
      ? detail.summary
      : null

  const comparisonSummary =
    comparisonId &&
    comparison?.id === comparisonId
      ? comparison.summary
      : null

  const adaptive = summary?.results.find(
    result => result.algorithm === 'adaptive'
  )

  const verified = summary?.results.filter(
    result => result.integrity
  ).length ?? 0

  const comparisonOptions = experiments.filter(
    item =>
      item.id !== selectedId &&
      item.filename === selectedItem?.filename
  )

  const profiles = new Set(
    experiments.map(item => item.filename)
  ).size

  const selectedError =
    detailError?.id === selectedId
      ? detailError.message
      : ''

  const currentComparisonError =
    comparisonError?.id === comparisonId
      ? comparisonError.message
      : ''

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-7"
    >

      <div className="flex flex-wrap items-center
                      justify-between gap-4">

        <div>

          <p className="mb-2 text-xs font-semibold
                        tracking-widest text-blue-400">

            EXPERIMENT ARCHIVE

          </p>

          <h2 className="text-3xl font-semibold
                         tracking-tight text-white">

            Historial de experimentos

          </h2>

          <p className="mt-2 text-sm text-slate-400">

            Consulta, compara y exporta
            resultados de pruebas anteriores.

          </p>

        </div>

        <button
          type="button"
          disabled={loading}
          onClick={refreshHistory}
          className="flex items-center gap-2
                     rounded-lg border border-slate-700
                     px-4 py-3 text-xs
                     text-slate-300 hover:bg-slate-800
                     disabled:opacity-50"
        >

          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          Actualizar historial

        </button>

      </div>

      <div className="grid gap-4 sm:grid-cols-3">

        <MetricCard
          title="Experimentos registrados"
          value={String(experiments.length)}
          description="Benchmarks recuperados del servidor."
          icon={Database}
        />

        <MetricCard
          title="Perfiles de tráfico"
          value={String(profiles)}
          description="Tipos de archivos evaluados."
          icon={Files}
          color="purple"
        />

        <MetricCard
          title="Resultados almacenados"
          value={String(
            experiments.reduce(
              (total, item) =>
                total + item.algorithms,
              0
            )
          )}
          description="Total de pruebas individuales."
          icon={Layers}
          color="green"
        />

      </div>

      {error && (

        <div role="alert"
             className="flex items-start gap-3
                        rounded-xl border
                        border-red-500/20
                        bg-red-500/5 p-4
                        text-sm text-red-400">

          <AlertCircle size={19} />

          {error}

        </div>

      )}

      <section className="overflow-hidden
                          rounded-2xl border
                          border-slate-800
                          bg-[#111a29]">

        <div className="flex flex-wrap items-center
                        justify-between gap-4 p-5">

          <div>

            <h3 className="font-semibold text-white">
              Experimentos registrados
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {filtered.length} resultados encontrados
            </p>

          </div>

          <div className="flex flex-wrap gap-3">

            <div className="flex items-center gap-2
                            rounded-lg border
                            border-slate-700
                            bg-[#0d1421] px-3">

              <Search
                size={16}
                className="text-slate-500"
              />

              <input
                type="search"
                aria-label="Buscar experimento"
                placeholder="Buscar experimento..."
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
                className="min-w-0 bg-transparent
                           py-3 text-xs text-slate-200
                           outline-none
                           placeholder:text-slate-600"
              />

            </div>

            <select
              aria-label="Filtrar por perfil"
              value={filter}
              onChange={event =>
                setFilter(event.target.value as Filter)
              }
              className="rounded-lg border
                         border-slate-700
                         bg-[#0d1421] px-3 py-3
                         text-xs text-slate-300"
            >

              <option value="all">
                Todos los perfiles
              </option>

              <option value="enterprise.json">
                Enterprise JSON
              </option>

              <option value="reporte.txt">
                Reporte de texto
              </option>

              <option value="aleatorio.bin">
                Datos incompresibles
              </option>

            </select>

          </div>

        </div>

        <div className="max-h-[420px] overflow-auto
                        border-t border-slate-800">

          {loading && experiments.length === 0 && (

            <div className="flex items-center
                            justify-center gap-3
                            p-10 text-sm text-slate-400">

              <LoaderCircle
                size={20}
                className="animate-spin text-blue-400"
              />

              Recuperando historial...

            </div>

          )}

          {!loading && filtered.length === 0 && (

            <p className="p-10 text-center
                          text-sm text-slate-500">

              No se encontraron experimentos.

            </p>

          )}

          {filtered.map(item => (

            <button
              key={item.id}
              type="button"
              aria-pressed={selectedId === item.id}
              onClick={() => selectExperiment(item.id)}
              className={`flex w-full items-center
                          gap-4 border-b
                          border-slate-800/70
                          p-4 text-left
                          transition-colors
                ${selectedId === item.id
                  ? 'bg-blue-500/10'
                  : 'hover:bg-slate-800/40'
                }`}
            >

              <div className="rounded-lg
                              bg-blue-500/10 p-3">

                <FileJson
                  size={21}
                  className="text-blue-400"
                />

              </div>

              <div className="min-w-0 flex-1">

                <p className="text-sm font-medium
                              text-slate-200">

                  {item.filename}

                </p>

                <p className="mt-1 break-all font-mono
                              text-[11px] text-slate-500">

                  {item.id}

                </p>

                <p className="mt-1 text-xs
                              text-slate-500">

                  {item.timestamp}

                </p>

              </div>

              <span className="hidden text-xs
                               text-slate-400 sm:block">

                {item.algorithms} modos

              </span>

              <ChevronRight
                size={18}
                className={selectedId === item.id
                  ? 'text-blue-400'
                  : 'text-slate-600'}
              />

            </button>

          ))}

        </div>

      </section>

      {selectedError && (

        <div role="alert"
             className="rounded-xl border
                        border-red-500/20
                        bg-red-500/5 p-4
                        text-sm text-red-400">

          {selectedError}

        </div>

      )}

      {selectedId && !summary && !selectedError && (

        <div className="flex items-center
                        justify-center gap-3
                        rounded-xl border
                        border-slate-800 p-10
                        text-sm text-slate-400">

          <LoaderCircle
            size={20}
            className="animate-spin text-blue-400"
          />

          Cargando resultados experimentales...

        </div>

      )}

      {summary && (

        <div className="space-y-5">

          <section className="flex flex-wrap
                              items-center
                              justify-between gap-4
                              rounded-2xl border
                              border-slate-800
                              bg-[#111a29] p-5">

            <div>

              <p className="text-xs font-medium
                            text-blue-400">

                EXPERIMENTO SELECCIONADO

              </p>

              <h3 className="mt-2 text-lg
                             font-semibold text-white">

                {summary.filename}

              </h3>

              <p className="mt-1 break-all
                            font-mono text-xs
                            text-slate-500">

                {selectedId}

              </p>

              {adaptive && (

                <p className="mt-2 text-xs
                              text-slate-400">

                  Tamaño original:
                  {' '}
                  {formatBytes(adaptive.original_bytes)}

                </p>

              )}

            </div>

            <div className="flex flex-wrap gap-2">

              <button
                type="button"
                onClick={() =>
                  exportExperimentCSV(
                    selectedId,
                    summary
                  )
                }
                className="flex items-center gap-2
                           rounded-lg bg-blue-600
                           px-4 py-3 text-xs
                           font-medium text-white
                           hover:bg-blue-500"
              >

                <Download size={16} />
                Exportar CSV

              </button>

              <button
                type="button"
                onClick={() =>
                  exportExperimentJSON(
                    selectedId,
                    summary
                  )
                }
                className="flex items-center gap-2
                           rounded-lg border
                           border-slate-700
                           px-4 py-3 text-xs
                           text-slate-300
                           hover:bg-slate-800"
              >

                <Download size={16} />
                Exportar JSON

              </button>

            </div>

          </section>

          {adaptive && (

            <div className="grid gap-4
                            sm:grid-cols-2
                            xl:grid-cols-4">

              <MetricCard
                title="Ahorro WAN Adaptive"
                value={formatPercent(
                  adaptive.wan_saving_percent
                )}
                description="Respecto a Baseline."
                icon={Activity}
                color="green"
              />

              <MetricCard
                title="Goodput"
                value={formatMbps(
                  adaptive.effective_mbps
                )}
                description="Datos útiles entregados por segundo (no es la capacidad del enlace)."
                icon={Gauge}
              />

              <MetricCard
                title="Aceleración"
                value={`${adaptive.speedup.toFixed(2)}×`}
                description="Respecto al tiempo Baseline."
                icon={Zap}
                color="purple"
              />

              <MetricCard
                title="Integridad"
                value={`${verified}/${summary.results.length}`}
                description="Validaciones SHA-256."
                icon={ShieldCheck}
                color={
                  verified === summary.results.length &&
                  verified > 0
                    ? 'green'
                    : 'red'
                }
              />

            </div>

          )}

          <div className="grid gap-5 xl:grid-cols-2">

            <AlgorithmChart
              results={summary.results}
              metric="wan"
            />

            <AlgorithmChart
              results={summary.results}
              metric="duration"
            />

          </div>

          <ResultsTable results={summary.results} />

          <section className="rounded-2xl border
                              border-slate-800
                              bg-[#111a29] p-6">

            <div className="flex items-center gap-3">

              <ArrowLeftRight
                size={21}
                className="text-blue-400"
              />

              <h3 className="font-semibold text-white">

                Comparar con otro experimento

              </h3>

            </div>

            <p className="mt-3 text-xs text-slate-400">

              Selecciona otra ejecución del mismo
              perfil de tráfico.

            </p>

            <select
              aria-label="Experimento para comparar"
              value={comparisonId}
              disabled={comparisonOptions.length === 0}
              onChange={event =>
                setComparisonId(event.target.value)
              }
              className="mt-4 w-full rounded-lg
                         border border-slate-700
                         bg-[#0d1421] p-3
                         text-xs text-slate-300
                         disabled:opacity-50"
            >

              <option value="">
                {comparisonOptions.length > 0
                  ? 'Seleccionar experimento'
                  : 'No hay experimentos compatibles'}
              </option>

              {comparisonOptions.map(item => (

                <option
                  key={item.id}
                  value={item.id}
                >

                  {item.id} — {item.filename}

                </option>

              ))}

            </select>

          </section>

          {currentComparisonError && (

            <div className="rounded-xl border
                            border-red-500/20
                            bg-red-500/5 p-4
                            text-sm text-red-400">

              {currentComparisonError}

            </div>

          )}

          {comparisonId &&
           !comparisonSummary &&
           !currentComparisonError && (

            <div className="flex items-center gap-3
                            p-5 text-sm
                            text-slate-400">

              <LoaderCircle
                size={19}
                className="animate-spin text-blue-400"
              />

              Recuperando comparación...

            </div>

          )}

          {comparisonSummary && (

            <ExperimentComparison
              firstId={selectedId}
              secondId={comparisonId}
              first={summary}
              second={comparisonSummary}
            />

          )}

        </div>

      )}

    </motion.div>
  )
}
