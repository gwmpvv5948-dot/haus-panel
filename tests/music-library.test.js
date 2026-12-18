import test from 'node:test'
import assert from 'node:assert/strict'
import { linkMusic, libraryAction, libraryView } from '../src/music-library.js'
const id = 'media_player.wohnzimmer'
const entity = 'media_player.wohnzimmer_music'
function mock() {
  const players = { [id]: { sonos: true } }
  const registry = [
    { entity_id: id, platform: 'sonos', device_id: 'speaker' },
    { entity_id: entity, platform: 'music_assistant', device_id: 'player', config_entry_id: 'ma' },
  ]
  const devices = [
    { id: 'speaker', identifiers: [['sonos', 'RINCON_1']] },
    { id: 'player', identifiers: [['music_assistant', 'pl1']] },
  ]
  linkMusic(players, registry, devices, { [id]: 'pl1' })
  const calls = []
  const album = { name: 'Beispiel', uri: 'library://album/1', media_type: 'album' }
  const host = {
    detail: ['media', id],
    queue() {},
    $() {
      return { value: 'Lied' }
    },
    m: { C: { players }, S: { online: true }, missing: () => false, esc: String },
    hass: {
      async callWS(q) {
        calls.push(q)
        if (q.type === 'media_player/browse_media')
          return { children: [{ title: 'Lied', media_content_id: 'spotify://track/123' }] }
        if (q.service === 'search') return { response: { albums: [album] } }
        return { response: { items: [album] } }
      },
      async callService(...args) {
        calls.push(args)
      },
    },
  }
  return { host, calls }
}
test('library, album contents, queue and playback use the mapped player', async () => {
  const { host, calls } = mock()
  await libraryAction(host, 'open')
  assert.equal(calls[0].service_data.config_entry_id, 'ma')
  await libraryAction(host, 'category', 'album')
  assert.match(libraryView(host.m), /Beispiel/)
  await libraryAction(host, 'browse', '0')
  assert.equal(calls.at(-1).entity_id, entity)
  assert.match(libraryView(host.m), /Lied/)
  for (const [action, enqueue] of [
    ['add', 'add'],
    ['next', 'next'],
    ['play', 'replace'],
  ]) {
    await libraryAction(host, action, '0')
    assert.deepEqual(calls.at(-1), [
      'music_assistant',
      'play_media',
      action === 'play'
        ? {
            entity_id: entity,
            media_id: 'library://album/1',
            start_item: 'spotify://track/123',
            shuffle: false,
            enqueue,
          }
        : { entity_id: entity, media_id: 'spotify://track/123', enqueue },
    ])
  }
})
test('search uses the catalog and offline players never redirect playback', async () => {
  const { host, calls } = mock()
  await libraryAction(host, 'open')
  await libraryAction(host, 'search')
  assert.equal(calls[1].service_data.name, 'Lied')
  assert.equal(calls[1].service, 'search')
  host.m.missing = (k) => k === entity
  await libraryAction(host, 'play', '0')
  assert.equal(calls.length, 2)
  assert.match(libraryView(host.m), /nicht erreichbar/)
})
test('liked songs opens the configured playlist directly before Playlists', async () => {
  const { host, calls } = mock()
  host.m.C.likedPlaylist = 'library://playlist/9'
  await libraryAction(host, 'open')
  assert.equal(calls[0].media_content_id, host.m.C.likedPlaylist)
  assert.equal(calls[0].entity_id, entity)
  assert.match(libraryView(host.m), /aria-label="Lieblingssongs"><svg .*fill="currentColor".*Playlists.*Lied/)
  await libraryAction(host, 'category', 'playlist')
  assert.equal(calls.at(-1).service_data.media_type, 'playlist')
})
test('albums use covers and songs stay in rows, including mixed search results', () => {
  const { host } = mock()
  const track = { media_type: 'track', name: 'Song' }
  const album = { media_type: 'album', name: 'Album' }
  const v = (host.m.S.library = { category: 'album', items: [album] })
  assert.match(libraryView(host.m), /ml-list ml-grid/)
  v.items = [track]
  v.collection = album
  assert.doesNotMatch(libraryView(host.m), /ml-grid/)
  v.collection = null
  for (const category of ['track', 'liked', 'queue']) {
    v.category = category
    assert.doesNotMatch(libraryView(host.m), /ml-grid/)
  }
  v.query = 'Test'
  v.items = [track, album]
  assert.match(libraryView(host.m), /<b>Song<\/b>.*ml-grid.*<b>Album<\/b>/)
})
test('liked songs start the ordered playlist at the selected track after paging', async () => {
  const { host, calls } = mock()
  host.m.C.likedPlaylist = 'library://playlist/9'
  host.hass.callWS = async () => ({
    children: Array.from({ length: 42 }, (_, i) => ({
      title: 'Song ' + i,
      media_content_id: 'spotify://track/' + i,
    })),
  })
  await libraryAction(host, 'open')
  await libraryAction(host, 'more')
  for (const action of ['add', 'next']) {
    await libraryAction(host, action, '33')
    assert.deepEqual(calls.at(-1)[2], {
      entity_id: entity,
      media_id: 'spotify://track/33',
      enqueue: action,
    })
  }
  await libraryAction(host, 'play', '33')
  assert.deepEqual(calls.at(-1)[2], {
    entity_id: entity,
    media_id: 'library://playlist/9',
    enqueue: 'replace',
    start_item: 'spotify://track/33',
    shuffle: false,
  })
})
for (const type of ['album', 'playlist']) {
  test(type + ' starts at the selected track or plays all in order', async () => {
    const { host, calls } = mock()
    const uri = 'spotify://' + type + '/abc'
    host.hass.callWS = async (q) =>
      q.type === 'media_player/browse_media'
        ? {
            children: [1, 2, 3].map((n) => ({
              title: String(n),
              media_content_id: 'spotify://track/' + n,
            })),
          }
        : { response: { items: [{ name: 'Test', media_type: type, uri }] } }
    await libraryAction(host, 'open')
    await libraryAction(host, 'browse', '0')
    await libraryAction(host, 'play', '1')
    const all = { entity_id: entity, media_id: uri, shuffle: false, enqueue: 'replace' }
    assert.deepEqual(calls.at(-1)[2], { ...all, start_item: 'spotify://track/2' })
    await libraryAction(host, 'open')
    await libraryAction(host, 'browse', '0')
    await libraryAction(host, 'play', 'collection')
    assert.deepEqual(calls.at(-1)[2], all)
  })
}
