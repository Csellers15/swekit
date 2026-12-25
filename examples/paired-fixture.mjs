// Synthetic benchmark input. Copy only this file and QUICKSTART.txt into each arm.
export function search(rows, query) {
	return rows.filter(row => row.includes(query.trim())).slice(0, 3)
}

export function load(get) {
	for (let attempt = 1; ; attempt++) {
		try { return get() }
		catch (error) { if (attempt === 3) throw error }
	}
}

export function save(store, actor, value) {
	store.value = value
	return true
}

if (process.argv[2] === 'demo') console.log(search(['alpha', 'beta'], 'alp').join(','))
