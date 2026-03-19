import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import './singlePlayer.css'
import bankAsset from './assets/bank.png'
import bondAsset from './assets/bond.png'
import defenseAsset from './assets/defense.png'
import energyAsset from './assets/energy.png'
import goldMineAsset from './assets/gold_mine.png'
import oilDrillAsset from './assets/oil_drill.png'
import realEstateAsset from './assets/real_estate.png'
import vaultAsset from './assets/vault.png'
import galletCity1 from './assets/galletcity/galletcity.png'
import galletCity2 from './assets/galletcity/galletcity2.png'
import galletCity3 from './assets/galletcity/galletcity3.png'
import galletCity4 from './assets/galletcity/galletcity4.png'
import evtBankCrisis from './assets/events/bank_crisis.png'
import evtHousingBoom from './assets/events/housing_boom.png'
import evtInflationFears from './assets/events/inflation_fears.png'
import evtInflation from './assets/events/inflation.png'
import evtRatesDown from './assets/events/interest_rates_down.png'
import evtRatesUp from './assets/events/interest_rates_up.png'
import evtOil from './assets/events/oil_effect.png'
import evtAi from './assets/events/Tech_ai_boom.png'
import evtWar from './assets/events/war.png'

const blockOptions = [
  { id: 'gold', label: 'Gold', image: goldMineAsset },
  { id: 'cash', label: 'Cash', image: vaultAsset },
  { id: 'bonds', label: 'Bonds', image: bondAsset },
  { id: 'energy', label: 'Energy', image: energyAsset },
  { id: 'oil', label: 'Oil', image: oilDrillAsset },
  { id: 'real-estate', label: 'Real Estate', image: realEstateAsset },
  { id: 'finance', label: 'Finance', image: bankAsset },
  { id: 'defence', label: 'Defence', image: defenseAsset },
]

const BLOCK_COST = 2000
const PLACEMENT_TIME = 30
const GRID_COLS = 11
const GRID_ROWS = 14
const TILE_SIZE = 44
const GRID_OFFSET_X = 20
const GRID_OFFSET_Y = 20
const CANVAS_WIDTH = GRID_OFFSET_X * 2 + GRID_COLS * TILE_SIZE
const CANVAS_HEIGHT = GRID_OFFSET_Y * 2 + GRID_ROWS * TILE_SIZE
const galletCityImages = [galletCity1, galletCity2, galletCity3, galletCity4]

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

const eventImageMap = {
  interest_rate_hike: evtRatesUp,
  interest_rate_cut: evtRatesDown,
  war: evtWar,
  ai_breakthrough: evtAi,
  recession_fears: evtInflationFears,
  oil_supply_shock: evtOil,
  housing_boom: evtHousingBoom,
  bank_crisis: evtBankCrisis,
  inflation_spike: evtInflation,
}

const impactRules = {
  interest_rate_hike: {
    tech: -3,
    'real-estate': -2,
    finance: +2,
    bonds: -2,
    cash: +1,
  },

  interest_rate_cut: {
    tech: +3,
    'real-estate': +2,
    finance: -1,
    bonds: +2,
    cash: -1,
  },

  war: {
    defence: +4,
    energy: +2,
    oil: +3,
    tech: -2,
    finance: -2,
  },

  ai_breakthrough: {
    tech: +4,
    finance: +1,
    energy: -1,
  },

  recession_fears: {
    tech: -3,
    finance: -4,
    'real-estate': -3,
    bonds: +3,
    gold: +2,
    cash: +2,
  },

  oil_supply_shock: {
    oil: +5,
    energy: +3,
    tech: -2,
    finance: -1,
  },

  housing_boom: {
    'real-estate': +4,
    finance: +2,
    tech: +1,
  },

  bank_crisis: {
    finance: -5,
    tech: -2,
    gold: +3,
    bonds: +3,
    cash: +2,
  },

  inflation_spike: {
    gold: +3,
    cash: -2,
    bonds: -3,
    tech: -2,
  },
}

function applyNoise(base) {
  const noise = (Math.random() - 0.5) * 2
  return base + noise
}

function getImpactPercent(eventType, assetId) {
  const rules = impactRules[eventType]
  const base = rules?.[assetId] ?? 0
  return Number(applyNoise(base).toFixed(2))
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

function generateNews(eventType) {
  const options = newsTemplates[eventType]
  if (!options?.length) {
    return 'Markets react to breaking macroeconomic news.'
  }
  return options[Math.floor(Math.random() * options.length)]
}

const blockOptionsById = new Map(blockOptions.map((block) => [block.id, block]))
const getBlockTextureKey = (blockId) => `block-${blockId}`
const getEventTextureKey = (eventType) => `event-${eventType}`

function summarizePortfolio(placedBlocks) {
  if (placedBlocks.length === 0) {
    return 'No investments were placed, so the portfolio stayed in cash.'
  }

  const countsByAsset = placedBlocks.reduce((acc, block) => {
    acc[block.assetId] = (acc[block.assetId] ?? 0) + 1
    return acc
  }, {})

  return Object.entries(countsByAsset)
    .sort(([, leftCount], [, rightCount]) => rightCount - leftCount)
    .map(([assetId, count]) => {
      const label = blockOptionsById.get(assetId)?.label ?? assetId
      return `${label} x${count}`
    })
    .join(', ')
}

function buildDiversificationNote(placedBlocks) {
  const uniqueAssets = new Set(placedBlocks.map((block) => block.assetId)).size

  if (placedBlocks.length === 0) {
    return 'Holding no assets means you avoid market swings, but you also miss chances to grow.'
  }

  if (uniqueAssets === 1) {
    return 'This portfolio was not diversified because all the money was placed in one asset type.'
  }

  if (uniqueAssets <= 2) {
    return 'This portfolio had limited diversification, so one bad event could still hurt a large share of the money.'
  }

  return 'This portfolio was diversified across several asset types, which can help balance winners and losers in the same round.'
}

function buildRoundExplanations({ eventType, placedBlocks, assetChanges, totalChange }) {
  if (placedBlocks.length === 0) {
    return [
      'No blocks were placed, so the market event changed asset prices but did not affect your portfolio.',
    ]
  }

  const exposureByAsset = placedBlocks.reduce((acc, block) => {
    acc[block.assetId] = (acc[block.assetId] ?? 0) + (block.investment ?? BLOCK_COST)
    return acc
  }, {})

  const rankedImpacts = Object.entries(assetChanges)
    .filter(([, data]) => data.count > 0)
    .sort(([, left], [, right]) => Math.abs(right.totalDelta) - Math.abs(left.totalDelta))

  const explanations = rankedImpacts.slice(0, 3).map(([assetId, data]) => {
    const label = blockOptionsById.get(assetId)?.label ?? assetId
    const direction = data.totalDelta >= 0 ? 'helped' : 'hurt'
    return `${label} ${direction} because ${newsTemplates[eventType]?.[0]?.toLowerCase() ?? 'the event moved that market'}, moving ${data.percent.toFixed(1)}% across ${data.count} holding${data.count === 1 ? '' : 's'} for $${Math.abs(data.totalDelta).toFixed(0)}.`
  })

  const concentrationAsset = Object.entries(exposureByAsset).sort(([, left], [, right]) => right - left)[0]
  if (concentrationAsset) {
    const [assetId, invested] = concentrationAsset
    const label = blockOptionsById.get(assetId)?.label ?? assetId
    explanations.push(
      `${label} was your biggest position at $${invested.toLocaleString()}, so it had the biggest influence on the round ${totalChange >= 0 ? 'gain' : 'loss'}.`,
    )
  }

  return explanations
}

async function fetchRoundSummary(roundPayload) {
  const response = await fetch('/api/round-summary', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(roundPayload),
  })

  if (!response.ok) {
    throw new Error(`Summary request failed with status ${response.status}`)
  }

  return response.json()
}

function SinglePlayerMode() {
  const gameContainerRef = useRef(null)
  const sceneRef = useRef(null)
  const [selectedPlacedBlock, setSelectedPlacedBlock] = useState(null)
  const [roundResults, setRoundResults] = useState(null)
  const [roundPhase, setRoundPhase] = useState('idle')
  const [roundSummary, setRoundSummary] = useState(null)
  const [summaryStatus, setSummaryStatus] = useState('idle')

  const handleDragStart = (event, blockId) => {
    event.dataTransfer.setData('text/plain', blockId)
    event.dataTransfer.effectAllowed = 'move'
  }

  const handleDropOnGame = (event) => {
    event.preventDefault()
    const droppedBlockId = event.dataTransfer.getData('text/plain')
    if (!droppedBlockId) return
    const droppedBlock = blockOptionsById.get(droppedBlockId)
    if (!droppedBlock) return

    const canvas = gameContainerRef.current?.querySelector('canvas')
    const scene = sceneRef.current
    if (!canvas || !scene) return

    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    const worldX = (event.clientX - rect.left) * scaleX
    const worldY = (event.clientY - rect.top) * scaleY

    scene.placeBlockAtWorldPosition(worldX, worldY, droppedBlock)
  }

  const handleStartRound = () => {
    if (roundPhase === 'results') {
      setRoundResults(null)
      setRoundSummary(null)
      setSummaryStatus('idle')
      setRoundPhase('idle')
      return
    }
    sceneRef.current?.startRound()
  }

  const handleSellSelected = () => {
    const sold = sceneRef.current?.sellSelectedBlock(selectedPlacedBlock?.tileKey)
    if (sold) {
      setSelectedPlacedBlock(null)
    }
  }

  const handleSellAll = () => {
    const sold = sceneRef.current?.sellAllSelectedBlock()
    if (sold) {
      setSelectedPlacedBlock(null)
    }
  }

  useEffect(() => {
    if (!gameContainerRef.current) return

    class GridScene extends Phaser.Scene {
      constructor(callbacks) {
        super()
        this.onSelectionChange = callbacks.onSelectionChange
        this.onRoundResults = callbacks.onRoundResults
        this.onPhaseChange = callbacks.onPhaseChange
        this.onSummaryStatusChange = callbacks.onSummaryStatusChange
        this.onSummaryReady = callbacks.onSummaryReady
        this.roundNumber = 1
      }

      preload() {
        blockOptions.forEach((block) => {
          this.load.image(getBlockTextureKey(block.id), block.image)
        })
        galletCityImages.forEach((imagePath, index) => {
          this.load.image(`bg-city-${index}`, imagePath)
        })
        eventTypes.forEach((et) => {
          if (eventImageMap[et]) {
            this.load.image(getEventTextureKey(et), eventImageMap[et])
          }
        })
      }

      create() {
        const startingMoney = 10000
        this.cols = GRID_COLS
        this.rows = GRID_ROWS
        this.tileSize = TILE_SIZE
        this.offsetX = GRID_OFFSET_X
        this.offsetY = GRID_OFFSET_Y
        this.pathCol = Math.floor(this.cols / 2)
        this.slotCols = [this.pathCol - 2, this.pathCol + 2]
        this.slotRows = [1, 3, 5, 7, 9, 11, 13]
        this.slotTiles = new Set(
          this.slotRows.flatMap((y) => this.slotCols.map((x) => `${x},${y}`)),
        )
        this.placedBlocks = new Map()
        this.money = startingMoney
        this.roundInProgress = false
        this.canPlaceBlocks = false
        this.currentEventType = null
        this.currentNews = null
        this.newsMover = null
        this.newsMovementTween = null
        this.selectedTileKey = null
        this.placementTimer = null
        this.timerText = null
        this.secondsLeft = 0

        const pathTiles = new Set(Array.from({ length: this.rows }, (_, y) => `${this.pathCol},${y}`))
        this.pathPoints = Array.from({ length: this.rows }, (_, y) => ({ x: this.pathCol, y }))
        this.backgroundTextureKeys = galletCityImages.map((_, index) => `bg-city-${index}`)

        this.cameras.main.setBackgroundColor('#111827')

        const graphics = this.add.graphics()
        graphics.setDepth(1)
        const unusedTiles = new Set()

        for (let y = 0; y < this.rows; y += 1) {
          for (let x = 0; x < this.cols; x += 1) {
            const isPath = pathTiles.has(`${x},${y}`)
            const isSlot = this.slotTiles.has(`${x},${y}`)
            const districtBaseColors = [0x1b2634, 0x223141, 0x1d2b3a]
            const districtColor = districtBaseColors[(x + y) % districtBaseColors.length]
            const px = this.offsetX + x * this.tileSize
            const py = this.offsetY + y * this.tileSize

            if (isPath) {
              graphics.fillStyle(0x0f172a, 1)
              graphics.fillRect(px, py, this.tileSize, this.tileSize)
              graphics.lineStyle(1, 0x334155, 1)
              graphics.strokeRect(px, py, this.tileSize, this.tileSize)
              if (y % 2 === 0) {
                graphics.fillStyle(0xeab308, 0.95)
                graphics.fillRect(
                  px + Math.floor(this.tileSize / 2) - 2,
                  py + 8,
                  4,
                  this.tileSize - 16,
                )
              }
            } else if (isSlot) {
              graphics.fillStyle(0x263447, 1)
              graphics.fillRect(px, py, this.tileSize, this.tileSize)
              graphics.lineStyle(1, 0x475569, 1)
              graphics.strokeRect(px, py, this.tileSize, this.tileSize)
            } else {
              graphics.fillStyle(districtColor, 1)
              graphics.fillRect(px, py, this.tileSize, this.tileSize)
              graphics.lineStyle(1, 0x2f3b4d, 1)
              graphics.strokeRect(px, py, this.tileSize, this.tileSize)
              unusedTiles.add(`${x},${y}`)
            }

            if (isSlot) {
              graphics.lineStyle(2, 0xfbbf24, 1)
              graphics.strokeRect(
                px + 5,
                py + 5,
                this.tileSize - 10,
                this.tileSize - 10,
              )
            }
          }
        }

        if (this.backgroundTextureKeys.length > 0) {
          const chunkSizes = [
            [3, 3], [5, 2], [4, 2], [2, 4], [4, 3], [3, 4],
            [3, 2], [2, 3], [2, 2], [2, 1], [1, 2], [1, 1],
          ]
          const uncoveredTiles = new Set(unusedTiles)
          const shuffleArray = (items) => {
            const arr = [...items]
            for (let i = arr.length - 1; i > 0; i -= 1) {
              const j = Math.floor(Math.random() * (i + 1))
              ;[arr[i], arr[j]] = [arr[j], arr[i]]
            }
            return arr
          }
          const tileExistsInUncovered = (x, y) => uncoveredTiles.has(`${x},${y}`)
          const canPlaceChunk = (startX, startY, width, height) => {
            for (let iy = 0; iy < height; iy += 1) {
              for (let ix = 0; ix < width; ix += 1) {
                if (!tileExistsInUncovered(startX + ix, startY + iy)) return false
              }
            }
            return true
          }
          const markChunkCovered = (startX, startY, width, height) => {
            for (let iy = 0; iy < height; iy += 1) {
              for (let ix = 0; ix < width; ix += 1) {
                uncoveredTiles.delete(`${startX + ix},${startY + iy}`)
              }
            }
          }

          while (uncoveredTiles.size > 0) {
            const openTiles = Array.from(uncoveredTiles)
            const startKey = openTiles[Math.floor(Math.random() * openTiles.length)]
            const [rawX, rawY] = startKey.split(',')
            const startX = Number(rawX)
            const startY = Number(rawY)

            let pickedChunk = null
            const randomizedChunks = shuffleArray(chunkSizes)
            for (let i = 0; i < randomizedChunks.length; i += 1) {
              const [w, h] = randomizedChunks[i]
              if (canPlaceChunk(startX, startY, w, h)) {
                pickedChunk = { w, h }
                break
              }
            }

            const widthInTiles = pickedChunk?.w ?? 1
            const heightInTiles = pickedChunk?.h ?? 1
            const textureIndex = Math.floor(Math.random() * this.backgroundTextureKeys.length)
            const textureKey = this.backgroundTextureKeys[textureIndex]
            const districtSprite = this.add.image(0, 0, textureKey)
            const overscanScale = 1.01
            districtSprite.setDisplaySize(
              widthInTiles * this.tileSize * overscanScale,
              heightInTiles * this.tileSize * overscanScale,
            )
            districtSprite.setPosition(
              this.offsetX + (startX + widthInTiles / 2) * this.tileSize,
              this.offsetY + (startY + heightInTiles / 2) * this.tileSize,
            )
            districtSprite.setAlpha(Phaser.Math.FloatBetween(0.82, 0.98))
            districtSprite.setFlip(Math.random() < 0.32, Math.random() < 0.2)
            districtSprite.setDepth(2)

            markChunkCovered(startX, startY, widthInTiles, heightInTiles)
          }
        }

        const gridClickZone = this.add.zone(
          this.offsetX,
          this.offsetY,
          this.cols * this.tileSize,
          this.rows * this.tileSize,
        )
        gridClickZone.setOrigin(0, 0)
        gridClickZone.setInteractive()
        gridClickZone.on('pointerdown', () => {
          this.clearSelection()
        })

        this.moneyText = this.add
          .text(14, 12, '', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '24px',
            color: '#f9fafb',
            backgroundColor: '#111827',
            padding: { x: 10, y: 6 },
          })
          .setDepth(10)
          .setScrollFactor(0)

        this.timerText = this.add
          .text(CANVAS_WIDTH - 14, 12, '', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '22px',
            color: '#fbbf24',
            backgroundColor: '#111827',
            padding: { x: 8, y: 6 },
          })
          .setOrigin(1, 0)
          .setDepth(10)
          .setScrollFactor(0)

        this.newsText = this.add
          .text(14, 48, 'Press Start Round to begin', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '14px',
            color: '#fde68a',
            backgroundColor: '#111827',
            padding: { x: 8, y: 5 },
            wordWrap: { width: CANVAS_WIDTH - 30 },
          })
          .setDepth(10)
          .setScrollFactor(0)

        this.updateMoneyHud()
      }

      updateMoneyHud() {
        this.moneyText.setText(`Money: $${Math.round(this.money).toLocaleString()}`)
      }

      updateTimerHud() {
        if (this.secondsLeft > 0) {
          this.timerText.setText(`${this.secondsLeft}s`)
          if (this.secondsLeft <= 5) {
            this.timerText.setColor('#ef4444')
          } else if (this.secondsLeft <= 10) {
            this.timerText.setColor('#f97316')
          } else {
            this.timerText.setColor('#fbbf24')
          }
        } else {
          this.timerText.setText('')
        }
      }

      fitSpriteToTile(sprite, gridX, gridY, padding = 6) {
        const maxSpriteSize = this.tileSize - padding
        const source = sprite.texture?.getSourceImage?.()
        const sourceWidth = source?.width || sprite.width || 1
        const sourceHeight = source?.height || sprite.height || 1
        const scale =
          Math.min(maxSpriteSize / sourceWidth, maxSpriteSize / sourceHeight) * 1.3
        const centerX = this.offsetX + gridX * this.tileSize + this.tileSize / 2
        const centerY = this.offsetY + gridY * this.tileSize + this.tileSize / 2

        sprite.setDisplaySize(sourceWidth * scale, sourceHeight * scale)
        sprite.setPosition(centerX, centerY)
      }

      placeBlockAtWorldPosition(worldX, worldY, block) {
        if (this.roundInProgress && !this.canPlaceBlocks) {
          return false
        }
        if (!this.canPlaceBlocks) {
          this.newsText.setText('Start a round first.')
          return false
        }

        const gridX = Math.floor((worldX - this.offsetX) / this.tileSize)
        const gridY = Math.floor((worldY - this.offsetY) / this.tileSize)

        if (gridX < 0 || gridX >= this.cols || gridY < 0 || gridY >= this.rows) {
          return false
        }

        const tileKey = `${gridX},${gridY}`
        if (!this.slotTiles.has(tileKey)) {
          return false
        }

        const existing = this.placedBlocks.get(tileKey)

        if (!existing && this.money < BLOCK_COST) {
          this.newsText.setText('Not enough money to place a new block.')
          return false
        }

        const textureKey = getBlockTextureKey(block.id)

        if (existing) {
          existing.setTexture(textureKey)
          this.fitSpriteToTile(existing, gridX, gridY)
          existing.assetId = block.id
          this.notifySelectionIfActive(tileKey)
        } else {
          const blockSprite = this.add.image(0, 0, textureKey)
          this.fitSpriteToTile(blockSprite, gridX, gridY)
          blockSprite.setDepth(5)
          blockSprite.setInteractive()
          blockSprite.on('pointerdown', (pointer, localX, localY, event) => {
            event.stopPropagation()
            this.selectPlacedBlock(tileKey)
          })
          blockSprite.tileKey = tileKey
          blockSprite.assetId = block.id
          blockSprite.investment = BLOCK_COST
          this.placedBlocks.set(tileKey, blockSprite)
          this.money -= BLOCK_COST
          this.updateMoneyHud()
          this.selectPlacedBlock(tileKey)
        }

        return true
      }

      notifySelectionIfActive(tileKey) {
        if (this.selectedTileKey === tileKey) {
          this.emitSelectedBlock()
        }
      }

      updateBlockSelectionVisual(blockRect, isSelected) {
        if (!blockRect) return
        if (isSelected) {
          blockRect.setTint(0xb9f3ff)
        } else {
          blockRect.clearTint()
        }
      }

      emitSelectedBlock() {
        if (!this.onSelectionChange) return
        if (!this.selectedTileKey) {
          this.onSelectionChange(null)
          return
        }

        const selectedRect = this.placedBlocks.get(this.selectedTileKey)
        if (!selectedRect) {
          this.selectedTileKey = null
          this.onSelectionChange(null)
          return
        }

        const option = blockOptionsById.get(selectedRect.assetId)
        this.onSelectionChange({
          tileKey: this.selectedTileKey,
          assetId: selectedRect.assetId,
          label: option?.label ?? selectedRect.assetId,
          investment: selectedRect.investment ?? BLOCK_COST,
        })
      }

      selectPlacedBlock(tileKey) {
        const nextSelected = this.placedBlocks.get(tileKey)
        if (!nextSelected) return

        const previousSelected = this.placedBlocks.get(this.selectedTileKey)
        this.updateBlockSelectionVisual(previousSelected, false)
        this.selectedTileKey = tileKey
        this.updateBlockSelectionVisual(nextSelected, true)
        this.emitSelectedBlock()
      }

      clearSelection() {
        const previousSelected = this.placedBlocks.get(this.selectedTileKey)
        this.updateBlockSelectionVisual(previousSelected, false)
        this.selectedTileKey = null
        this.emitSelectedBlock()
      }

      sellSelectedBlock(tileKeyOverride) {
        if (!this.canPlaceBlocks) {
          this.newsText.setText('You can only sell during placement phase.')
          return false
        }

        const tileKey = tileKeyOverride || this.selectedTileKey
        if (!tileKey) {
          return false
        }

        const selectedRect = this.placedBlocks.get(tileKey)
        if (!selectedRect) {
          this.clearSelection()
          return false
        }

        const investment = selectedRect.investment ?? BLOCK_COST
        this.money += investment
        selectedRect.destroy()
        this.placedBlocks.delete(tileKey)
        this.clearSelection()
        this.updateMoneyHud()
        this.newsText.setText(`Sold block. Refund: $${investment.toLocaleString()}`)
        return true
      }

      sellAllSelectedBlock() {
        if (!this.canPlaceBlocks) {
          this.newsText.setText('You can only sell during placement phase.')
          return false
        }
        if (this.placedBlocks.size === 0) {
          this.newsText.setText('No blocks to sell.')
          return false
        }

        let totalRefund = 0
        const tileKeys = Array.from(this.placedBlocks.keys())
        tileKeys.forEach((tileKey) => {
          const blockRect = this.placedBlocks.get(tileKey)
          if (blockRect) {
            const investment = blockRect.investment ?? BLOCK_COST
            totalRefund += investment
            blockRect.destroy()
            this.placedBlocks.delete(tileKey)
          }
        })

        this.money += totalRefund
        this.clearSelection()
        this.updateMoneyHud()
        this.newsText.setText(`Sold all blocks. Refund: $${totalRefund.toLocaleString()}`)
        return true
      }

      startRound() {
        if (this.roundInProgress || this.canPlaceBlocks) {
          return
        }

        this.roundInProgress = true
        this.canPlaceBlocks = false
        this.onPhaseChange('news')
        this.onRoundResults(null)
        this.onSummaryReady(null)
        this.onSummaryStatusChange('idle')

        const eventType = eventTypes[Math.floor(Math.random() * eventTypes.length)]
        const news = generateNews(eventType)
        this.currentEventType = eventType
        this.currentNews = news
        this.newsText.setText(`News: ${news}`)

        if (this.newsMover) {
          this.newsMover.destroy()
        }

        const startPoint = this.pathPoints[0]
        const startX =
          this.offsetX + startPoint.x * this.tileSize + Math.floor(this.tileSize / 2)
        const startY =
          this.offsetY + startPoint.y * this.tileSize + Math.floor(this.tileSize / 2)

        const evtKey = getEventTextureKey(eventType)
        this.newsMover = this.add
          .image(startX, startY, evtKey)
          .setDisplaySize(this.tileSize - 4, this.tileSize - 4)
          .setDepth(9)

        const waypoints = this.pathPoints.map((point) => ({
          x: this.offsetX + point.x * this.tileSize + Math.floor(this.tileSize / 2),
          y: this.offsetY + point.y * this.tileSize + Math.floor(this.tileSize / 2),
        }))

        if (this.newsMovementTween) {
          this.newsMovementTween.stop()
          this.newsMovementTween = null
        }

        if (waypoints.length > 1 && this.newsMover) {
          const endPoint = waypoints[waypoints.length - 1]
          this.newsMovementTween = this.tweens.add({
            targets: this.newsMover,
            x: endPoint.x,
            y: endPoint.y,
            duration: PLACEMENT_TIME * 1000,
            ease: 'Linear',
            onComplete: () => {
              this.newsMovementTween = null
            },
          })
        }

        this.openPlacementPhase()
      }

      openPlacementPhase() {
        this.canPlaceBlocks = true
        this.onPhaseChange('placing')
        this.newsText.setText(`News: ${this.currentNews} — Place your blocks! Timer running.`)

        this.secondsLeft = PLACEMENT_TIME
        this.updateTimerHud()

        this.placementTimer = this.time.addEvent({
          delay: 1000,
          repeat: PLACEMENT_TIME - 1,
          callback: () => {
            this.secondsLeft -= 1
            this.updateTimerHud()
            if (this.secondsLeft <= 0) {
              this.endPlacementPhase()
            }
          },
        })
      }

      endPlacementPhase() {
        if (this.placementTimer) {
          this.placementTimer.destroy()
          this.placementTimer = null
        }
        if (this.newsMovementTween) {
          this.newsMovementTween.stop()
          this.newsMovementTween = null
        }
        if (this.newsMover && this.pathPoints?.length) {
          const endPoint = this.pathPoints[this.pathPoints.length - 1]
          this.newsMover.setPosition(
            this.offsetX + endPoint.x * this.tileSize + Math.floor(this.tileSize / 2),
            this.offsetY + endPoint.y * this.tileSize + Math.floor(this.tileSize / 2),
          )
        }
        this.secondsLeft = 0
        this.updateTimerHud()
        this.canPlaceBlocks = false
        this.finishRound()
      }

      async finishRound() {
        this.clearSelection()
        const eventType = this.currentEventType
        const news = this.currentNews

        const results = []
        let totalChange = 0
        const placedBlocks = Array.from(this.placedBlocks.values()).map((blockRect) => ({
          assetId: blockRect.assetId,
          investment: blockRect.investment ?? BLOCK_COST,
        }))
        const assetChanges = {}
        const impactByAsset = {}

        blockOptions.forEach((block) => {
          const impactPercent = getImpactPercent(eventType, block.id)
          impactByAsset[block.id] = impactPercent
          results.push({
            id: block.id,
            label: block.label,
            image: block.image,
            percent: impactPercent,
          })
        })

        this.placedBlocks.forEach((blockRect) => {
          const impactPercent = impactByAsset[blockRect.assetId] ?? 0
          const principal = blockRect.investment ?? BLOCK_COST
          const blockDelta = (principal * impactPercent) / 100
          totalChange += blockDelta
          assetChanges[blockRect.assetId] ??= {
            percent: impactPercent,
            totalDelta: 0,
            count: 0,
          }
          assetChanges[blockRect.assetId].totalDelta += blockDelta
          assetChanges[blockRect.assetId].count += 1
        })

        const beforePerformance = this.money
        this.money += totalChange
        const afterPerformance = this.money
        this.updateMoneyHud()

        const sign = totalChange >= 0 ? '+' : '-'
        this.newsText.setText(
          `${news} | Result: ${sign}$${Math.abs(totalChange).toFixed(0)}`,
        )

        if (this.newsMover) {
          this.newsMover.destroy()
          this.newsMover = null
        }

        this.currentEventType = null
        this.currentNews = null
        this.roundInProgress = false

        this.onRoundResults(results)
        this.onPhaseChange('results')
        this.onSummaryStatusChange('loading')

        const explanations = buildRoundExplanations({
          eventType,
          placedBlocks,
          assetChanges,
          totalChange,
        })

        const roundPayload = {
          round: this.roundNumber,
          beforePerformance,
          afterPerformance,
          roundDelta: totalChange,
          portfolioSummary: summarizePortfolio(placedBlocks),
          eventSummary: news,
          diversificationNote: buildDiversificationNote(placedBlocks),
          explanations,
        }

        try {
          const summaryResponse = await fetchRoundSummary(roundPayload)
          this.onSummaryReady(summaryResponse.summary)
          this.onSummaryStatusChange(summaryResponse.source === 'gemini' ? 'ready' : 'fallback')
        } catch (error) {
          console.error('Failed to fetch round summary:', error)
          this.onSummaryReady(
            `The event moved some assets up and others down. Your result came from where you concentrated your money, so spreading investments across different asset types can make a beginner portfolio less fragile.`,
          )
          this.onSummaryStatusChange('fallback')
        }

        this.roundNumber += 1
      }
    }

    const gridScene = new GridScene({
      onSelectionChange: setSelectedPlacedBlock,
      onRoundResults: setRoundResults,
      onPhaseChange: setRoundPhase,
      onSummaryStatusChange: setSummaryStatus,
      onSummaryReady: setRoundSummary,
    })
    sceneRef.current = gridScene

    const config = {
      type: Phaser.AUTO,
      parent: gameContainerRef.current,
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      audio: { noAudio: true },
      scene: [gridScene],
    }

    const game = new Phaser.Game(config)

    return () => {
      sceneRef.current = null
      setSelectedPlacedBlock(null)
      setRoundResults(null)
      setRoundSummary(null)
      setSummaryStatus('idle')
      setRoundPhase('idle')
      game.destroy(true)
    }
  }, [])

  const startButtonLabel =
    roundPhase === 'results'
      ? 'Next Round'
      : roundPhase === 'placing'
        ? 'Placing...'
        : roundPhase === 'news'
          ? 'News incoming...'
          : 'Start Round'

  const isStartDisabled = roundPhase === 'placing' || roundPhase === 'news'

  return (
    <main className="app">
      <h1>DiverCity</h1>
      <div className="layout">
        <div
          className="game-shell"
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDropOnGame}
        >
          <div ref={gameContainerRef} />
          {selectedPlacedBlock ? (
            <div
              className="trade-panel"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <h3>Selected Block</h3>
              <div className="trade-row">
                <span>{selectedPlacedBlock.label}</span>
                <span>${selectedPlacedBlock.investment.toLocaleString()}</span>
              </div>
              <div className="trade-actions">
                <button type="button" onClick={handleSellSelected}>
                  Sell
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="block-panel">
          <h2>{roundResults ? 'Round Results' : 'Blocks'}</h2>
          {!roundResults && (
            <div className="panel-subtitle">
              Each block costs ${BLOCK_COST.toLocaleString()}
            </div>
          )}
          <div className="block-panel-list">
            {roundResults
              ? roundResults.map((r) => (
                  <div
                    key={r.id}
                    className={`block-option result-item ${r.percent >= 0 ? 'result-up' : 'result-down'}`}
                  >
                    <img
                      className="block-color"
                      src={r.image}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                    />
                    <div className="result-info">
                      <span className="block-label">{r.label}</span>
                      <span className={`result-percent ${r.percent >= 0 ? 'pct-up' : 'pct-down'}`}>
                        {r.percent >= 0 ? '+' : ''}{r.percent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))
              : blockOptions.map((block) => (
                  <div
                    key={block.id}
                    className="block-option"
                    draggable
                    onDragStart={(event) => handleDragStart(event, block.id)}
                  >
                    <img
                      className="block-color"
                      src={block.image}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                    />
                    <span className="block-label">{block.label}</span>
                  </div>
                ))}
          </div>
          {roundPhase === 'results' && (
            <section className="lesson-card" aria-live="polite">
              <h3>Lessons Learned</h3>
              <p>
                {summaryStatus === 'loading'
                  ? 'Building a beginner-friendly explanation from this round...'
                  : roundSummary ??
                    'This round shows that market events do not affect every asset the same way, which is why diversification matters.'}
              </p>
            </section>
          )}
          <div className="panel-actions">
            {roundPhase !== 'results' && (
              <button type="button" className="round-button" onClick={handleSellAll}>
                Sell All
              </button>
            )}
            <button
              type="button"
              className="round-button start-button"
              onClick={handleStartRound}
              disabled={isStartDisabled}
            >
              {startButtonLabel}
            </button>
          </div>
        </aside>
      </div>
    </main>
  )
}

export default SinglePlayerMode
