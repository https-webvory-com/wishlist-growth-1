import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';

const workflow = readFileSync('.github/workflows/docker-image.yml', 'utf8');
const remote = workflow.split('script: |')[1].replace(/^ +/gm, '');
const lock = remote.slice(remote.indexOf('command -v flock'), remote.indexOf('AWS_REGION='));
const lockPath = '/home/ubuntu/.webvory-production-deploy.lock';

test('server lock precedes all Docker operations and outlives cleanup', () => {
  assert.ok(lock.includes(`exec 9>${lockPath}`));
  assert.ok(lock.includes('if ! flock -w 1800 9; then'));
  assert.ok(lock.includes('exit 1'));
  assert.ok(remote.indexOf('flock -w') < remote.indexOf('docker '));
  assert.doesNotMatch(remote, /flock -u|exec 9>&-|rm .*webvory-production-deploy/);
  assert.match(workflow, /command_timeout: 45m/);
  assert.match(workflow, /cancel-in-progress: false/);
});

test('EC2 deploys the image built by this run, not the mutable latest alias', () => {
  const tag = '${{ github.sha }}-${{ github.run_id }}-${{ github.run_attempt }}';
  assert.ok(workflow.includes('IMAGE_TAG: ' + tag));
  assert.ok(remote.includes('IMAGE_TAG="' + tag + '"'));
  assert.doesNotMatch(remote, /\$ECR_REGISTRY\/\$\w+:latest/);
  assert.match(remote, /docker pull\s*\\\s*\$ECR_REGISTRY\/\$\w+:\$IMAGE_TAG/);
});

// Exercise the actual workflow prelude with two independent deployment shells.
// Only the lock path and wait duration change; no Docker/AWS calls are made.
const linux = process.platform === 'linux';
function start(script) {
  const child = spawn('sh', ['-c', 'set -eu\n' + script]);
  let out = '', err = '';
  child.stdout.on('data', data => { out += data; });
  child.stderr.on('data', data => { err += data; });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', code => resolve({code, out, err}));
  });
  return {child, done, output: () => out};
}
async function ready(run) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (run.output().includes('HOLDER_READY')) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error('Lock holder did not start: ' + run.output());
}

test('simultaneous deployments wait; timeout makes no changes; failure releases lock', {skip: !linux, timeout: 15000}, async () => {
  assert.equal(spawnSync('flock', ['--version']).status, 0);
  const dir = mkdtempSync(path.join(tmpdir(), 'webvory-deploy-lock-'));
  const prelude = lock.replace(lockPath, `${dir}/lock`);
  let holder;
  try {
    holder = start(prelude + '\necho HOLDER_READY\nread release\nexit 7\n');
    await ready(holder);
    const blocked = await start(prelude.replace('-w 1800', '-w 0.1') + '\necho MUTATED\n').done;
    assert.notEqual(blocked.code, 0);
    assert.ok(!blocked.out.includes('MUTATED'), blocked.out);
    const waiting = start(prelude + '\necho MUTATED\n');
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.ok(!waiting.output().includes('MUTATED'));
    holder.child.stdin.end('release\n');
    assert.equal((await holder.done).code, 7);
    const result = await waiting.done;
    assert.equal(result.code, 0, result.err);
    assert.ok(result.out.includes('MUTATED'));
    assert.equal((await start(prelude + '\necho AGAIN\n').done).code, 0);
  } finally {
    holder?.child.kill();
    rmSync(dir, {recursive: true, force: true});
  }
});
