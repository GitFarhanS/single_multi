import { randomUUID } from 'node:crypto'
import express from 'express'

const app = express()
const port = Number(process.env.PORT ?? 3001)
const geminiApiKey = process.env.GEMINI_API_KEY
const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash'

const STARTING_MONEY = 10000
const BLOCK_COST = 2000
const MAX_ROUNDS = 3
const NEWS_PHASE_MS = 3000
const PLACEMENT_PHASE_MS = 30000

const blockOptions = [
  { id: 'gold', label: 'Gold' },
  { id: 'cash', label: 'Cash' },
  { id: 'bonds', label: 'Bonds' },
  { id: 'energy', label: 'Energy' },
  { id: 'oil', label: 'Oil' },
  { id: 'real-estate', label: 'Real Estate' },
  { id: 'finance', label: 'Finance' },
  { id: 'defence', label: 'Defence' },
]

const eventTypes = [
  'interest_rate_hike',
  'interest_rate_cut',
  'war',
  'ai_breakthrough',
  'recession_fears',
  'oil_supply_shock',
  'housing_boom',
  'bank_crisis',
  'inflation_spike',
]

const impactRules = {
  interest_rate_hike: {
    'real-estate': -2,
    finance: +2,
    bonds: -2,
    cash: +1,
  },
  interest_rate_cut: {
    'real-estate': +2,
    finance: -1,
    bonds: +2,
    cash: -1,
  },
  war: {
    defence: +4,
    energy: +2,
    oil: +3,
    finance: -2,
  },
  ai_breakthrough: {
    finance: +1,
    energy: -1,
  },
  recession_fears: {
    finance: -4,
    'real-estate': -3,
    bonds: +3,
    gold: +2,
    cash: +2,
  },
  oil_supply_shock: {
    oil: +5,
    energy: +3,
    finance: -1,
  },
  housing_boom: {
    'real-estate': +4,
    finance: +2,
  },
  bank_crisis: {
    finance: -5,
    gold: +3,
    bonds: +3,
    cash: +2,
  },
  inflation_spike: {
    gold: +3,
    cash: -2,
    bonds: -3,
  },
}

const newsTemplates = {
  interest_rate_hike: [
    'Central bank unexpectedly raises interest rates',
    'Rates climb amid inflation concerns',
  ],
  interest_rate_cut: [
    'Central bank cuts rates to support growth',
    'Borrowing gets cheaper after policy easing',
  ],
  war: [
    'Geopolitical tensions escalate into conflict',
    'Military action shocks global markets',
  ],
  ai_breakthrough: [
    'Major AI breakthrough announced',
    'Tech firms surge after AI innovation',
  ],
  recession_fears: [
    'Economic slowdown fears rise across markets',
    'Investors brace for potential recession',
  ],
  oil_supply_shock: [
    'Oil supply disruption triggers price volatility',
    'Energy markets spike on supply concerns',
  ],
  housing_boom: [
    'Housing demand surges in key regions',
    'Property markets rally on strong buying',
  ],
  bank_crisis: [
    'Major bank faces liquidity crisis',
    'Financial sector shaken by collapse fears',
  ],
  inflation_spike: [
    'Inflation jumps above expectations',
    'Consumer prices accelerate sharply this quarter',
  ],
}

const slotKeys = new Set(
  [1, 3, 5, 7, 9, 11, 13].flatMap((y) => [3, 7].map((x) => `${x},${y}`)),
)

const blockOptionsById = new Map(blockOptions.map((block) => [block.id, block]))
const rooms = new Map()

app.use(express.json())

app.get('/', (_req, res) => {
  res.type('text/plain').send('Backend is running. Open the frontend dev server URL instead, usually http://127.0.0.1:5174/')
})

function applyNoise(base) {
  const noise = (Math.random() - 0.5) * 2
  return base + noise
}

function getPlayerName(rawName) {
  const cleaned = typeof rawName === 'string' ? rawName.trim() : ''
  return cleaned.slice(0, 24) || 'Player'
}

function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  while (code.length < 5) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

function createRoomCode() {
  let code = randomCode()
  while (rooms.has(code)) {
    code = randomCode()
  }
  return code
}

function createPlayer(name) {
  return {
    id: randomUUID(),
    name: getPlayerName(name),
    money: STARTING_MONEY,
    blocks: {},
    latestRoundProfit: 0,
    latestSummary: null,
    latestSummarySource: 'fallback',
  }
}

function summarizePortfolio(blocks) {
  const entries = Object.values(blocks)
  if (entries.length === 0) {
    return 'No investments were placed.'
  }

  const countsByAsset = entries.reduce((acc, block) => {
    acc[block.assetId] = (acc[block.assetId] ?? 0) + 1
    return acc
  }, {})

  return Object.entries(countsByAsset)
    .sort(([, leftCount], [, rightCount]) => rightCount - leftCount)
    .map(([assetId, count]) => `${blockOptionsById.get(assetId)?.label ?? assetId} x${count}`)
    .join(', ')
}

function buildSpreadOutNote(blocks) {
  const uniqueInvestments = new Set(Object.values(blocks).map((block) => block.assetId)).size

  if (Object.keys(blocks).length === 0) {
    return 'You kept your money on the sidelines, so you avoided swings but also had no chance to grow.'
  }

  if (uniqueInvestments === 1) {
    return 'All of your money was in one type of investment, so one bad move had a big effect.'
  }

  if (uniqueInvestments <= 2) {
    return 'You spread your money a little, but a bad move in one area could still hit hard.'
  }

  return 'You spread your money across several kinds of investments, which can help one winner balance out one loser.'
}

function buildFallbackSummary(round) {
  const direction = round.roundDelta >= 0 ? 'gain' : 'loss'
  const opening =
    round.roundDelta >= 0
      ? 'Your money was in places that rose when this news hit.'
      : 'Too much of your money was in places that fell when this news hit.'
  const explanation = round.explanations[0] ?? 'The mix of your investments drove the result.'

  return `${opening} ${explanation} Basic lesson: spread your money across different investments so one bad round does not decide everything. This round ended with a ${direction} of $${Math.abs(round.roundDelta).toFixed(0)}.`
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

async function generateRoundSummary(round) {
  if (!geminiApiKey) {
    return {
      summary: buildFallbackSummary(round),
      source: 'fallback',
    }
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
            temperature: 0.4,
            maxOutputTokens: 256,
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

    return {
      summary,
      source: 'gemini',
    }
  } catch (error) {
    console.error('Round summary generation failed:', error)
    return {
      summary: buildFallbackSummary(round),
      source: 'fallback',
    }
  }
}

function buildPlayerExplanations(player, room, assetChanges, roundProfit) {
  const holdings = Object.values(player.blocks)
  if (holdings.length === 0) {
    return ['No investments were placed, so this round did not change your money.']
  }

  const biggestMoves = Object.entries(assetChanges)
    .sort(([, left], [, right]) => Math.abs(right.totalDelta) - Math.abs(left.totalDelta))
    .slice(0, 2)
    .map(([assetId, data]) => {
      const label = blockOptionsById.get(assetId)?.label ?? assetId
      const direction = data.totalDelta >= 0 ? 'went up' : 'went down'
      return `${label} ${direction}, which changed your money by $${Math.abs(data.totalDelta).toFixed(0)}.`
    })

  const biggestHolding = holdings.reduce((largest, current) => {
    if (!largest) return current
    return current.investment > largest.investment ? current : largest
  }, null)

  if (biggestHolding) {
    biggestMoves.push(
      `${blockOptionsById.get(biggestHolding.assetId)?.label ?? biggestHolding.assetId} had the biggest effect because you put more money there.`,
    )
  }

  if (biggestMoves.length === 0) {
    biggestMoves.push(
      `Your money moved ${roundProfit >= 0 ? 'up' : 'down'} because of how your picks matched the news.`,
    )
  }

  return biggestMoves
}

function createRoundPayload({ room, player, roundProfit, assetChanges }) {
  return {
    round: room.round,
    beforePerformance: Number((player.money - roundProfit).toFixed(2)),
    afterPerformance: Number(player.money.toFixed(2)),
    roundDelta: Number(roundProfit.toFixed(2)),
    portfolioSummary: summarizePortfolio(player.blocks),
    eventSummary: room.currentNews,
    diversificationNote: buildSpreadOutNote(player.blocks),
    explanations: buildPlayerExplanations(player, room, assetChanges, roundProfit),
  }
}

function createRoom(hostName) {
  const host = createPlayer(hostName)
  const room = {
    code: createRoomCode(),
    hostId: host.id,
    round: 0,
    maxRounds: MAX_ROUNDS,
    phase: 'lobby',
    currentEventType: null,
    currentNews: null,
    impactsByAsset: {},
    newsEndsAt: null,
    placementEndsAt: null,
    players: [host],
    winnerId: null,
    isResolving: false,
    lastRoundAssetResults: [],
  }

  rooms.set(room.code, room)
  return { room, player: host }
}

function chooseNews(eventType) {
  const options = newsTemplates[eventType] ?? ['Markets react to breaking news.']
  return options[Math.floor(Math.random() * options.length)]
}

function buildImpactTable(eventType) {
  return Object.fromEntries(
    blockOptions.map((block) => {
      const base = impactRules[eventType]?.[block.id] ?? 0
      return [block.id, Number(applyNoise(base).toFixed(2))]
    }),
  )
}

function findRoom(roomCode) {
  return rooms.get(String(roomCode || '').trim().toUpperCase())
}

function findPlayer(room, playerId) {
  return room?.players.find((player) => player.id === playerId)
}

function totalProfit(player) {
  return Number((player.money - STARTING_MONEY).toFixed(2))
}

function serializePlayer(player, includeBlocks = true) {
  return {
    id: player.id,
    name: player.name,
    money: Number(player.money.toFixed(2)),
    totalProfit: totalProfit(player),
    latestRoundProfit: Number(player.latestRoundProfit.toFixed(2)),
    latestSummary: player.latestSummary,
    latestSummarySource: player.latestSummarySource,
    blocks: includeBlocks
      ? Object.entries(player.blocks).map(([tileKey, block]) => ({
          tileKey,
          assetId: block.assetId,
          investment: block.investment,
        }))
      : [],
  }
}

async function finalizeRound(room) {
  room.lastRoundAssetResults = blockOptions.map((block) => ({
    id: block.id,
    label: block.label,
    percent: room.impactsByAsset[block.id] ?? 0,
  }))

  const summaryPromises = room.players.map(async (player) => {
    const assetChanges = {}
    let roundProfit = 0

    Object.values(player.blocks).forEach((block) => {
      const impactPercent = room.impactsByAsset[block.assetId] ?? 0
      const delta = (block.investment * impactPercent) / 100
      roundProfit += delta
      assetChanges[block.assetId] ??= {
        totalDelta: 0,
      }
      assetChanges[block.assetId].totalDelta += delta
    })

    player.money = Number((player.money + roundProfit).toFixed(2))
    player.latestRoundProfit = Number(roundProfit.toFixed(2))

    const summaryPayload = createRoundPayload({
      room,
      player,
      roundProfit,
      assetChanges,
    })
    const summaryResponse = await generateRoundSummary(summaryPayload)
    player.latestSummary = summaryResponse.summary
    player.latestSummarySource = summaryResponse.source
  })

  await Promise.all(summaryPromises)

  room.newsEndsAt = null
  room.placementEndsAt = null

  if (room.round >= room.maxRounds) {
    room.phase = 'finished'
    const [leftPlayer, rightPlayer] = room.players
    if (leftPlayer && rightPlayer) {
      const leftProfit = totalProfit(leftPlayer)
      const rightProfit = totalProfit(rightPlayer)
      room.winnerId =
        leftProfit === rightProfit ? null : leftProfit > rightProfit ? leftPlayer.id : rightPlayer.id
    }
  } else {
    room.phase = 'results'
  }
}

async function advanceRoomIfNeeded(room) {
  if (!room) return

  const now = Date.now()

  if (room.phase === 'news' && room.newsEndsAt && now >= room.newsEndsAt) {
    room.phase = 'placing'
    room.placementEndsAt = now + PLACEMENT_PHASE_MS
    room.newsEndsAt = null
  }

  if (room.phase === 'placing' && room.placementEndsAt && now >= room.placementEndsAt) {
    if (!room.isResolving) {
      room.isResolving = true
      try {
        await finalizeRound(room)
      } finally {
        room.isResolving = false
      }
    }
  }
}

function createSnapshot(room, playerId) {
  const player = findPlayer(room, playerId)
  const opponent = room.players.find((entry) => entry.id !== playerId) ?? null
  const now = Date.now()
  const endsAt =
    room.phase === 'news'
      ? room.newsEndsAt
      : room.phase === 'placing'
        ? room.placementEndsAt
        : null

  return {
    roomCode: room.code,
    phase: room.phase,
    round: room.round,
    maxRounds: room.maxRounds,
    currentNews: room.currentNews,
    countdownMs: endsAt ? Math.max(0, endsAt - now) : 0,
    canStartRound:
      room.hostId === playerId &&
      room.players.length === 2 &&
      (room.phase === 'lobby' || room.phase === 'results') &&
      room.round < room.maxRounds,
    waitingForOpponent: room.players.length < 2,
    player: player ? serializePlayer(player, true) : null,
    opponent: opponent ? serializePlayer(opponent, false) : null,
    assetResults: room.lastRoundAssetResults,
    winner:
      room.phase === 'finished'
        ? room.winnerId
          ? {
              id: room.winnerId,
              name: room.players.find((entry) => entry.id === room.winnerId)?.name ?? 'Winner',
            }
          : {
              id: null,
              name: 'Tie',
            }
        : null,
  }
}

app.post('/api/round-summary', async (req, res) => {
  const round = req.body

  if (typeof round?.round !== 'number' || !Array.isArray(round?.explanations)) {
    return res.status(400).json({ error: 'Invalid round summary payload.' })
  }

  return res.json(await generateRoundSummary(round))
})

app.post('/api/matches', (req, res) => {
  const { playerName } = req.body ?? {}
  const { room, player } = createRoom(playerName)

  return res.status(201).json({
    roomCode: room.code,
    playerId: player.id,
    playerName: player.name,
  })
})

app.post('/api/matches/join', (req, res) => {
  const room = findRoom(req.body?.roomCode)
  if (!room) {
    return res.status(404).json({ error: 'Game room not found.' })
  }

  if (room.players.length >= 2) {
    return res.status(409).json({ error: 'This game room already has two players.' })
  }

  if (room.phase !== 'lobby') {
    return res.status(409).json({ error: 'This game has already started.' })
  }

  const player = createPlayer(req.body?.playerName)
  room.players.push(player)

  return res.json({
    roomCode: room.code,
    playerId: player.id,
    playerName: player.name,
  })
})

app.post('/api/matches/:roomCode/start', async (req, res) => {
  const room = findRoom(req.params.roomCode)
  const playerId = req.body?.playerId

  if (!room) {
    return res.status(404).json({ error: 'Game room not found.' })
  }

  await advanceRoomIfNeeded(room)

  if (room.hostId !== playerId) {
    return res.status(403).json({ error: 'Only the host can start the next round.' })
  }

  if (room.players.length < 2) {
    return res.status(409).json({ error: 'A second player must join first.' })
  }

  if (!(room.phase === 'lobby' || room.phase === 'results')) {
    return res.status(409).json({ error: 'The round cannot be started right now.' })
  }

  if (room.round >= room.maxRounds) {
    return res.status(409).json({ error: 'This match is already finished.' })
  }

  room.round += 1
  room.phase = 'news'
  room.currentEventType = eventTypes[Math.floor(Math.random() * eventTypes.length)]
  room.currentNews = chooseNews(room.currentEventType)
  room.impactsByAsset = buildImpactTable(room.currentEventType)
  room.newsEndsAt = Date.now() + NEWS_PHASE_MS
  room.placementEndsAt = null
  room.lastRoundAssetResults = []

  return res.json(createSnapshot(room, playerId))
})

app.post('/api/matches/:roomCode/actions', async (req, res) => {
  const room = findRoom(req.params.roomCode)
  const { playerId, type, tileKey, assetId } = req.body ?? {}

  if (!room) {
    return res.status(404).json({ error: 'Game room not found.' })
  }

  await advanceRoomIfNeeded(room)

  const player = findPlayer(room, playerId)
  if (!player) {
    return res.status(403).json({ error: 'Player not found in this room.' })
  }

  if (room.phase !== 'placing') {
    return res.status(409).json({ error: 'You can only change investments during the placement phase.' })
  }

  if (type === 'sell_all') {
    const refund = Object.values(player.blocks).reduce((sum, block) => sum + block.investment, 0)
    player.money = Number((player.money + refund).toFixed(2))
    player.blocks = {}
    return res.json(createSnapshot(room, playerId))
  }

  if (!slotKeys.has(tileKey)) {
    return res.status(400).json({ error: 'That tile is not a valid slot.' })
  }

  if (type === 'sell_block') {
    const existing = player.blocks[tileKey]
    if (!existing) {
      return res.status(409).json({ error: 'There is no investment on that tile.' })
    }
    player.money = Number((player.money + existing.investment).toFixed(2))
    delete player.blocks[tileKey]
    return res.json(createSnapshot(room, playerId))
  }

  if (type === 'set_block') {
    if (!blockOptionsById.has(assetId)) {
      return res.status(400).json({ error: 'Unknown investment type.' })
    }

    const existing = player.blocks[tileKey]
    if (existing) {
      existing.assetId = assetId
      return res.json(createSnapshot(room, playerId))
    }

    if (player.money < BLOCK_COST) {
      return res.status(409).json({ error: 'Not enough money to place a new investment.' })
    }

    player.money = Number((player.money - BLOCK_COST).toFixed(2))
    player.blocks[tileKey] = {
      assetId,
      investment: BLOCK_COST,
    }
    return res.json(createSnapshot(room, playerId))
  }

  return res.status(400).json({ error: 'Unknown action type.' })
})

app.get('/api/matches/:roomCode', async (req, res) => {
  const room = findRoom(req.params.roomCode)
  const playerId = req.query.playerId

  if (!room) {
    return res.status(404).json({ error: 'Game room not found.' })
  }

  await advanceRoomIfNeeded(room)

  if (!findPlayer(room, playerId)) {
    return res.status(403).json({ error: 'Player not found in this room.' })
  }

  return res.json(createSnapshot(room, playerId))
})

app.listen(port, () => {
  console.log(`Round summary server listening on http://localhost:${port}`)
})
