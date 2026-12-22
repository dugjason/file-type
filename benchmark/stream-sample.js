// Benchmark for fileTypeStream with a 2048-byte PDF prefix, Node.js 24.24.0, macOS arm64.
// Median elapsed µs/call (11 batches after 4 warmups), including stream replay.
// Second chunk     file-type 22.4.0 (two runs)    Bounded sample (two runs)
// 64 KiB            15.008,  14.263                 7.620, 6.912
//  8 MiB           755.060, 618.865                16.122, 5.581
//
// Run from the repository root. Reverse the two Node.js commands for the second run.
// npm install --no-save file-type-baseline@npm:file-type@22.4.0
// node benchmark/stream-sample.js file-type-baseline
// node benchmark/stream-sample.js

import assert from 'node:assert/strict';
import {Buffer} from 'node:buffer';
import {readFileSync} from 'node:fs';
import process from 'node:process';

const {fileTypeStream} = await import(process.argv[2] ?? '../source/index.js');
const prefix = readFileSync('fixture/fixture.pdf').subarray(0, 2048);

async function measure(size, calls) {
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
	console.log(`2048 + ${size} bytes, median elapsed time: ${samples[5].toFixed(3)} µs/call`);
}

console.log(process.version, process.platform, process.arch, process.argv[2] ?? 'local');
await measure(64 * 1024, 450);
await measure(8 * 1024 * 1024, 16);
