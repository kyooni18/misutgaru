<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<SearchMarker path="/settings/profiles" :label="i18n.ts._preferencesProfile.manageProfiles" :keywords="['profile', 'settings', 'preferences', 'manage']" icon="ti ti-settings-cog">
	<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</SearchMarker>
</template>

<script lang="ts" setup>
import type { ProfilesInputs, ProfilesServices } from '@/hybrid/profiles.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { deleteCloudBackup, listCloudBackups } from '@/preferences/utility.js';

const load = () => import('@/hybrid/profiles.js').then(m => m.profiles);
const report = (error: unknown) => console.error('Profiles island failed', error);
const backups = await listCloudBackups();
const inputs: ProfilesInputs = Object.freeze({
	names: Object.freeze(backups.map(backup => backup.name)),
	remove: i18n.ts.delete,
});
const services: ProfilesServices = {
	async remove(name) {
		try {
			await deleteCloudBackup(name);
			return true;
		} catch {
			return false;
		}
	},
};

definePage(() => ({
	title: i18n.ts._preferencesProfile.manageProfiles,
	icon: 'ti ti-settings-cog',
}));
</script>
