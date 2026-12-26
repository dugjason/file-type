// 36% less main-thread CPU time per PDF (1.982µs → 1.265µs).
// Six in-memory PDFs, Node.js 24.24.0 on macOS arm64. Mean of two run medians.
//
//             22.4.0     This PR    Reduction
// Run 1       1.953µs    1.315µs        32.7%
// Run 2       2.010µs    1.214µs        39.6%
//
// npm install --no-save file-type-baseline@npm:file-type@22.4.0
// node benchmark/signature-checks.js --compare

import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import process from 'node:process';
import {report} from './report.js';

await report('main-thread CPU time', async () => {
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
	return {[`${fixtures.length} PDF fixtures`]: samples[5]};
});
