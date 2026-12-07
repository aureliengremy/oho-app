import { createContext, useContext } from 'react'
import type { TablesUpdate } from '@/core/db/database.types'
import type { QuickEntry } from '@/core/checklist/parse'
import type { SubListChoice } from '@/core/checklist/SubListFields'
import type { CatalogEntry, Category, Item, ShoppingData, ShoppingList } from './model'

/** Ce que l'ajout rapide a fait : ajoutés, remis hors du panier, déjà présents. */
export interface AddResult {
  added: string[]
  restored: string[]
  skipped: string[]
  /** Déjà sur la liste, passés en Important ou Urgent (« lait !! »). */
  raised: string[]
  /** Identifiants des articles créés, pour « Annuler ». */
  addedIds: string[]
  /** Identifiants des articles ressortis du panier, que « Annuler » y remet. */
  restoredIds: string[]
}

export interface ShoppingValue {
  /** État du serveur, plus les écritures encore en file d'attente hors ligne. */
  data: ShoppingData | undefined
  /** Heure du dernier état reçu du serveur (ms), pour « dernier état connu ». */
  updatedAt: number
  /** Articles dont une écriture attend le réseau (« En attente »). */
  pending: ReadonlySet<string>
  catalog: CatalogEntry[]
  isPending: boolean
  isError: boolean
  refetch: () => void
  error: string | null
  dismissError: () => void
  /** Ajoute à la liste, ou dans une sous-liste avec `parentId` (lot 18). */
  addEntries: (listId: string, entries: QuickEntry[], parentId?: string | null) => AddResult
  /**
   * Coche ou décoche. Pour une sous-liste : coche tout ce qui reste, ou décoche tout quand elle est finie.
   * Renvoie les lignes touchées telles qu'elles étaient, pour « Annuler ».
   */
  toggle: (item: Item) => Item[]
  /** Remet les coches de ces lignes comme elles étaient. */
  restoreChecks: (previous: Item[]) => void
  /** Modifie un article et, avec `sub`, allume ou éteint sa sous-liste. Renvoie le nombre d'éléments ajoutés dedans. */
  updateItem: (
    item: Item,
    patch: Pick<TablesUpdate<'checklist_item'>, 'label' | 'quantity' | 'note' | 'category_id' | 'priority'>,
    sub?: SubListChoice,
  ) => number
  removeItem: (item: Item) => void
  /** Remet des articles supprimés (« Annuler » après une suppression ou « Vider les cochés »), sous-listes comprises. */
  restoreItems: (items: Item[]) => void
  clearChecked: (listId: string) => void
  createList: (name: string) => string
  renameList: (list: ShoppingList, name: string) => void
  removeList: (list: ShoppingList) => void
  createCategory: (name: string) => void
  renameCategory: (category: Category, name: string) => void
  removeCategory: (category: Category) => void
  moveCategory: (category: Category, direction: -1 | 1) => void
}

export const ShoppingContext = createContext<ShoppingValue | null>(null)

export function useShopping(): ShoppingValue {
  const value = useContext(ShoppingContext)
  if (!value) throw new Error('useShopping doit être appelé sous <ShoppingProvider>')
  return value
}
