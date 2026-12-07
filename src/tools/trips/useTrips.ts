import { createContext, useContext } from 'react'
import type { TablesInsert, TablesUpdate } from '@/core/db/database.types'
import type { SubListChoice } from '@/core/checklist/SubListFields'
import type { Attachment, Booking, BudgetLine, PrepItem, Trip, TripIdea, TripsData } from './model'

export type TripFields = Pick<TablesInsert<'trip'>, 'title' | 'destination' | 'start_date' | 'end_date' | 'status' | 'cover_emoji' | 'notes'>
export type IdeaFields = Pick<TablesInsert<'trip_activity'>, 'title' | 'note' | 'url' | 'planned_date'>
export type BookingFields = Pick<
  TablesInsert<'booking'>,
  'kind' | 'title' | 'starts_at' | 'ends_at' | 'tz' | 'reference' | 'url' | 'note' | 'amount' | 'currency'
>
export type PrepItemFields = Pick<TablesUpdate<'checklist_item'>, 'label' | 'quantity' | 'note' | 'priority'>
export type BudgetFields = Pick<TablesInsert<'trip_budget_line'>, 'category' | 'planned_amount' | 'currency'>

/** 20 Mo, la limite du bucket et de `attachment.size_bytes`. */
export const MAX_ATTACHMENT = 20 * 1024 * 1024

export interface TripsValue {
  data: TripsData | undefined
  updatedAt: number
  isPending: boolean
  /** Les données ont été relues depuis l'ouverture (et pas seulement restaurées du cache de l'appareil). */
  settled: boolean
  isError: boolean
  refetch: () => void
  error: string | null
  dismissError: () => void
  createTrip: (fields: TripFields) => string
  updateTrip: (trip: Trip, patch: TablesUpdate<'trip'>) => void
  removeTrip: (trip: Trip) => void
  /** « Onsen !! » arrive en Urgent, « Onsen ! » en Important. */
  addIdea: (tripId: string, title: string) => void
  updateIdea: (idea: TripIdea, patch: TablesUpdate<'trip_activity'>) => void
  removeIdea: (idea: TripIdea) => void
  createPrepList: (trip: Trip) => void
  /** Ajoute des éléments à la checklist, ou dans une sous-liste avec `parentId`. Renvoie le nombre ajouté. */
  addPrepItems: (listId: string, input: string, parentId?: string | null) => number
  /** Reprend la checklist d'un autre voyage : ses éléments, décochés, sans doublon. Renvoie le nombre copié. */
  copyPrep: (trip: Trip, fromListId: string) => number
  /**
   * Coche ou décoche. Pour une sous-liste : coche tout ce qui reste, ou décoche tout quand elle est finie.
   * Renvoie les lignes touchées telles qu'elles étaient, pour « Annuler ».
   */
  togglePrepItem: (item: PrepItem) => PrepItem[]
  /** Remet les coches de ces lignes comme elles étaient. */
  restorePrepChecks: (previous: PrepItem[]) => void
  /** Modifie un élément et, avec `sub`, allume ou éteint sa sous-liste. Renvoie le nombre d'éléments ajoutés dedans. */
  updatePrepItem: (item: PrepItem, patch: PrepItemFields, sub?: SubListChoice) => number
  removePrepItem: (item: PrepItem) => void
  saveBooking: (tripId: string, fields: BookingFields, booking?: Booking) => string
  removeBooking: (booking: Booking) => void
  saveBudgetLine: (tripId: string, fields: BudgetFields, line?: BudgetLine) => void
  removeBudgetLine: (line: BudgetLine) => void
  /** Envoie un fichier au bucket privé puis l'enregistre ; rejette avec un message lisible. */
  attach: (booking: Booking, file: File) => Promise<void>
  removeAttachment: (attachment: Attachment) => void
  /** URL signée de 60 s pour ouvrir une pièce jointe. */
  signedUrl: (attachment: Attachment) => Promise<string>
}

export const TripsContext = createContext<TripsValue | null>(null)

export function useTrips(): TripsValue {
  const value = useContext(TripsContext)
  if (!value) throw new Error('useTrips doit être appelé sous <TripsProvider>')
  return value
}
