import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import './multiplayer.css'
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
const GRID_COLS = 11
const GRID_ROWS = 14
const TILE_SIZE = 44
const GRID_OFFSET_X = 20
const GRID_OFFSET_Y = 20
const CANVAS_WIDTH = GRID_OFFSET_X * 2 + GRID_COLS * TILE_SIZE
const CANVAS_HEIGHT = GRID_OFFSET_Y * 2 + GRID_ROWS * TILE_SIZE
const galletCityImages = [galletCity1, galletCity2, galletCity3, galletCity4]

const blockOptionsById = new Map(blockOptions.map((block) => [block.id, block]))
const getBlockTextureKey = (blockId) => `block-${blockId}`

async function readJson(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data?.error ?? 'Request failed.')
  }
  return data
}

async function createMatch(playerName) {
  const response = await fetch('/api/matches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerName }),
  })
  return readJson(response)
}

async function joinMatch(playerName, roomCode) {
  const response = await fetch('/api/matches/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerName, roomCode }),
  })
  return readJson(response)
}

async function fetchMatchState(roomCode, playerId) {
  const response = await fetch(`/api/matches/${roomCode}?playerId=${playerId}`)
  return readJson(response)
}

async function startRound(roomCode, playerId) {
  const response = await fetch(`/api/matches/${roomCode}/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerId }),
  })
  return readJson(response)
}

async function sendMatchAction(roomCode, payload) {
  const response = await fetch(`/api/matches/${roomCode}/actions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return readJson(response)
}

function formatMoney(value) {
  return `$${Math.round(value).toLocaleString()}`
}

function formatProfit(value) {
  const rounded = Math.round(value)
  return `${rounded >= 0 ? '+' : '-'}$${Math.abs(rounded).toLocaleString()}`
}

function formatTimer(countdownMs) {
  const totalSeconds = Math.ceil((countdownMs ?? 0) / 1000)
  return Math.max(0, totalSeconds)
}

function getBoardMessage(snapshot, session) {
  if (!session?.roomCode) {
    return 'Create a room or join one to start a match.'
  }

  if (!snapshot) {
    return 'Loading match...'
  }

  if (snapshot.phase === 'lobby') {
    if (snapshot.waitingForOpponent) {
      return `Room ${snapshot.roomCode}: waiting for another player to join.`
    }
    return snapshot.canStartRound
      ? 'Both players are ready. Start round 1 when you are set.'
      : 'Both players are ready. Waiting for the host to start round 1.'
  }

  if (snapshot.phase === 'news') {
    return `News: ${snapshot.currentNews}`
  }

  if (snapshot.phase === 'placing') {
    return `News: ${snapshot.currentNews} — Move your investments before time runs out.`
  }

  if (snapshot.phase === 'results') {
    return `Round ${snapshot.round} is finished. Compare both players before the next round starts.`
  }

  if (snapshot.winner?.id) {
    return `${snapshot.winner.name} wins after 3 rounds.`
  }

  return 'The match ended in a tie after 3 rounds.'
}

function MultiplayerMode() {
  const gameContainerRef = useRef(null)
  const sceneRef = useRef(null)
  const actionHandlerRef = useRef(null)
  const [selectedPlacedBlock, setSelectedPlacedBlock] = useState(null)
  const [session, setSession] = useState(null)
  const [snapshot, setSnapshot] = useState(null)
  const [playerName, setPlayerName] = useState('Player 1')
  const [joinCode, setJoinCode] = useState('')
  const [pending, setPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const player = snapshot?.player ?? null
  const opponent = snapshot?.opponent ?? null
  const roundResults = snapshot?.assetResults ?? []

  useEffect(() => {
    if (!session?.roomCode || !session?.playerId) return undefined

    const refresh = async (silent = false) => {
      try {
        const nextSnapshot = await fetchMatchState(session.roomCode, session.playerId)
        setSnapshot(nextSnapshot)
        if (!silent) {
          setErrorMessage('')
        }
      } catch (error) {
        if (!silent) {
          setErrorMessage(error.message)
        }
      }
    }

    refresh()
    const intervalId = window.setInterval(() => {
      refresh(true)
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [session])

  const runMutation = async (work) => {
    setPending(true)
    setErrorMessage('')
    try {
      const result = await work()
      if (result?.roomCode && result?.playerId) {
        const nextSession = {
          roomCode: result.roomCode,
          playerId: result.playerId,
          playerName: result.playerName,
        }
        setSession(nextSession)
        setJoinCode(result.roomCode)
        return
      }
      if (result?.player) {
        setSnapshot(result)
      }
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setPending(false)
    }
  }

  const handleCreateMatch = async () => {
    await runMutation(() => createMatch(playerName))
  }

  const handleJoinMatch = async () => {
    await runMutation(() => joinMatch(playerName, joinCode))
  }

  const handleStartRound = async () => {
    if (!session) return
    await runMutation(() => startRound(session.roomCode, session.playerId))
  }

  const handleSendAction = async (payload) => {
    if (!session) return
    await runMutation(() =>
      sendMatchAction(session.roomCode, {
        playerId: session.playerId,
        ...payload,
      }),
    )
  }

  actionHandlerRef.current = handleSendAction

  const handleDragStart = (event, blockId) => {
    event.dataTransfer.setData('text/plain', blockId)
    event.dataTransfer.effectAllowed = 'move'
  }

  const handleDropOnGame = (event) => {
    event.preventDefault()
    const droppedBlockId = event.dataTransfer.getData('text/plain')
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

  const handleSellSelected = () => {
    sceneRef.current?.sellSelectedBlock(selectedPlacedBlock?.tileKey)
  }

  const handleSellAll = () => {
    sceneRef.current?.sellAllBlocks()
  }

  useEffect(() => {
    if (!gameContainerRef.current) return undefined

    class GridScene extends Phaser.Scene {
      constructor(callbacks) {
        super()
        this.onSelectionChange = callbacks.onSelectionChange
        this.onAction = callbacks.onAction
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
        this.selectedTileKey = null
        this.canPlaceBlocks = false
        this.money = 10000
        this.statusTextValue = 'Create a room or join one to start a match.'
        this.secondsLeft = 0
        this.backgroundTextureKeys = galletCityImages.map((_, index) => `bg-city-${index}`)
      }

      preload() {
        blockOptions.forEach((block) => {
          this.load.image(getBlockTextureKey(block.id), block.image)
        })
        galletCityImages.forEach((imagePath, index) => {
          this.load.image(`bg-city-${index}`, imagePath)
        })
      }

      create() {
        const pathTiles = new Set(Array.from({ length: this.rows }, (_, y) => `${this.pathCol},${y}`))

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
              graphics.lineStyle(2, 0xfbbf24, 1)
              graphics.strokeRect(px + 5, py + 5, this.tileSize - 10, this.tileSize - 10)
            } else {
              graphics.fillStyle(districtColor, 1)
              graphics.fillRect(px, py, this.tileSize, this.tileSize)
              graphics.lineStyle(1, 0x2f3b4d, 1)
              graphics.strokeRect(px, py, this.tileSize, this.tileSize)
              unusedTiles.add(`${x},${y}`)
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
            const nextItems = [...items]
            for (let index = nextItems.length - 1; index > 0; index -= 1) {
              const swapIndex = Math.floor(Math.random() * (index + 1))
              ;[nextItems[index], nextItems[swapIndex]] = [nextItems[swapIndex], nextItems[index]]
            }
            return nextItems
          }

          const canPlaceChunk = (startX, startY, width, height) => {
            for (let innerY = 0; innerY < height; innerY += 1) {
              for (let innerX = 0; innerX < width; innerX += 1) {
                if (!uncoveredTiles.has(`${startX + innerX},${startY + innerY}`)) {
                  return false
                }
              }
            }
            return true
          }

          const markChunkCovered = (startX, startY, width, height) => {
            for (let innerY = 0; innerY < height; innerY += 1) {
              for (let innerX = 0; innerX < width; innerX += 1) {
                uncoveredTiles.delete(`${startX + innerX},${startY + innerY}`)
              }
            }
          }

          while (uncoveredTiles.size > 0) {
            const openTiles = Array.from(uncoveredTiles)
            const [startX, startY] = openTiles[Math.floor(Math.random() * openTiles.length)]
              .split(',')
              .map(Number)

            let pickedChunk = null
            const randomizedChunks = shuffleArray(chunkSizes)
            for (let index = 0; index < randomizedChunks.length; index += 1) {
              const [width, height] = randomizedChunks[index]
              if (canPlaceChunk(startX, startY, width, height)) {
                pickedChunk = { width, height }
                break
              }
            }

            const widthInTiles = pickedChunk?.width ?? 1
            const heightInTiles = pickedChunk?.height ?? 1
            const textureKey =
              this.backgroundTextureKeys[Math.floor(Math.random() * this.backgroundTextureKeys.length)]
            const districtSprite = this.add.image(0, 0, textureKey)
            districtSprite.setDisplaySize(widthInTiles * this.tileSize * 1.01, heightInTiles * this.tileSize * 1.01)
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
          .text(14, 48, this.statusTextValue, {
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
        this.updateTimerHud()
      }

      updateMoneyHud() {
        this.moneyText?.setText(`Money: ${formatMoney(this.money)}`)
      }

      updateTimerHud() {
        if (!this.timerText) return

        if (this.secondsLeft > 0) {
          this.timerText.setText(`${this.secondsLeft}s`)
          if (this.secondsLeft <= 5) {
            this.timerText.setColor('#ef4444')
          } else if (this.secondsLeft <= 10) {
            this.timerText.setColor('#f97316')
          } else {
            this.timerText.setColor('#fbbf24')
          }
          return
        }

        this.timerText.setText('')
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

      syncBlocks(blocks) {
        const nextByTile = new Map(blocks.map((block) => [block.tileKey, block]))

        this.placedBlocks.forEach((sprite, tileKey) => {
          if (!nextByTile.has(tileKey)) {
            if (this.selectedTileKey === tileKey) {
              this.selectedTileKey = null
            }
            sprite.destroy()
            this.placedBlocks.delete(tileKey)
          }
        })

        nextByTile.forEach((block, tileKey) => {
          const [gridX, gridY] = tileKey.split(',').map(Number)
          const textureKey = getBlockTextureKey(block.assetId)
          const existing = this.placedBlocks.get(tileKey)

          if (existing) {
            existing.setTexture(textureKey)
            existing.assetId = block.assetId
            existing.investment = block.investment
            this.fitSpriteToTile(existing, gridX, gridY)
            return
          }

          const blockSprite = this.add.image(0, 0, textureKey)
          this.fitSpriteToTile(blockSprite, gridX, gridY)
          blockSprite.setDepth(5)
          blockSprite.setInteractive()
          blockSprite.on('pointerdown', (pointer, localX, localY, event) => {
            event.stopPropagation()
            this.selectPlacedBlock(tileKey)
          })
          blockSprite.tileKey = tileKey
          blockSprite.assetId = block.assetId
          blockSprite.investment = block.investment
          this.placedBlocks.set(tileKey, blockSprite)
        })

        if (!this.placedBlocks.has(this.selectedTileKey)) {
          this.selectedTileKey = null
        }

        this.emitSelectedBlock()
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

        const selectedBlock = this.placedBlocks.get(this.selectedTileKey)
        if (!selectedBlock) {
          this.selectedTileKey = null
          this.onSelectionChange(null)
          return
        }

        const option = blockOptionsById.get(selectedBlock.assetId)
        this.onSelectionChange({
          tileKey: this.selectedTileKey,
          assetId: selectedBlock.assetId,
          label: option?.label ?? selectedBlock.assetId,
          investment: selectedBlock.investment ?? BLOCK_COST,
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

      syncSnapshot(nextSnapshot, statusText) {
        this.money = nextSnapshot?.player?.money ?? 10000
        this.canPlaceBlocks = nextSnapshot?.phase === 'placing'
        this.secondsLeft = formatTimer(nextSnapshot?.countdownMs)
        this.newsText?.setText(statusText)
        this.updateMoneyHud()
        this.updateTimerHud()
        this.syncBlocks(nextSnapshot?.player?.blocks ?? [])
      }

      placeBlockAtWorldPosition(worldX, worldY, block) {
        if (!this.canPlaceBlocks) {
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

        this.onAction?.({
          type: 'set_block',
          tileKey,
          assetId: block.id,
        })
        return true
      }

      sellSelectedBlock(tileKeyOverride) {
        if (!this.canPlaceBlocks) {
          return false
        }

        const tileKey = tileKeyOverride || this.selectedTileKey
        if (!tileKey) {
          return false
        }

        this.onAction?.({
          type: 'sell_block',
          tileKey,
        })
        return true
      }

      sellAllBlocks() {
        if (!this.canPlaceBlocks) {
          return false
        }

        this.onAction?.({
          type: 'sell_all',
        })
        return true
      }
    }

    const gridScene = new GridScene({
      onSelectionChange: setSelectedPlacedBlock,
      onAction: (payload) => actionHandlerRef.current?.(payload),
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
      game.destroy(true)
    }
  }, [])

  useEffect(() => {
    if (!sceneRef.current) return
    sceneRef.current.syncSnapshot(snapshot, getBoardMessage(snapshot, session))
  }, [snapshot, session])

  const isPlacing = snapshot?.phase === 'placing'
  const isResults = snapshot?.phase === 'results' || snapshot?.phase === 'finished'
  const isHost = session?.playerId && session.playerId === snapshot?.player?.id && snapshot?.canStartRound
  const startButtonLabel =
    snapshot?.round
      ? snapshot.round >= 1
        ? `Start Round ${snapshot.round + 1}`
        : 'Start Match'
      : 'Start Match'

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <h1>DiverCity</h1>
          <p className="tagline">Two players, shared news, three rounds, highest profit wins.</p>
        </div>
        <div className="match-meta">
          <span>Room: {session?.roomCode ?? 'Not joined'}</span>
          <span>Round: {snapshot?.round ?? 0}/{snapshot?.maxRounds ?? 3}</span>
        </div>
      </header>

      {!session && (
        <section className="lobby-card">
          <div className="lobby-column">
            <label htmlFor="player-name">Your name</label>
            <input
              id="player-name"
              value={playerName}
              onChange={(event) => setPlayerName(event.target.value)}
              placeholder="Enter your name"
            />
            <button type="button" onClick={handleCreateMatch} disabled={pending}>
              Create Game
            </button>
          </div>
          <div className="lobby-column">
            <label htmlFor="room-code">Room code</label>
            <input
              id="room-code"
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              placeholder="ABCDE"
            />
            <button type="button" onClick={handleJoinMatch} disabled={pending}>
              Join Game
            </button>
          </div>
        </section>
      )}

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      <div className="status-strip">
        <span>{getBoardMessage(snapshot, session)}</span>
        {snapshot?.countdownMs ? <span>Timer: {formatTimer(snapshot.countdownMs)}s</span> : null}
      </div>

      <div className="match-layout">
        <aside className="side-panel opponent-panel">
          <h2>{opponent?.name ?? 'Opponent'}</h2>
          <div className="score-row">
            <span>Total Profit</span>
            <strong>{opponent ? formatProfit(opponent.totalProfit) : 'Waiting...'}</strong>
          </div>
          <div className="score-row">
            <span>Round Result</span>
            <strong>{opponent ? formatProfit(opponent.latestRoundProfit) : 'Waiting...'}</strong>
          </div>
          <div className="score-row">
            <span>Money</span>
            <strong>{opponent ? formatMoney(opponent.money) : 'Waiting...'}</strong>
          </div>
          <section className="lesson-card">
            <h3>Opponent Summary</h3>
            <p>
              {opponent?.latestSummary ??
                'After each round, this panel will show how the other player did and why.'}
            </p>
          </section>
          {snapshot?.winner ? (
            <div className={`winner-banner ${snapshot.winner.id === opponent?.id ? 'winner' : ''}`}>
              {snapshot.winner.id === null
                ? 'Match ended in a tie.'
                : snapshot.winner.id === opponent?.id
                  ? `${opponent?.name} wins the match.`
                  : `${snapshot.winner.name} did not win this side.`}
            </div>
          ) : null}
        </aside>

        <div
          className="game-shell"
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDropOnGame}
        >
          <div ref={gameContainerRef} />
          {selectedPlacedBlock ? (
            <div
              className="trade-panel"
              onPointerDown={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <h3>Selected Investment</h3>
              <div className="trade-row">
                <span>{selectedPlacedBlock.label}</span>
                <span>{formatMoney(selectedPlacedBlock.investment)}</span>
              </div>
              <div className="trade-actions">
                <button type="button" onClick={handleSellSelected} disabled={!isPlacing || pending}>
                  Sell
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="side-panel player-panel">
          <h2>{player?.name ?? session?.playerName ?? 'You'}</h2>
          <div className="score-row">
            <span>Total Profit</span>
            <strong>{player ? formatProfit(player.totalProfit) : formatProfit(0)}</strong>
          </div>
          <div className="score-row">
            <span>Round Result</span>
            <strong>{player ? formatProfit(player.latestRoundProfit) : formatProfit(0)}</strong>
          </div>
          <div className="score-row">
            <span>Money</span>
            <strong>{player ? formatMoney(player.money) : formatMoney(10000)}</strong>
          </div>

          <h3 className="panel-title">{isResults ? 'Round Results' : 'Investments'}</h3>
          {!isResults && (
            <div className="panel-subtitle">
              Drag investments onto the yellow slots. Each new tile costs {formatMoney(BLOCK_COST)}.
            </div>
          )}

          <div className="block-panel-list">
            {isResults
              ? roundResults.map((result) => {
                  const block = blockOptionsById.get(result.id)
                  return (
                    <div
                      key={result.id}
                      className={`block-option result-item ${result.percent >= 0 ? 'result-up' : 'result-down'}`}
                    >
                      <img
                        className="block-color"
                        src={block?.image}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                      />
                      <div className="result-info">
                        <span className="block-label">{result.label}</span>
                        <span className={`result-percent ${result.percent >= 0 ? 'pct-up' : 'pct-down'}`}>
                          {result.percent >= 0 ? '+' : ''}{result.percent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  )
                })
              : blockOptions.map((block) => (
                  <div
                    key={block.id}
                    className="block-option"
                    draggable={isPlacing}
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

          <section className="lesson-card">
            <h3>Your Summary</h3>
            <p>
              {player?.latestSummary ??
                'Your round summary will appear here after the first result comes in.'}
            </p>
          </section>

          <div className="panel-actions">
            {!isResults && (
              <button type="button" className="round-button" onClick={handleSellAll} disabled={!isPlacing || pending}>
                Sell All
              </button>
            )}
            <button
              type="button"
              className="round-button start-button"
              onClick={handleStartRound}
              disabled={!snapshot?.canStartRound || pending}
            >
              {snapshot?.round === 0 ? 'Start Match' : startButtonLabel}
            </button>
          </div>

          {snapshot?.winner ? (
            <div className={`winner-banner ${snapshot.winner.id === player?.id ? 'winner' : ''}`}>
              {snapshot.winner.id === null
                ? 'Match ended in a tie after 3 rounds.'
                : snapshot.winner.id === player?.id
                  ? 'You win after 3 rounds.'
                  : `${snapshot.winner.name} wins after 3 rounds.`}
            </div>
          ) : null}
        </aside>
      </div>

      {!snapshot?.canStartRound && snapshot?.phase === 'lobby' && session ? (
        <p className="helper-note">
          Share room code <strong>{session.roomCode}</strong> so the second player can join.
        </p>
      ) : null}

      {session && !snapshot?.canStartRound && snapshot?.phase === 'results' ? (
        <p className="helper-note">Waiting for the host to start the next round.</p>
      ) : null}

      {isHost ? (
        <p className="helper-note">You are the host. Start each round once both players are ready.</p>
      ) : null}
    </main>
  )
}

export default MultiplayerMode
