<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { RemoteCautionInputs } from '@/hybrid/remote-caution.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	href?: string;
}>();

const load = () => import('@/hybrid/remote-caution.js').then(m => m.remoteCaution);
const report = (error: unknown) => console.error('Remote caution island failed', error);

const inputs = computed<RemoteCautionInputs>(() => Object.freeze({
	href: props.href ?? null,
	text: Object.freeze({ caution: i18n.ts.remoteUserCaution, showOnRemote: i18n.ts.showOnRemote }),
}));
</script>
