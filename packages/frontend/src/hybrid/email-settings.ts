/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { emailSettingsView } from '../pages/settings/email.mun';
import { defineMunIsland } from './mun-island.js';

export type EmailNotificationType = 'mention' | 'reply' | 'quote' | 'follow' | 'receiveFollowRequest';

export interface EmailSettingsInputs extends Record<string, unknown> {
	readonly enabled: boolean;
	readonly email: string;
	readonly emailVerified: boolean;
	readonly verificationSent: boolean;
	readonly receiveAnnouncement: boolean;
	readonly types: readonly EmailNotificationType[];
	readonly text: EmailSettingsText;
}

export interface EmailSettingsText {
	readonly emailNotSupported: string;
	readonly emailAddress: string;
	readonly verificationEmailSent: string;
	readonly emailVerified: string;
	readonly invalidEmail: string;
	readonly save: string;
	readonly receiveAnnouncement: string;
	readonly emailNotification: string;
	readonly itsOn: string;
	readonly itsOff: string;
	readonly types: Readonly<Record<EmailNotificationType, string>>;
}

export interface EmailSettingsServices {
	/** Resolves true once the server accepted the address. */
	saveEmail(address: string): Promise<boolean>;
	setAnnouncement(value: boolean): void;
	setTypes(types: EmailNotificationType[]): void;
}

export const emailSettings = defineMunIsland<EmailSettingsInputs, EmailSettingsServices>(
	(inputs, context) => emailSettingsView(inputs, context.services),
);

if (import.meta.hot) import.meta.hot.accept('../pages/settings/email.mun', module => {
	if (!module) return;
	emailSettings.replaceRender((inputs, context) => module.emailSettingsView(inputs, context.services));
});
