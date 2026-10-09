import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { markdownToHtml } from '../dist/index.js';

const fence = (source) => '```mermaid\n' + source + '\n```';
const html = markdownToHtml(fence('flowchart LR\nA-->B'));
const controller = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).find(body => body.includes('let queue=Promise.resolve(),nextId=0'));

test('Mermaid uses an icon button and embeds assets only when enabled and present', () => {
  assert.match(html, /data-mermaid-toggle[^>]*><svg class="action-icon switch-icon"/);
  assert.match(html, /<div class="code-toolbar">\s*<span class="code-language">mermaid<\/span><span class="mermaid-error" role="status" hidden><\/span>/);
  assert.match(html, /\.mermaid-error\{[^}]*color:var\(--fgColor-danger/);
  for (const value of [markdownToHtml('# Plain'), markdownToHtml(fence('A'), { mermaid: false })]) {
    assert.doesNotMatch(value, /data-mermaid-toggle|marksites-mermaid-/);
  }
  assert.match(markdownToHtml(fence('A'), { highlight: false }), /data-mermaid-toggle/);
});

function setup(sources, hidden = false) {
  const main = { hidden };
  const states = sources.map(source => {
    const label = { textContent: '' };
    const button = { querySelector: () => label, setAttribute() {}, addEventListener(type, callback) { this.click = callback; } };
    const code = { textContent: source, hidden: false };
    const panel = { hidden: true, innerHTML: '', setAttribute() {}, removeAttribute() {}, replaceChildren() { this.innerHTML = ''; }, querySelector() { return this.innerHTML ? {} : null; } };
    const error = { hidden: true, textContent: '' };
    const elements = { '[data-mermaid-toggle]': button, pre: code, '.mermaid-panel': panel, '.mermaid-error': error };
    return { label, button, code, panel, error, querySelector: selector => elements[selector], closest: () => main };
  });
  const calls = [];
  let notify;
  vm.runInNewContext(controller, {
    document: { body: { dataset: { theme: 'light', language: 'ja' } }, querySelectorAll: () => states },
    MutationObserver: class { constructor(callback) { notify = callback; } observe() {} },
    mermaid: { initialize() {}, async render(id, source) { calls.push({ id, source }); if (!source || source === 'invalid') throw new Error('Invalid diagram'); return { svg: '<svg></svg>' }; } },
  });
  return { states, calls, main, notify: () => notify([{ attributeName: 'data-document-view' }]) };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

test('draws diagrams by default, falls back only on errors, and preserves source through toggles', async () => {
  const { states, calls } = setup(['flowchart LR\nA-->B', 'invalid', '', 'flowchart LR\nA-->B']);
  await flush();
  assert.equal(calls.length, 4);
  assert.equal(new Set(calls.map(call => call.id)).size, 4);
  for (const index of [0, 3]) {
    const state = states[index];
    assert.equal(state.code.hidden, true);
    assert.equal(state.panel.hidden, false);
    assert.equal(state.label.textContent, 'コードを表示');
    assert.equal(state.error.hidden, true);
  }
  for (const index of [1, 2]) {
    assert.equal(states[index].code.hidden, false);
    assert.equal(states[index].panel.hidden, true);
    assert.equal(states[index].error.hidden, false);
    assert.equal(states[index].error.textContent, '無効なMermaid構文です');
  }
  const state = states[0];
  state.button.click();
  assert.equal(state.code.hidden, false);
  assert.equal(state.label.textContent, '図を表示');
  state.button.click();
  await flush();
  assert.equal(state.code.hidden, true);
  assert.equal(state.code.textContent, 'flowchart LR\nA-->B');
  assert.equal(calls.length, 4);
});

test('defers automatic rendering until the document preview is visible', async () => {
  const fixture = setup(['flowchart LR\nA-->B'], true);
  await flush();
  assert.equal(fixture.calls.length, 0);
  fixture.main.hidden = false;
  fixture.notify();
  await flush();
  assert.equal(fixture.calls.length, 1);
  assert.equal(fixture.states[0].code.hidden, true);
});
