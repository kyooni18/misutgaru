/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { headerActionsView } from '../components/global/MkPageHeader.actions.mun';
import { defineMunIsland } from './mun-island.js';
export interface HeaderAction {
 readonly key: number;
 readonly text: string;
 readonly icon: string;
 readonly highlighted?: boolean;
 readonly handler: (event: PointerEvent) => void;
}
export interface HeaderActionInputs extends Record<string, unknown> {
 readonly actions: readonly HeaderAction[];
 readonly buttonClass: string;
}
export interface HeaderActionServices {
 tooltip(text: string): (element: HTMLElement | null) => void;
}
export const headerActions = defineMunIsland<HeaderActionInputs, HeaderActionServices>((inputs, context) => headerActionsView(inputs, context.services));
if (import.meta.hot) import.meta.hot.accept('../components/global/MkPageHeader.actions.mun', module => {
 if (!module) return;
 headerActions.replaceRender((inputs, context) => module.headerActionsView(inputs, context.services));
});
