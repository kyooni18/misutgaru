<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import type { PreferenceRestoreServices } from '@/hybrid/preference-restore.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { hideRestoreBackupSuggestion, restoreFromCloudBackup } from '@/preferences/utility.js';

const load = () => import('@/hybrid/preference-restore.js').then(m => m.preferenceRestore);
const inputs = Object.freeze({
	text: Object.freeze({ title: i18n.ts._preferencesBackup.backupFound, restore: i18n.ts.restore, skip: i18n.ts.skip }),
});
const services: PreferenceRestoreServices = Object.freeze({
	restore: () => { restoreFromCloudBackup(); },
	skip: () => { hideRestoreBackupSuggestion(); },
});

function report(error: unknown) {
	console.error(error);
}
</script>
