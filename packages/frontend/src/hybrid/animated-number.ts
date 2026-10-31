/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { namedArguments } from '@mun-ui/core';
import { AnimatedNumber } from '../components/MkAnimatedNumber.mun';
import { defineMunIsland } from './mun-island.js';

export interface NumberInputs extends Record<string, unknown> {
	value: number;
}
export interface NumberServices {
	format(value: number): string;
}

export const animatedNumber = defineMunIsland<NumberInputs, NumberServices>(
	({ value }, { services }) => AnimatedNumber(namedArguments({ value, format: services.format })),
);

if (import.meta.hot) {
	import.meta.hot.accept('../components/MkAnimatedNumber.mun', module => {
		if (module) animatedNumber.replaceRender(({ value }, { services }) =>
			module.AnimatedNumber(namedArguments({ value, format: services.format })));
	});
}
