import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import './App.css'

const blockOptions = [
  { id: 'gold', label: 'Gold', color: '#f59e0b' },
  { id: 'cash', label: 'Cash', color: '#86efac' },
  { id: 'bonds', label: 'Bonds', color: '#f472b6' },
  { id: 'energy', label: 'Energy', color: '#fde047' },
  { id: 'oil', label: 'Oil', color: '#111827' },
  { id: 'real-estate', label: 'Real Estate', color: '#1e3a8a' },
  { id: 'tech', label: 'Tech', color: '#dc2626' },
  { id: 'finance', label: 'Finance', color: '#ffffff' },
  { id: 'defence', label: 'Defence', color: '#374151' },
]

const BLOCK_COST = 2000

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

function App() {
  const gameContainerRef = useRef(null)
  const sceneRef = useRef(null)
  const [selectedPlacedBlock, setSelectedPlacedBlock] = useState(null)
  const [placedAssetIds, setPlacedAssetIds] = useState(new Set())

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
    if (placedAssetIds.has(droppedBlockId)) return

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
    sceneRef.current?.startRound()
  }

  const handleBuy500 = () => {
    sceneRef.current?.adjustSelectedBlockInvestment(500)
  }

  const handleSell500 = () => {
    sceneRef.current?.adjustSelectedBlockInvestment(-500)
  }

  const handleSellAll = () => {
    const didSell = sceneRef.current?.sellAllSelectedBlock()
    if (didSell) {
      sceneRef.current?.notifyPlacedBlocksChange()
    }
  }

  useEffect(() => {
    if (!gameContainerRef.current) return

    class GridScene extends Phaser.Scene {
      constructor({ onSelectionChange, onPlacedBlocksChange }) {
        super()
        this.onSelectionChange = onSelectionChange
        this.onPlacedBlocksChange = onPlacedBlocksChange
      }

      notifyPlacedBlocksChange() {
        if (!this.onPlacedBlocksChange) return
        const ids = Array.from(this.placedBlocks.values()).map(
          (b) => b.assetId,
        )
        this.onPlacedBlocksChange(ids)
      }

      create() {
        const startingMoney = 10000
        this.cols = 16
        this.rows = 12
        this.tileSize = 40
        this.offsetX = 20
        this.offsetY = 20
        this.slotTiles = new Set([
          '5,1',
          '5,3',
          '5,5',
          '5,7',
          '5,9',
          '11,1',
          '11,3',
          '11,5',
          '11,7',
          '11,9',
        ])
        this.placedBlocks = new Map()
        this.money = startingMoney
        this.roundInProgress = false
        this.canPlaceBlocks = false
        this.currentEventType = null
        this.currentNews = null
        this.newsMover = null
        this.selectedTileKey = null

        const pathTiles = new Set([
          '8,0',
          '8,1',
          '8,2',
          '8,3',
          '8,4',
          '8,5',
          '8,6',
          '8,7',
          '8,8',
          '8,9',
          '8,10',
          '8,11',
        ])
        this.pathPoints = Array.from({ length: 12 }, (_, y) => ({ x: 8, y }))

        this.cameras.main.setBackgroundColor('#111827')

        const graphics = this.add.graphics()

        for (let y = 0; y < this.rows; y += 1) {
          for (let x = 0; x < this.cols; x += 1) {
            const isPath = pathTiles.has(`${x},${y}`)
            const isSlot = this.slotTiles.has(`${x},${y}`)
            const fillColor = isPath ? 0x16a34a : 0x1f2937
            const px = this.offsetX + x * this.tileSize
            const py = this.offsetY + y * this.tileSize

            graphics.fillStyle(fillColor, 1)
            graphics.fillRect(px, py, this.tileSize - 1, this.tileSize - 1)
            graphics.lineStyle(1, 0x374151, 1)
            graphics.strokeRect(px, py, this.tileSize, this.tileSize)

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

        this.newsText = this.add
          .text(14, 48, 'Ready for Round 1', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '14px',
            color: '#fde68a',
            backgroundColor: '#111827',
            padding: { x: 8, y: 5 },
            wordWrap: { width: 640 },
          })
          .setDepth(10)
          .setScrollFactor(0)

        this.updateMoneyHud()
      }

      updateMoneyHud() {
        this.moneyText.setText(`Money: $${Math.round(this.money).toLocaleString()}`)
      }

      placeBlockAtWorldPosition(worldX, worldY, block) {
        if (this.roundInProgress) {
          return false
        }
        if (!this.canPlaceBlocks) {
          this.newsText.setText('Start a round first. News appears before placement.')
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

        // Charge only when placing into an empty slot.
        if (!existing && this.money < BLOCK_COST) {
          this.newsText.setText('Not enough money to place a new block.')
          return false
        }

        const fillColor = Number.parseInt(block.color.replace('#', ''), 16)
        const drawX = this.offsetX + gridX * this.tileSize + 8
        const drawY = this.offsetY + gridY * this.tileSize + 8
        const size = this.tileSize - 16

        if (existing) {
          existing.setFillStyle(fillColor, 1)
          existing.assetId = block.id
          this.notifySelectionIfActive(tileKey)
          this.notifyPlacedBlocksChange()
        } else {
          const blockRect = this.add.rectangle(drawX, drawY, size, size, fillColor, 1)
          blockRect.setOrigin(0, 0)
          blockRect.setStrokeStyle(1, 0xe5e7eb, 0.7)
          blockRect.setDepth(5)
          blockRect.setInteractive()
          blockRect.on('pointerdown', () => {
            this.selectPlacedBlock(tileKey)
          })
          blockRect.tileKey = tileKey
          blockRect.assetId = block.id
          blockRect.investment = BLOCK_COST
          this.placedBlocks.set(tileKey, blockRect)
          this.money -= BLOCK_COST
          this.updateMoneyHud()
          this.selectPlacedBlock(tileKey)
          this.notifyPlacedBlocksChange()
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
          blockRect.setStrokeStyle(2, 0x22d3ee, 1)
        } else {
          blockRect.setStrokeStyle(1, 0xe5e7eb, 0.7)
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

      adjustSelectedBlockInvestment(delta) {
        if (!this.canPlaceBlocks) {
          this.newsText.setText('You can only adjust investments during placement phase.')
          return false
        }
        if (!this.selectedTileKey) {
          return false
        }

        const selectedRect = this.placedBlocks.get(this.selectedTileKey)
        if (!selectedRect) {
          this.clearSelection()
          return false
        }

        const currentInvestment = selectedRect.investment ?? BLOCK_COST

        if (delta > 0) {
          if (this.money < delta) {
            this.newsText.setText('Not enough money for +$500 buy.')
            return false
          }
          selectedRect.investment = currentInvestment + delta
          this.money -= delta
          this.updateMoneyHud()
          this.emitSelectedBlock()
          return true
        }

        if (delta < 0) {
          if (currentInvestment + delta <= 0) {
            return this.sellAllSelectedBlock()
          }
          selectedRect.investment = currentInvestment + delta
          this.money -= delta
          this.updateMoneyHud()
          this.emitSelectedBlock()
          return true
        }

        return false
      }

      sellAllSelectedBlock() {
        if (!this.canPlaceBlocks) {
          this.newsText.setText('You can only sell during placement phase.')
          return false
        }
        if (!this.selectedTileKey) {
          return false
        }

        const tileKey = this.selectedTileKey
        const selectedRect = this.placedBlocks.get(tileKey)
        if (!selectedRect) {
          this.clearSelection()
          return false
        }

        const investment = selectedRect.investment ?? BLOCK_COST
        this.money += investment
        this.updateMoneyHud()
        selectedRect.destroy()
        this.placedBlocks.delete(tileKey)
        this.clearSelection()
        this.notifyPlacedBlocksChange()
        return true
      }

      startRound() {
        if (this.roundInProgress) {
          return
        }

        // If a news event is active, this click resolves the round
        // after players finish placing their blocks.
        if (this.currentEventType && this.currentNews) {
          this.finishRound(this.currentEventType, this.currentNews)
          return
        }

        this.roundInProgress = true
        this.canPlaceBlocks = false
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

        this.newsMover = this.add
          .rectangle(startX, startY, 18, 18, 0x8b5a2b, 1)
          .setDepth(9)
          .setStrokeStyle(1, 0xf5deb3, 0.8)

        const waypoints = this.pathPoints.map((point) => ({
          x: this.offsetX + point.x * this.tileSize + Math.floor(this.tileSize / 2),
          y: this.offsetY + point.y * this.tileSize + Math.floor(this.tileSize / 2),
        }))

        let stepIndex = 1
        const moveNext = () => {
          if (stepIndex >= waypoints.length) {
            this.openPlacementPhase(news)
            return
          }

          const nextPoint = waypoints[stepIndex]
          stepIndex += 1

          this.tweens.add({
            targets: this.newsMover,
            x: nextPoint.x,
            y: nextPoint.y,
            duration: 180,
            ease: 'Linear',
            onComplete: moveNext,
          })
        }

        moveNext()
      }

      openPlacementPhase(news) {
        if (this.newsMover) {
          this.newsMover.destroy()
          this.newsMover = null
        }
        this.roundInProgress = false
        this.canPlaceBlocks = true
        this.newsText.setText(`News: ${news} | Place your blocks, then press Start/Resolve Round.`)
      }

      finishRound(eventType, news) {
        this.canPlaceBlocks = false
        this.clearSelection()
        let totalChange = 0
        this.placedBlocks.forEach((blockRect) => {
          const impactPercent = getImpactPercent(eventType, blockRect.assetId)
          const principal = blockRect.investment ?? BLOCK_COST
          const blockDelta = (principal * impactPercent) / 100
          totalChange += blockDelta
        })

        this.money += totalChange
        this.updateMoneyHud()

        const sign = totalChange >= 0 ? '+' : '-'
        this.newsText.setText(
          `News: ${news} | Round result: ${sign}$${Math.abs(
            totalChange,
          ).toFixed(2)} | Money: $${Math.round(this.money).toLocaleString()}`,
        )

        if (this.newsMover) {
          this.newsMover.destroy()
          this.newsMover = null
        }

        this.currentEventType = null
        this.currentNews = null
        this.roundInProgress = false
      }
    }

    const gridScene = new GridScene({
      onSelectionChange: setSelectedPlacedBlock,
      onPlacedBlocksChange: (ids) => setPlacedAssetIds(new Set(ids)),
    })
    sceneRef.current = gridScene

    const config = {
      type: Phaser.AUTO,
      parent: gameContainerRef.current,
      width: 680,
      height: 520,
      scene: [gridScene],
    }

    const game = new Phaser.Game(config)

    return () => {
      sceneRef.current = null
      setSelectedPlacedBlock(null)
      game.destroy(true)
    }
  }, [])

  return (
    <main className="app">
      <h1>Phaser Grid + Pathway</h1>
      <div className="layout">
        <div
          className="game-shell"
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDropOnGame}
        >
          <div ref={gameContainerRef} />
          <div className="trade-panel">
            <h3>Selected Block</h3>
            {selectedPlacedBlock ? (
              <>
                <div className="trade-row">
                  <span>{selectedPlacedBlock.label}</span>
                  <span>${selectedPlacedBlock.investment.toLocaleString()}</span>
                </div>
                <div className="trade-actions">
                  <button type="button" onClick={handleBuy500}>
                    Buy +$500
                  </button>
                  <button type="button" onClick={handleSell500}>
                    Sell -$500
                  </button>
                  <button type="button" onClick={handleSellAll}>
                    Sell All
                  </button>
                </div>
              </>
            ) : (
              <div className="trade-empty">Click a placed block to edit it.</div>
            )}
          </div>
        </div>

        <aside className="block-panel">
          <h2>Blocks</h2>
          <div className="panel-subtitle">Each block costs ${BLOCK_COST.toLocaleString()}</div>
          {blockOptions.filter((block) => !placedAssetIds.has(block.id)).map((block) => (
            <div
              key={block.id}
              className="block-option"
              draggable
              onDragStart={(event) => handleDragStart(event, block.id)}
            >
              <span
                className="block-color"
                style={{ backgroundColor: block.color }}
                aria-hidden="true"
              />
              <span className="block-label">{block.label}</span>
            </div>
          ))}
          <button type="button" className="round-button" onClick={handleStartRound}>
            Start / Resolve Round
          </button>
        </aside>
      </div>
    </main>
  )
}

export default App
