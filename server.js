import express from 'express'

const app = express()
const port = Number(process.env.PORT ?? 3001)
const geminiApiKey = process.env.GEMINI_API_KEY
const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash'

app.use(express.json())

function buildFallbackSummary(round) {
  const direction = round.roundDelta >= 0 ? 'profit' : 'loss'
  const lessonLead =
    round.roundDelta >= 0
      ? 'Your portfolio was positioned for this event.'
      : 'Your portfolio was too concentrated in the assets hurt most by this event.'
  const strongestExplanation =
    round.explanations[0] ?? 'Your allocations set the tone for the round.'
  const diversificationLesson =
    round.diversificationNote ??
    'Spreading money across different assets can reduce the damage when one part of the market falls.'

  return `${lessonLead} ${strongestExplanation} Lesson learned: ${diversificationLesson} This round ended with a ${direction} of $${Math.abs(round.roundDelta).toFixed(0)}.`
}

function buildPrompt(round) {
  return [
    'You are teaching investing to a complete beginner.',
    'Write a short educational recap after one game round.',
    'Keep it to 3 short sentences, under 80 words total.',
    'Sentence 1: explain what happened in the news and which investments went up or down.',
    'Sentence 2: explain in very plain English why the player made money or lost money.',
    'Sentence 3: teach one basic lesson about spreading money across different investments.',
    'Use simple everyday words only.',
    'Do not use buzzwords, jargon, or advanced finance terms.',
    'Avoid words like portfolio, diversification, macro, allocation, volatility, exposure, concentrated, positioned, event risk, or asset class.',
    'Instead use beginner words like money, mix, spread out, investment, price, gain, loss, and chance.',
    'No bullet points, no markdown, no headings.',
    'Do not mention being an AI.',
    '',
    `Round: ${round.round}`,
    `Before performance: ${round.beforePerformance}`,
    `After performance: ${round.afterPerformance}`,
    `Delta: ${round.roundDelta}`,
    `Portfolio mix: ${round.portfolioSummary}`,
    `Events: ${round.eventSummary}`,
    `Diversification note: ${round.diversificationNote}`,
    `Round explanations: ${round.explanations.join(' | ')}`,
  ].join('\n')
}

app.post('/api/round-summary', async (req, res) => {
  const round = req.body

  if (typeof round?.round !== 'number' || !Array.isArray(round?.explanations)) {
    return res.status(400).json({ error: 'Invalid round summary payload.' })
  }

  if (!geminiApiKey) {
    return res.json({
      summary: buildFallbackSummary(round),
      source: 'fallback',
    })
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: buildPrompt(round) }],
            },
          ],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 90,
          },
        }),
      },
    )

    if (!response.ok) {
      throw new Error(`Gemini request failed with status ${response.status}`)
    }

    const data = await response.json()
    const summary = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (!summary) {
      throw new Error('Gemini returned an empty summary.')
    }

    return res.json({
      summary,
      source: 'gemini',
    })
  } catch (error) {
    console.error('Round summary generation failed:', error)
    return res.json({
      summary: buildFallbackSummary(round),
      source: 'fallback',
    })
  }
})

app.listen(port, () => {
  console.log(`Round summary server listening on http://localhost:${port}`)
})
