
import type {
  ExperimentSummary,
} from '../types/smartwan'

function downloadFile(
  content: string,
  filename: string,
  mimeType: string
) {
  const blob = new Blob(
    [content],
    { type: mimeType }
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = filename

  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}

function csvEscape(value: unknown): string {
  const text = String(value ?? '')

  return `"${text.replace(/"/g, '""')}"`
}

function safeFilename(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_')
}

export function exportExperimentJSON(
  id: string,
  summary: ExperimentSummary
) {

  const content = JSON.stringify(
    {
      experiment_id: id,
      ...summary,
    },
    null,
    2
  )

  downloadFile(
    content,
    `SmartWAN360_${safeFilename(id)}.json`,
    'application/json;charset=utf-8'
  )
}

export function exportExperimentCSV(
  id: string,
  summary: ExperimentSummary
) {

  const headers = [
    'experiment_id',
    'timestamp',
    'filename',
    'algorithm',
    'original_bytes',
    'wan_bytes',
    'wan_packets',
    'duration_seconds',
    'goodput_mbps',
    'wan_saving_percent',
    'speedup',
    'time_reduction_percent',
    'integrity',
    'sha256',
    'compress_ms',
    'decompress_ms',
    'agent_cpu_ms',
    'wan_bandwidth_mbps',
    'wan_delay_ms',
    'wan_loss_percent',
  ]

  const rows = summary.results.map(result => [
    id,
    summary.timestamp,
    summary.filename,
    result.algorithm,
    result.original_bytes,
    result.wan_bytes,
    result.wan_packets,
    result.duration_seconds,
    result.effective_mbps,
    result.wan_saving_percent,
    result.speedup,
    result.time_reduction_percent,
    result.integrity,
    result.sha256,
    result.compress_ms ?? '',
    result.decompress_ms ?? '',
    result.agent_cpu_ms ?? '',
    summary.wan_profile?.bandwidth_mbps ?? '',
    summary.wan_profile?.delay_ms ?? '',
    summary.wan_profile?.loss_percent ?? '',
  ])

  const csv = [
    headers.map(csvEscape).join(','),
    ...rows.map(row =>
      row.map(csvEscape).join(',')
    ),
  ].join('\r\n')

  downloadFile(
    '\uFEFF' + csv,
    `SmartWAN360_${safeFilename(id)}.csv`,
    'text/csv;charset=utf-8'
  )
}
