import test from 'node:test'
import assert from 'node:assert/strict'
import {RECORDS,PLACES,EVENTS,PERIODS,TRACKS,ROUTES,ARTIFACTS,SOURCES,findRecord,findPlace,referencePages,atlasContextRecords,atlasSearchResults,filteredAtlasRecords,relatedPlaces,recordUrl,referenceLinks,eventDate,trackLayout,timelineSpan,fitPoints,clampBounds,zoomBounds,readAtlasSaved,writeAtlasSaved,atlasCapture,REGIONAL_BOUNDS} from '../src/lib/atlasModel.js'
import geography from '../src/data/atlas/physical.json' with {type:'json'}

test('atlas records have stable unique IDs, valid references, sourced records and valid map coordinates',()=>{
 assert.equal(new Set(RECORDS.map(r=>r.id)).size,RECORDS.length)
 assert.ok(PLACES.length>=100)
 assert.ok(EVENTS.length>=70)
 assert.ok(ARTIFACTS.length>=7)
 for(const r of RECORDS){
   assert.ok(r.name&&r.description&&r.certainty,r.id)
   assert.ok(r.periods.every(id=>PERIODS.some(p=>p.id===id)),r.id)
   for(const ref of r.refs)assert.ok(referencePages(ref).length,r.name+': '+ref)
   for(const id of r.sources||[])assert.ok(SOURCES[id],r.name+': '+id)
   if(r.type==='place'){assert.equal(r.point.length,2);assert.ok(r.point.every(Number.isFinite));assert.ok(r.source.startsWith('https:'))}
   if(r.type==='event'){assert.ok(TRACKS.includes(r.track));assert.ok(r.start===null&&r.end===null||r.start<=r.end);assert.equal(relatedPlaces(r).length,r.places.length)}
 }
 for(const route of ROUTES){assert.ok(route.places.every(findPlace));assert.ok(route.refs.every(r=>referencePages(r).length))}
 assert.ok(geography.land.length>0&&geography.lakes.length>0&&geography.rivers.length>0)
})
test('chapter context and bookless popup integration return relevant records rather than guessing',()=>{
 const matches=atlasContextRecords('2 Chronicles 33')
 assert.ok(matches.some(r=>r.name==='Manasseh'&&r.match==='reference'))
 assert.ok(matches.some(r=>r.name==='Amon'))
 assert.ok(atlasContextRecords('2 Chronicles 20').some(r=>r.name==='Mount Seir'))
 assert.ok(atlasContextRecords('','The writer mentions Manasseh and Jerusalem.').some(r=>r.name==='Manasseh'&&r.match==='name'))
 assert.deepEqual(atlasContextRecords('Obadiah 99:1'),[])
 assert.ok(atlasSearchResults('Mesha').some(r=>r.title==='Mesha Stele'))
 assert.ok(atlasSearchResults('2 Kings 18:13').some(r=>r.title==='Sennacherib Prism'))
 const dest=new URL(recordUrl(findRecord('judah-manasseh')),'https://example.org')
 assert.equal(dest.searchParams.get('view'),'timeline')
 assert.equal(dest.searchParams.get('item'),'judah-manasseh')
 assert.match(referenceLinks(['2 Chronicles 29–32'])[0].label,/start/)
})
test('period, certainty, favorites and passage filters compose',()=>{
 assert.ok(filteredAtlasRecords({period:'divided'}).some(r=>r.name==='Uzziah'))
 assert.ok(!filteredAtlasRecords({period:'divided'}).some(r=>r.name==='Paul’s first missionary journey'))
 const filtered=filteredAtlasRecords({period:'christ',certainty:'disputed',type:'place'})
 assert.ok(filtered.some(r=>r.name==='Bethsaida'))
 assert.ok(filtered.every(r=>r.certainty==='disputed'&&r.type==='place'))
 assert.deepEqual(filteredAtlasRecords({favorites:true,saved:['dan']}).map(r=>r.id),['dan'])
 assert.ok(filteredAtlasRecords({reference:'Acts 17'}).some(r=>r.id==='berea'))
})
test('timeline has both monarchies, overlapping reigns occupy separate lanes, and undated events stay off the absolute scale',()=>{
 const events=EVENTS.filter(r=>r.periods.includes('divided'))
 const span=timelineSpan('divided',events)
 assert.deepEqual(span,[-931,-586])
 const tracks=trackLayout(events,span)
 const judah=tracks.find(t=>t.name==='Judah'), israel=tracks.find(t=>t.name==='Israel')
 assert.ok(judah.entries.length>=19&&israel.entries.length>=19)
 const man=judah.entries.find(r=>r.event.name==='Manasseh'),hez=judah.entries.find(r=>r.event.name==='Hezekiah')
 assert.notEqual(man.lane,hez.lane)
 assert.ok(tracks.every(t=>t.entries.every(e=>e.event.start!==null&&e.left>=0&&e.left<=100)))
 assert.match(eventDate(findRecord('judah-manasseh')),/696–642 BC/)
 assert.match(eventDate(findRecord('exodus')),/Relative/)
})
test('map extent, pan/zoom and selected location bounds remain valid',()=>{
 const fitted=fitPoints([findPlace('jerusalem').point,findPlace('samaria').point])
 assert.ok(fitted[0]<35.2&&fitted[2]>35.23)
 assert.deepEqual(clampBounds([NaN,2,3,4]),REGIONAL_BOUNDS.wide)
 assert.ok(zoomBounds(fitted,.5)[2]-zoomBounds(fitted,.5)[0]<fitted[2]-fitted[0])
 assert.ok(clampBounds([0,0,90,90]).every((v,i)=>v===REGIONAL_BOUNDS.wide[i]))
})
test('bookmarks and views are isolated by signed-in account; malformed storage is harmless',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}
 assert.equal(writeAtlasSaved('alice',{favorites:['dan'],views:[{name:'My view',state:{view:'map',period:'divided'}}]},storage),true)
 assert.deepEqual(readAtlasSaved('alice',storage).favorites,['dan'])
 assert.deepEqual(readAtlasSaved('bob',storage),{favorites:[],views:[]})
 assert.equal(writeAtlasSaved('alice',{}, {setItem(){throw Error('denied')}}),false)
})
test('captures use existing resource note format and retain both evidence and stable deep link',()=>{
 const r=findRecord('mesha-stele'),capture=atlasCapture(r,'https://bereanstudydesk.app')
 assert.equal(capture.kind,'atlas')
 assert.equal(capture.fields.note_type,'resource')
 assert.match(capture.fields.body,/Louvre/)
 assert.match(capture.fields.body,/2 Kings 3/)
 assert.match(capture.fields.resource_url,/\/atlas\?view=archaeology&item=mesha-stele/)
 assert.equal(capture.noteReady,true)
})
