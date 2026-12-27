import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {CHARACTERS,RELATIONSHIPS,findCharacter,filterCharacters,characterContext,characterRelations,characterAtlas,characterSearchRows,characterCapture,characterMarkdown,familyTree,portraitInfo,readCharacterSaved,saveCharacterSaved,guidedRef,contemporaries} from '../src/lib/characterModel.js'
import {referencePages,EVENTS} from '../src/lib/atlasModel.js'
import {PORTRAIT_SHEETS} from '../src/data/characters/catalog.js'
import {parseInductiveAnchor} from '../src/lib/inductiveModel.js'
test('curated character IDs and primary Scripture are valid; all Atlas kings retained',()=>{
 assert.equal(CHARACTERS.length,108)
 assert.equal(new Set(CHARACTERS.map(p=>p.id)).size,108)
 for(const p of CHARACTERS){assert.ok(p.refs.length,p.id);for(const r of p.refs)assert.ok(referencePages(r).length,p.id+': '+r);assert.ok(parseInductiveAnchor(guidedRef(p.refs[0])).pages.length,p.id)}
 assert.equal(CHARACTERS.filter(p=>p.atlasId).length,43)
 for(const p of CHARACTERS.filter(p=>p.atlasId))assert.ok(EVENTS.some(e=>e.id===p.atlasId))
 assert.equal(filterCharacters({nation:'Judah',role:'Royal ruler'}).length,20)
 assert.ok(filterCharacters({nation:'Judah',role:'Royal ruler'}).some(p=>p.id==='judah-athaliah'))
})
test('alias and contextual matching preserves ambiguous identities',()=>{
 assert.equal(filterCharacters({query:'Azariah'}).find(p=>p.name==='Uzziah').id,'judah-uzziah')
 assert.ok(characterSearchRows('1 Kings 22:51–53').some(r=>r.id==='character:israel-ahaziah'))
 const name=characterContext('','Saul')
 assert.ok(name.find(p=>p.id==='paul').ambiguous)
 assert.ok(name.find(p=>p.id==='united-monarchy-saul').ambiguous)
 const profile=characterContext('2 Chronicles 33:10–13','Manasseh')[0]
 assert.equal(profile.id,'judah-manasseh');assert.equal(profile.match,'reference and name')
 assert.equal(characterContext('','unrelated word').length,0)
})
test('source-linked family tree and historical dates are not duplicated',()=>{
 for(const r of RELATIONSHIPS){assert.ok(findCharacter(r.from));assert.ok(findCharacter(r.to));assert.ok(r.refs.every(x=>referencePages(x).length))}
 const tree=familyTree('judah-manasseh')
 assert.ok(tree.ancestors.flat().some(x=>x.person.name==='Hezekiah'))
 assert.ok(tree.descendants.flat().some(x=>x.person.name==='Josiah'))
 assert.ok(characterRelations('judah-manasseh').some(x=>x.label==='Child'&&x.person.name==='Amon'))
 const atlas=characterAtlas(findCharacter('judah-hezekiah'));assert.ok(atlas.events.some(x=>x.id==='hezekiah-campaign'));assert.ok(atlas.artifacts.some(x=>x.id==='sennacherib-prism'))
 assert.ok(characterAtlas(findCharacter('paul')).routes.some(r=>r.id==='paul-first'))
 assert.ok(contemporaries(findCharacter('judah-manasseh')).every(x=>x.match==='Overlapping proposed reigns'||!x.person.atlasId))
})
test('48 original portraits have unique valid sprite placements and static files',()=>{
 assert.equal(PORTRAIT_SHEETS.flat().length,48);assert.equal(new Set(PORTRAIT_SHEETS.flat()).size,48)
 for(const id of PORTRAIT_SHEETS.flat()){assert.ok(findCharacter(id));const p=portraitInfo(id);assert.ok(p.x>=0&&p.x<=3&&p.y>=0&&p.y<=3);assert.ok(existsSync(new URL('../public'+p.url,import.meta.url)))}
 assert.equal(portraitInfo('jesus'),null)
})
test('capture and export distinguish sourced profile from AI output, settings are owner scoped',()=>{
 const p=findCharacter('judah-manasseh'),c=characterCapture(p,'https://example.test')
 assert.equal(c.fields.resource_url,'https://example.test/characters/judah-manasseh')
 assert.match(c.fields.body,/2 Chronicles 33/)
 assert.match(characterMarkdown(p),/Hezekiah/)
 const ai=characterCapture(p,'https://example.test',{finding:'Check the text.',mode:'Research',question:'Why?'})
 assert.match(ai.fields.body,/AI suggestion — unverified/);assert.ok(ai.fields.tags.includes('ai-unverified'))
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 assert.equal(saveCharacterSaved('a',{favorites:[p.id],recent:[],hidden:[],hideAll:false},storage),true)
 assert.deepEqual(readCharacterSaved('a',storage).favorites,[p.id])
 assert.deepEqual(readCharacterSaved('b',storage).favorites,[])
})
