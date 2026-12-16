<!-- Dev-only test bench for the SQL panel and dialect handling (404 in production builds). -->
<script lang="ts">
	import { onMount } from 'svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import DialectSwitch from '#lib/ui/DialectSwitch.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';

	onMount(() => dialect.load());

	const load =
		"INSERT INTO teams (team_name, city) VALUES ('Buffalo Bills', 'Orchard Park'), ('Oakland Raiders', 'Oakland');\nINSERT INTO conferences (team_id, conference, division) VALUES (1, 'AFC', 'East'), (2, 'AFC', 'West');\nSELECT t.team_name, c.conference, c.division FROM teams t JOIN conferences c ON c.team_id = t.team_id;";
	const txError =
		"BEGIN;\nINSERT INTO teams (team_name, city) VALUES ('Buffalo Bills', 'Orchard Park');\nINSERT INTO teams (team_name, city) VALUES ('Buffalo Bills', 'Buffalo');\nSELECT COUNT(*) FROM teams;\nCOMMIT;\nSELECT COUNT(*) FROM teams;";
	const txOpen =
		"BEGIN;\nINSERT INTO teams (team_name, city) VALUES ('Buffalo Bills', 'Orchard Park');";
</script>

<main style="max-width: 900px; margin: 2rem auto; padding: 0 1rem">
	<h1>SQL panel</h1>
	<DialectSwitch label="SQL dialect" />

	<h2>Same in every dialect: load and join (fresh)</h2>
	<SqlPanel fresh snippet={load} />

	<h2>Differs: upsert</h2>
	<SqlPanel
		fresh
		snippet={{
			sql: "INSERT INTO teams (team_name, city) VALUES ('Oakland Raiders', 'Oakland');\nINSERT INTO teams (team_name, city) VALUES ('Oakland Raiders', 'Las Vegas')\n  ON CONFLICT (team_name) DO UPDATE SET city = excluded.city;\nSELECT team_id, team_name, city FROM teams;",
			mysql:
				"INSERT INTO teams (team_name, city) VALUES ('Oakland Raiders', 'Oakland');\nINSERT INTO teams (team_name, city) VALUES ('Oakland Raiders', 'Las Vegas') AS new\n  ON DUPLICATE KEY UPDATE city = new.city;\nSELECT team_id, team_name, city FROM teams;",
			features: ['upsert']
		}}
	/>

	<h2>An error</h2>
	<SqlPanel snippet="SELECT nope FROM teams;" />

	<h2>Transactions: an error inside one (continueOnError, fresh), an open one</h2>
	<SqlPanel fresh continueOnError snippet={txError} />
	<SqlPanel snippet={txOpen} />
</main>
