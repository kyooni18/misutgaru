<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import type { InstanceMuteInputs, InstanceMuteServices } from '@/hybrid/instance-mute.js';
import MunIsland from '@/components/MunIsland.vue';
import { ensureSignin } from '@/i.js';
import { i18n } from '@/i18n.js';
import * as os from '@/os.js';

const load = () => import('@/hybrid/instance-mute.js').then(m => m.instanceMute);
const report = (error: unknown) => console.error('Instance mute island failed', error);

const inputs: InstanceMuteInputs = Object.freeze({
	initial: ensureSignin().mutedInstances.join('\n'),
	title: i18n.ts._instanceMute.title,
	heading: i18n.ts._instanceMute.heading,
	description: i18n.ts._instanceMute.instanceMuteDescription,
	description2: i18n.ts._instanceMute.instanceMuteDescription2,
	save: i18n.ts.save,
});

const services: InstanceMuteServices = {
	async save(mutedInstances) {
		try {
			await os.apiWithDialog('i/update', { mutedInstances });
			return true;
		} catch {
			return false;
		}
	},
};
</script>
