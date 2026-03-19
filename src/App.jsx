import { useState } from 'react'
import './App.css'
import SinglePlayerMode from './SinglePlayerMode'
import MultiplayerMode from './MultiplayerMode'

function App() {
  const [selectedMode, setSelectedMode] = useState(null)

  if (selectedMode === 'single') {
    return (
      <div className="mode-root">
        <button type="button" className="menu-back-button" onClick={() => setSelectedMode(null)}>
          Back to Menu
        </button>
        <SinglePlayerMode />
      </div>
    )
  }

  if (selectedMode === 'multiplayer') {
    return (
      <div className="mode-root">
        <button type="button" className="menu-back-button" onClick={() => setSelectedMode(null)}>
          Back to Menu
        </button>
        <MultiplayerMode />
      </div>
    )
  }

  return (
    <main className="menu-page">
      <div className="menu-glow" aria-hidden="true" />
      <header className="menu-header">
        <div className="menu-brand">DiverCity</div>
        <div className="menu-badge">v1</div>
      </header>

      <section className="menu-hero">
        <h1>Choose Your Game Mode</h1>
        <p>
          Play solo to practice your strategy, or jump into a multiplayer room and compete
          round by round.
        </p>

        <div className="menu-actions">
          <button type="button" className="menu-primary" onClick={() => setSelectedMode('single')}>
            Single Player
          </button>
          <button
            type="button"
            className="menu-secondary"
            onClick={() => setSelectedMode('multiplayer')}
          >
            Multiplayer
          </button>
        </div>
      </section>
    </main>
  )
}

export default App
