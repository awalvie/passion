<script lang="ts">
	import Pill from './Pill.svelte';
	import { openRun } from './runState.svelte';
</script>

{#if openRun.stalled && openRun.writes.length}
	<div class="flex items-center justify-between gap-3 rounded-3xl bg-surface py-2 pr-2 pl-4 text-xs font-semibold text-ink-2 shadow-card-sm" role="status">
		<span>Not saved yet. Kept on this phone.</span>
		<Pill variant="well" onclick={() => openRun.flush()}>Retry</Pill>
	</div>
{/if}
{#if openRun.refusedWrites.length}
	{@const n = openRun.refusedWrites.length}
	<div class="flex items-center justify-between gap-3 rounded-3xl bg-surface py-2 pr-2 pl-4 text-xs font-semibold text-bad shadow-card-sm" role="alert">
		<span class="flex flex-col">
			<span>{n === 1 ? '1 change' : `${n} changes`} not saved.</span>
			{#if openRun.refused}<span class="font-normal text-ink-2">{openRun.refused}</span>{/if}
		</span>
		<span class="flex shrink-0 gap-2">
			<Pill variant="well" onclick={() => openRun.dropRefused()}>Discard</Pill>
			<Pill variant="well" onclick={() => openRun.retry()}>Retry</Pill>
		</span>
	</div>
{/if}
{#if openRun.storageFailed}
	<div class="rounded-3xl bg-surface px-4 py-3 text-xs font-semibold text-bad shadow-card-sm" role="alert">
		This phone cannot keep a copy of your changes. Stay online until they save.
	</div>
{/if}
