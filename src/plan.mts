import { cases } from './fixture.mts'
import { methods, prompt } from './score.mts'

// Rotate the first method, and alternate which screen is shown first.
export const trials = [0, 1, 2].flatMap((round) =>
  [0, 2].flatMap((i) => {
    const pair = cases.slice(i, i + 2)
    if ((round + i / 2) % 2) pair.reverse()
    return pair.flatMap((c, index) =>
      methods.map((_, j) => {
        const method = methods[(round + index + j) % 3]
        return { id: c.id, round: round + 1, method, prompt: prompt(c, method) }
      }),
    )
  }),
)
