/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { codeInlineView } from '../components/MkCodeInline.mun';
import { defineMunIsland } from './mun-island.js';

export interface CodeInlineInputs extends Record<string, unknown> {
	readonly code: string;
}

export const codeInline = defineMunIsland<CodeInlineInputs>(inputs => codeInlineView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkCodeInline.mun', module => {
	if (!module) return;
	codeInline.replaceRender(inputs => module.codeInlineView(inputs));
});
