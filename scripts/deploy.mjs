import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const expectedOrigin = 'git@github-maomax:maomaxgame/Nano-Tactic-Game-Board.git'
const deployRef = 'refs/heads/deploy'
const notices = ['README.md', 'LICENSE.md']
const git = (args, options = {}) => execFileSync('git', args, { encoding: 'utf8', ...options }).trim()

function configValues(key) {
  const result = spawnSync('git', ['config', '--get-all', key], { encoding: 'utf8' })
  if (result.status === 1) return []
  if (result.status !== 0) throw new Error(result.stderr || `Lecture impossible : ${key}`)
  return result.stdout.trim().split('\n')
}

async function run(command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit' })
  let interrupted
  const onInterrupt = () => {
    interrupted = 'SIGINT'
    child.kill('SIGINT')
  }
  const onTerminate = () => {
    interrupted = 'SIGTERM'
    child.kill('SIGTERM')
  }
  process.on('SIGINT', onInterrupt)
  process.on('SIGTERM', onTerminate)
  try {
    await new Promise((resolve, reject) => {
      child.once('error', reject)
      child.once('close', (code, signal) => {
        if (code === 0 && !interrupted) resolve()
        else reject(new Error(`${command} ${args.join(' ')} a échoué (${interrupted ?? signal ?? code}).`))
      })
    })
  } finally {
    process.off('SIGINT', onInterrupt)
    process.off('SIGTERM', onTerminate)
  }
}

let temporary
let deployLock
try {
  const repository = git(['rev-parse', '--show-toplevel'])
  process.chdir(repository)
  const urls = configValues('remote.origin.url')
  const pushUrls = configValues('remote.origin.pushurl')
  if (urls.length !== 1 || urls[0] !== expectedOrigin ||
      (pushUrls.length > 0 && (pushUrls.length !== 1 || pushUrls[0] !== expectedOrigin))) {
    throw new Error(`origin absent ou incorrect : URL unique attendue ${expectedOrigin} (publication comprise).`)
  }

  const main = spawnSync('git', ['rev-parse', '--verify', 'refs/heads/main^{commit}'], { encoding: 'utf8' })
  if (main.status !== 0) throw new Error('La branche locale main est absente ou ne désigne pas un commit.')
  const source = main.stdout.trim()
  if (git(['worktree', 'list', '--porcelain']).split('\n').includes(`branch ${deployRef}`)) {
    throw new Error('La branche deploy est utilisée dans un worktree ; libérez ce checkout avant de publier.')
  }
  const previous = git(['for-each-ref', '--format=%(objectname)', deployRef])
  if (previous) {
    const common = spawnSync('git', ['merge-base', source, previous], { encoding: 'utf8' })
    if (common.status !== 1) throw new Error('Historique deploy incompatible : ancêtre partagé avec main ou vérification impossible.')
    // A clean tip is insufficient: pushing also publishes every ancestor's files.
    for (const tree of new Set(git(['log', '--format=%T', previous]).split('\n'))) {
      const paths = git(['ls-tree', '-r', '--name-only', tree]).split('\n')
      if (!paths.includes('docs/index.html') || paths.some((path) => !path.startsWith('docs/') && !notices.includes(path))) {
        throw new Error('Historique deploy incompatible : seuls les builds dans docs/ et README.md/LICENSE.md à la racine sont autorisés, à chaque commit.')
      }
    }
  }
  const remote = git(['ls-remote', '--heads', 'origin', deployRef]).split('\t')[0]
  const gitDirectory = git(['rev-parse', '--path-format=absolute', '--git-common-dir'])
  temporary = mkdtempSync(join(gitDirectory, 'deploy-'))
  const checkout = join(temporary, 'source')
  const publication = join(temporary, 'publication')
  mkdirSync(checkout)
  mkdirSync(publication)

  console.log(`Build du commit local main ${source}.`)
  const archive = join(temporary, 'main.tar')
  git(['archive', '--format=tar', '--output', archive, source])
  await run('tar', ['-xf', archive, '-C', checkout], repository)
  await run('pnpm', ['--ignore-workspace', 'install', '--frozen-lockfile'], checkout)
  await run('pnpm', ['--ignore-workspace', 'build', '--base=/Nano-Tactic-Game-Board/'], checkout)
  if (!existsSync(join(checkout, 'dist/index.html'))) throw new Error('Build incomplet : dist/index.html absent.')
  cpSync(join(checkout, 'dist'), join(publication, 'docs'), { recursive: true })
  for (const name of notices) {
    const notice = join(publication, 'docs', name)
    if (existsSync(notice)) renameSync(notice, join(publication, name))
  }

  // A separate index and work tree leave the user's staged and working files untouched.
  const env = { ...process.env, GIT_INDEX_FILE: join(temporary, 'index'), GIT_WORK_TREE: publication }
  git(['read-tree', '--empty'], { env })
  git(['add', '--force', '--all'], { env })
  const tree = git(['write-tree'], { env })
  let prepared = previous
  if (!previous || tree !== git(['rev-parse', `${previous}^{tree}`])) {
    const parents = previous ? ['-p', previous] : []
    const commit = git(['commit-tree', tree, ...parents, '-m', `chore: deploy ${source.slice(0, 7)}`])
    git(['update-ref', deployRef, commit, previous || '0'.repeat(source.length)])
    prepared = commit
    console.log(`Commit deploy créé : ${commit}.`)
  } else {
    console.log('Build identique : aucun nouveau commit deploy.')
  }

  // Hold Git's ref lock so the explicit branch refspec cannot resolve to a concurrent edit.
  const lockPath = git(['rev-parse', '--path-format=absolute', '--git-path', `${deployRef}.lock`])
  const descriptor = openSync(lockPath, 'wx')
  deployLock = { path: lockPath, descriptor }
  if (git(['rev-parse', '--verify', deployRef]) !== prepared) {
    throw new Error('La branche deploy a changé pendant le build ; publication annulée.')
  }
  await run('git', ['-c', 'push.followTags=false', 'push', `--force-with-lease=${deployRef}:${remote}`, 'origin', 'refs/heads/deploy:refs/heads/deploy'], repository)
  console.log('Branche deploy poussée vers origin. GitHub Pages doit utiliser deploy et /docs.')
} catch (error) {
  console.error(`Déploiement interrompu : ${error.message}`)
  process.exitCode = 1
} finally {
  if (deployLock) {
    closeSync(deployLock.descriptor)
    rmSync(deployLock.path)
  }
  if (temporary) rmSync(temporary, { recursive: true, force: true })
}
