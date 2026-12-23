import assert from 'node:assert/strict';
import test from 'node:test';
import { checkOutput } from './check-page.mjs';

test('accepts output at the 20% boundary and above', () => {
    assert.equal(checkOutput('a'.repeat(10), 'é'), '20.0% of input');
    assert.doesNotThrow(() => checkOutput('<p>Hello', '<p>Hello</p>'));
});

test('rejects output below 20% by UTF-8 byte length', () => {
    assert.throws(() => checkOutput('é'.repeat(5) + 'a', 'ab'), /below 20%/);
});

test('rejects blank output regardless of size', () => {
    assert.throws(() => checkOutput('<p>Hello', ''), /Empty/);
    assert.throws(() => checkOutput('<p>Hello', '  '), /Empty/);
});
