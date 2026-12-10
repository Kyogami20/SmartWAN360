
import { useRef, useState } from 'react'

import { smartwanApi } from '../services/api'

import type {
  Algorithm,
  TrafficFile,
  ExperimentSummary,
} from '../types/smartwan'

import { algorithmNames } from '../utils/format'

export type Operation =
  | 'idle'
  | 'applying'
  | 'benchmark'

export interface LogEntry {
  id: number
  timestamp: string
  level: 'info' | 'success' | 'error'
  message: string
}

export function useLabOperations(
  onRefresh: () => Promise<void>
) {

  const [operation, setOperation] =
    useState<Operation>('idle')

  const [logs, setLogs] =
    useState<LogEntry[]>([])

  const [error, setError] =
    useState('')

  const [result, setResult] =
    useState<ExperimentSummary | null>(null)

  const lock = useRef(false)
  const nextId = useRef(0)

  function addLog(
    level: LogEntry['level'],
    message: string
  ) {

    const entry: LogEntry = {
      id: nextId.current++,
      timestamp: new Date().toLocaleTimeString(
        'es-PE',
        { hour12: false }
      ),
      level,
      message,
    }

    setLogs(previous => [
      ...previous,
      entry,
    ].slice(-100))
  }

  async function applyMode(
    algorithm: Algorithm
  ) {

    if (lock.current) return

    lock.current = true

    setOperation('applying')
    setError('')

    addLog(
      'info',
      `Solicitando modo ${algorithmNames[algorithm]}.`
    )

    try {

      const status =
        await smartwanApi.setMode(algorithm)

      const activeTunnels =
        status.gateways.filter(
          gateway => gateway.tunnel_active
        ).length

      const valid =
        status.status === 'running' &&
        status.algorithm === algorithm &&
        (
          algorithm === 'baseline'
            ? activeTunnels === 0 &&
              status.gateways.every(gateway =>
                gateway.route.includes('via ')
              )
            : activeTunnels === 2
        )

      if (!valid) {

        throw new Error(
          'La API respondió, pero el estado del laboratorio no coincide con la configuración esperada.'
        )

      }

      addLog(
        'success',
        `Modo ${algorithmNames[algorithm]} configurado.`
      )

      addLog(
        'info',
        `Extremos del túnel activos: ${activeTunnels}/2.`
      )

    } catch (err) {

      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo configurar el motor.'

      setError(message)

      addLog('error', message)

    } finally {

      try {

        await onRefresh()

      } catch {

        addLog(
          'error',
          'No se pudo actualizar el estado general.'
        )

      } finally {

        lock.current = false
        setOperation('idle')

      }

    }
  }

  async function runBenchmark(
    filename: TrafficFile
  ) {

    if (lock.current) return

    lock.current = true

    setOperation('benchmark')
    setError('')
    setResult(null)

    addLog(
      'info',
      `Iniciando benchmark: ${filename}.`
    )

    addLog(
      'info',
      'Solicitud enviada al laboratorio Mininet.'
    )

    try {

      const summary =
        await smartwanApi.runBenchmark(filename)

      setResult(summary)

      const verified = summary.results.filter(
        item => item.integrity
      ).length

      addLog(
        'success',
        `Benchmark finalizado: ${summary.results.length} resultados.`
      )

      addLog(
        verified === summary.results.length
          && summary.results.length === 6
          ? 'success'
          : 'error',

        `Integridad SHA-256: ${verified}/${summary.results.length}.`
      )

      if (verified !== 6 || summary.results.length !== 6) {

        setError(
          'El benchmark finalizó, pero no todas las verificaciones fueron satisfactorias.'
        )

      }

      addLog(
        'info',
        'Recuperando métricas y estado del laboratorio.'
      )

    } catch (err) {

      const message =
        err instanceof Error
          ? err.message
          : 'Error durante el benchmark.'

      setError(message)

      addLog('error', message)

    } finally {

      try {

        await onRefresh()

      } catch {

        addLog(
          'error',
          'No se pudo actualizar el estado general.'
        )

      } finally {

        lock.current = false
        setOperation('idle')

      }

    }
  }

  function clearLogs() {

    if (!lock.current) {
      setLogs([])
    }

  }

  return {
    operation,
    busy: operation !== 'idle',
    error,
    logs,
    result,
    applyMode,
    runBenchmark,
    clearLogs,
  }
}