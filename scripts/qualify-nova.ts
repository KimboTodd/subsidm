import { runNovaQualification } from '../lib/ai/nova-qualification';

runNovaQualification()
  .then(report => {
    if (report.status === 'skipped') {
      process.stdout.write(
        'Nova qualification skipped. Set RUN_BEDROCK_LIVE_CHECK=1 to opt in.\n',
      );
      return;
    }

    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    if (!report.summary.passed) process.exitCode = 1;
  })
  .catch(error => {
    const message =
      error instanceof Error ? error.message : 'Nova qualification failed.';
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  });
