import { useCallback, useEffect, useRef, useState } from 'react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { ChevronDown, ChevronRight, ChevronUp, Ellipsis, Plus, Wallet } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useNow } from '@/core/hooks/useNow'
import { useHousehold } from '@/core/household/useHousehold'
import { ScreenHeader } from '@/core/layout/ScreenHeader'
import { ConnectionBanner, LiveBadge } from '@/core/sync/ConnectionStatus'
import { cn } from '@/core/lib/cn'
import { relativeTime } from '@/core/lib/time'
import { Button } from '@/core/ui/Button'
import { Nazar } from '@/core/ui/Nazar'
import { confettiShower } from '@/core/celebrate/fx'
import { Skeleton } from '@/core/ui/Skeleton'
import { Toast } from '@/core/ui/Toast'
import { Avatar } from '@/core/ui/Avatar'
import { GroupRow } from '@/core/checklist/GroupRow'
import { ItemRow } from '@/core/checklist/ItemRow'
import { asPriority } from '@/core/checklist/priority'
import { UrgentBlock } from '@/core/checklist/PriorityControls'
import { childrenOf, topLevel, withChildren } from '@/core/checklist/tree'
import { ItemSheet } from './components/ItemSheet'
import { ListOptionsSheet, NewListSheet } from './components/ListSheets'
import { describeAdd } from './components/describeAdd'
import { QuickAdd } from './components/QuickAdd'
import { cartItems, frequent, pickList, remainingByList, sectionsFor, urgentItems, type Item, type ShoppingData, type ShoppingList } from './model'
import { labelKey, parseQuickAdd } from '@/core/checklist/parse'
import { useShopping } from './useShopping'

const LAST_LIST_KEY = 'oho.courses.liste'

function readLastList(): string | null {
  try {
    return localStorage.getItem(LAST_LIST_KEY)
  } catch {
    return null
  }
}

function rememberList(id: string) {
  try {
    localStorage.setItem(LAST_LIST_KEY, id)
  } catch {
    // Stockage indisponible (navigation privée) : on rouvrira la liste par défaut.
  }
}

/** L'écran Courses : la liste choisie, ses rayons, le panier et l'ajout rapide. */
export function ListScreen() {
  const { data, isPending, isError, refetch } = useShopping()
  const { listId } = useParams()
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()

  if (isPending) {
    return (
      <>
        <ScreenHeader title="Courses" />
        <Skeleton label="Chargement des listes…" className="px-5 py-4" rows={5} />
      </>
    )
  }
  if (isError || !data) {
    return (
      <>
        <ScreenHeader title="Courses" />
        <div className="flex flex-col items-start gap-3 px-5 py-6">
          <p className="text-ink-2">Les listes ne se sont pas chargées. Vérifie la connexion puis réessaie.</p>
          <Button onClick={refetch}>Réessayer</Button>
        </div>
      </>
    )
  }

  const list = pickList(data.lists, listId ?? readLastList())
  if (!list) {
    return (
      <>
        <ScreenHeader title="Courses" />
        <div className="flex flex-col items-start gap-4 px-5 py-6">
          <p className="text-ink-2">Aucune liste pour l’instant. Commencez par l’épicerie.</p>
          <Button onClick={() => setCreating(true)}>
            <Plus size={18} aria-hidden="true" />
            Nouvelle liste
          </Button>
        </div>
        <NewListSheet
          open={creating}
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false)
            navigate(`/courses/liste/${id}`, { replace: true })
          }}
        />
      </>
    )
  }
  return <ListView key={list.id} list={list} data={data} />
}

function ListView({ list, data }: { list: ShoppingList; data: ShoppingData }) {
  const { catalog, pending, updatedAt, error, dismissError, addEntries, toggle, restoreChecks, clearChecked, removeItem, restoreItems } = useShopping()
  const { me, members, memberById, activations } = useHousehold()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<Item | null>(null)
  const [options, setOptions] = useState(false)
  const [creating, setCreating] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [announce, setAnnounce] = useState('')
  // Un seul geste annulable à la fois : le suivant remplace la barre (et rend le précédent définitif).
  const [toast, setToast] = useState<{ id: number; message: string; undo?: () => void } | null>(null)
  const toastSeq = useRef(0)
  const offer = (message: string, undo?: () => void) => setToast({ id: ++toastSeq.current, message, undo })
  const closeToast = useCallback(() => setToast(null), [])
  // Les lignes arrivent et repartent en glissant (auto-animate respecte le mouvement réduit).
  const [animated] = useAutoAnimate<HTMLUListElement>({ duration: 220 })

  useEffect(() => rememberList(list.id), [list.id])

  const items = data.items.filter((i) => i.checklist_id === list.id)
  const toBuy = topLevel(items).filter((i) => !i.checked)
  const cart = cartItems(items)
  const urgent = urgentItems(toBuy)
  const sections = sectionsFor(toBuy.filter((i) => asPriority(i.priority) < 2), data.categories)
  const categoryName = new Map(data.categories.map((c) => [c.id, c.name]))
  const counts = remainingByList(data.items)
  const exclude = new Set(toBuy.map((i) => labelKey(i.label)))
  const suggestions = toBuy.length === 0 ? frequent(catalog, exclude) : []
  const lastChecked = cart.length === 0 ? null : cart[0]

  const add = (entries: Parameters<typeof addEntries>[1], parentId: string | null = null) => {
    const result = addEntries(list.id, entries, parentId)
    const message = describeAdd(result)
    setAnnounce(message)
    if (!message) return
    const { addedIds, restoredIds } = result
    // « Annuler » : les nouveaux articles sont supprimés (suppression douce), les ressortis retournent au panier.
    offer(
      message,
      addedIds.length + restoredIds.length > 0
        ? () => {
            for (const item of data.items) {
              if (addedIds.includes(item.id)) removeItem(item)
              else if (restoredIds.includes(item.id) && !item.checked) toggle(item)
            }
            setAnnounce('Ajout annulé')
          }
        : undefined,
    )
  }
  const toggleWithUndo = (item: Item) => {
    const previous = toggle(item)
    if (previous.length === 0) return
    const group = previous.some((p) => p.id !== item.id)
    // Le geste inverse : on rend aux lignes touchées leur état d'avant.
    offer(
      group ? (item.checked ? `${item.label} décochée` : `${item.label} : tout est pris`) : `« ${item.label} » ${item.checked ? 'décoché' : 'coché'}`,
      () => {
        restoreChecks(previous)
        setAnnounce(`« ${item.label} » remis comme avant`)
      },
    )
  }
  const row = (item: Item) =>
    item.is_group ? (
      <GroupRow
        key={item.id}
        group={item}
        items={childrenOf(items, item.id)}
        pending={pending}
        onToggleGroup={() => toggleWithUndo(item)}
        onToggle={toggleWithUndo}
        onEdit={setEditing}
        onAdd={(text) => add(parseQuickAdd(text), item.id)}
      />
    ) : (
      <ItemRow key={item.id} item={item} pending={pending.has(item.id)} onToggle={() => toggleWithUndo(item)} onEdit={() => setEditing(item)} />
    )
  const clearWithUndo = () => {
    // Une sous-liste finie part avec ses éléments ; « Annuler » les remet tous.
    const cleared = cart.flatMap((i) => withChildren(items, i))
    clearChecked(list.id)
    setCartOpen(false)
    setAnnounce('Panier vidé')
    offer(`${cart.length} article${cart.length > 1 ? 's' : ''} retiré${cart.length > 1 ? 's' : ''} du panier`, () => {
      restoreItems(cleared)
      setAnnounce('Panier remis')
    })
  }
  // « Auriane fait les courses » : l'autre a coché ici il y a moins de 30 minutes.
  const now = useNow()
  const [params] = useSearchParams()
  const shopper = (() => {
    const recent = items
      .filter((i) => i.checked && i.checked_at && i.checked_by && i.checked_by !== me?.profile.id && now - new Date(i.checked_at).getTime() < 30 * 60_000)
      .sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? ''))[0]
    return recent ? memberById(recent.checked_by) : undefined
  })()
  // Liste finie : tout est dans le panier. On dit qui l'a finie et combien chacun a pris.
  const finished = toBuy.length === 0 && cart.length > 0
  // La liste vient d'être finie sous nos yeux (pas à l'ouverture) : une pluie de confettis (C9).
  const wasFinished = useRef<boolean | null>(null)
  useEffect(() => {
    if (!data) return
    if (wasFinished.current === false && finished) confettiShower()
    wasFinished.current = finished
  }, [finished, data])
  const finisher = lastChecked ? memberById(lastChecked.checked_by) : undefined
  const pair = members.slice(0, 2)
  // « Courses finies, dépense prête » : un simple lien vers Dépenses (aucun import entre outils).
  const expensesOn = activations.some((a) => a.tool_key === 'expenses' && a.enabled)
  const expenseLink = `/depenses/nouvelle?${new URLSearchParams({
    titre: `Courses · ${list.name}`,
    categorie: 'shopping',
    note: cart.map((i) => i.label).join(', '),
  }).toString()}`

  return (
    <div className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-bottom))] flex-col">
      <ScreenHeader
        title={list.name}
        actions={
          <>
          <LiveBadge />
          <button
            type="button"
            onClick={() => setOptions(true)}
            aria-label="Options de la liste"
            className="flex size-11 items-center justify-center rounded-pill text-ink hover:bg-surface-2"
          >
            <Ellipsis size={22} />
          </button>
          </>
        }
      />
      <ConnectionBanner updatedAt={updatedAt} />

      <nav
        aria-label="Listes de courses"
        className="flex items-end gap-5 overflow-x-auto border-b border-rule px-5 [mask-image:linear-gradient(to_right,black_85%,transparent)] pr-10"
      >
        {data.lists.map((l) => (
          <Link viewTransition
            key={l.id}
            to={`/courses/liste/${l.id}`}
            replace
            aria-current={l.id === list.id ? 'page' : undefined}
            className={cn(
              'relative flex min-h-11 min-w-11 flex-none items-center justify-center gap-1 text-[15px] font-semibold transition-colors',
              'after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-pill after:transition-colors',
              l.id === list.id ? 'text-ink after:bg-accent-ink' : 'text-ink-3 after:bg-transparent hover:text-ink-2',
            )}
          >
            {l.name}
            <sup className="relative -top-1 font-mono text-[10.5px] font-normal text-ink-3 tabular-nums">
              {counts.get(l.id) ?? 0}
            </sup>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setCreating(true)}
          aria-label="Nouvelle liste"
          className="mb-0.5 flex size-11 flex-none items-center justify-center rounded-pill text-ink-3 hover:bg-surface-2"
        >
          <Plus size={18} aria-hidden="true" className={cn('transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.3,1.4)]', creating && 'rotate-[135deg]')} />
        </button>
      </nav>

      {shopper ? (
        <p className="oho-toast mx-5 mb-2 flex items-center gap-2 rounded-md bg-accent-tint px-4 py-2 text-sm text-accent-ink">
          <span className="size-2 flex-none animate-[oho-breathe_2s_ease-in-out_infinite] rounded-pill bg-accent-ink" aria-hidden="true" />
          <span>
            <b className="font-semibold">{shopper.profile.display_name} fait les courses</b> : ce que tu ajoutes apparaît sur sa liste.
          </span>
        </p>
      ) : null}

      {error ? (
        <div role="alert" className="mx-5 mb-2 flex items-center gap-3 rounded-md bg-bad-tint px-4 py-3 text-bad">
          <p className="flex-1 text-sm">{error}</p>
          <button type="button" onClick={dismissError} className="min-h-11 px-2 text-sm font-semibold">
            Fermer
          </button>
        </div>
      ) : null}

      <div className="flex-1 pb-4">
        {toBuy.length === 0 ? (
          <div className="flex flex-col items-start px-5 pt-8 pb-6 text-left">
            <Nazar follow className="mb-4 size-14" />
            <p className="font-mono text-[11px] tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
              {finished ? 'Liste finie' : 'Liste vide'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[var(--ls-head)] text-ink">
              {finished ? 'Tout y est !' : 'Rien à acheter'}
            </h2>
            <div className="my-3.5 h-px w-7 bg-rule-strong" aria-hidden="true" />
            <p className="text-ink-2">
              {finished
                ? 'Le frigo vous dit merci.'
                : suggestions.length > 0
                  ? 'Vos achats habituels, en un geste :'
                  : 'Ajoutez des articles avec le champ du bas, séparés par des virgules.'}
            </p>
            {finished && expensesOn ? (
              <Link viewTransition
                to={expenseLink}
                className="mt-4 flex min-h-12 w-full items-center gap-3 rounded-lg border border-accent-ink/30 bg-accent-tint px-4 text-accent-ink"
              >
                <Wallet size={20} aria-hidden="true" />
                <span className="flex flex-1 flex-col py-2">
                  <b className="font-semibold">Noter la dépense</b>
                  <span className="text-sm text-ink-2">Titre et articles déjà remplis, il reste le montant.</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            ) : null}
            {suggestions.length > 0 ? (
              <ul className="mt-3 w-full divide-y divide-rule border-y border-rule" aria-label="Achats fréquents">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => add([{ label: s.label, quantity: null, priority: 0 }])}
                      className="flex min-h-11 w-full items-center gap-2 text-left text-ink hover:text-accent-ink"
                    >
                      <Plus size={15} className="text-accent-ink" aria-hidden="true" />
                      {s.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <>
            {urgent.length > 0 ? (
              <UrgentBlock title="Il en manque vraiment" count={urgent.length}>
                {urgent.map((item) =>
                  item.is_group ? (
                    row(item)
                  ) : (
                  <ItemRow
                    key={item.id}
                    item={item}
                    pending={pending.has(item.id)}
                    context={item.category_id ? categoryName.get(item.category_id) : null}
                    hidePriority
                    onToggle={() => toggleWithUndo(item)}
                    onEdit={() => setEditing(item)}
                  />
                  ),
                )}
              </UrgentBlock>
            ) : null}
            {sections.map((section) => (
              <section key={section.category?.id ?? 'sans-rayon'} aria-label={section.category?.name ?? 'Sans rayon'}>
                <h2 className="px-4 pt-3.5 pb-1 font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
                  {section.category?.name ?? 'Sans rayon'}
                </h2>
                <ul ref={animated}>
                  {section.items.map(row)}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>

      <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] z-10 flex flex-col">
        {cart.length > 0 ? (
          <div className="relative bg-surface-2">
            {finished ? (
              <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
                <span className="flex">
                  {pair.map((m, i) => (
                    <Avatar
                      key={m.profile.id}
                      name={m.profile.display_name}
                      chosenInitials={m.profile.initials}
                      emoji={m.profile.avatar_emoji}
                      slot={m.slot}
                      className={cn('ring-2 ring-surface-2', i > 0 && '-ml-2')}
                    />
                  ))}
                </span>
                <p className="flex-1 text-sm text-ink-2">
                  {finisher ? (
                    <>
                      Finie par{' '}
                      <b className="font-semibold text-ink">{finisher.profile.id === me?.profile.id ? 'toi' : finisher.profile.display_name}</b>
                    </>
                  ) : (
                    'Tout est dans le panier'
                  )}
                </p>
                <span className="rounded-pill bg-ok-tint px-2.5 py-1 text-xs font-semibold text-ok">Finie</span>
                {/* Quelques points aux couleurs de vous deux, une seule fois. */}
                <span className="pointer-events-none absolute inset-x-0 top-0 flex justify-around" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className={cn('oho-confetti size-1.5 rounded-full', i % 2 ? 'bg-person-b' : 'bg-person-a')}
                      style={{ animationDelay: `${i * 70}ms` }}
                    />
                  ))}
                </span>
              </div>
            ) : null}
            <div className="flex min-h-14 items-center gap-2 pr-2 pl-2">
              <button
                type="button"
                onClick={() => setCartOpen((o) => !o)}
                aria-expanded={cartOpen}
                aria-controls="panier"
                className="flex min-h-12 flex-1 items-center gap-2 rounded-md px-2 text-left text-[15px] text-ink-2"
              >
                {cartOpen ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronUp size={18} aria-hidden="true" />}
                <span>
                  <b className="font-semibold text-ink">Dans le panier</b> · {cart.length}
                </span>
              </button>
              <Button
                variant="secondary"
                className="min-h-11 bg-surface px-4 text-sm"
                onClick={clearWithUndo}
              >
                Vider les cochés
              </Button>
            </div>
            {cartOpen ? (
              <div id="panier" className="max-h-[40dvh] overflow-y-auto pb-2">
                <ul aria-label="Dans le panier">
                  {cart.map(row)}
                </ul>
                {lastChecked?.checked_at ? (
                  <p className="px-4 pt-1 text-sm text-ink-3">
                    Dernier coché par {memberById(lastChecked.checked_by)?.profile.display_name ?? 'quelqu’un'} ·{' '}
                    {relativeTime(lastChecked.checked_at)}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        <QuickAdd
          catalog={catalog}
          categories={data.categories}
          exclude={exclude}
          placeholder={list.is_default ? 'Ajouter : lait, œufs, pain…' : 'Ajouter un article…'}
          onAdd={add}
          autoFocus={params.get('ajouter') === '1'}
        />
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>

      {toast ? (
        <Toast
          key={toast.id}
          message={toast.message}
          actionLabel={toast.undo ? 'Annuler' : undefined}
          onAction={toast.undo}
          onDone={closeToast}
        />
      ) : null}

      <ItemSheet
        item={editing}
        childCount={editing ? childrenOf(data.items, editing.id).length : 0}
        categories={data.categories}
        onClose={() => setEditing(null)}
        onRemoved={(item) => {
          setAnnounce(`« ${item.label} » supprimé`)
          const removed = withChildren(data.items, item)
          offer(`« ${item.label} » supprimé`, () => {
            restoreItems(removed)
            setAnnounce(`« ${item.label} » remis`)
          })
        }}
      />
      <ListOptionsSheet
        list={list}
        open={options}
        onClose={() => setOptions(false)}
        onRemoved={() => {
          setOptions(false)
          navigate('/courses', { replace: true })
        }}
      />
      <NewListSheet
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false)
          navigate(`/courses/liste/${id}`, { replace: true })
        }}
      />
    </div>
  )
}
