import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asString, parseTags, validateRegistration, validateSnippet } from '../src/utils/validation.js'

test('asString only lets strings through', () => {
  assert.equal(asString('abc'), 'abc')
  assert.equal(asString(['a', 'b']), '')
  assert.equal(asString({ $ne: null }), '')
  assert.equal(asString(undefined), '')
})

test('parseTags trims, lower-cases, de-duplicates and caps the list', () => {
  assert.deepEqual(parseTags(' Node, node ,, CLI '), ['node', 'cli'])
  assert.deepEqual(parseTags(''), [])
  assert.equal(parseTags(Array.from({ length: 30 }, (_, i) => `tag${i}`).join(',')).length, 10)
  assert.equal(parseTags('x'.repeat(100))[0].length, 30)
})

test('validateSnippet requires language and code within limits', () => {
  assert.equal(validateSnippet({ language: 'js', code: 'x' }), null)
  assert.match(validateSnippet({ language: '', code: 'x' }), /required/)
  assert.match(validateSnippet({ language: 'x'.repeat(41), code: 'x' }), /Language/)
  assert.match(validateSnippet({ language: 'js', code: 'x'.repeat(10_001) }), /Code/)
})

test('validateRegistration checks length and confirmation', () => {
  const valid = { username: 'ada', password: 'long enough', confirmPassword: 'long enough' }

  assert.equal(validateRegistration(valid), null)
  assert.match(validateRegistration({ ...valid, username: '' }), /required/)
  assert.match(validateRegistration({ ...valid, password: 'short', confirmPassword: 'short' }), /at least 8/)
  assert.match(validateRegistration({ ...valid, confirmPassword: 'different!' }), /do not match/)
  assert.match(validateRegistration({ ...valid, password: 'x'.repeat(80), confirmPassword: 'x'.repeat(80) }), /longer than/)
})
