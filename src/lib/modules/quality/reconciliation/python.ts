export interface Params {
	day: string;
	source: string[];
	target: string[];
}

const py = (v: string) => `'${v.replaceAll("'", "\\'")}'`;
const list = (xs: string[]) => `[\n${xs.map((x) => `    ${py(x)},`).join('\n')}\n]`;

export const python = ({ day, source, target }: Params) => `import pandas as pd

# The teams in the source on ${day}, and the team names in the target after that day's run
source = pd.DataFrame({'team_name': ${list(source)}})
target = pd.DataFrame({'team_name': ${list(target)}})

print('source:', len(source), ' target:', len(target))

# An outer merge with indicator=True says where each key was found
both = source.merge(target, on='team_name', how='outer', indicator=True)
print(both['_merge'].value_counts().to_string())

print('only in the target:', both.loc[both['_merge'] == 'right_only', 'team_name'].tolist())
print('only in the source:', both.loc[both['_merge'] == 'left_only', 'team_name'].tolist())
`;
