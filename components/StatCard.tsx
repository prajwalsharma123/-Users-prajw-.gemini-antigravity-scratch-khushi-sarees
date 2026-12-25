import { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string
  icon: LucideIcon
  borderColor: string
  iconBg: string
  iconColor: string
  subLabel?: string
  subValue?: string
  className?: string
}

export default function StatCard({
  label,
  value,
  icon: Icon,
  borderColor,
  iconBg,
  iconColor,
  subLabel,
  subValue,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'bg-white rounded-xl p-4 shadow-sm border border-stone-100 flex items-start gap-4 relative overflow-hidden',
        className
      )}
      style={{ borderLeft: `4px solid ${borderColor}` }}
    >
      {/* Background gradient blob */}
      <div
        className="absolute top-0 right-0 w-24 h-24 rounded-full opacity-5 -translate-y-6 translate-x-6"
        style={{ background: borderColor }}
      />

      {/* Icon */}
      <div
        className="flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center"
        style={{ background: iconBg }}
      >
        <Icon size={20} style={{ color: iconColor }} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-stone-500 uppercase tracking-wide truncate">{label}</p>
        <p className="text-xl font-bold text-stone-800 mt-0.5 truncate">{value}</p>
        {subLabel && subValue && (
          <p className="text-xs text-stone-400 mt-0.5 truncate">
            <span className="text-stone-500">{subLabel}:</span> {subValue}
          </p>
        )}
      </div>
    </div>
  )
}
