import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILTIN_TOPICS, topicCatalog, topicForTag, topicMatches, topicTagPath } from './topicCatalog.js'

test('a tag resolves to its topic by name or alias, case and spacing ignored', () => {
  const catalog = topicCatalog([], [{ tags: ['Prayer life'] }], [], [])
  assert.equal(topicForTag(catalog, ' grace ').key, 'system:grace')
  assert.equal(topicForTag(catalog, 'Apostle  Paul').key, 'system:paul')
  assert.equal(topicForTag(catalog, 'prayer life').key, 'tag:prayer life')
  assert.equal(topicForTag(catalog, 'nothing like this'), null)
  assert.equal(topicForTag(catalog, ''), null)
  assert.equal(topicTagPath('Church & State'), '/topics?tag=Church%20%26%20State')
})

test('topicMatches finds topics by name or alias, prefix matches first', () => {
  const personal = [{ key: 'personal:1', name: 'Grace in suffering', aliases: [] }]
  const topics = [...BUILTIN_TOPICS, ...personal]
  const names = topicMatches(topics, 'grace').map(t => t.name)
  assert.equal(names[0], 'Grace')
  assert.ok(names.includes('Grace in suffering'))
  assert.equal(topicMatches(topics, 'apostle').map(t => t.name)[0], 'Paul')
  assert.deepEqual(topicMatches(topics, 'g'), [])
  assert.ok(topicMatches(topics, 'e', 3).length === 0)
  assert.ok(topicMatches(topics, 'th', 3).length <= 3)
})
