// 50% less elapsed time with a 64 KiB second chunk (14.636µs → 7.266µs).
// 98% less with an 8 MiB second chunk (686.963µs → 10.852µs).
// Both use a 2 KiB PDF prefix and include replay. Mean of two run medians.
// Node.js 24.24.0 on macOS arm64.
//
// Second chunk    Run       22.4.0      This PR    Reduction
// 64 KiB           1      15.008µs      7.620µs        49.2%
// 64 KiB           2      14.263µs      6.912µs        51.5%
//  8 MiB           1     755.060µs     16.122µs        97.9%
//  8 MiB           2     618.865µs      5.581µs        99.1%
//
// npm install --no-save file-type-baseline@npm:file-type@22.4.0
// node benchmark/stream-sample.js --compare

import assert from 'node:assert/strict';
import {Buffer} from 'node:buffer';
import {readFileSync} from 'node:fs';
import process from 'node:process';
import {report} from './report.js';

async function measure(fileTypeStream, prefix, size, calls) {
	const padding = Buffer.alloc(size, 0x20);
	const detect = () => fileTypeStream(new ReadableStream({
		start(controller) {
			controller.enqueue(prefix);
			controller.enqueue(padding);
			controller.close();
		},
	}));

	const output = await detect();
	assert.deepEqual(output.fileType, {ext: 'pdf', mime: 'application/pdf'});
	assert.deepEqual(Buffer.from(await new Response(output).arrayBuffer()), Buffer.concat([prefix, padding]));

	// Drain each stream without copying the payload again in the timed loop.
	const samples = [];
	for (let batch = -4; batch < 11; batch++) {
		const start = performance.now();
		for (let index = 0; index < calls; index++) {
			// eslint-disable-next-line no-await-in-loop
			for await (const _chunk of await detect()) {
				// Consume the original chunks.
			}
		}

		if (batch >= 0) {
			samples.push((performance.now() - start) * 1000 / calls);
		}
	}

	samples.sort((a, b) => a - b);
	return samples[5];
}

await report('elapsed time', async () => {
	const {fileTypeStream} = await import(process.argv[2] ?? '../source/index.js');
	const prefix = readFileSync('fixture/fixture.pdf').subarray(0, 2048);
	return {
		'2 KiB + 64 KiB': await measure(fileTypeStream, prefix, 64 * 1024, 450),
		'2 KiB + 8 MiB': await measure(fileTypeStream, prefix, 8 * 1024 * 1024, 16),
	};
});
