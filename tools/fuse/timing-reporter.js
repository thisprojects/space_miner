// A node:test reporter that writes each test's start, end and result to the timing log, so that tools/fuse-timing.js
// can say which harness work (build, assemble, launch, retry) belongs to which test. Use it beside the spec reporter:
//   node --test --test-reporter=spec --test-reporter-destination=stdout \
//     --test-reporter=./tools/fuse/timing-reporter.js --test-reporter-destination=build/fuse-tests.jsonl
export default async function* reporter(source) {
  for await (const { type, data } of source) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details?.type === 'suite') continue;
    const end = Date.now();
    const ms = data.details?.duration_ms ?? 0;
    yield `${JSON.stringify({
      kind: 'test', at: end, start: Math.round(end - ms), ms: Math.round(ms), file: (data.file ?? '').split('/').pop(),
      name: data.name, status: type === 'test:pass' ? (data.skip ? 'skipped' : 'pass') : 'fail',
    })}\n`;
  }
}
