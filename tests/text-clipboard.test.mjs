// Reused from Akasha-WeChat clipboard regressions for the shared HTTP fallback.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../src/renderer/src/simple/shared/clipboard.js', import.meta.url), 'utf8').replace('export async', 'async');

function clipboardHarness({clipboard, commandSucceeds = true} = {}) {
  const calls = [];
  const field = {
    style: {},
    focus() { /* fake textarea focus */ },
    select() { calls.push(['select', this.value]); },
    remove() { calls.push(['remove']); },
  };
  const document = {
    createElement(tag) { assert.equal(tag, 'textarea'); return field; },
    activeElement: {focus() { calls.push(['restore focus']); }},
    body: {append(element) { assert.equal(element, field); }},
    execCommand(command) {
      calls.push(['command', command]);
      return commandSucceeds;
    },
  };
  const copy = vm.runInNewContext(source + '\ncopyMessageText', {
    navigator: {clipboard}, document,

  });
  return {copy, calls};
}

test('uses the Clipboard API when it accepts the write', async () => {
  const written = [];
  const {copy, calls} = clipboardHarness({clipboard: {
    async writeText(text) { written.push(text); },
  }});
  assert.equal(await copy('完整消息'), true);
  assert.deepEqual(written, ['完整消息']);
  assert.deepEqual(calls, []);
});

test('copies multiline text synchronously during an HTTP click without the Clipboard API', async () => {
  const {copy, calls} = clipboardHarness();
  const text = '第一行\n第二行 🧪';
  const result = copy(text);
  assert.deepEqual(calls, [['select', text], ['command', 'copy'], ['remove'], ['restore focus']]);
  assert.equal(await result, true);
});

test('uses the fallback after API denial and surfaces a refused copy', async () => {
  const {copy, calls} = clipboardHarness({
    clipboard: {async writeText() { throw new Error('Denied'); }},
    commandSucceeds: false,
  });
  assert.equal(await copy('附件.pdf'), false);
  assert.deepEqual(calls, [['select', '附件.pdf'], ['command', 'copy'], ['remove'], ['restore focus']]);
});
