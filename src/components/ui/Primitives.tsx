import React from 'react'
import { cn } from '../../lib/utils'

interface BadgeProps {
  children: React.ReactNode
  tone?: 'neutral' | 'emerald' | 'coral' | 'blue' | 'amber' | 'violet'
  className?: string
}

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['tone']>, React.CSSProperties> = {
    neutral: {
      backgroundColor: 'var(--bg-surface-elevated)',
      color: 'var(--text-secondary)',
      border: '1px solid var(--border-subtle)',
    },
    emerald: {
      backgroundColor: 'var(--accent-emerald-soft)',
      color: 'var(--accent-emerald-text)',
    },
    coral: {
      backgroundColor: 'var(--accent-coral-soft)',
      color: 'var(--accent-coral-text)',
    },
    blue: {
      backgroundColor: 'var(--accent-blue-soft)',
      color: 'var(--accent-blue-text)',
    },
    amber: {
      backgroundColor: 'var(--accent-amber-soft)',
      color: 'var(--accent-amber-text)',
    },
    violet: {
      backgroundColor: 'var(--accent-violet-soft)',
      color: 'var(--accent-violet-text)',
    },
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        className,
      )}
      style={styles[tone]}
    >
      {children}
    </span>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="mm-card p-8 sm:p-10 text-center flex flex-col items-center justify-center">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
        style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--accent-emerald-text)' }}
      >
        {icon}
      </div>
      <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      <p className="text-sm mt-1.5 max-w-md" style={{ color: 'var(--text-muted)' }}>
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
