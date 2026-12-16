/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { expect, test, vi } from 'vitest';
import { wordMute } from '@/hybrid/word-mute.js';
import { createSnapshotChannel } from '@/hybrid/contracts.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('word mute rejects invalid patterns and preserves spaces inside valid patterns', async () => {
	const host = document.createElement('div');
	const save = vi.fn();
	const invalidPattern = vi.fn();
	const inputs = createSnapshotChannel(Object.freeze({
		initial: '', heading: 'Words', description: 'One rule per line', description2: '', save: 'Save',
	}));
	const dispose = wordMute.mount(host, {
		inputs, services: { save, invalidPattern }, signal: new AbortController().signal, emit: () => {},
	});
	try {
		const editor = host.querySelector('textarea')!;
		const button = host.querySelector('button')!;
		editor.value = ' foo bar \n\n/[/i';
		editor.dispatchEvent(new Event('input'));
		await flush();
		button.click();
		await flush();
		expect(invalidPattern).toHaveBeenCalledWith(2, expect.any(String));
		expect(save).not.toHaveBeenCalled();
		expect(button.disabled).toBe(false);

		editor.value = ' foo bar \n\n /two words/i ';
		editor.dispatchEvent(new Event('input'));
		await flush();
		button.click();
		await flush();
		expect(save).toHaveBeenCalledWith([['foo', 'bar'], '/two words/i']);
		expect(button.disabled).toBe(true);
	} finally {
		dispose();
	}
});
