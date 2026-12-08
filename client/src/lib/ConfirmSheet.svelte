<script lang="ts">
	import { answer, asking } from './confirm.svelte';
	import Button from './Button.svelte';
	import Sheet from './Sheet.svelte';

	let open = $state(false);
	let shown = $state(asking.current);

	$effect(() => {
		if (asking.current) {
			shown = asking.current;
			open = true;
		} else open = false;
	});

	$effect(() => {
		if (!open && asking.current) answer('cancel');
	});
</script>

<Sheet bind:open title={shown?.title ?? ''}>
	{#if shown?.text}<p class="px-1 text-[15px] text-ink-2">{shown.text}</p>{/if}
	{#snippet footer()}
		<div class="flex flex-col gap-2.5">
			<Button variant={shown?.danger ? 'danger' : 'primary'} onclick={() => answer('ok')}>{shown?.ok}</Button>
			{#if shown?.alt}<Button variant="secondary" onclick={() => answer('alt')}>{shown.alt}</Button>{/if}
			<Button variant="secondary" onclick={() => answer('cancel')}>Cancel</Button>
		</div>
	{/snippet}
</Sheet>
