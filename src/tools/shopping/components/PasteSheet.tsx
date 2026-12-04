import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { formatQuantity, labelKey, type QuickEntry } from '@/core/checklist/parse'
import { Button } from '@/core/ui/Button'
import { Sheet } from '@/core/ui/Sheet'
import type { CatalogEntry, Category } from '../model'

/**
 * Aperçu d'une liste collée (« 7 articles à ajouter ») : chaque ligne devient un article, avec sa
 * quantité et le rayon que le catalogue connaît. On retire d'un × ce qu'on a déjà ; ce qui est déjà
 * sur la liste est montré mais pas recompté.
 */
export function PasteSheet({
  entries,
  catalog,
  categories,
  exclude,
  onClose,
  onAdd,
}: {
  entries: QuickEntry[] | null
  catalog: CatalogEntry[]
  categories: Category[]
  exclude: ReadonlySet<string>
  onClose: () => void
  onAdd: (entries: QuickEntry[]) => void
}) {
  return (
    <Sheet open={entries !== null} onClose={onClose} title="Liste collée" eyebrow="Courses">
      {entries ? (
        <PastePreview key={entries.map((e) => e.label).join('|')} entries={entries} catalog={catalog} categories={categories} exclude={exclude} onClose={onClose} onAdd={onAdd} />
      ) : null}
    </Sheet>
  )
}

function PastePreview({
  entries,
  catalog,
  categories,
  exclude,
  onClose,
  onAdd,
}: {
  entries: QuickEntry[]
  catalog: CatalogEntry[]
  categories: Category[]
  exclude: ReadonlySet<string>
  onClose: () => void
  onAdd: (entries: QuickEntry[]) => void
}) {
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set())
  const categoryOf = new Map(catalog.map((c) => [c.label_key, c.default_category_id]))
  const categoryName = new Map(categories.map((c) => [c.id, c.name]))
  const kept = entries.filter((e) => !removed.has(labelKey(e.label)))
  const toAdd = kept.filter((e) => !exclude.has(labelKey(e.label)))

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-2">
        <b className="font-semibold text-ink">
          {toAdd.length} article{toAdd.length > 1 ? 's' : ''} à ajouter
        </b>
        . Une ligne, un article ; touche × pour en retirer un.
      </p>
      <ul aria-label="Articles collés" className="divide-y divide-rule border-y border-rule">
        {kept.map((entry) => {
          const key = labelKey(entry.label)
          const already = exclude.has(key)
          const category = categoryOf.get(key)
          const quantity = formatQuantity(entry.quantity)
          return (
            <li key={key} className="flex min-h-12 items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-col py-1.5">
                <span className={already ? 'text-ink-3' : 'text-ink'}>{entry.label}</span>
                <span className="text-sm text-ink-3">
                  {already ? 'Déjà sur la liste, pas ajouté' : category ? categoryName.get(category) : 'Sans rayon'}
                </span>
              </span>
              {quantity ? <span className="font-mono text-[13px] text-ink-2 tabular-nums">{quantity}</span> : null}
              <button
                type="button"
                onClick={() => setRemoved(new Set(removed).add(key))}
                aria-label={`Retirer ${entry.label}`}
                className="-mr-2 flex size-11 flex-none items-center justify-center rounded-pill text-ink-3 hover:bg-surface-2"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Annuler
        </Button>
        <Button
          className="flex-[2]"
          disabled={toAdd.length === 0}
          onClick={() => {
            onAdd(toAdd)
            onClose()
          }}
        >
          <Plus size={18} aria-hidden="true" />
          Ajouter {toAdd.length > 1 ? `les ${toAdd.length}` : toAdd.length === 1 ? 'l’article' : ''}
        </Button>
      </div>
    </div>
  )
}
