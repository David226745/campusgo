// Unit tests for reading the number of pages of a PDF (Print screen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdfPageCount } from '../src/utils/pdfPages.js';

// A tiny but valid-looking PDF body with `n` page objects
const pdfWithPages = (n) =>
  '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
  `2 0 obj << /Type /Pages /Kids [] /Count ${n} >> endobj\n` +
  Array.from({ length: n }, (_, i) => `${i + 3} 0 obj << /Type /Page /Parent 2 0 R >> endobj\n`).join('') +
  '%%EOF';

test('counts the page objects', () => {
  assert.equal(pdfPageCount(pdfWithPages(1)), 1);
  assert.equal(pdfPageCount(pdfWithPages(12)), 12);
});

test('"/Type /Pages" (the page tree) is not counted as a page', () => {
  assert.equal(pdfPageCount('%PDF-1.7 << /Type /Pages /Count 0 >> << /Type/Page >> << /Type/Page >>'), 2);
});

test('falls back to the page tree count when the pages are compressed', () => {
  assert.equal(pdfPageCount('%PDF-1.5 2 0 obj << /Type /Pages /Kids [4 0 R] /Count 37 >> endobj'), 37);
  assert.equal(pdfPageCount('%PDF-1.5 2 0 obj << /Count 8 /Kids [4 0 R] /Type /Pages >> endobj'), 8);
});

test('unknown or not a PDF gives 0', () => {
  assert.equal(pdfPageCount(''), 0);
  assert.equal(pdfPageCount('PK\u0003\u0004 word document'), 0);
  assert.equal(pdfPageCount('%PDF-1.7 (everything compressed)'), 0);
});
