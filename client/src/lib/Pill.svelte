<script lang="ts">
	import type { Snippet } from 'svelte';
	import { haptic as tick } from './haptics';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'surface' | 'tint' | 'well' | 'ink';

	let {
		variant = 'surface',
		href,
		icon,
		haptic = false,
		class: extra = '',
		children,
		...rest
	}: {
		variant?: Variant;
		href?: string;
		icon?: Snippet;
		haptic?: boolean;
		class?: string;
		children: Snippet;
	} & Omit<HTMLButtonAttributes, 'children' | 'class'> &
		Omit<HTMLAnchorAttributes, 'children' | 'class' | 'href'> = $props();

	const looks: Record<Variant, string> = {
		surface: 'bg-surface text-ink shadow-card-sm',
		tint: 'bg-tint text-on-tint shadow-tint',
		well: 'bg-well text-ink shadow-card-sm',
		ink: 'bg-ink text-ground'
	};

	const cls = $derived(
		`inline-flex h-11 max-w-full items-center justify-center gap-1.5 rounded-full text-[15px] font-bold whitespace-nowrap active:opacity-80 disabled:opacity-50 ${icon ? 'pr-4 pl-2.5' : 'px-4'} ${looks[variant]} ${extra}`
	);
</script>

{#if href}
	<a {...rest as HTMLAnchorAttributes} {href} class={cls}>{#if icon}{@render icon()}{/if}{@render children()}</a>
{:else}
	<button type="button" {...rest as HTMLButtonAttributes} class={cls} use:tick={haptic}>{#if icon}{@render icon()}{/if}{@render children()}</button>
{/if}
