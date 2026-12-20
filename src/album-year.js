export function albumYear(album) {
  const year = Number(album?.year || String(album?.metadata?.release_date || '').slice(0,4))
  return Number.isInteger(year) && year >= 1000 && year <= 9999 ? year : null
}

export function albumTitle(album) {
  const year = albumYear(album)
  return (album?.name || '') + (year ? ' · ' + year : '')
}

// HA's get_library and search responses omit the year. Join one MA result
// page by URI, never by album name (different editions can share a title).
export async function fillAlbumYears(host,view,rows,offset) {
  const {m} = host
  const account = m.C.account
  const missing = rows.filter(t=>t.media_type==='album' && !albumYear(t))
  if (!account?.call || !missing.length) return
  try {
    const albums = view.query
      ? (await account.call('music/search',{search_query:view.query,media_types:['album'],
          library_only:!!view.local,limit:48})).albums
      : await account.call('music/albums/library_items',{order_by:'name',limit:rows.length,offset,summary:false})
    if (host.m!==m || m.C.account?.provider!==account.provider) return
    const years = new Map(albums.map(a=>[a.uri,albumYear(a)]))
    for (const album of missing) {
      const year = years.get(album.uri)
      if (year) album.year = year
    }
    if (m.S.mpTab==='library') host.queue()
  } catch { /* Missing metadata must not interrupt browsing. */ }
}

export async function fillAlbumYear(host,album) {
  const {m} = host
  const account = m.C.account
  const match = /^([^:]+):\/\/album\/(.+)$/.exec(album?.uri)
  if (!account?.call || !match || albumYear(album)) return
  try {
    const full = await account.call('music/albums/get',{
      provider_instance_id_or_domain:match[1]==='spotify'?account.provider:match[1],
      item_id:match[2],allow_update_metadata:false,
    })
    if (host.m!==m || m.C.account?.provider!==account.provider || !albumYear(full)) return
    album.year = albumYear(full)
    host.queue()
  } catch { /* The track list is still usable without a year. */ }
}
