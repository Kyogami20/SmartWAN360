
import type { LucideIcon } from 'lucide-react'

interface MetricCardProps {
  title: string
  value: string
  description: string
  icon: LucideIcon
  color?: 'blue' | 'green' | 'purple' | 'red'
}

const colors = {
  blue: 'bg-blue-500/10 text-blue-400',
  green: 'bg-emerald-500/10 text-emerald-400',
  purple: 'bg-violet-500/10 text-violet-400',
  red: 'bg-red-500/10 text-red-400',
}

export default function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  color = 'blue',
}: MetricCardProps) {
  return (
    <article className="rounded-2xl border
                        border-slate-800 bg-[#111a29]
                        p-5 transition-colors
                        hover:border-slate-700">

      <div className="mb-5 flex items-center
                      justify-between gap-2">

        <span className="text-sm text-slate-400">
          {title}
        </span>

        <div className={`rounded-lg p-2.5 ${colors[color]}`}>
          <Icon size={20} />
        </div>

      </div>

      <p className="text-3xl font-semibold
                    tracking-tight text-white">
        {value}
      </p>

      <p className="mt-3 text-xs leading-relaxed
                    text-slate-500">
        {description}
      </p>

    </article>
  )
}
