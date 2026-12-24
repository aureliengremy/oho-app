import { useHousehold } from '@/core/household/useHousehold'
import { lookOf } from './categories'
import type { AgendaEvent } from './model'

/** La catégorie, l'icône et qui, pour un événement : les membres de l'espace servent à reconnaître les prénoms. */
export function useLook() {
  const { members } = useHousehold()
  const people = members.map((m) => ({ id: m.profile.id, name: m.profile.display_name, initials: m.profile.initials }))
  return (event: AgendaEvent) => {
    const look = lookOf(event.title, people)
    // Un seul prénom : son avatar ; aucun ou les deux : c'est pour vous deux.
    const who = look.who.length === 1 ? members.filter((m) => m.profile.id === look.who[0]) : members.slice(0, 2)
    return { ...look, members: who }
  }
}
