// Copie les fichiers du Storage Supabase (pièces jointes des voyages) dans un dossier local,
// pour la sauvegarde avant déploiement (docs/SAUVEGARDES.md). La base ne contient que leurs
// métadonnées : sans cette copie, une restauration rendrait des pièces jointes vides.
//
//   node scripts/sauvegarde/storage.mjs <dossier> [bucket…]
//
// Variables : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (clé service, jamais dans l'app).
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/** Une entrée de liste du Storage est un dossier quand elle n'a pas d'id. */
export const isFolder = (entry) => entry.id === null || entry.id === undefined

/** Chemin local sûr : refuse les « .. » et les chemins absolus venus du serveur. */
export function safeJoin(root, bucket, path) {
  const parts = path.split('/').filter(Boolean)
  if (parts.some((p) => p === '..' || p === '.')) throw new Error(`chemin refusé : ${path}`)
  return join(root, bucket, ...parts)
}

async function call(url, key, path, init = {}) {
  const res = await fetch(`${url}/storage/v1/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} : ${res.status}`)
  return res
}

/** Tous les chemins d'un bucket, dossiers parcourus. */
export async function listAll(list, prefix = '') {
  const out = []
  for (let offset = 0; ; offset += 1000) {
    const page = await list(prefix, offset)
    for (const entry of page) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name
      if (isFolder(entry)) out.push(...(await listAll(list, path)))
      else out.push(path)
    }
    if (page.length < 1000) return out
  }
}

async function main() {
  const [root, ...asked] = process.argv.slice(2)
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!root || !url || !key) {
    console.error('usage : SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/sauvegarde/storage.mjs <dossier> [bucket…]')
    process.exit(2)
  }
  const buckets = asked.length > 0 ? asked : ['attachments']
  for (const bucket of buckets) {
    const list = async (prefix, offset) =>
      (await call(url, key, `object/list/${bucket}`, { method: 'POST', body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }) })).json()
    const paths = await listAll(list)
    for (const path of paths) {
      const res = await call(url, key, `object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`)
      const file = safeJoin(root, bucket, path)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, Buffer.from(await res.arrayBuffer()))
    }
    // Seulement des nombres dans le journal : le dépôt est public.
    console.log(`${bucket} : ${paths.length} fichier(s)`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
