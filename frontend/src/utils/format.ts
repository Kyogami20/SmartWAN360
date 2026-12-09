
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB']

  let value = Math.abs(bytes)
  let index = 0

  while (value >= 1000 && index < units.length - 1) {
    value /= 1000
    index++
  }

  const sign = bytes < 0 ? '-' : ''

  return `${sign}${value.toFixed(2)} ${units[index]}`
}

export function formatDuration(seconds: number): string {
  return `${seconds.toFixed(2)} s`
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`
}

export function formatMbps(value: number): string {
  return `${value.toFixed(2)} Mbps`
}

export const algorithmNames: Record<string, string> = {
  baseline: 'Baseline',
  raw: 'RAW',
  lz4: 'LZ4',
  zstd: 'Zstandard',
  zstd_dict: 'ZSTD + Dictionary',
  adaptive: 'Adaptive',
  unknown: 'Desconocido',
}
