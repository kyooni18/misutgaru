/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test, vi } from 'vitest';
import { NoteEntityService } from '@/core/entities/NoteEntityService.js';
import { requestBatchContext } from '@/misc/request-batch-context.js';

describe('NoteEntityService poll packing', () => {
	test('hydrates nested poll votes with batched repository loads', async () => {
		const polls = { findBy: vi.fn().mockResolvedValue([
			{ noteId: 'one', choices: ['a', 'b'], votes: [2, 1], multiple: false, expiresAt: null },
			{ noteId: 'two', choices: ['x', 'y'], votes: [1, 3], multiple: true, expiresAt: null },
		]) };
		const votes = { find: vi.fn().mockResolvedValue([
			{ noteId: 'one', userId: 'me', choice: 1 },
			{ noteId: 'two', userId: 'me', choice: 0 },
			{ noteId: 'two', userId: 'me', choice: 1 },
		]) };
		const service = new NoteEntityService({} as never, {} as never, {} as never, {} as never, {} as never, polls as never, votes as never, {} as never, {} as never);
		const input = { id: 'one', poll: {}, renote: { id: 'two', poll: {} } } as never;

		const result = await requestBatchContext.run(() => service.withMyPollVotes(input, 'me'));

		expect(polls.findBy).toHaveBeenCalledTimes(1);
		expect(votes.find).toHaveBeenCalledTimes(1);
		expect(result.poll?.choices.map(choice => choice.isVoted)).toEqual([false, true]);
		expect(result.renote?.poll?.choices.map(choice => choice.isVoted)).toEqual([true, true]);
	});

	test('uses preloaded poll and vote hints without querying', async () => {
		const polls = { findBy: vi.fn() };
		const votes = { find: vi.fn() };
		const service = new NoteEntityService({} as never, {} as never, {} as never, {} as never, {} as never, polls as never, votes as never, {} as never, {} as never);
		const populate = Reflect.get(service, 'populatePoll') as (note: unknown, user: string, hint: unknown) => Promise<{ choices: { isVoted: boolean }[] }>;
		const result = await populate({ id: 'one' }, 'me', {
			poll: { choices: ['a', 'b'], votes: [2, 1], multiple: false, expiresAt: null },
			votes: [{ choice: 1 }],
		});

		expect(polls.findBy).not.toHaveBeenCalled();
		expect(votes.find).not.toHaveBeenCalled();
		expect(result.choices.map(choice => choice.isVoted)).toEqual([false, true]);
	});
});
