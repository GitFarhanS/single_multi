import { useEffect, useRef } from 'react'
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

const blockOptionsById = new Map(blockOptions.map((block) => [block.id, block]))

function App() {
  const gameContainerRef = useRef(null)
  const sceneRef = useRef(null)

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

    scene.placeBlockAtWorldPosition(worldX, worldY, droppedBlock.color)
  }

  useEffect(() => {
    if (!gameContainerRef.current) return

    class GridScene extends Phaser.Scene {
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

        this.add
          .text(14, 12, `Money: $${startingMoney.toLocaleString()}`, {
            fontFamily: 'Arial, sans-serif',
            fontSize: '24px',
            color: '#f9fafb',
            backgroundColor: '#111827',
            padding: { x: 10, y: 6 },
          })
          .setDepth(10)
          .setScrollFactor(0)
      }

      placeBlockAtWorldPosition(worldX, worldY, blockColor) {
        const gridX = Math.floor((worldX - this.offsetX) / this.tileSize)
        const gridY = Math.floor((worldY - this.offsetY) / this.tileSize)

        if (gridX < 0 || gridX >= this.cols || gridY < 0 || gridY >= this.rows) {
          return false
        }

        const tileKey = `${gridX},${gridY}`
        if (!this.slotTiles.has(tileKey)) {
          return false
        }

        const fillColor = Number.parseInt(blockColor.replace('#', ''), 16)
        const drawX = this.offsetX + gridX * this.tileSize + 8
        const drawY = this.offsetY + gridY * this.tileSize + 8
        const size = this.tileSize - 16
        const existing = this.placedBlocks.get(tileKey)

        if (existing) {
          existing.setFillStyle(fillColor, 1)
        } else {
          const blockRect = this.add.rectangle(drawX, drawY, size, size, fillColor, 1)
          blockRect.setOrigin(0, 0)
          blockRect.setStrokeStyle(1, 0xe5e7eb, 0.7)
          blockRect.setDepth(5)
          this.placedBlocks.set(tileKey, blockRect)
        }

        return true
      }
    }

    const gridScene = new GridScene()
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
        </div>

        <aside className="block-panel">
          <h2>Blocks</h2>
          {blockOptions.map((block) => (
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
        </aside>
      </div>
    </main>
  )
}

export default App
