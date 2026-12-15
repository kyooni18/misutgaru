<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<SearchMarker path="/settings/email" :label="i18n.ts.email" :keywords="['email', 'address', 'announcement', 'notification']" icon="ti ti-mail">
	<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</SearchMarker>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { EmailNotificationType, EmailSettingsInputs, EmailSettingsServices } from '@/hybrid/email-settings.js';
import MunIsland from '@/components/MunIsland.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { ensureSignin } from '@/i.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { instance } from '@/instance.js';

const $i = ensureSignin();

const load = () => import('@/hybrid/email-settings.js').then(m => m.emailSettings);
const report = (error: unknown) => console.error('Email settings island failed', error);

// The island owns its edits; this snapshot only seeds it.
const inputs = computed<EmailSettingsInputs>(() => Object.freeze({
	enabled: instance.enableEmail,
	email: $i.email ?? '',
	emailVerified: !!$i.emailVerified,
	verificationSent: !!$i.email && !$i.emailVerified,
	receiveAnnouncement: $i.receiveAnnouncementEmail,
	types: Object.freeze($i.emailNotificationTypes as EmailNotificationType[]),
	text: Object.freeze({
		emailNotSupported: i18n.ts.emailNotSupported,
		emailAddress: i18n.ts.emailAddress,
		verificationEmailSent: i18n.ts.verificationEmailSent,
		emailVerified: i18n.ts.emailVerified,
		invalidEmail: i18n.ts.invalidValue,
		save: i18n.ts.save,
		receiveAnnouncement: i18n.ts.receiveAnnouncementFromInstance,
		emailNotification: i18n.ts.emailNotification,
		itsOn: i18n.ts.itsOn,
		itsOff: i18n.ts.itsOff,
		types: Object.freeze({
			mention: i18n.ts._notification._types.mention,
			reply: i18n.ts._notification._types.reply,
			quote: i18n.ts._notification._types.quote,
			follow: i18n.ts._notification._types.follow,
			receiveFollowRequest: i18n.ts._notification._types.receiveFollowRequest,
		}),
	}),
}));

const services: EmailSettingsServices = {
	async saveEmail(address) {
		const auth = await os.authenticateDialog();
		if (auth.canceled) return false;
		try {
			await os.apiWithDialog('i/update-email', {
				password: auth.result.password,
				token: auth.result.token,
				email: address,
			});
			return true;
		} catch {
			return false;
		}
	},
	setAnnouncement(value) {
		misskeyApi('i/update', { receiveAnnouncementEmail: value });
	},
	setTypes(types) {
		misskeyApi('i/update', { emailNotificationTypes: types });
	},
};

const headerActions = computed(() => []);

const headerTabs = computed(() => []);

definePage(() => ({
	title: i18n.ts.email,
	icon: 'ti ti-mail',
}));
</script>
