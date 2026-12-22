// Benchmark for fileTypeFromBuffer on six PDF fixtures, Node.js 24.24.0, macOS arm64.
// Median main-thread CPU time in µs/call (11 batches after 4 warmups).
//                        Run 1    Run 2
// file-type 22.4.0       1.953    2.010
// Direct comparisons     1.315    1.214
//
// Run from the repository root. Reverse the two Node.js commands for the second run.
// npm install --no-save file-type-baseline@npm:file-type@22.4.0
// node benchmark/signature-checks.js file-type-baseline
// node benchmark/signature-checks.js

import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import process from 'node:process';

const {fileTypeFromBuffer} = await import(process.argv[2] ?? '../source/index.js');
const fixtures = readdirSync('fixture')
	.filter(name => name.endsWith('.pdf'))
	.map(name => readFileSync(`fixture/${name}`));

assert.ok(fixtures.length > 0);
await Promise.all(fixtures.map(async input => {
	assert.deepEqual(await fileTypeFromBuffer(input), {ext: 'pdf', mime: 'application/pdf'});
}));

// Run sequential calls so the measurement excludes concurrency and file I/O.
const calls = 18_000;
const samples = [];
for (let batch = -4; batch < 11; batch++) {
	const start = process.threadCpuUsage();
	for (let index = 0; index < calls; index++) {
		// eslint-disable-next-line no-await-in-loop
		await fileTypeFromBuffer(fixtures[index % fixtures.length]);
	}

	const {user, system} = process.threadCpuUsage(start);
	if (batch >= 0) {
		samples.push((user + system) / calls);
	}
}

samples.sort((a, b) => a - b);
console.log(process.version, process.platform, process.arch, process.argv[2] ?? 'local');
console.log(`${fixtures.length} PDFs, median main-thread CPU time: ${samples[5].toFixed(3)} µs/call`);
