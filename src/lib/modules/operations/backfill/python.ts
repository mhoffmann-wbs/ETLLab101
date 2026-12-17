import { SAMPLE } from './example.ts';

const py = (v: string | number | null) =>
	v === null ? 'None' : typeof v === 'number' ? String(v) : `'${v}'`;

export const python = ({
	order,
	guard
}: {
	order: string[];
	guard: boolean;
}) => `# What the run for each logical date reads, for two values
RUNS = {
${Object.entries(SAMPLE)
	.map(
		([day, r]) =>
			`    '${day}': {'seahawks_titles': ${py(r.seahawks_titles)}, 'patriots_city': ${py(r.patriots_city)}},`
	)
	.join('\n')}
}
ORDER = [${order.map((d) => `'${d}'`).join(', ')}]  # the order the runs happen in
GUARD = ${guard ? 'True' : 'False'}  # an older logical date never overwrites a newer one

current = {}       # the current state: one value per column
current_day = ''   # the logical date the current state comes from
for day in ORDER:
    if GUARD and day < current_day:
        print(f'{day}: older than {current_day}, the current state is kept')
        continue
    current = RUNS[day]
    current_day = day
    print(f'{day}: current state = {current}')

print('in the end:', current, 'from', current_day)
`;
