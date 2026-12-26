import {execFileSync} from 'node:child_process';
import process from 'node:process';

const formatTime = value => `${value.toFixed(3)}µs`;

function run(target) {
	return JSON.parse(execFileSync(process.execPath, [process.argv[1], target, '--json'], {encoding: 'utf8'}));
}

function printPair(label, baseline, local) {
	console.log(`  ${label.padEnd(10)}${formatTime(baseline).padStart(10)} → ${formatTime(local)}`);
}

export async function report(metric, measure) {
	if (process.argv[3] === '--json') {
		console.log(JSON.stringify(await measure()));
		return;
	}

	console.log(process.version, process.platform, process.arch);
	const target = process.argv[2];
	if (target !== '--compare') {
		for (const [label, value] of Object.entries(await measure())) {
			console.log(`${label} · ${target ?? 'local'} · ${formatTime(value)} median ${metric} per call`);
		}

		return;
	}

	// Isolate each run in a fresh process and reverse the order for the second pair.
	const before = run('file-type-baseline');
	const after = run('../source/index.js');
	const afterSecond = run('../source/index.js');
	const beforeSecond = run('file-type-baseline');

	for (const [label, first] of Object.entries(before)) {
		const baseline = (first + beforeSecond[label]) / 2;
		const local = (after[label] + afterSecond[label]) / 2;
		const change = ((local / baseline) - 1) * 100;
		const difference = change === 0 ? 'No change in' : `${Math.abs(change).toFixed(1)}% ${change > 0 ? 'more' : 'less'}`;
		console.log(`${label} · ${difference} ${metric} per call`);
		console.log('  Median        22.4.0 → local');
		printPair('Run 1', first, after[label]);
		printPair('Run 2', beforeSecond[label], afterSecond[label]);
		printPair('Mean', baseline, local);
	}
}
