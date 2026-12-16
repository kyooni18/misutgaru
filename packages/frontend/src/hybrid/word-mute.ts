/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { wordMuteView } from '../pages/settings/word-mute.mun';
import { defineMunIsland } from './mun-island.js';

export interface WordMuteInputs extends Record<string, unknown> {
	readonly initial: string;
	readonly heading: string;
	readonly description: string;
	readonly description2: string;
	readonly save: string;
}

export interface WordMuteServices {
	save(words: (string | string[])[]): void;
	invalidPattern(line: number, message: string): void;
}

export const wordMute = defineMunIsland<WordMuteInputs, WordMuteServices>(
	(inputs, context) => wordMuteView(inputs, context.services),
);

if (import.meta.hot) import.meta.hot.accept('../pages/settings/word-mute.mun', module => {
	if (!module) return;
	wordMute.replaceRender((inputs, context) => module.wordMuteView(inputs, context.services));
});
