
import type {
  Algorithm,
  TrafficFile,
  DashboardData,
  LabStatus,
  ExperimentSummary,
  ExperimentItem,
} from '../types/smartwan'

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {

  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!response.ok) {
    const error = await response.json()
      .catch(() => null)

    const message =
      typeof error?.detail === 'string'
        ? error.detail
        : `Error HTTP ${response.status}`

    throw new Error(message)
  }

  return response.json() as Promise<T>
}

export const smartwanApi = {

  getDashboard() {
    return request<DashboardData>('/dashboard')
  },

  getLabStatus() {
    return request<LabStatus>('/lab/status')
  },

  getExperiments() {
    return request<ExperimentItem[]>('/experiments')
  },

  getLatestExperiment() {
    return request<ExperimentSummary>(
      '/experiments/latest'
    )
  },

  getExperiment(id: string) {
    return request<ExperimentSummary>(
      `/experiments/${encodeURIComponent(id)}`
    )
  },

  setMode(algorithm: Algorithm) {
    return request<LabStatus>('/lab/mode', {
      method: 'POST',
      body: JSON.stringify({ algorithm }),
    })
  },

  runBenchmark(filename: TrafficFile) {
    return request<ExperimentSummary>(
      '/lab/benchmark',
      {
        method: 'POST',
        body: JSON.stringify({ filename }),
      }
    )
  },
}
