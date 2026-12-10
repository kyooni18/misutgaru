<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import type { ReloadSuggestionInputs, ReloadSuggestionServices } from '@/hybrid/reload-suggestion.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { shouldSuggestReload } from '@/utility/reload-suggest.js';
import { unisonReload } from '@/utility/unison-reload.js';

const load = () => import('@/hybrid/reload-suggestion.js').then(m => m.reloadSuggestion);
const report = (error: unknown) => console.error('Reload suggestion island failed', error);

const inputs: ReloadSuggestionInputs = Object.freeze({
	text: Object.freeze({ title: i18n.ts.reloadRequiredToApplySettings, reload: i18n.ts.reload, skip: i18n.ts.skip }),
});

const services: ReloadSuggestionServices = Object.freeze({
	reload() {
		unisonReload();
	},
	skip() {
		shouldSuggestReload.value = false;
	},
});
</script>
