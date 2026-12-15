/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test, vi } from 'vitest';
import { emailSettings } from '@/hybrid/email-settings.js';
import type { EmailSettingsInputs, EmailSettingsServices } from '@/hybrid/email-settings.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const text = new Proxy({}, { get: (_, key) => key === 'types' ? new Proxy({}, { get: (__, type) => String(type) }) : String(key) });

function mountIsland(services: EmailSettingsServices, overrides: Partial<EmailSettingsInputs> = {}) {
	const host = document.createElement('div');
	document.body.append(host);
	const snapshot = Object.freeze({
		enabled: true, email: 'a@example.com', emailVerified: true, verificationSent: false,
		receiveAnnouncement: false, types: ['mention'], text, ...overrides,
	}) as EmailSettingsInputs;
	const dispose = emailSettings.mount(host, {
		inputs: { getSnapshot: () => snapshot, subscribe: () => () => {} },
		services, signal: new AbortController().signal, emit: () => {},
	} as never);
	return { host, dispose };
}

describe('email settings island', () => {
	test('saves an edited address through the service and hides Save afterwards', async () => {
		const services = { saveEmail: vi.fn(async () => true), setAnnouncement: vi.fn(), setTypes: vi.fn() };
		const { host, dispose } = mountIsland(services);
		const input = host.querySelector('input')!;
		expect(host.querySelector('button[type="submit"]')).toBeNull();

		input.value = 'b@example.com';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await flush();
		host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
		await flush();

		expect(services.saveEmail).toHaveBeenCalledWith('b@example.com');
		expect(host.querySelector('button[type="submit"]')).toBeNull();
		dispose();
	});

	test('switches send the full ordered type list', async () => {
		const services = { saveEmail: vi.fn(), setAnnouncement: vi.fn(), setTypes: vi.fn() };
		const { host, dispose } = mountIsland(services);
		host.querySelector<HTMLButtonElement>('#email-type-follow')!.click();
		await flush();
		host.querySelector<HTMLButtonElement>('#email-type-mention')!.click();
		await flush();
		host.querySelector<HTMLButtonElement>('#email-announcement')!.click();
		await flush();

		expect(services.setTypes.mock.calls).toEqual([[['mention', 'follow']], [['follow']]]);
		expect(services.setAnnouncement).toHaveBeenCalledWith(true);
		expect(host.querySelector('#email-type-follow')!.getAttribute('aria-checked')).toBe('true');
		dispose();
	});
});
