import { useClient } from '../client'
import { relativeTime } from '../lib/time'
import { useLiveQuery } from '../sync/useSync'
import { Avatar } from '../ui/Avatar'
import { describeActivity } from './activity'
import { fetchLatestBy } from './queries'
import { useHousehold } from './useHousehold'
import type { Member } from './queries'

/** Sous la salutation : ce que l'autre vient de faire (« Auriane a coché Lait · il y a 12 min »), s'il y a moins de 24 h. */
export function PartnerNews({ partner }: { partner: Member }) {
  const client = useClient()
  const { household } = useHousehold()
  const query = useLiveQuery({
    tables: ['activity_log'],
    queryKey: ['activity', household.id, 'dernier', partner.profile.id],
    // Au-delà de 24 h, la nouvelle n'en est plus une : rien sous la salutation.
    queryFn: async () => {
      const entry = await fetchLatestBy(client, household.id, partner.profile.id)
      return entry && Date.now() - new Date(entry.created_at).getTime() <= 86_400_000 ? entry : null
    },
  })
  const entry = query.data
  if (!entry) return null
  return (
    <p className="mt-2 flex max-w-full items-center gap-2 self-start rounded-lg bg-surface-2 py-1 pr-3 pl-1 text-sm text-ink-2">
      <Avatar
        name={partner.profile.display_name}
        chosenInitials={partner.profile.initials}
        emoji={partner.profile.avatar_emoji}
        slot={partner.slot}
        className="size-6 text-[9px]"
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <b className="font-semibold text-ink">{partner.profile.display_name}</b> {describeActivity(entry)} ·{' '}
        <span className="text-ink-3">{relativeTime(entry.created_at)}</span>
      </span>
    </p>
  )
}
