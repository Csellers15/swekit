// Synthetic measurements to exercise the runner without editing project files.
const i = Number(process.argv[2])
const score = [100, 97, 80, 40][i]
console.log(JSON.stringify({ label: 'case-' + i, pass: i !== 3, values: [score, score + 1, score - 1] }))
