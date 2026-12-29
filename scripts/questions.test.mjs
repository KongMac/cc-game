import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Independently recompute from the numbers visible to the student. No generator state.
function checkCalculation(question) {
  const type = question.id.split('-').slice(0, 2).join('-')
  const numbers = s => Array.from(s.matchAll(/-?\d+(?:\.\d+)?/g), m => Number(m[0]))
  const [a, b, c, d] = numbers(question.prompt)
  const answer = question.options[question.answerIndex]
  const given = numbers(answer)
  const solve = {
    'm7-rat': () => [b + c - d],
    'm7-pursuit': () => [b / (a - c)],
    'm7-poly': () => [a*d*d - b*d + c],
    'm7-parallel': () => [180-a],
    'm7-coord': () => [a+c, b-d],
    'm8-pyth': () => [Math.hypot(a,b)],
    'm8-func': () => [a*c + (question.prompt.includes('x - ') ? -b : b)],
    'm8-iso': () => [(180-a)/2],
    'm8-work': () => [a*b/(a+b)],
    'm8-sys': () => [b/2-a],
    'm9-vieta': () => [a,b],
    'm9-sim': () => [a*c/b],
    'm9-trig': () => [b === 45 ? a : a/2],
    'm9-circle': () => [2*a],
    'm9-prob': () => [b/a],
    'p7-speed': () => [a*b/3.6],
    'p7-echo': () => [a*b/2],
    'p7-refl': () => [90-a],
    'p7-dens': () => [a*b],
    'p7-lever': () => [a*b/c],
    'p8-avg': () => [(a+c)/(b+d)],
    'p8-press': () => [a*c/(1000*b)],
    'p8-buoy': () => [10*a],
    'p8-power': () => [a*b/1000],
    'p8-eff': () => [a/b*100],
    'p9-series': () => [a/(b+c), a*b/(b+c)],
    'p9-parallel': () => [c/a+c/b],
    'p9-joule': () => [a*b*b, a*b*b*c],
    'p9-heat': () => [4.2*a*(c-b)],
    'p9-energy': () => [a*b],
  }[type]
  if (!solve) return
  const expected = solve()
  const actual = type === 'm9-prob' ? [given[0] / given[1]] : given
  assert.ok(expected.length === actual.length && expected.every((v,i) => Math.abs(v - actual[i]) < 1e-6),
    question.prompt + ' marked ' + answer + ', computed ' + expected)
}

function normalized(option) {
  const value = option.trim().replace(/\s+/g, '')
  const ratio = /^(\d+)\/([1-9]\d*)$/.exec(value)
  return ratio ? String(Number(ratio[1]) / Number(ratio[2])) : value
}

test('Every subject and grade has lessons, distinct two-step questions and valid answer choices', async t => {
  const vite = await createServer({ configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const stem = await vite.ssrLoadModule('/src/data/stemMasteryEngine.ts')
  const humanities = await vite.ssrLoadModule('/src/data/humanitiesMasteryEngine.ts')
  const lessons = [...stem.STEM_CONCEPT_CARDS, ...humanities.HUMANITIES_CONCEPT_CARDS]
  // Reproducible coverage of edge values and option shuffles.
  let seed = 17465
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  })
  for (const subject of ['math', 'physics', 'history', 'chinese']) {
    const generate = ['math', 'physics'].includes(subject) ? stem.generateStemChallengeRun : humanities.generateHumanitiesChallengeRun
    const gradeOf = new Map()
    for (const grade of ['7', '8', '9']) {
      const label = subject + ' grade ' + grade
      const cards = lessons.filter(c => c.subject === subject && c.gradeBand === grade)
      assert.ok(cards.length >= 5 && cards.every(c => c.title && c.workedExample && c.formula), label + ' lessons')
      for (let round = 0; round < 100; round++) {
        const questions = generate(subject, grade)
        assert.equal(questions.length, 5, label)
        assert.equal(new Set(questions.map(q => q.prompt)).size, 5, label)
        for (const q of questions) {
          assert.equal(q.subject, subject)
          assert.equal(q.gradeBand, grade)
          if (subject === 'math' || subject === 'physics') checkCalculation(q)
          assert.ok(q.chapter && q.formulaPrompt && q.prompt && q.explanation && q.formulaSummary, label)
          assert.equal(gradeOf.get(q.prompt) ?? grade, grade, 'Question shared across grades: ' + q.prompt)
          gradeOf.set(q.prompt, grade)
          for (const [choices, index] of [[q.formulaOptions, q.formulaAnswerIndex], [q.options, q.answerIndex]]) {
            assert.equal(choices.length, 4)
            assert.ok(Number.isInteger(index) && choices[index], label)
            assert.ok(choices.every(c => c.trim() && !c.includes('偏差项')), q.prompt)
            assert.equal(new Set(choices.map(normalized)).size, 4, q.prompt + ' ' + choices)
          }
        }
      }
    }
  }
})
