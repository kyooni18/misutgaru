/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { modalBackdropView } from '@/components/MkModalBackdrop.mun';
import { defineMunIsland } from './mun-island.js';

export type ModalBackdropInputs = {
	/** Where the blur is strongest, as a fraction of the viewport. */
	readonly origin: { readonly x: number; readonly y: number };
	readonly width: number;
	readonly height: number;
	readonly strength: number;
	readonly amount: number;
	readonly fadeMs: number;
};

export const modalBackdrop = defineMunIsland<ModalBackdropInputs>(inputs => modalBackdropView(inputs));
if (import.meta.hot) {
	import.meta.hot.accept('../components/MkModalBackdrop.mun', module => {
		if (module) modalBackdrop.replaceRender(inputs => module.modalBackdropView(inputs));
	});
}
