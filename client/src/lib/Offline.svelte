<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import Button from './Button.svelte';
	import Empty from './Empty.svelte';

	let { what, onretry = () => invalidateAll() }: { what: string; onretry?: () => void } = $props();
</script>

<Empty title="No signal" text="Reconnect to see {what}.">
	<div class="lg:w-60"><Button onclick={onretry}>Retry</Button></div>
</Empty>
