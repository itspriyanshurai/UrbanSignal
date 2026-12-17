import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePagination } from './src/utils/pagination.js';

test('pagination defaults safely', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 12, skip: 0 });
});

test('pagination clamps limit and page', () => {
  assert.deepEqual(parsePagination({ page: '-3', limit: '500' }), { page: 1, limit: 50, skip: 0 });
});
