/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { namedArguments } from '@mun-ui/core';
import { Counter } from './Counter.mun';
import { defineMunIsland } from '../../src/hybrid/mun-island.ts';
export const counter = defineMunIsland((inputs, context) => Counter(namedArguments({ value: inputs.value, notify: context.emit })));
if (import.meta.hot) {
  import.meta.hot.accept('./Counter.mun', module => {
    if (module) counter.replaceRender((inputs, context) => module.Counter(namedArguments({ value: inputs.value, notify: context.emit })));
  });
}
