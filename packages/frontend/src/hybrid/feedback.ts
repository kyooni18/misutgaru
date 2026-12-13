/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { feedbackView } from '../components/global/MkFeedback.mun';
import { defineMunIsland } from './mun-island.js';

export interface FeedbackInputs extends Record<string, unknown> {
	readonly kind: 'empty' | 'notFound' | 'error' | 'loading';
	readonly text: string;
	readonly image?: string | null;
	readonly retry?: string;
	readonly compact?: boolean;
	readonly static?: boolean;
	readonly colored?: boolean;
}

export const feedback = defineMunIsland<FeedbackInputs>((inputs, context) => feedbackView(inputs, () => context.emit('retry')));
if (import.meta.hot) import.meta.hot.accept('../components/global/MkFeedback.mun', module => {
	if (module) feedback.replaceRender((inputs, context) => module.feedbackView(inputs, () => context.emit('retry')));
});
