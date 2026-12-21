import test from 'node:test'
import assert from 'node:assert/strict'
import { resolvedScheme } from './theme.js'

test('Lamplight follows the device unless a theme is chosen', () => {
  assert.equal(resolvedScheme('auto', true), 'dark')
  assert.equal(resolvedScheme('auto', false), 'light')
  assert.equal(resolvedScheme('dark', false), 'dark')
  assert.equal(resolvedScheme('light', true), 'light')
})
