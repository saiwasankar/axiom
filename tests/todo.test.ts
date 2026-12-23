import test from 'node:test'
import assert from 'node:assert/strict'
import { parseTodo } from '../lib/todo'
test('parses to-do chat commands', () => {
  assert.deepEqual(parseTodo('add call mom tomorrow'), { op: 'add', name: 'call mom', tomorrow: true })
  assert.deepEqual(parseTodo('rename gym to leg day'), { op: 'rename', name: 'gym', to: 'leg day' })
  assert.equal(parseTodo('hello'), null)
})
