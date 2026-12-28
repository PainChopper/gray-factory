import assert from 'node:assert/strict';
import test from 'node:test';
import { remarkTicketLinks } from './remarkTicketLinks.ts';

interface TestMdastNode {
  type: string;
  value?: string;
  url?: string;
  children?: TestMdastNode[];
}

function runPlugin(children: TestMdastNode[], currentTicketId = 'T0085', known: string[] = ['T0082', 'T0084', 'T0085']): TestMdastNode {
  const tree: TestMdastNode = {
    type: 'root',
    children,
  };
  remarkTicketLinks({
    currentTicketId,
    knownTicketIds: new Set(known),
  })(tree);
  return tree;
}

test('converts known Txxxx mentions in plain text while preserving boundaries', () => {
  const tree = runPlugin([
    {
      type: 'paragraph',
      children: [{ type: 'text', value: 'See T0082, AT0084, T0084A, T00840, 20261214T0084, t0084, and T0084.' }],
    },
  ]);

  assert.deepStrictEqual(tree.children![0].children, [
    { type: 'text', value: 'See ' },
    { type: 'link', url: 'ticket://T0082?tab=ticket', children: [{ type: 'text', value: 'T0082' }] },
    { type: 'text', value: ', AT0084, T0084A, T00840, 20261214T0084, t0084, and ' },
    { type: 'link', url: 'ticket://T0084?tab=ticket', children: [{ type: 'text', value: 'T0084' }] },
    { type: 'text', value: '.' },
  ]);
});

test('converts known Txxxx mentions inside inlineCode nodes', () => {
  const tree = runPlugin([
    {
      type: 'paragraph',
      children: [
        { type: 'inlineCode', value: 'T0082' },
        { type: 'text', value: ' and ' },
        { type: 'inlineCode', value: 'prefix T0084 suffix' },
      ],
    },
  ]);

  assert.deepStrictEqual(tree.children![0].children, [
    { type: 'link', url: 'ticket://T0082?tab=ticket', children: [{ type: 'text', value: 'T0082' }] },
    { type: 'text', value: ' and ' },
    { type: 'inlineCode', value: 'prefix ' },
    { type: 'link', url: 'ticket://T0084?tab=ticket', children: [{ type: 'text', value: 'T0084' }] },
    { type: 'inlineCode', value: ' suffix' },
  ]);
});

test('targets ?tab=report for .../OUT/..._report.md paths in both text and inlineCode', () => {
  const tree = runPlugin([
    {
      type: 'paragraph',
      children: [
        {
          type: 'text',
          value: 'Compare T0082 with MAIL/ANALYST/OUT/T0082_20261215-0034_ANALYST_board-task-links_report.md and MAIL/CODER/IN/T0084_20261215-0117_CODER_board-link-index.md.',
        },
        {
          type: 'inlineCode',
          value: 'MAIL\\CODER\\OUT\\T0084_20261215-0117_CODER_board-link-index_report.md',
        },
      ],
    },
  ]);

  assert.deepStrictEqual(tree.children![0].children, [
    { type: 'text', value: 'Compare ' },
    { type: 'link', url: 'ticket://T0082?tab=ticket', children: [{ type: 'text', value: 'T0082' }] },
    { type: 'text', value: ' with MAIL/ANALYST/OUT/' },
    { type: 'link', url: 'ticket://T0082?tab=report', children: [{ type: 'text', value: 'T0082' }] },
    { type: 'text', value: '_20261215-0034_ANALYST_board-task-links_report.md and MAIL/CODER/IN/' },
    { type: 'link', url: 'ticket://T0084?tab=ticket', children: [{ type: 'text', value: 'T0084' }] },
    { type: 'text', value: '_20261215-0117_CODER_board-link-index.md.' },
    { type: 'inlineCode', value: 'MAIL\\CODER\\OUT\\' },
    { type: 'link', url: 'ticket://T0084?tab=report', children: [{ type: 'text', value: 'T0084' }] },
    { type: 'inlineCode', value: '_20261215-0117_CODER_board-link-index_report.md' },
  ]);
});

test('skips fenced code blocks, existing links, linkReferences, definitions, and raw HTML', () => {
  const originalNodes: TestMdastNode[] = [
    { type: 'code', value: 'T0082 and MAIL/CODER/OUT/T0084_report.md' },
    { type: 'link', url: 'https://example.com/T0082', children: [{ type: 'text', value: 'See T0082' }] },
    { type: 'linkReference', children: [{ type: 'text', value: 'Ref T0084' }] },
    { type: 'definition', url: 'https://example.com', children: [{ type: 'text', value: 'Def T0082' }] },
    { type: 'html', value: '<a href="#T0082">T0082</a>' },
  ];
  const snapshot = structuredClone(originalNodes);

  const tree = runPlugin(originalNodes);
  assert.deepStrictEqual(tree.children, snapshot);
});

test('skips self-references, unknown ticket numbers, and empty known sets', () => {
  const paragraph: TestMdastNode = {
    type: 'paragraph',
    children: [
      { type: 'text', value: 'Self T0085, unknown T9999, valid T0082.' },
      { type: 'inlineCode', value: 'T0085' },
      { type: 'inlineCode', value: 'T9999' },
    ],
  };

  const tree = runPlugin([paragraph], 'T0085', ['T0082', 'T0085']);
  assert.deepStrictEqual(tree.children![0].children, [
    { type: 'text', value: 'Self T0085, unknown T9999, valid ' },
    { type: 'link', url: 'ticket://T0082?tab=ticket', children: [{ type: 'text', value: 'T0082' }] },
    { type: 'text', value: '.' },
    { type: 'inlineCode', value: 'T0085' },
    { type: 'inlineCode', value: 'T9999' },
  ]);

  const untouched = runPlugin([{ type: 'paragraph', children: [{ type: 'text', value: 'T0082' }] }], 'T0085', []);
  assert.deepStrictEqual(untouched.children![0].children, [{ type: 'text', value: 'T0082' }]);
});
