import assert from 'node:assert/strict'
import test from 'node:test'
import { applyBatch } from '../plugins/paidax-agent/batch.js'

const edit = (oldText, newText) => ({ oldText, newText })
test('match on the same original even when the first edit introduces another match', () => {
  assert.equal(
    applyBatch('a\r\nb\nc', [edit('a', 'b\nx'), edit('b\nc', 'C\nD')]),
    'b\r\nx\r\nC\nD',
  )
})
test('do not choose between ambiguous or overlapping matches', () => {
  assert.throws(() => applyBatch('aaa', [edit('aa', 'b')]), /not unique/)
  assert.throws(
    () => applyBatch('abcd', [edit('abc', 'x'), edit('cd', 'y')]),
    /overlaps/,
  )
  assert.throws(
    () => applyBatch('a b', [edit('a', 'x'), edit('missing', 'y')]),
    /edits\[1\]/,
  )
})
