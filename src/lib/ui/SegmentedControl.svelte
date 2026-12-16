<script lang="ts" generics="T extends string | number">
	let {
		options,
		value = $bindable(),
		label,
		disabled = false,
		hideLabel = false
	}: {
		options: { value: T; label: string }[];
		value: T;
		/** Name of the group, shown before the options (and read by screen readers). */
		label: string;
		/** Keeps the control in place but inactive (no option highlighted). */
		disabled?: boolean;
		/** Only for the rare case where the surrounding text already names the group. */
		hideLabel?: boolean;
	} = $props();

	const name = $props.id();
</script>

<div class="field">
	{#if !hideLabel}<span class="name" id="{name}-label">{label}</span>{/if}
	<div
		class="seg"
		class:disabled
		role="radiogroup"
		aria-label={hideLabel ? label : undefined}
		aria-labelledby={hideLabel ? undefined : `${name}-label`}
		aria-disabled={disabled}
	>
		{#each options as o (o.value)}
			<label>
				<input type="radio" {name} value={o.value} bind:group={value} {disabled} />
				<span class="opt">{o.label}</span>
			</label>
		{/each}
	</div>
</div>

<style>
	.field {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		max-width: 100%;
	}
	.name {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	.seg {
		display: inline-flex;
		flex-wrap: wrap; /* many or long options wrap on narrow screens instead of widening the page */
		max-width: 100%;
		gap: 2px;
		background: var(--surface-2);
		border-radius: 999px;
		padding: 3px;
	}
	label {
		position: relative;
		cursor: pointer;
	}
	input {
		position: absolute;
		inset: 0;
		opacity: 0;
		margin: 0;
		cursor: pointer;
	}
	.opt {
		display: block;
		font-size: 0.8rem;
		font-weight: 600;
		padding: 0.15rem 0.7rem;
		border-radius: 999px;
		color: var(--ink-2);
		white-space: nowrap;
	}
	input:checked + .opt {
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.disabled label,
	.disabled input {
		cursor: not-allowed;
	}
	.disabled input:checked + .opt {
		background: none;
		color: var(--ink-2);
		box-shadow: none;
	}
	input:focus-visible + .opt {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
</style>
