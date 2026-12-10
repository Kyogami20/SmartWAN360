
import {
  Monitor,
  Router,
  Server,
} from 'lucide-react'

import { motion } from 'motion/react'

export type DeviceId = 'c1' | 'gA' | 'gB' | 's1'

export type DeviceState =
  | 'active'
  | 'inactive'
  | 'unknown'

export interface Device {
  id: DeviceId
  name: string
  type: 'client' | 'gateway' | 'server'
  ip: string
}

interface NetworkNodeProps {
  device: Device
  selected: boolean
  state: DeviceState
  onSelect: (id: DeviceId) => void
}

const icons = {
  client: Monitor,
  gateway: Router,
  server: Server,
}

const stateColors = {
  active: 'bg-emerald-400',
  inactive: 'bg-red-400',
  unknown: 'bg-slate-500',
}

const stateLabels = {
  active: 'Activo',
  inactive: 'Inactivo',
  unknown: 'Sin verificar',
}

export default function NetworkNode({
  device,
  selected,
  state,
  onSelect,
}: NetworkNodeProps) {

  const Icon = icons[device.type]

  return (
    <motion.button
      type="button"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(device.id)}
      aria-pressed={selected}
      aria-label={`${device.name}: ${stateLabels[state]}`}
      className={`relative flex w-full min-w-0
                  flex-col items-center rounded-2xl
                  border p-3 text-center
                  transition-colors sm:p-4
        ${selected
          ? 'border-blue-500 bg-blue-500/10'
          : 'border-slate-700 bg-[#131e30] hover:border-blue-400/50'
        }`}
    >

      <span
        title={stateLabels[state]}
        className={`absolute right-3 top-3
                    h-2 w-2 rounded-full
                    ${stateColors[state]}`}
      />

      <div className={`mb-3 rounded-xl p-3
        ${selected
          ? 'bg-blue-500/15 text-blue-400'
          : 'bg-slate-800 text-slate-300'
        }`}>

        <Icon size={30} strokeWidth={1.7} />

      </div>

      <span className="text-sm font-semibold text-white">
        {device.name}
      </span>

      <span className="mt-1 text-xs text-slate-500">
        {device.id}
      </span>

      <span className="mt-3 break-all font-mono
                       text-[11px] text-slate-400">
        {device.ip}
      </span>

      <span className="mt-2 text-[10px] text-slate-500">
        {stateLabels[state]}
      </span>

    </motion.button>
  )
}
