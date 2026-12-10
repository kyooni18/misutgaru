/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { remoteCautionView } from '../components/MkRemoteCaution.mun';
import { defineMunIsland } from './mun-island.js';

export interface RemoteCautionInputs extends Record<string, unknown> {
	readonly href: string | null;
	readonly text: { readonly caution: string; readonly showOnRemote: string };
}

export const remoteCaution = defineMunIsland<RemoteCautionInputs>(inputs => remoteCautionView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkRemoteCaution.mun', module => {
	if (!module) return;
	remoteCaution.replaceRender(inputs => module.remoteCautionView(inputs));
});
