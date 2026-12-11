
export type Algorithm =
  | 'baseline'
  | 'raw'
  | 'lz4'
  | 'zstd'
  | 'zstd_dict'
  | 'adaptive'

export type TrafficFile =
  | 'reporte.txt'
  | 'enterprise.json'
  | 'aleatorio.bin'

export interface WanProfile {
  bandwidth_mbps: number
  delay_ms: number
  loss_percent: number
}

export interface ExperimentResult {
  algorithm: Algorithm
  filename: string
  original_bytes: number
  wan_bytes: number
  wan_packets: number
  duration_seconds: number
  effective_mbps: number
  integrity: boolean
  sha256: string
  pcap: string
  wan_saving_percent: number
  speedup: number
  time_reduction_percent: number
  // Metricas del agente (solo experimentos nuevos)
  compress_ms?: number
  decompress_ms?: number
  agent_cpu_ms?: number
  tunnel_original_bytes?: number
  tunnel_payload_bytes?: number
  mode_counts?: Record<string, number>
  decision_counts?: Record<string, number>
}

export interface DashboardData {
  experiment_id: string
  filename: string
  original_bytes: number
  baseline_wan_bytes: number
  optimized_wan_bytes: number
  saved_bytes: number
  wan_saving_percent: number
  baseline_duration: number
  optimized_duration: number
  effective_mbps: number
  speedup: number
  time_reduction_percent: number
  integrity: boolean
  results: ExperimentResult[]
}

export interface GatewayStatus {
  id: string
  ip: string
  route: string
  tunnel_active: boolean
  statistics: string | null
}

export interface LabStatus {
  status: string
  algorithm: Algorithm | 'unknown'
  http_active: boolean
  gateways: GatewayStatus[]
}

export interface ExperimentSummary {
  timestamp: string
  filename: string
  wan_profile?: WanProfile
  results: ExperimentResult[]
}

export interface ExperimentItem {
  id: string
  timestamp: string
  filename: string
  algorithms: number
}
