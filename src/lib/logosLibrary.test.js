import test from 'node:test'
import assert from 'node:assert/strict'
import { bibleBooksFrom, logosCoverUrl, classifyLogosResource, commentarySubFor, logosBookRow, logosFilingName, logosOpenUrl, naturalName, parseCsv, parseLogosExport } from './logosLibrary.js'
import { LIBRARY_TAXONOMY, SHELF_TAXONOMY, shelfSubcategory, sortShelfOrder } from './shelfLabels.js'

const HEADER = 'Resource ID,Metadata Version,Metadata Language,Title,Logos Title,Abbreviated Title,Logos Abbreviated Title,Resource Type,Edition,Authors,My Tags,Community Tags,My Rating,Community Rating,Publishers,Publication Date,Electronic Publication Date,Series,Subjects,Languages,File Name,File Version,Last Updated,License'
const res = (fields) => ({ 'Resource ID': 'LLS:X', Title: 'Untitled', 'Resource Type': 'Monograph', Authors: '', 'Community Tags': '', Subjects: '', Languages: 'English', ...fields })

test('CSV parser handles quotes, commas and doubled quotes', () => {
  assert.deepEqual(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\n'), [['a', 'b, c', 'say "hi"'], ['1', '2', '3']])
})

test('parses a Logos export, skipping duplicate resource IDs', () => {
  const row = 'LLS:EEC09SA,2026,English,1 & 2 Samuel,1 & 2 Samuel,EEC 1-2Sa,EEC 1-2Sa,Bible Commentary,,"Hoffner, Harry A., Jr.","",commentary; 2-samuel; 1-samuel,,3.7,Logos,2015,2015,Evangelical Exegetical Commentary,Bible. O.T. 1 Samuel--Commentaries.,English,EEC09SA.logos4,x,y,Temporary'
  const { resources, error } = parseLogosExport(`﻿${HEADER}\n${row}\n${row}\n`)
  assert.equal(error, '')
  assert.equal(resources.length, 1)
  assert.equal(resources[0].Authors, 'Hoffner, Harry A., Jr.')
})

test('rejects a file that is not a Logos export', () => {
  assert.match(parseLogosExport('title,author\nA,B').error, /Missing columns/)
})

test('a two-book commentary files under the first book', () => {
  assert.deepEqual(bibleBooksFrom({ tags: ['commentary', '2-samuel', '1-samuel'] }), ['1sam', '2sam'])
  assert.deepEqual(classifyLogosResource(res({ 'Resource Type': 'Bible Commentary', 'Community Tags': 'commentary; 2-samuel; 1-samuel' })), { category: 'comm', subcategory: '1sam' })
})

test('commentary groups match the physical shelf groups', () => {
  assert.equal(commentarySubFor(['1cor', '2cor']), 'cor')
  assert.equal(commentarySubFor(['phil', 'col', 'phlm']), 'phil_phlm')
  assert.equal(commentarySubFor(['nah', 'hab', 'zeph']), 'nah_zeph')
  assert.equal(commentarySubFor(['matt', 'mark', 'luke', 'john']), 'whole')
  assert.equal(commentarySubFor(['1pet', '2pet', 'jude']), '1pet')
})

test('a commentary with no book goes on the whole-Bible shelf', () => {
  assert.deepEqual(classifyLogosResource(res({ 'Resource Type': 'Bible Commentary', Title: 'Word Studies in the New Testament' })), { category: 'comm', subcategory: 'whole' })
})

test('Bibles file by version; original-language texts apart', () => {
  assert.equal(classifyLogosResource(res({ 'Resource Type': 'Bible', Title: 'The Holy Bible: English Standard Version' })).subcategory, 'esv')
  assert.equal(classifyLogosResource(res({ 'Resource Type': 'Bible', Title: 'The New King James Version' })).subcategory, 'nkjv')
  assert.equal(classifyLogosResource(res({ 'Resource Type': 'Bible', Title: 'Biblia Hebraica Stuttgartensia', Languages: 'Hebrew' })).subcategory, 'original')
  assert.equal(classifyLogosResource(res({ 'Resource Type': 'Bible', Title: 'Berean Standard Bible' })).subcategory, 'other')
})

test('resource types without a physical shelf get Logos-only places', () => {
  assert.deepEqual(classifyLogosResource(res({ 'Resource Type': 'Lexicon' })), { category: 'bib', subcategory: 'lexicons' })
  assert.deepEqual(classifyLogosResource(res({ 'Resource Type': 'Journal' })), { category: 'per', subcategory: 'journals' })
  assert.deepEqual(classifyLogosResource(res({ 'Resource Type': 'Manual', 'Community Tags': 'documentation; dataset' })), { category: 'tools', subcategory: 'software' })
})

test('monographs file by subject', () => {
  assert.deepEqual(classifyLogosResource(res({ Subjects: 'Eschatology' })), { category: 'doct', subcategory: 'last_things' })
  assert.deepEqual(classifyLogosResource(res({ Subjects: 'Apologetics' })), { category: 'apol', subcategory: 'general' })
  assert.deepEqual(classifyLogosResource(res({ Title: 'Wisdom from Above: A Study in James' })), { category: 'comm', subcategory: 'jas' })
  assert.deepEqual(classifyLogosResource(res({ 'Resource Type': 'Collected Work', Title: 'Come and Welcome, to Jesus Christ', 'Community Tags': 'puritan' })), { category: 'lit', subcategory: 'collected' })
})

test('filing names: surname, or a corporate author whole', () => {
  assert.equal(logosFilingName(res({ Authors: 'MacArthur, John F., Jr.' })), 'MACARTHUR')
  assert.equal(logosFilingName(res({ Authors: 'American Bible Society' })), 'AMERICAN BIBLE SOCIETY')
  assert.equal(logosFilingName(res({ Authors: '', Publishers: 'Crossway Books' })), 'CROSSWAY')
  assert.equal(naturalName('MacArthur, John F., Jr.'), 'John F. MacArthur Jr.')
})

test('every classification is a valid Library pair and shelf order works across physical and Logos', () => {
  const row = logosBookRow(res({ 'Resource ID': 'LLS:EEC09SA', 'Resource Type': 'Bible Commentary', 'Community Tags': '1-samuel', Authors: 'Hoffner, Harry A., Jr.' }), 'u')
  assert.equal(row.format, 'logos')
  assert.ok(shelfSubcategory(row.shelf_category, row.shelf_subcategory))
  const sorted = sortShelfOrder([{ id: 'j', title: 'J', ...row, shelf_category: 'per', shelf_subcategory: 'journals' }, { id: 'c', title: 'C', ...row }, { id: 'b', title: 'B', shelf_category: 'bible', shelf_subcategory: 'esv', shelf_author: 'CROSSWAY' }])
  assert.deepEqual(sorted.map(b => b.id), ['b', 'c', 'j'])
})

test('physical taxonomy is unchanged; Library taxonomy adds Logos shelves', () => {
  assert.equal(SHELF_TAXONOMY.length, 12)
  assert.ok(!SHELF_TAXONOMY.find(c => c.key === 'comm').subs.some(s => s.key === 'whole'))
  assert.equal(LIBRARY_TAXONOMY.find(c => c.key === 'comm').subs[0].key, 'whole')
  assert.deepEqual(LIBRARY_TAXONOMY.slice(-2).map(c => c.code), ['PER', 'TOOLS'])
})

test('Open in Logos link', () => {
  assert.equal(logosOpenUrl({ logos_resource_id: 'LLS:EEC09SA' }), 'https://ref.ly/logosres/eec09sa')
})

test('cover image link from the resource ID', () => {
  assert.equal(logosCoverUrl('LLS:EEC09SA'), 'https://covers.logoscdn.com/lls_eec09sa/cover.jpg')
  assert.equal(logosCoverUrl('LLS:53.10.53'), 'https://covers.logoscdn.com/lls_53.10.53/cover.jpg')
  assert.equal(logosCoverUrl(''), null)
})
