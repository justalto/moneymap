import React, { useMemo, useState } from 'react'
import { Plus, Trash2, Pencil } from 'lucide-react'
import { formatMoney, minorToDecimalString, parseMoneyToMinor } from '../core/money'
import type { Category, CategoryKind } from '../core/types'
import { createId } from '../core/validation'
import { useMoneyMap } from '../storage/store'
import { CATEGORY_ICON_OPTIONS } from '../core/categoryIcons'
import { CategoryIcon } from '../components/CategoryIcon'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Badge, PageHeader } from '../components/ui/Primitives'

const COLOR_PRESETS = ['#10b981', '#3b82f6', '#8b5cf6', '#f97316', '#f06565', '#eab308', '#14b8a6', '#ec4899', '#64748b']

export function CategoriesPage() {
  const { categories, settings, upsertCategory, removeCategory, notify } = useMoneyMap()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [color, setColor] = useState('#10b981')
  const [icon, setIcon] = useState('Tag')
  const [parentId, setParentId] = useState('')
  const [isFixed, setIsFixed] = useState(false)
  const [limitStr, setLimitStr] = useState('')

  const parents = useMemo(() => categories.filter((c) => !c.parentId), [categories])
  const childrenByParent = useMemo(() => {
    const map = new Map<string, Category[]>()
    for (const c of categories) {
      if (c.parentId) {
        map.set(c.parentId, [...(map.get(c.parentId) ?? []), c])
      }
    }
    return map
  }, [categories])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setKind('expense')
    setColor('#10b981')
    setIcon('Tag')
    setParentId('')
    setIsFixed(false)
    setLimitStr('')
    setModalOpen(true)
  }

  const openEdit = (cat: Category) => {
    setEditing(cat)
    setName(cat.name)
    setKind(cat.kind)
    setColor(cat.color)
    setIcon(cat.icon)
    setParentId(cat.parentId ?? '')
    setIsFixed(Boolean(cat.isFixed))
    setLimitStr(cat.monthlyLimitMinor ? minorToDecimalString(cat.monthlyLimitMinor, settings.baseCurrency) : '')
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const limitMinor = limitStr.trim()
      ? parseMoneyToMinor(limitStr, settings.baseCurrency, { allowZero: false })
      : null
    if (limitStr.trim() && limitMinor === null) {
      notify('Enter a valid monthly spending limit.', 'error')
      return
    }
    await upsertCategory({
      id: editing?.id ?? createId('cat'),
      name: name.trim(),
      kind,
      color,
      icon,
      parentId: parentId || null,
      isDefault: editing?.isDefault ?? false,
      isFixed: kind === 'income' ? false : isFixed,
      monthlyLimitMinor: limitMinor,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    })
    notify(editing ? 'Category updated.' : 'Category created.')
    setModalOpen(false)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Subcategories"
        subtitle="Customize expense and income categories, fixed classifications, and optional monthly limits."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            New category
          </Button>
        }
      />

      {(['expense', 'income', 'both'] as CategoryKind[]).map((groupKind) => {
        const group = parents.filter((c) => c.kind === groupKind)
        if (group.length === 0) return null
        return (
          <section key={groupKind} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              {groupKind === 'expense' ? 'Expense Categories' : groupKind === 'income' ? 'Income Categories' : 'Shared / Transfers'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {group.map((cat) => {
                const subs = childrenByParent.get(cat.id) ?? []
                return (
                  <div key={cat.id} className="mm-card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                            {cat.name}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {cat.isFixed && <Badge tone="violet">Fixed</Badge>}
                            {cat.monthlyLimitMinor && (
                              <Badge tone="amber">
                                Limit {formatMoney(cat.monthlyLimitMinor, settings.baseCurrency, { hideDecimalsIfWhole: true })}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(cat)} aria-label={`Edit ${cat.name}`} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!cat.isDefault && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm(`Delete category "${cat.name}"?`)) {
                                await removeCategory(cat.id)
                                notify('Category deleted.')
                              }
                            }}
                            aria-label={`Delete ${cat.name}`}
                            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--accent-coral-text)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {subs.length > 0 && (
                      <div className="pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                        {subs.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => openEdit(sub)}
                            className="text-xs px-2 py-0.5 rounded-full border cursor-pointer hover:bg-white/8"
                            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                          >
                            {sub.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit category' : 'New category'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cat-name" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Name *</label>
              <input id="cat-name" required value={name} onChange={(e) => setName(e.target.value)} className="mm-input" placeholder="e.g. Coffee, Books" />
            </div>
            <div>
              <label htmlFor="cat-kind" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Type</label>
              <select id="cat-kind" value={kind} onChange={(e) => setKind(e.target.value as CategoryKind)} className="mm-input">
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="both">Both</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cat-parent" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Parent category (optional)</label>
              <select id="cat-parent" value={parentId} onChange={(e) => setParentId(e.target.value)} className="mm-input">
                <option value="">None (top-level)</option>
                {parents.filter((p) => p.id !== editing?.id).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cat-icon" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>Icon</label>
              <select id="cat-icon" value={icon} onChange={(e) => setIcon(e.target.value)} className="mm-input">
                {CATEGORY_ICON_OPTIONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Color</span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Select color ${c}`}
                  className="w-7 h-7 rounded-full cursor-pointer transition-transform"
                  style={{
                    backgroundColor: c,
                    outline: color === c ? '2px solid var(--text-primary)' : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
            </div>
          </div>

          {kind !== 'income' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label htmlFor="cat-limit" className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Optional monthly limit ({settings.baseCurrency})
                </label>
                <input id="cat-limit" inputMode="decimal" value={limitStr} onChange={(e) => setLimitStr(e.target.value)} placeholder="e.g. 5000" className="mm-input font-mono" />
              </div>
              <label className="inline-flex items-center gap-2 text-xs mt-4 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={isFixed} onChange={(e) => setIsFixed(e.target.checked)} className="accent-emerald-500 w-4 h-4" />
                Fixed recurring expense category
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editing ? 'Save changes' : 'Create category'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
