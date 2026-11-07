import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = fileURLToPath(new URL('../', import.meta.url))
const script = join(root, 'scripts/deploy.mjs')
const origin = 'git@github-maomax:maomaxgame/Nano-Tactic-Game-Board.git'
const gitDirectory = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: root, encoding: 'utf8' }).trim()
const identity = ['user.name', 'user.email'].map((key, index) =>
  spawnSync('git', ['config', key], { cwd: root, encoding: 'utf8' }).stdout.trim() ||
  ['Deployment test', 'deployment-test@example.invalid'][index])

function fixture(t) {
  const temporary = mkdtempSync(join(gitDirectory, 'deploy-test-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const repository = join(temporary, 'working repository')
  const remote = join(temporary, 'remote.git')
  mkdirSync(repository)
  const git = (...args) => execFileSync('git', args, { cwd: repository, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const write = (path, contents) => {
    mkdirSync(dirname(join(repository, path)), { recursive: true })
    writeFileSync(join(repository, path), contents)
  }
  git('init', '-b', 'main')
  git('config', 'user.name', identity[0])
  git('config', 'user.email', identity[1])
  git('init', '--bare', remote)
  git('remote', 'add', 'origin', origin)
  // Keep the production origin contract; redirect transport only in this disposable repository.
  git('config', `url.${remote}.insteadOf`, origin)
  write('package.json', JSON.stringify({ private: true, packageManager: 'pnpm@10.20.0', scripts: { build: 'node build.mjs' } }))
  write('pnpm-lock.yaml', "lockfileVersion: '9.0'\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\nimporters:\n  .: {}\n")
  write('.gitignore', 'node_modules\ndist\n')
  write('version.txt', 'first')
  write('build.mjs', `
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
if (existsSync('fail-build')) process.exit(12)
const base = process.argv.find((arg) => arg.startsWith('--base='))?.slice(7)
if (base !== '/Nano-Tactic-Game-Board/') throw new Error('Deployment base missing')
const version = readFileSync('version.txt', 'utf8')
mkdirSync('dist/assets', { recursive: true })
writeFileSync('dist/index.html', '<script src="' + base + 'assets/' + version + '.js"></script>')
writeFileSync('dist/assets/' + version + '.js', version)
if (existsSync('public')) cpSync('public', 'dist', { recursive: true })
`)
  const commit = (message = 'feat: update fixture') => {
    git('add', '.')
    git('commit', '-m', message)
    return git('rev-parse', 'HEAD')
  }
  const main = commit()
  const deploy = () => {
    const result = spawnSync(process.execPath, [script], { cwd: repository, encoding: 'utf8' })
    return { ...result, output: result.stdout + result.stderr }
  }
  const remoteRefs = () => git('--git-dir', remote, 'for-each-ref', '--format=%(refname)')
  const snapshot = () => ({
    branch: git('symbolic-ref', 'HEAD'),
    head: git('rev-parse', 'HEAD'),
    status: git('status', '--porcelain=v1', '--untracked-files=all'),
    staged: git('diff', '--cached', '--binary'),
    unstaged: git('diff', '--binary'),
    index: readFileSync(join(repository, '.git/index')).toString('base64'),
  })
  return { repository, remote, git, write, commit, main, deploy, remoteRefs, snapshot }
}

function succeeds(result) {
  assert.equal(result.status, 0, result.output)
}

function fails(result, message) {
  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, message)
  assert.doesNotMatch(result.output, /Publication réussie/)
}

test('deploy publishes only an orphan build from committed main and preserves a dirty checkout', (t) => {
  const f = fixture(t)
  f.git('config', 'push.followTags', 'true')
  f.git('config', '--add', 'remote.origin.push', 'refs/heads/main:refs/heads/main')
  f.git('tag', '-a', 'private-tag', '-m', 'private tag')
  f.git('switch', '-c', 'work')
  f.write('version.txt', 'branch-only')
  f.commit()
  f.write('version.txt', 'staged')
  f.git('add', 'version.txt')
  f.write('version.txt', 'unstaged')
  f.write('untracked.txt', 'keep me')
  const before = f.snapshot()
  succeeds(f.deploy())
  assert.deepEqual(f.snapshot(), before)
  assert.equal(readFileSync(join(f.repository, 'untracked.txt'), 'utf8'), 'keep me')
  assert.equal(f.git('show', 'deploy:docs/assets/first.js'), 'first')
  assert.equal(f.git('ls-tree', '--name-only', 'deploy'), 'docs')
  assert.equal(f.git('ls-tree', '-r', '--name-only', 'deploy'), 'docs/assets/first.js\ndocs/index.html')
  assert.equal(f.git('rev-list', '--count', 'deploy'), '1')
  assert.equal(f.git('rev-list', '--parents', '-1', 'deploy').split(' ').length, 1)
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
  assert.equal(f.git('rev-parse', 'main'), f.main)
  assert.equal(f.git('show', '-s', '--format=%an <%ae>', 'deploy'), `${identity[0]} <${identity[1]}>`)
  assert.equal(f.git('show', '-s', '--format=%cn <%ce>', 'deploy'), `${identity[0]} <${identity[1]}>`)
  assert.match(f.git('show', '-s', '--format=%B', 'deploy'), /^chore: deploy [0-9a-f]+$/)
})

test('updates replace old assets, keep deploy history, and identical content creates no commit', (t) => {
  const f = fixture(t)
  succeeds(f.deploy())
  const first = f.git('rev-parse', 'deploy')
  f.git('tag', '-a', 'private-deploy-tag', 'deploy', '-m', 'keep tag local')
  f.git('config', 'push.followTags', 'true')
  f.write('version.txt', 'second')
  f.commit()
  succeeds(f.deploy())
  assert.equal(f.git('rev-parse', 'deploy^'), first)
  assert.equal(f.git('ls-tree', '-r', '--name-only', 'deploy'), 'docs/assets/second.js\ndocs/index.html')
  assert.equal(f.git('show', 'deploy:docs/assets/second.js'), 'second')
  const second = f.git('rev-parse', 'deploy')
  f.write('unrelated.txt', 'no build change')
  f.commit()
  succeeds(f.deploy())
  assert.equal(f.git('rev-parse', 'deploy'), second)
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), second)
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
})

test('the package command runs deployment through pnpm run deploy', (t) => {
  const f = fixture(t)
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const fixtureManifest = JSON.parse(readFileSync(join(f.repository, 'package.json'), 'utf8'))
  fixtureManifest.scripts.deploy = manifest.scripts.deploy
  f.write('package.json', JSON.stringify(fixtureManifest))
  f.write('scripts/deploy.mjs', readFileSync(script, 'utf8'))
  f.commit()
  const result = spawnSync('pnpm', ['run', 'deploy'], { cwd: f.repository, encoding: 'utf8' })
  succeeds({ ...result, output: result.stdout + result.stderr })
  assert.equal(f.git('show', 'deploy:docs/assets/first.js'), 'first')
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
})

test('uncommitted parent workspace settings cannot affect the isolated main install', (t) => {
  const f = fixture(t)
  f.write('pnpm-workspace.yaml', 'packages:\n  - .\ncatalog: [broken\n')
  const before = f.snapshot()
  succeeds(f.deploy())
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.git('show', 'deploy:docs/assets/first.js'), 'first')
})

test('build failure leaves existing deploy and remote untouched; failed first build creates no deploy', (t) => {
  const f = fixture(t)
  f.write('fail-build', '')
  f.commit()
  fails(f.deploy(), /build/i)
  assert.equal(f.git('for-each-ref', '--format=%(refname)', 'refs/heads/deploy'), '')
  assert.equal(f.remoteRefs(), '')
  f.git('rm', 'fail-build')
  f.commit()
  succeeds(f.deploy())
  const deployed = f.git('rev-parse', 'deploy')
  f.write('fail-build', '')
  f.commit()
  const before = f.snapshot()
  fails(f.deploy(), /build/i)
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.git('rev-parse', 'deploy'), deployed)
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), deployed)
})

test('push rejection returns failure, preserves work, and an identical retry publishes the pending commit', (t) => {
  const f = fixture(t)
  const hook = join(f.remote, 'hooks/pre-receive')
  writeFileSync(hook, '#!/bin/sh\necho rejected-for-test >&2\nexit 1\n')
  chmodSync(hook, 0o755)
  const before = f.snapshot()
  fails(f.deploy(), /rejected-for-test/)
  assert.deepEqual(f.snapshot(), before)
  const pending = f.git('rev-parse', 'deploy')
  assert.equal(f.remoteRefs(), '')
  rmSync(hook)
  succeeds(f.deploy())
  assert.equal(f.git('rev-parse', 'deploy'), pending)
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), pending)
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
})

test('deploy publishes notices at the repository root, preserves the checkout, and accepts that history on retry', (t) => {
  const f = fixture(t)
  succeeds(f.deploy())
  const published = f.git('rev-parse', 'deploy')
  f.git('switch', '--detach', published)
  f.write('README.md', 'Hosted game')
  f.write('LICENSE.md', 'License notice')
  const ahead = f.commit('docs: describe hosted game')
  f.git('push', 'origin', `${ahead}:refs/heads/deploy`)
  f.git('switch', 'main')
  f.write('version.txt', 'second')
  f.write('public/README.md', 'Hosted game')
  f.write('public/LICENSE.md', 'License notice')
  f.commit()
  f.write('version.txt', 'uncommitted')
  const before = f.snapshot()
  succeeds(f.deploy())
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.git('rev-parse', 'deploy^'), published)
  assert.equal(f.git('ls-tree', '-r', '--name-only', 'deploy'), 'LICENSE.md\nREADME.md\ndocs/assets/second.js\ndocs/index.html')
  assert.equal(f.git('show', 'deploy:README.md'), 'Hosted game')
  assert.equal(f.git('show', 'deploy:LICENSE.md'), 'License notice')
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), f.git('rev-parse', 'deploy'))
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
  const deployed = f.git('rev-parse', 'deploy')
  succeeds(f.deploy())
  assert.equal(f.git('rev-parse', 'deploy'), deployed)
  assert.deepEqual(f.snapshot(), before)
})

test('a remote deploy changed during the build is never overwritten, even if its tracking ref is refreshed', (t) => {
  const f = fixture(t)
  succeeds(f.deploy())
  const published = f.git('rev-parse', 'deploy')
  for (const [key, value] of [['user.name', identity[0]], ['user.email', identity[1]]]) {
    f.git('--git-dir', f.remote, 'config', key, value)
  }
  const ahead = f.git('--git-dir', f.remote, 'commit-tree', f.git('rev-parse', 'deploy^{tree}'), '-p', published, '-m', 'chore: remote deployment')
  f.write('version.txt', 'second')
  f.write('build.mjs', readFileSync(join(f.repository, 'build.mjs'), 'utf8') + `
import { execFileSync } from 'node:child_process'
execFileSync('git', ['--git-dir', ${JSON.stringify(f.remote)}, 'update-ref', 'refs/heads/deploy', '${ahead}'])
execFileSync('git', ['fetch', '--no-tags', 'origin', 'refs/heads/deploy:refs/remotes/origin/deploy'], { cwd: ${JSON.stringify(f.repository)} })
`)
  f.commit()
  fails(f.deploy(), /stale info|fetch first|non-fast-forward/)
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), ahead)
  assert.equal(f.git('rev-parse', 'deploy^'), published)
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
})

test('a remote deploy created during the first build is never overwritten', (t) => {
  const f = fixture(t)
  const ahead = f.git('commit-tree', f.git('rev-parse', 'main^{tree}'), '-m', 'chore: concurrent publication')
  f.write('build.mjs', readFileSync(join(f.repository, 'build.mjs'), 'utf8') + `
import { execFileSync } from 'node:child_process'
execFileSync('git', ['push', 'origin', '${ahead}:refs/heads/deploy'], { cwd: ${JSON.stringify(f.repository)} })
`)
  f.commit()
  fails(f.deploy(), /stale info|fetch first|non-fast-forward/)
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), ahead)
  assert.equal(f.git('rev-list', '--count', 'deploy'), '1')
  assert.equal(f.remoteRefs(), 'refs/heads/deploy')
})

test('a deploy ref changed during an identical build is rejected before push', (t) => {
  const f = fixture(t)
  succeeds(f.deploy())
  f.git('--git-dir', f.remote, 'update-ref', '-d', 'refs/heads/deploy')
  f.write('build.mjs', readFileSync(join(f.repository, 'build.mjs'), 'utf8') + `
import { execFileSync } from 'node:child_process'
execFileSync('git', ['update-ref', 'refs/heads/deploy', 'main'], { cwd: ${JSON.stringify(f.repository)} })
`)
  const source = f.commit()
  fails(f.deploy(), /deploy.*changé/i)
  assert.equal(f.git('rev-parse', 'deploy'), source)
  assert.equal(f.remoteRefs(), '')
})

test('deploy stays locked against Git writers throughout the push', (t) => {
  const f = fixture(t)
  const hook = join(f.repository, '.git/hooks/pre-push')
  writeFileSync(hook, '#!/bin/sh\nif git update-ref refs/heads/deploy main 2>/dev/null; then exit 1; fi\nexit 0\n')
  chmodSync(hook, 0o755)
  succeeds(f.deploy())
  assert.equal(f.git('rev-list', '--count', 'deploy'), '1')
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), f.git('rev-parse', 'deploy'))
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  test(`${signal} during push removes the lock and permits a retry`, { timeout: 20000 }, async (t) => {
    const f = fixture(t)
    const hook = join(f.repository, '.git/hooks/pre-push')
    writeFileSync(hook, '#!/bin/sh\necho deployment-push-ready >&2\nexec sleep 30\n')
    chmodSync(hook, 0o755)
    const child = spawn(process.execPath, [script], { cwd: f.repository, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let interrupted = false
    let output = ''
    t.after(() => { try { process.kill(-child.pid, 'SIGKILL') } catch { /* Process group already exited. */ } })
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => {
      output += chunk
      if (!interrupted && output.includes('deployment-push-ready')) {
        interrupted = true
        process.kill(-child.pid, signal)
      }
    })
    const code = await new Promise((resolve, reject) => {
      child.once('close', resolve)
      child.once('error', reject)
    })
    assert(interrupted, output)
    assert.notEqual(code, 0, output)
    assert.equal(existsSync(join(f.repository, '.git/refs/heads/deploy.lock')), false)
    assert.equal(f.remoteRefs(), '')
    rmSync(hook)
    succeeds(f.deploy())
    assert.equal(f.remoteRefs(), 'refs/heads/deploy')
  })
}

for (const [name, setup] of [
  ['missing origin', (f) => f.git('remote', 'remove', 'origin')],
  ['wrong origin', (f) => f.git('remote', 'set-url', 'origin', 'git@example.com:wrong/repo.git')],
  ['additional origin', (f) => f.git('config', '--add', 'remote.origin.url', 'git@example.com:wrong/repo.git')],
  ['wrong push URL', (f) => f.git('config', 'remote.origin.pushurl', 'git@example.com:wrong/repo.git')],
]) {
  test(`${name} is rejected before deploy is created or anything is pushed`, (t) => {
    const f = fixture(t)
    setup(f)
    const before = f.snapshot()
    fails(f.deploy(), /origin/i)
    assert.deepEqual(f.snapshot(), before)
    assert.equal(f.git('for-each-ref', '--format=%(refname)', 'refs/heads/deploy'), '')
    assert.equal(f.remoteRefs(), '')
  })
}

test('missing local main is an explicit error without changing any refs or checkout', (t) => {
  const f = fixture(t)
  f.git('branch', '-m', 'work')
  const before = f.snapshot()
  fails(f.deploy(), /branche locale main est absente/)
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.git('for-each-ref', '--format=%(refname)', 'refs/heads/deploy'), '')
  assert.equal(f.remoteRefs(), '')
})

test('a deploy branch sharing main history is rejected without exposing sources', (t) => {
  const f = fixture(t)
  f.git('branch', 'deploy', 'main')
  const before = f.snapshot()
  fails(f.deploy(), /historique.*deploy.*incompatible/i)
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.git('rev-parse', 'deploy'), f.main)
  assert.equal(f.remoteRefs(), '')
})

test('source files in older deploy commits are rejected even with a clean current build tree', (t) => {
  const f = fixture(t)
  succeeds(f.deploy())
  const published = f.git('rev-parse', 'deploy')
  const badRoot = f.git('commit-tree', f.git('rev-parse', 'main^{tree}'), '-m', 'chore: source snapshot')
  const tip = f.git('commit-tree', f.git('rev-parse', 'deploy^{tree}'), '-p', badRoot, '-m', 'chore: build snapshot')
  f.git('update-ref', 'refs/heads/deploy', tip)
  fails(f.deploy(), /historique.*deploy.*incompatible/i)
  assert.equal(f.git('rev-parse', 'deploy'), tip)
  assert.equal(f.git('--git-dir', f.remote, 'rev-parse', 'deploy'), published)
})

test('a checked out deploy worktree is preserved and rejected explicitly', (t) => {
  const f = fixture(t)
  succeeds(f.deploy())
  const deployed = f.git('rev-parse', 'deploy')
  const worktree = join(f.repository, '..', 'deployment checkout')
  f.git('worktree', 'add', worktree, 'deploy')
  writeFileSync(join(worktree, 'docs/index.html'), 'keep this deployment edit')
  f.write('version.txt', 'second')
  f.commit()
  fails(f.deploy(), /deploy.*worktree|worktree.*deploy/i)
  assert.equal(f.git('rev-parse', 'deploy'), deployed)
  assert.equal(readFileSync(join(worktree, 'docs/index.html'), 'utf8'), 'keep this deployment edit')
})
