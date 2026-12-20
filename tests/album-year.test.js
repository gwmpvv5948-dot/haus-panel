import test from 'node:test'
import assert from 'node:assert/strict'
import {albumTitle,albumYear,fillAlbumYears} from '../src/album-year.js'
import {libraryView} from '../src/music-library.js'

test('album year uses release metadata and omits invalid years',()=>{
  assert.equal(albumTitle({name:'Test',year:0}),'Test')
  assert.equal(albumYear({year:'unknown'}),null)
  assert.equal(albumTitle({name:'Test',metadata:{release_date:'1997-03-04'}}),'Test · 1997')
})

for (const query of ['','Band']) test('album years are joined by URI for '+(query?'search':'library'),async()=>{
  const items=['a','b','c'].map(key=>({uri:'library://album/'+key,media_type:'album',name:'Same'}))
  const albums=[{...items[1],year:2009},{...items[0],year:2001}]
  const view={query,category:'album',items}
  const calls=[]
  const account={call:async(cmd,args)=>{calls.push([cmd,args]);return query?{albums}:albums}}
  const m={S:{library:view,mpTab:'library'},C:{account},esc:String}
  await fillAlbumYears({m,queue(){}},view,items,60)
  assert.equal(calls.length,1)
  assert.equal(calls[0][0],query?'music/search':'music/albums/library_items')
  if(!query)assert.equal(calls[0][1].offset,60)
  assert.deepEqual(items.map(i=>i.year),[2001,2009,undefined])
  assert.equal(libraryView(m).match(/<time>/g).length,2)
  view.collection=items[0]
  assert.match(libraryView(m),/Same · 2001/)
})
