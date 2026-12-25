import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'

test('approved handoff travels between clones and lessons stay private and reversible', (t) => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'handoff-')))
	t.after(() => fs.rmSync(root, { recursive: true, force: true }))
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	const p = (name: string) => path.join(root, name)
	function git(name: string, ...args: string[]) {
		return execFileSync('git', ['-C', p(name), '-c', 'user.name=test', '-c', 'user.email=test@example.invalid',
			...args], { encoding: 'utf8' }).trim()
	}
	for (const repo of ['project', 'notes']) {
		fs.mkdirSync(p(repo))
		git(repo, 'init', '-q', '-b', 'main')
		git(repo, 'remote', 'add', 'origin', 'https://github.com/example/' + repo + '.git')
		git(repo, 'commit', '--allow-empty', '-qm', 'base')
	}
	let machine = ''
	function connect(scope = 'personal') {
		const home = p('home' + machine)
		fs.mkdirSync(home, { recursive: true })
		fs.writeFileSync(path.join(home, 'profiles.yaml'), stringify({
			[p('project' + machine)]: scope, [p('notes' + machine)]: scope
		}))
		fs.writeFileSync(path.join(home, scope === 'work' ? 'notebook-work.txt' : 'notebook.txt'),
			p('notes' + machine) + '\nhttps://github.com/example/notes.git\n')
	}
	connect()
	let linked = false
	function run(args: string, input?: object | string, denied = false) {
		const result = spawnSync(process.execPath, [cli, 'knowledge', ...args.split(' ')], {
			cwd: p(linked ? 'linked' : 'project' + machine), env: { ...process.env, SWEKIT_HOME: p('home' + machine) },
			encoding: 'utf8', input: typeof input === 'string' ? input : input ? JSON.stringify(input) : ''
		})
		assert.equal(result.status, denied ? 1 : 0, result.stderr)
		if (denied) {
			assert.doesNotMatch(result.stderr + result.stdout, /sensitive|handoff-/)
			return
		}
		return JSON.parse(result.stdout)
	}
	const draft = { objective: 'Verify the parser', decisions: 'Reject duplicates', gaps: 'Mac pending', next: 'Test on Mac' }
	run('handoff draft unsafe', { ...draft, next: '/tmp/sensitive' }, true)
	run('handoff draft logs', { ...draft, transcript: 'sensitive' }, true)
	run('handoff draft duplicate', '{"objective":"a","decisions":"b","gaps":"c","next":"d","next":"e"}', true)
	const { digest } = run('handoff draft parser', draft)
	assert.equal(git('notes', 'status', '--porcelain'), '')
	run('handoff share parser wrong', undefined, true)
	run('handoff share parser ' + digest)
	assert.ok(git('notes', 'status', '--porcelain'))
	git('notes', 'add', 'handoffs')
	git('notes', 'commit', '-qm', 'share')
	machine = '2'
	for (const name of ['project', 'notes']) {
		git(name, 'clone', '-q', '--no-local', p(name), p(name + machine))
		git(name + machine, 'remote', 'set-url', 'origin', 'https://github.com/example/' + name + '.git')
	}
	connect()
	run('handoff restore parser wrong', undefined, true)
	const restore = 'handoff restore parser ' + digest
	assert.equal(run(restore).record.next, draft.next)
	git('project2', 'worktree', 'add', '-q', '-b', 'linked', p('linked'))
	linked = true
	const bindings = p('home2/profiles.yaml')
	for (const profile of ['work', 'personal']) {
		fs.writeFileSync(bindings, stringify({
			[p('project2')]: 'personal', [p('notes2')]: 'personal', [p('linked')]: profile
		}))
		if (profile === 'work') run(restore, undefined, true)
		else assert.deepEqual(run(restore).drift, ['branch'])
	}
	linked = false
	connect()
	git('project2', 'checkout', '-qb', 'changed')
	git('project2', 'commit', '--allow-empty', '-qm', 'different')
	assert.deepEqual(run(restore).drift, ['branch', 'revision'])
	fs.unlinkSync(p('home2/notebook.txt'))
	connect('work')
	run(restore, undefined, true)
	fs.unlinkSync(p('home2/notebook-work.txt'))
	connect()
	const proposal = { topic: 'duplicate keys', guidance: 'Reject repeated keys', evidence: 'Two failing inputs',
		limits: 'Configuration only', verify: 'Run duplicate fixtures' }
	const communicate = () => execFileSync(process.execPath, [cli, 'communication'], {
		cwd: p('project' + machine), env: { ...process.env, SWEKIT_HOME: p('home' + machine) }, encoding: 'utf8'
	})
	const observed = { ...proposal, topic: 'boundaries', guidance: 'Test the last accepted value' }
	run('lesson observe edges', observed, true)
	run('lesson enable', { topics: ['boundaries'] })
	assert.equal(run('lesson observe edges', observed).count, 1)
	assert.equal(run('lesson observe edges', observed).count, 1)
	run('lesson enable', { topics: ['/tmp/sensitive'] }, true)
	run('lesson enable', { topics: ['private@example.invalid'] }, true)
	const pending = run('lesson observe edges', { ...observed, evidence: 'Repeated on the next release' })
	assert.equal(pending.state, 'pending')
	assert.doesNotMatch(communicate(), /last accepted value/)
	run('lesson approve edges ' + pending.digest)
	assert.match(communicate(), /last accepted value/)
	assert.equal(run('lesson recall').length, 1)
	run('lesson disable')
	assert.doesNotMatch(communicate(), /last accepted value/)
	run('lesson enable', { topics: ['duplicate keys'] })
	assert.equal(run('lesson recall').length, 0)
	run('lesson enable', { topics: ['boundaries'] })
	assert.match(communicate(), /last accepted value/)
	run('lesson share edges wrong', undefined, true)
	run('lesson share edges ' + pending.digest)
	run('lesson disable')
	git('notes2', 'add', 'reviewed-lessons')
	git('notes2', 'commit', '-qm', 'reviewed reference')
	assert.doesNotMatch(communicate(), /last accepted value/)
	git('notes', 'fetch', '-q', p('notes2'), 'main')
	git('notes', 'merge', '-q', '--ff-only', 'FETCH_HEAD')
	machine = ''
	run('lesson import edges wrong', undefined, true)
	assert.equal(run('lesson import edges ' + pending.digest).state, 'pending')
	run('lesson enable', { topics: ['boundaries'] })
	assert.equal(run('lesson recall').length, 0)
	run('lesson approve edges ' + pending.digest)
	assert.equal(run('lesson recall').length, 1)
	run('lesson reverse edges ' + pending.digest)
	assert.equal(run('lesson recall').length, 0)
	run('lesson import edges ' + pending.digest, undefined, true)
	machine = '2'
	run('lesson enable', { topics: ['boundaries'] })
	const reviews = p('home2/reviews/personal')
	const registry = path.join(reviews, fs.readdirSync(reviews)[0], 'lessons', 'registry.json')
	const stored = JSON.parse(fs.readFileSync(registry, 'utf8'))
	stored.find((entry: { id: string }) => entry.id === 'edges').approvedAt = 1
	fs.writeFileSync(registry, JSON.stringify(stored))
	assert.equal(run('lesson recall').length, 0)
	assert.equal(run('lesson list')[0].id, 'edges')
	run('lesson reverse edges ' + pending.digest)
	const lesson = run('lesson propose parser', proposal)
	assert.equal(run('lesson list').length, 0)
	assert.equal(run('lesson pending')[0].digest, lesson.digest)
	fs.unlinkSync(p('home2/notebook.txt'))
	connect('work')
	const workLesson = run('lesson propose parser', proposal)
	assert.notEqual(workLesson.digest, lesson.digest)
	run('lesson approve parser ' + lesson.digest, undefined, true)
	fs.unlinkSync(p('home2/notebook-work.txt'))
	connect()
	run('lesson propose repeated', proposal, true)
	const other = run('lesson propose opposite', { ...proposal, guidance: 'Allow repeated keys' })
	assert.deepEqual(other.conflicts, ['parser'])
	run('lesson approve parser wrong', undefined, true)
	run('lesson approve parser ' + lesson.digest)
	assert.equal(run('lesson list')[0].guidance, proposal.guidance)
	run('lesson approve opposite ' + other.digest, undefined, true)
	run('lesson reject opposite ' + other.digest)
	run('lesson reverse parser ' + lesson.digest)
	assert.equal(run('lesson list').length, 0)
	assert.equal(git('notes2', 'status', '--porcelain'), '')
	git('project2', 'remote', 'set-url', 'origin', 'https://github.com/example/other.git')
	run(restore, undefined, true)
	const another = run('handoff draft parser', draft)
	run('handoff share parser ' + another.digest)
	assert.equal(fs.readdirSync(p('notes2/handoffs')).length, 2)
	assert.equal(git('project2', 'status', '--porcelain'), '')
})
