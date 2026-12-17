import { DEPS, taskIds, type TaskId } from './example.ts';

export const python = ({
	failing
}: {
	failing: TaskId[];
}) => `from graphlib import TopologicalSorter

# Each task and the tasks it needs to have finished first
DEPS = {
${taskIds.map((t) => `    '${t}': [${DEPS[t].map((d) => `'${d}'`).join(', ')}],`).join('\n')}
}
FAILING = {${failing.map((t) => `'${t}'`).join(', ')}}  # the tasks that fail in this run

state = {}
for task in TopologicalSorter(DEPS).static_order():   # every task after its dependencies
    if any(state[d] != 'success' for d in DEPS[task]):
        state[task] = 'upstream_failed'                  # not run: something it needs failed
    elif task in FAILING:
        state[task] = 'failed'
    else:
        state[task] = 'success'
    print(f'{task:<20} {state[task]}')

print('rerun:', [t for t in DEPS if state[t] != 'success'])
`;
