<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
구름 (cloud): the timeline is the one root view and never changes. Every
other destination opens over it: a window on wide screens, a floating sheet
with a progressive blur on phones (see MkWindow). Navigation inside a window
stays in that window, since each page window has its own router.
-->
<template>
<XUniversal/>
</template>

<script lang="ts" setup>
import XUniversal from './universal.vue';
import * as os from '@/os.js';
import { mainRouter } from '@/router.js';

const ROOT = '/';

mainRouter.navHook = (path): boolean => {
	if (mainRouter.resolve(path)?.route.path === ROOT) return false;
	os.pageWindow(path);
	return true;
};

// A deep link (shared URL, reload on a page) still lands on the timeline,
// with the requested page opened over it.
const initial = mainRouter.getCurrentFullPath();
if (mainRouter.currentRoute.value.path !== ROOT) {
	mainRouter.replaceByPath(ROOT);
	os.pageWindow(initial);
}
</script>
