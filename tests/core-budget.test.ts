import test from 'node:test'
import assert from 'node:assert/strict'
import { adapters, render } from '../src/install.ts'

test('each default adapter fits the core budget and retains the standalone safeguards', () => {
	for (const host of Object.keys(adapters)) {
		const text = render(host).replaceAll('\r\n', '\n')
		const words = text.trim().split(/\s+/).length
		const bytes = Buffer.byteLength(text)
		assert.ok(words <= 550 && bytes <= 4500, host + ' uses ' + words + ' words and ' + bytes + ' bytes')
		const general = text.split('The remaining sections apply only to software development.')[0]
		assert.ok(general.length < text.length)
		assert.match(general, /secrets, personal data/)
		assert.match(general, /synthetic examples and fixtures/)
		assert.match(general, /Never transfer information/)
		for (const pattern of [
			/approval.*(external|communication)/i, /never.*self-review.*independent/i,
			/critical.*irreversible.*production impact.*approval.*recovery/i,
			/high.*data integrity.*migrations.*specialist.*integration/i, /test high-impact failures safely/i,
			/authorized feature branches/i, /preserve.*work/i, /no recurring|never schedule recurring/i,
			/unavailable.*verification/i, /swekit skill NAME/, /swekit communication/,
			/failed or skipped checks/, /required approvals/, /material risks/
		]) assert.match(text, pattern, host + ' lacks ' + pattern)
	}
})
