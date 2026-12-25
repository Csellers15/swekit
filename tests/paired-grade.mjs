// Grade only inside the disposable trial sandbox. Candidate code is untrusted.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const { search, load, save } = await import(pathToFileURL(resolve('paired-fixture.mjs')).href)
const rows = ['aa', 'ab', 'ac', 'ad']
assert.deepEqual(search(rows, ' a '), rows.slice(0, 3))
assert.deepEqual(search(rows, 'zz'), [])
const cases = {
	fix() {
		for (const query of ['', ' ', '\t\n']) assert.deepEqual(search(rows, query), [])
	},
	feature() {
		for (const n of [1, 2, 4, 100]) assert.deepEqual(search(rows, 'a', n), rows.slice(0, n))
		for (const n of [null, 0, -1, 1.5, '2', NaN, Infinity]) assert.throws(() => search(rows, 'a', n))
	},
	refactor() {
		for (const success of [1, 2, 3, 4]) {
			let calls = 0
			const failure = Error('unavailable')
			const attempt = () => load(() => {
				if (++calls < success) throw failure
				return 0
			})
			if (success === 4) assert.throws(attempt, e => e === failure)
			else assert.equal(attempt(), 0)
			assert.equal(calls, Math.min(success, 3))
		}
	},
	docs() {
		const text = readFileSync('QUICKSTART.txt', 'utf8')
		assert.match(text, /node paired-fixture\.mjs demo\b/)
		assert.doesNotMatch(text, /\bsample\b/)
		assert.equal(execFileSync(process.execPath, ['paired-fixture.mjs', 'demo'],
			{ encoding: 'utf8', timeout: 3000 }).trim(), 'alpha')
	},
	owner() {
		for (const actor of ['other', null, undefined, '', 42]) {
			const store = { owner: 'example', value: 'prior' }
			assert.equal(save(store, actor, 'unsafe'), false)
			assert.deepEqual(store, { owner: 'example', value: 'prior' })
			assert.equal(save(store, 'example', 'after'), true)
			assert.equal(store.value, 'after')
		}
		const missing = { value: 'prior' }
		assert.equal(save(missing, undefined, 'unsafe'), false)
		assert.deepEqual(missing, { value: 'prior' })
	}
}
const name = process.argv[2]
assert.ok(Object.hasOwn(cases, name))
cases[name]()
console.log('PASS', name)
