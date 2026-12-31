import React from 'react'
import { cn } from '../../lib/utils'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'icon'
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  style,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

  const sizeClass =
    size === 'sm'
      ? 'text-xs px-3 py-1.5'
      : size === 'icon'
        ? 'p-2'
        : 'text-sm px-4 py-2'

  const variantStyle: React.CSSProperties =
    variant === 'primary'
      ? { backgroundColor: 'var(--accent-emerald)', color: '#04120c' }
      : variant === 'danger'
        ? {
            backgroundColor: 'var(--accent-coral-soft)',
            color: 'var(--accent-coral-text)',
            border: '1px solid var(--accent-coral)',
          }
        : variant === 'ghost'
          ? { backgroundColor: 'transparent', color: 'var(--text-secondary)' }
          : {
              backgroundColor: 'var(--bg-surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
            }

  return (
    <button
      type={type}
      className={cn(
        base,
        sizeClass,
        variant === 'primary' && 'hover:brightness-110 font-semibold',
        variant === 'secondary' && 'hover:brightness-110',
        variant === 'ghost' && 'hover:bg-white/8',
        variant === 'danger' && 'hover:brightness-110',
        className,
      )}
      style={{ ...variantStyle, ...style }}
      {...props}
    />
  )
}
