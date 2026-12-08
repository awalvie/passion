<script lang="ts">
	import type { Snippet } from 'svelte';
	import FormError from './FormError.svelte';
	import Pill from './Pill.svelte';

	// As tall as NavBar, so its pills sit where a back pill does. wide is the max
	// width of a page that is wide from lg, so the pills line up with its cards.
	let {
		title,
		cancel,
		cancelLabel = 'Cancel',
		saveLabel = 'Save',
		busyLabel = 'Saving…',
		replace = false,
		heading = 'h1',
		busy = false,
		disabled = false,
		error = '',
		form,
		wide,
		class: cls = '',
		aside,
		end
	}: {
		title: string;
		cancel: string | (() => void);
		cancelLabel?: string;
		saveLabel?: string;
		busyLabel?: string;
		replace?: boolean;
		heading?: 'h1' | 'h2' | 'p';
		busy?: boolean;
		disabled?: boolean;
		error?: string;
		form?: string;
		wide?: number;
		class?: string;
		aside?: Snippet;
		end?: Snippet;
	} = $props();
</script>

<div class="sticky top-0 z-30 bg-ground/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md {wide ? 'lg:px-0' : ''} {cls}">
	<div class="grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 {wide ? 'lg:mx-auto lg:px-8' : ''}" style:max-width={wide && `${wide}px`}>
		{#if typeof cancel === 'string'}
			<Pill class="justify-self-start" href={cancel} data-back data-sveltekit-replacestate={replace || undefined} data-sveltekit-noscroll={replace || undefined}>
				{cancelLabel}
			</Pill>
		{:else}
			<Pill class="justify-self-start" onclick={cancel}>{cancelLabel}</Pill>
		{/if}
		<svelte:element this={heading} class="truncate text-[15px] font-bold">{title}</svelte:element>
		<span class="flex items-center gap-4 justify-self-end">
			{@render aside?.()}
			{#if end}
				{@render end()}
			{:else}
				<Pill variant="tint" class="px-5" type="submit" {form} disabled={busy || disabled}>
					{busy ? busyLabel : saveLabel}
				</Pill>
			{/if}
		</span>
	</div>
	{#if error}<div class="pb-2"><FormError message={error} /></div>{/if}
</div>
