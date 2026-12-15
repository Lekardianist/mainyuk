import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MobileNet } from '@tensorflow-models/mobilenet'
import './App.css'

type GameId = 'tetris' | 'crossword' | 'snake' | 'chess' | 'object' | 'quiz'
type ObjectPrediction = { className: string; probability: number }

type SpotifyPlaybackState = {
  duration: number
  position: number
  isPaused: boolean
  isBuffering: boolean
  playingURI: string
}

type SpotifyEmbedController = {
  addListener(eventName: 'ready', listener: () => void): void
  addListener(eventName: 'playback_update', listener: (event: { data: SpotifyPlaybackState }) => void): void
  play(): void
  restart(): void
  destroy(): void
}

type SpotifyIframeApi = {
  createController(
    element: HTMLElement,
    options: { uri: string; width: number; height: number },
    callback: (controller: SpotifyEmbedController) => void,
  ): void
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void
  }
}

type GameInfo = {
  id: GameId
  title: string
  description: string
  icon: string
  color: string
  tag: string
  players: string
}

const games: GameInfo[] = [
  { id: 'tetris', title: 'Tetris Klasik', description: 'Susun balok, bersihkan baris, kejar skor tertinggi.', icon: '🧱', color: 'mint', tag: 'ARKADE', players: '1 pemain' },
  { id: 'crossword', title: 'Teka-Teki Silang', description: 'Isi kotak-kotak kecil dengan jawaban yang tepat.', icon: '🔤', color: 'lilac', tag: 'ASAH OTAK', players: 'Santai' },
  { id: 'snake', title: 'Classic Snake', description: 'Makan buah, tumbuh lebih panjang, hindari ekormu.', icon: '🐍', color: 'peach', tag: 'KLASIK', players: '1 pemain' },
  { id: 'chess', title: 'Chess', description: 'Atur strategi dan tantang teman di papan catur.', icon: '♟️', color: 'yellow', tag: 'STRATEGI', players: '2 pemain' },
  { id: 'object', title: 'Pemburu Objek AI', description: 'Selesaikan misi objek acak dengan mengunggah foto untuk dideteksi AI.', icon: '📸', color: 'blue', tag: 'AI OBJEK', players: 'AI lokal' },
  { id: 'quiz', title: 'Kuis Kilat AI', description: 'Jawab 10 soal pilihan ganda acak dan kumpulkan poin.', icon: '✨', color: 'pink', tag: 'LATIHAN 2', players: '10 soal' },
]

const quizBank = [
  { question: 'Planet terbesar di tata surya kita adalah...', options: ['Mars', 'Jupiter', 'Venus', 'Merkurius'], answer: 1, category: 'Sains' },
  { question: 'Berapa hasil dari 12 × 8?', options: ['86', '92', '96', '108'], answer: 2, category: 'Matematika' },
  { question: 'Hewan mamalia terbesar di dunia adalah...', options: ['Gajah Afrika', 'Paus biru', 'Jerapah', 'Hiu paus'], answer: 1, category: 'Alam' },
  { question: 'Ibu kota Jepang adalah...', options: ['Kyoto', 'Osaka', 'Tokyo', 'Nagoya'], answer: 2, category: 'Geografi' },
  { question: 'Proses tumbuhan membuat makanan dengan cahaya disebut...', options: ['Evaporasi', 'Fotosintesis', 'Fermentasi', 'Respirasi'], answer: 1, category: 'Sains' },
  { question: 'Berapa jumlah sisi pada segi enam?', options: ['5', '6', '7', '8'], answer: 1, category: 'Matematika' },
  { question: 'Samudra terluas di bumi adalah...', options: ['Atlantik', 'Hindia', 'Arktik', 'Pasifik'], answer: 3, category: 'Geografi' },
  { question: 'Bahan utama untuk membuat kaca adalah...', options: ['Pasir silika', 'Tanah liat', 'Batu kapur', 'Serbuk kayu'], answer: 0, category: 'Sains' },
  { question: 'Bahasa resmi Brasil adalah...', options: ['Spanyol', 'Portugis', 'Prancis', 'Italia'], answer: 1, category: 'Geografi' },
  { question: 'Alat untuk mengukur suhu disebut...', options: ['Barometer', 'Termometer', 'Speedometer', 'Higrometer'], answer: 1, category: 'Sains' },
  { question: 'Berapa menit dalam 2,5 jam?', options: ['120', '135', '150', '180'], answer: 2, category: 'Matematika' },
  { question: 'Bagian tumbuhan yang menyerap air dari tanah adalah...', options: ['Daun', 'Bunga', 'Batang', 'Akar'], answer: 3, category: 'Alam' },
  { question: 'Benua dengan jumlah negara terbanyak adalah...', options: ['Asia', 'Afrika', 'Eropa', 'Amerika Selatan'], answer: 1, category: 'Geografi' },
  { question: 'Simbol kimia untuk emas adalah...', options: ['Ag', 'Fe', 'Au', 'Go'], answer: 2, category: 'Sains' },
]

type CrosswordEntry = {
  number: number
  direction: 'mendatar' | 'menurun'
  answer: string
  clue: string
  row: number
  column: number
}

const crosswordRows = 18
const crosswordColumns = 29
const crosswordEntries: CrosswordEntry[] = [
  { number: 1, direction: 'mendatar', answer: 'KUCING', clue: 'Hewan peliharaan yang mengeong.', row: 13, column: 3 },
  { number: 2, direction: 'mendatar', answer: 'PISANG', clue: 'Buah panjang yang kulitnya sering berwarna kuning.', row: 0, column: 12 },
  { number: 3, direction: 'mendatar', answer: 'MATAHARI', clue: 'Benda langit yang memberi cahaya pada siang hari.', row: 9, column: 6 },
  { number: 4, direction: 'mendatar', answer: 'SEKOLAH', clue: 'Tempat murid belajar bersama guru.', row: 11, column: 0 },
  { number: 5, direction: 'mendatar', answer: 'KELUARGA', clue: 'Kelompok yang terdiri dari orang-orang yang saling berkerabat.', row: 13, column: 11 },
  { number: 6, direction: 'mendatar', answer: 'BINTANG', clue: 'Benda langit yang tampak bercahaya pada malam hari.', row: 11, column: 11 },
  { number: 7, direction: 'mendatar', answer: 'JENDELA', clue: 'Bukaan pada dinding untuk masuknya cahaya dan udara.', row: 6, column: 11 },
  { number: 8, direction: 'mendatar', answer: 'KERETA', clue: 'Kendaraan yang berjalan di atas rel.', row: 16, column: 16 },
  { number: 9, direction: 'mendatar', answer: 'KOMPUTER', clue: 'Perangkat elektronik untuk mengolah data.', row: 4, column: 10 },
  { number: 10, direction: 'mendatar', answer: 'INDONESIA', clue: 'Nama negara kepulauan tempat kita tinggal.', row: 14, column: 20 },
  { number: 1, direction: 'menurun', answer: 'ANJING', clue: 'Hewan yang menggonggong dan sering menjaga rumah.', row: 6, column: 17 },
  { number: 2, direction: 'menurun', answer: 'HUJAN', clue: 'Air yang turun dari awan.', row: 6, column: 9 },
  { number: 3, direction: 'menurun', answer: 'BUKU', clue: 'Kumpulan lembaran yang berisi tulisan atau gambar.', row: 11, column: 11 },
  { number: 4, direction: 'menurun', answer: 'LAUT', clue: 'Perairan luas yang airnya terasa asin.', row: 11, column: 4 },
  { number: 5, direction: 'menurun', answer: 'RUMAH', clue: 'Bangunan yang menjadi tempat tinggal.', row: 7, column: 6 },
  { number: 6, direction: 'menurun', answer: 'GITAR', clue: 'Alat musik berdawai yang dimainkan dengan dipetik.', row: 0, column: 17 },
  { number: 7, direction: 'menurun', answer: 'PANTAI', clue: 'Daerah pertemuan antara daratan dan laut.', row: 4, column: 13 },
  { number: 8, direction: 'menurun', answer: 'BUNGA', clue: 'Bagian tumbuhan yang sering memiliki warna menarik.', row: 12, column: 21 },
  { number: 9, direction: 'menurun', answer: 'KAMERA', clue: 'Alat untuk mengambil foto.', row: 12, column: 18 },
  { number: 10, direction: 'menurun', answer: 'MATA', clue: 'Indra pada wajah yang digunakan untuk melihat.', row: 8, column: 15 },
]
const crosswordAnswerCells = new Map<number, string>()
const crosswordCellLabels = new Map<number, string[]>()
for (const entry of crosswordEntries) {
  const startCell = entry.row * crosswordColumns + entry.column
  const prefix = entry.direction === 'mendatar' ? 'M' : 'D'
  crosswordCellLabels.set(startCell, [...(crosswordCellLabels.get(startCell) || []), `${prefix}${entry.number}`])
  Array.from(entry.answer).forEach((letter, offset) => {
    const row = entry.row + (entry.direction === 'menurun' ? offset : 0)
    const column = entry.column + (entry.direction === 'mendatar' ? offset : 0)
    const cell = row * crosswordColumns + column
    const existingLetter = crosswordAnswerCells.get(cell)
    if (existingLetter && existingLetter !== letter) throw new Error(`Huruf TTS bertabrakan di kotak ${cell + 1}.`)
    crosswordAnswerCells.set(cell, letter)
  })
}

const pieceShapes = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[1, 1, 0], [0, 1, 1]],
]

function randomPiece() {
  return { shape: pieceShapes[Math.floor(Math.random() * pieceShapes.length)], x: 3, y: 0 }
}

function collides(board: number[][], shape: number[][], x: number, y: number) {
  return shape.some((row, rowIndex) => row.some((cell, columnIndex) => {
    if (!cell) return false
    const nextX = x + columnIndex
    const nextY = y + rowIndex
    return nextX < 0 || nextX >= 10 || nextY >= 20 || (nextY >= 0 && board[nextY][nextX] !== 0)
  }))
}

function rotate(shape: number[][]) {
  return shape[0].map((_, index) => shape.map((row) => row[index]).reverse())
}

function getAppBasePath() {
  const pathname = window.location.pathname
  const gameRoute = pathname.match(/^(.*\/)game\/[^/]+\/?$/)
  if (gameRoute) return gameRoute[1]
  if (pathname.endsWith('/index.html')) return pathname.slice(0, -'index.html'.length)
  if (pathname.endsWith('/')) return pathname
  return pathname.slice(0, pathname.lastIndexOf('/') + 1)
}

function getGameFromPathname(): GameId | null {
  const gameId = window.location.pathname.match(/\/game\/([^/]+)\/?$/)?.[1]
  return games.find((game) => game.id === gameId)?.id ?? null
}

function App() {
  const [activeGame, setActiveGame] = useState<GameId | null>(getGameFromPathname)
  const [points, setPoints] = useState(() => {
    const savedPoints = Number(window.localStorage.getItem('arcade-points') || 0)
    return Number.isFinite(savedPoints) ? savedPoints : 0
  })
  const [completed, setCompleted] = useState(() => {
    const savedCompleted = Number(window.localStorage.getItem('arcade-completed') || 0)
    return Number.isFinite(savedCompleted) ? savedCompleted : 0
  })

  useEffect(() => {
    const container = document.createElement('div')
    container.className = 'background-music-player'
    container.setAttribute('aria-hidden', 'true')
    const embedTarget = document.createElement('div')
    container.appendChild(embedTarget)
    document.body.appendChild(container)

    let active = true
    let controller: SpotifyEmbedController | null = null
    let restarting = false
    const previousReadyHandler = window.onSpotifyIframeApiReady

    window.onSpotifyIframeApiReady = (api) => {
      previousReadyHandler?.(api)
      if (!active) return

      api.createController(embedTarget, {
        uri: 'spotify:track:2pXY8hxqdfrnJXfBGx841A',
        width: 280,
        height: 80,
      }, (embedController) => {
        if (!active) {
          embedController.destroy()
          return
        }

        controller = embedController
        embedController.addListener('ready', () => embedController.play())
        embedController.addListener('playback_update', ({ data }) => {
          if (data.duration <= 0 || data.position < data.duration - 1500 || restarting) return

          restarting = true
          embedController.restart()
          embedController.play()
          window.setTimeout(() => { restarting = false }, 2000)
        })
      })
    }

    const script = document.createElement('script')
    script.src = 'https://open.spotify.com/embed/iframe-api/v1'
    script.async = true
    script.onerror = () => console.error('Spotify background music could not be loaded.')
    document.body.appendChild(script)

    return () => {
      active = false
      if (window.onSpotifyIframeApiReady) window.onSpotifyIframeApiReady = previousReadyHandler
      controller?.destroy()
      script.remove()
      container.remove()
    }
  }, [])

  useEffect(() => {
    function closeWithEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && getGameFromPathname()) navigateHome()
    }
    function syncWithHistory() {
      setActiveGame(getGameFromPathname())
    }
    window.addEventListener('keydown', closeWithEscape)
    window.addEventListener('popstate', syncWithHistory)
    return () => {
      window.removeEventListener('keydown', closeWithEscape)
      window.removeEventListener('popstate', syncWithHistory)
    }
  }, [])

  function navigateHome() {
    window.history.pushState(null, '', getAppBasePath())
    setActiveGame(null)
  }

  function openGame(gameId: GameId) {
    window.history.pushState(null, '', `${getAppBasePath()}game/${gameId}`)
    setActiveGame(gameId)
    window.scrollTo(0, 0)
  }

  function reward(score: number) {
    const earned = Math.max(0, Math.floor(score))
    setPoints((previous) => {
      const next = previous + earned
      window.localStorage.setItem('arcade-points', String(next))
      return next
    })
    setCompleted((previous) => {
      const next = previous + 1
      window.localStorage.setItem('arcade-completed', String(next))
      return next
    })
  }

  const selected = games.find((game) => game.id === activeGame)

  if (selected) {
    return (
      <main className="arcade-shell game-page-shell">
        <header className="topbar game-page-header">
          <a className="brand" href={getAppBasePath()} onClick={(event) => { event.preventDefault(); navigateHome() }} aria-label="Kembali ke Ruang Main">
            <span>RUANG<span className="brand-accent">MAIN.</span></span>
          </a>
          <div className="game-page-actions">
            <div className="top-score" aria-label={`${points} poin`}>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d="M10 5h12v7c0 5-2.5 9-6 9s-6-4-6-9V5Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M10 8H5v3c0 4 2.5 7 7 7M22 8h5v3c0 4-2.5 7-7 7M16 21v5M11 27h10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{points}</span>
            </div>
            <button className="game-back-button" onClick={navigateHome}>← <span>Kembali ke game</span></button>
          </div>
        </header>
        <section className="game-page-content">
          <div className="game-page-heading">
            <div className={`dialog-icon icon-${selected.color}`}>{selected.icon}</div>
            <div><p className="eyebrow">{selected.tag} · {selected.players}</p><h1>{selected.title}</h1><p>{selected.description}</p></div>
          </div>
          <section className="game-page-panel" aria-label={`Permainan ${selected.title}`}>
            {activeGame === 'tetris' && <TetrisGame onReward={reward} />}
            {activeGame === 'snake' && <SnakeGame onReward={reward} />}
            {activeGame === 'crossword' && <CrosswordGame onReward={reward} />}
            {activeGame === 'chess' && <ChessGame />}
            {activeGame === 'object' && <ObjectGame onReward={reward} />}
            {activeGame === 'quiz' && <QuizGame onReward={reward} />}
          </section>
          <a className="game-page-return" href={getAppBasePath()} onClick={(event) => { event.preventDefault(); navigateHome() }}>← Kembali ke semua permainan</a>
        </section>
      </main>
    )
  }

  return (
    <main
      className="arcade-shell"
      onMouseMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty('--mx', `${event.clientX - bounds.left}px`)
        event.currentTarget.style.setProperty('--my', `${event.clientY - bounds.top}px`)
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.setProperty('--mx', '70%')
        event.currentTarget.style.setProperty('--my', '20%')
      }}
    >
      <header className="topbar">
        <a className="brand" href={getAppBasePath()} onClick={(event) => { event.preventDefault(); navigateHome() }} aria-label="Ruang Main beranda">
          <span>RUANG<span className="brand-accent">MAIN.</span></span>
        </a>
        <nav className="top-links" aria-label="Navigasi utama">
          <a className={!activeGame ? 'nav-active' : ''} href="#games" onClick={(event) => { event.preventDefault(); navigateHome(); window.location.hash = 'games' }}>Home</a>
          <a href="#game-list">Permainan</a>
          <a href="#about">Tentang</a>
        </nav>
        <div className="top-score" aria-label={`${points} poin`}>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M10 5h12v7c0 5-2.5 9-6 9s-6-4-6-9V5Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
            <path d="M10 8H5v3c0 4 2.5 7 7 7M22 8h5v3c0 4-2.5 7-7 7M16 21v5M11 27h10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{points}</span>
        </div>
        <button className="menu-button" aria-label="Buka menu"><span /><span /></button>
      </header>

      <section className="welcome" id="games">
        <div className="welcome-copy">
          <p className="eyebrow"><span className="sparkle">Hey,</span> PLAYER 01</p>
          <h1><span className="welcome-small">SELAMAT</span><strong>DATANG!</strong></h1>
          <p className="welcome-description">Ruangkan waktu sejenak untuk bermain, belajar, dan mengumpulkan poin tanpa beban.</p>
          <div className="hero-actions">
            <a className="primary-button" href="#game-list"><span>▶</span> Mulai Main</a>
            <a className="secondary-hero-button" href="#about">Lihat Tentang <b>↗</b></a>
          </div>
        </div>
        <div className="welcome-art" aria-label="Ilustrasi ruang main">
          <span className="doodle-star star-one">★</span>
          <span className="doodle-star star-two">✦</span>
          <div className="hello-bubble">SEKARANG<br />WAKTUNYA<br />MAIN!</div>
          <div className="player-illustration">
            <span className="hair hair-one" /><span className="hair hair-two" /><span className="hair hair-three" />
            <div className="player-face"><span className="eye" /><span className="eye" /><i>◡</i></div>
            <div className="player-hand">👋</div>
          </div>
          <span className="doodle-bolt">ϟ</span>
        </div>
      </section>

      <section className="game-section" id="game-list">
        <div className="section-heading">
          <div><p className="eyebrow">PILIHAN HARI INI</p><h2>Permainan <span>Favorit</span></h2></div>
          <a className="view-all" href="#game-list">Lihat Semua <b>↗</b></a>
        </div>

        <article className="featured-game">
          <div className="featured-copy">
            <p className="eyebrow">MODE FAVORIT</p>
            <h3>Classic Challenge</h3>
            <p>Permainan singkat untuk menguji refleks, strategi, dan konsentrasi.</p>
            <button onClick={() => openGame('snake')}>Main Sekarang <span>▶</span></button>
          </div>
          <div className="featured-art" aria-hidden="true"><div className="featured-sun" /><div className="featured-snake">🐍</div></div>
        </article>

        <div className="game-grid">
          {games.map((game, index) => (
            <article className={`game-card card-${game.color}`} key={game.id} style={{ animationDelay: `${index * 70}ms` }}>
              <div className={`game-visual visual-${game.id}`} aria-hidden="true">
                <div className="visual-glow"></div>
                {game.id === 'quiz' && <div className="quiz-art"><span className="quiz-bubble">2 + 5 = ?</span><span className="quiz-answer answer-a">7</span><span className="quiz-answer answer-b">9</span><i>⚡</i></div>}
                {game.id === 'object' && <div className="camera-art"><div className="camera-corners"></div><div className="camera-body"><span></span><i>✓</i></div></div>}
                {game.id === 'chess' && <div className="chess-art"><span className="chess-piece white-piece">♙</span><span className="chess-piece black-piece">♟</span></div>}
                {game.id === 'tetris' && <div className="tetris-art">{[1,2,3,4,5,6,7,8,9].map((block) => <span key={block}></span>)}</div>}
                {game.id === 'crossword' && <div className="crossword-art">{[1,2,3,4,5,6,7,8,9].map((block) => <span key={block}>{block % 3 === 1 ? 'A' : block % 3 === 2 ? 'B' : ''}</span>)}</div>}
                {game.id === 'snake' && <div className="snake-art"><span className="snake-pixel"></span><i>●</i></div>}
              </div>
              <div className="card-top"><span className="game-tag">{game.tag}</span><button className="favorite" aria-label={`Simpan ${game.title}`} onClick={(event) => event.currentTarget.classList.toggle('is-favorite')}>♡</button></div>
              <h3>{game.title}</h3>
              <p>{game.description}</p>
              <div className="game-badges"><span>{game.players}</span><span>{game.tag.includes('AI') ? 'AI' : game.tag === 'STRATEGI' ? 'Strategi' : game.tag === 'ARKADE' ? 'Arkade' : 'Kuis'}</span></div>
              <div className="card-bottom">
                <span className="game-score">🏆 <b>{game.id === 'chess' ? '0 kemenangan' : game.id === 'object' ? '0 misi' : '0 poin'}</b></span>
                <button className={`play-button button-${game.color}`} onClick={() => openGame(game.id)}>Main <span>▶</span></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="score-banner" id="about">
        <div className="growth-emote" aria-hidden="true">
          <svg viewBox="0 0 110 110">
            <path d="M55 88V50" fill="none" stroke="#65c9d6" strokeWidth="7" strokeLinecap="round" />
            <path d="M55 51C45 39 32 41 27 52c9 8 19 8 28-1ZM55 66c12-13 27-11 31 2-10 9-21 8-31-2ZM55 46c10-13 23-14 29-4-8 11-18 12-29 4Z" fill="#c5e83b" stroke="#15182f" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="55" cy="89" r="10" fill="#ff745c" stroke="#15182f" strokeWidth="3" />
          </svg>
        </div>
        <div className="about-panel">
          <p className="eyebrow">TENTANG RUANG MAIN</p>
          <h2>Kamu sudah main <span>{completed} kali.</span></h2>
          <p>Setiap istirahat kecil adalah cara baik untuk menjaga dirimu tetap segar.</p>
        </div>
        <div className="banner-stats">
          <svg viewBox="0 0 38 38" aria-hidden="true">
            <path d="M12 6h14v8c0 6-3 10-7 10s-7-4-7-10V6Z" fill="none" stroke="currentColor" strokeWidth="2.4" />
            <path d="M12 9H7v3c0 5 3 8 8 8M26 9h5v3c0 5-3 8-8 8M19 24v7M13 33h12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <b>{points}</b>
          <small>poin terkumpul</small>
        </div>
      </section>

      <footer className="footer" id="footer">
        <div>
          <p className="eyebrow">YUK MAIN!</p>
          <h2>Ayo buat jedamu <span>lebih seru.</span></h2>
        </div>
        <div className="footer-credit">
          <strong>Julio Lekardianist Sujono</strong>
          <span>2390343059</span>
        </div>
        <a href="#games">Kembali ke atas ↑</a>
      </footer>

    </main>
  )
}

function TetrisGame({ onReward }: { onReward: (score: number) => void }) {
  const [board, setBoard] = useState<number[][]>(() => Array.from({ length: 20 }, () => Array(10).fill(0)))
  const [piece, setPiece] = useState(randomPiece)
  const [score, setScore] = useState(0)
  const [running, setRunning] = useState(false)
  const [over, setOver] = useState(false)

  function lockPiece(currentBoard: number[][], currentPiece: typeof piece) {
    const nextBoard = currentBoard.map((row) => [...row])
    currentPiece.shape.forEach((row, rowIndex) => row.forEach((cell, columnIndex) => {
      const y = currentPiece.y + rowIndex
      const x = currentPiece.x + columnIndex
      if (cell && y >= 0 && y < 20 && x >= 0 && x < 10) nextBoard[y][x] = 1
    }))
    const remaining = nextBoard.filter((row) => row.some((cell) => cell === 0))
    const cleared = 20 - remaining.length
    const topped = Array.from({ length: cleared }, () => Array(10).fill(0)).concat(remaining)
    setBoard(topped)
    if (cleared) setScore((value) => value + [0, 100, 300, 500, 800][cleared])
    const nextPiece = randomPiece()
    if (collides(topped, nextPiece.shape, nextPiece.x, nextPiece.y)) {
      setRunning(false)
      setOver(true)
    } else setPiece(nextPiece)
  }

  function step(dx = 0, dy = 0, turn = false) {
    const shape = turn ? rotate(piece.shape) : piece.shape
    if (!collides(board, shape, piece.x + dx, piece.y + dy)) {
      setPiece({ ...piece, shape, x: piece.x + dx, y: piece.y + dy })
      return
    }
    if (dy > 0) lockPiece(board, piece)
  }

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => step(0, 1), 650)
    return () => window.clearInterval(timer)
  })

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.key)) event.preventDefault()
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
      if (event.key === 'ArrowDown') step(0, 1)
      if (event.key === 'ArrowUp') step(0, 0, true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function start() {
    if (over) {
      setBoard(Array.from({ length: 20 }, () => Array(10).fill(0)))
      setPiece(randomPiece())
      setScore(0)
      setOver(false)
    }
    setRunning(true)
  }

  const currentCells = useMemo(() => new Set(piece.shape.flatMap((row, rowIndex) => row.flatMap((cell, columnIndex) => cell ? [`${piece.y + rowIndex},${piece.x + columnIndex}`] : []))), [piece])

  return <div className="game-content">
    <div className="game-stats"><span>SKOR <b>{score}</b></span><span>TERBAIK <b>{Math.max(score, Number(localStorage.getItem('tetris-best') || 0))}</b></span></div>
    <div className="tetris-wrap"><div className="tetris-board" aria-label="Papan Tetris">{board.map((row, y) => row.map((cell, x) => <span className={cell || currentCells.has(`${y},${x}`) ? 'tetris-cell filled' : 'tetris-cell'} key={`${y}-${x}`} />))}</div>
      <div className="tetris-side"><p>{over ? 'Permainan selesai!' : running ? 'Susun balok untuk bersihkan baris.' : 'Siap untuk mulai?'}</p><button className="primary-button" onClick={() => { if (over) { localStorage.setItem('tetris-best', String(Math.max(score, Number(localStorage.getItem('tetris-best') || 0)))); onReward(Math.max(5, Math.floor(score / 20))); start() } else if (running) setRunning(false); else start() }}>{over ? 'Main lagi' : running ? 'Jeda' : 'Mulai main'}</button><p className="key-hint">← → gerak<br />↑ putar · ↓ jatuhkan</p></div>
    </div>
  </div>
}

type SnakePoint = [number, number]

function SnakeGame({ onReward }: { onReward: (score: number) => void }) {
  const [snake, setSnake] = useState<SnakePoint[]>([[7, 7], [7, 6], [7, 5]])
  const [food, setFood] = useState<SnakePoint>([3, 5])
  const [direction, setDirection] = useState<SnakePoint>([0, 1])
  const [running, setRunning] = useState(false)
  const [over, setOver] = useState(false)
  const [score, setScore] = useState(0)
  const snakeRef = useRef(snake)
  const foodRef = useRef(food)
  const directionRef = useRef<SnakePoint>(direction)
  const queuedDirectionRef = useRef<SnakePoint>(direction)
  const scoreRef = useRef(score)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const directions: Record<string, SnakePoint> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], w: [-1, 0], s: [1, 0], a: [0, -1], d: [0, 1] }
      const next = directions[event.key]
      if (!next) return
      event.preventDefault()
      requestDirection(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      const currentSnake = snakeRef.current
      const currentFood = foodRef.current
      const nextDirection = queuedDirectionRef.current
      directionRef.current = nextDirection
      setDirection(nextDirection)
      const head: SnakePoint = [currentSnake[0][0] + nextDirection[0], currentSnake[0][1] + nextDirection[1]]
      const ate = head[0] === currentFood[0] && head[1] === currentFood[1]
      if (head[0] < 0 || head[0] >= 16 || head[1] < 0 || head[1] >= 16 || currentSnake.slice(0, ate ? currentSnake.length : -1).some(([y, x]) => y === head[0] && x === head[1])) {
        setRunning(false)
        setOver(true)
        return
      }
      const nextSnake = [head, ...currentSnake.slice(0, ate ? currentSnake.length : -1)]
      snakeRef.current = nextSnake
      setSnake(nextSnake)
      if (ate) {
        scoreRef.current += 1
        setScore(scoreRef.current)
        const freeCells = Array.from({ length: 256 }, (_, index): SnakePoint => [Math.floor(index / 16), index % 16]).filter(([y, x]) => !nextSnake.some(([sy, sx]) => sy === y && sx === x))
        const nextFood = freeCells[Math.floor(Math.random() * freeCells.length)] || [0, 0]
        foodRef.current = nextFood
        setFood(nextFood)
      }
    }, 145)
    return () => window.clearInterval(timer)
  }, [running])

  function start() {
    if (over) {
      const initialSnake: SnakePoint[] = [[7, 7], [7, 6], [7, 5]]
      const initialFood: SnakePoint = [3, 5]
      const initialDirection: SnakePoint = [0, 1]
      snakeRef.current = initialSnake
      foodRef.current = initialFood
      directionRef.current = initialDirection
      queuedDirectionRef.current = initialDirection
      scoreRef.current = 0
      setSnake(initialSnake)
      setFood(initialFood)
      setDirection(initialDirection)
      setScore(0)
      setOver(false)
    }
    setRunning(true)
  }

  function requestDirection(next: SnakePoint) {
    const current = directionRef.current
    if (current[0] + next[0] === 0 && current[1] + next[1] === 0) return
    queuedDirectionRef.current = next
  }

  const facing = direction[0] < 0 ? 'up' : direction[0] > 0 ? 'down' : direction[1] < 0 ? 'left' : 'right'
  return <div className="game-content">
    <div className="game-stats"><span>SKOR <b>{score}</b></span><span>REKOR <b>{Math.max(score, Number(localStorage.getItem('snake-best') || 0))}</b></span></div>
    <div className="snake-layout">
      <div className="snake-board" role="img" aria-label={`Papan Snake, skor ${score}`}>
        {snake.map(([y, x], index) => <span key={index} className={`snake-segment ${index === 0 ? `snake-head facing-${facing}` : `snake-body${index % 2 ? ' snake-body-alt' : ''}`}`} style={{ left: `${x * 100 / 16}%`, top: `${y * 100 / 16}%` }}>
          {index === 0 && <><i className="snake-eye" /><i className="snake-eye" /></>}
        </span>)}
        <span className="snake-food" style={{ left: `${food[1] * 100 / 16}%`, top: `${food[0] * 100 / 16}%` }} aria-label="Buah">🍒</span>
      </div>
      <div className="snake-actions">
        <p>{over ? 'Ups, ular menabrak!' : running ? 'Gunakan tombol panah atau WASD.' : 'Siap berburu buah?'}</p>
        <button className="primary-button" onClick={() => { if (over) { localStorage.setItem('snake-best', String(Math.max(score, Number(localStorage.getItem('snake-best') || 0)))); onReward(score * 5 + 5); start() } else if (running) setRunning(false); else start() }}>{over ? 'Main lagi' : running ? 'Jeda' : 'Mulai main'}</button>
        <div className="d-pad">
          <button onClick={() => requestDirection([-1, 0])} aria-label="Atas">↑</button>
          <button onClick={() => requestDirection([0, -1])} aria-label="Kiri">←</button>
          <button onClick={() => requestDirection([1, 0])} aria-label="Bawah">↓</button>
          <button onClick={() => requestDirection([0, 1])} aria-label="Kanan">→</button>
        </div>
      </div>
    </div>
  </div>
}

function CrosswordGame({ onReward }: { onReward: (score: number) => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [checked, setChecked] = useState(false)
  const [won, setWon] = useState(false)
  const crosswordCellRefs = useRef(new Map<number, HTMLSpanElement>())

  function animateCells(cells: number[], keyframes: Keyframe[], duration: number, stagger: number) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    cells.forEach((cell, index) => {
      const element = crosswordCellRefs.current.get(cell)
      if (!element) return
      element.getAnimations().forEach((animation) => animation.cancel())
      element.animate(keyframes, { duration, delay: index * stagger, easing: 'ease-out' })
    })
  }

  function animateEntry(entry: CrosswordEntry) {
    const cells = Array.from(entry.answer, (_, offset) => {
      const row = entry.row + (entry.direction === 'menurun' ? offset : 0)
      const column = entry.column + (entry.direction === 'mendatar' ? offset : 0)
      return row * crosswordColumns + column
    })
    animateCells(cells, [
      { transform: 'scale(.72)', opacity: .55 },
      { transform: 'scale(1.15)', opacity: 1, offset: .55 },
      { transform: 'scale(1)', opacity: 1 },
    ], 260, 18)
  }

  const enteredCells = new Map<number, string[]>()
  for (const entry of crosswordEntries) {
    const key = `${entry.direction === 'mendatar' ? 'M' : 'D'}${entry.number}`
    Array.from(answers[key] || '').forEach((letter, offset) => {
      const row = entry.row + (entry.direction === 'menurun' ? offset : 0)
      const column = entry.column + (entry.direction === 'mendatar' ? offset : 0)
      const cell = row * crosswordColumns + column
      enteredCells.set(cell, [...(enteredCells.get(cell) || []), letter])
    })
  }
  function check() {
    if (won) return
    const correct = crosswordEntries.every((entry) => {
      const key = `${entry.direction === 'mendatar' ? 'M' : 'D'}${entry.number}`
      return answers[key]?.trim().toLocaleUpperCase('id-ID') === entry.answer
    })
    setChecked(true)
    setWon(correct)
    if (correct) {
      animateCells([...crosswordAnswerCells.keys()], [
        { transform: 'scale(1)', backgroundColor: '#f4f2e8' },
        { transform: 'scale(1.2)', backgroundColor: '#c7ef69', offset: .5 },
        { transform: 'scale(1)', backgroundColor: '#f4f2e8' },
      ], 460, 7)
      onReward(40)
    }
  }
  return <div className="game-content">
    <p className="game-intro">Ketik jawaban lengkap pada kolom tiap petunjuk. Hurufnya akan langsung muncul di papan; ada 10 petunjuk mendatar dan 10 menurun.</p>
    <div className="crossword-layout">
      <div className="crossword-board-scroll">
        <div className="crossword-grid" role="img" aria-label="Papan teka-teki silang 18 kali 29" lang="id">
          {Array.from({ length: crosswordRows * crosswordColumns }, (_, cell) => {
            if (!crosswordAnswerCells.has(cell)) return <span className="crossword-block" key={cell} aria-hidden="true" />
            const labels = crosswordCellLabels.get(cell)
            const lettersAtCell = enteredCells.get(cell) || []
            const hasConflict = new Set(lettersAtCell).size > 1
            return <span
              className={`crossword-cell${hasConflict ? ' has-conflict' : ''}`}
              key={cell}
              ref={(element) => {
                if (element) crosswordCellRefs.current.set(cell, element)
                else crosswordCellRefs.current.delete(cell)
              }}
            >
              {labels && <span className="cell-number">{labels.join('/')}</span>}
              <span className="crossword-cell-letter">{hasConflict ? '×' : lettersAtCell[0] || ''}</span>
            </span>
          })}
        </div>
      </div>
      <div className="clue-list" lang="id">
        <div className="crossword-clues">
          {(['mendatar', 'menurun'] as const).map((direction) => <section key={direction}>
            <h3>{direction === 'mendatar' ? 'Mendatar' : 'Menurun'}</h3>
            {crosswordEntries.filter((entry) => entry.direction === direction).map((entry) => {
              const key = `${direction === 'mendatar' ? 'M' : 'D'}${entry.number}`
              return <label className="crossword-entry" key={entry.number}>
                <span className="crossword-entry-clue"><b>{key}.</b> {entry.clue}</span>
                <input
                  className="crossword-answer-input"
                  type="text"
                  lang="id"
                  aria-label={`Jawaban ${key}`}
                  autoComplete="off"
                  maxLength={entry.answer.length}
                  placeholder={`${entry.answer.length} huruf`}
                  value={answers[key] || ''}
                  disabled={won}
                  onChange={(event) => {
                    setAnswers((old) => ({ ...old, [key]: event.target.value.toLocaleUpperCase('id-ID') }))
                    setChecked(false)
                    animateEntry(entry)
                  }}
                />
              </label>
              })}
          </section>)}
        </div>
        <button className="primary-button" onClick={check} disabled={won}>Periksa jawaban</button>
        {checked && <p className={won ? 'feedback good' : 'feedback'} role="status">{won ? 'Semua jawaban benar! Kamu hebat. +40 poin' : 'Masih ada jawaban yang belum tepat. Coba cek huruf perpotongannya.'}</p>}
      </div>
    </div>
  </div>
}

const initialChess = [
  ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'], Array(8).fill('p'), Array(8).fill(''), Array(8).fill(''),
  Array(8).fill(''), Array(8).fill(''), Array(8).fill('P'), ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'],
]
const chessGlyph: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟', K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' }
type ChessSide = 'white' | 'black'
type ChessMode = 'friend' | 'ai'
type ChessDifficulty = 'easy' | 'medium' | 'hard'
type ChessMove = [number, number, number, number]

function chessMoves(board: string[][], fromY: number, fromX: number) {
  const piece = board[fromY][fromX]
  if (!piece) return []
  const white = piece === piece.toUpperCase()
  const type = piece.toLowerCase()
  const moves: [number, number][] = []
  const add = (y: number, x: number) => {
    if (y < 0 || y > 7 || x < 0 || x > 7) return false
    const target = board[y][x]
    if (target && (target === target.toUpperCase()) === white) return false
    moves.push([y, x])
    return !target
  }
  if (type === 'p') {
    const step = white ? -1 : 1
    if (fromY + step >= 0 && fromY + step <= 7 && !board[fromY + step][fromX]) {
      moves.push([fromY + step, fromX])
      if ((white && fromY === 6 || !white && fromY === 1) && !board[fromY + step * 2][fromX]) moves.push([fromY + step * 2, fromX])
    }
    for (const dx of [-1, 1]) {
      const y = fromY + step, x = fromX + dx
      if (y >= 0 && y < 8 && x >= 0 && x < 8 && board[y][x] && (board[y][x] === board[y][x].toUpperCase()) !== white) moves.push([y, x])
    }
    return moves
  }
  const directions = type === 'n' ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
    : type === 'k' ? [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]
      : type === 'r' ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
        : type === 'b' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
          : [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]
  for (const [dy, dx] of directions) {
    let y = fromY + dy, x = fromX + dx
    while (add(y, x)) {
      if (type === 'n' || type === 'k') break
      y += dy; x += dx
    }
  }
  return moves
}

function getChessMovesForSide(board: string[][], side: ChessSide): ChessMove[] {
  const isWhite = side === 'white'
  return board.flatMap((row, y) => row.flatMap((piece, x) => {
    if (!piece || (piece === piece.toUpperCase()) !== isWhite) return []
    return chessMoves(board, y, x).map(([toY, toX]): ChessMove => [y, x, toY, toX])
  }))
}

function applyChessMove(board: string[][], [fromY, fromX, toY, toX]: ChessMove) {
  const next = board.map((row) => [...row])
  const piece = next[fromY][fromX]
  next[toY][toX] = piece === 'P' && toY === 0 ? 'Q' : piece === 'p' && toY === 7 ? 'q' : piece
  next[fromY][fromX] = ''
  return next
}

function evaluateChessBoard(board: string[][], perspective: ChessSide) {
  const pieceValues: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 }
  const score = board.flat().reduce((total, piece) => {
    if (!piece) return total
    const value = pieceValues[piece.toLowerCase()]
    return total + (piece === piece.toUpperCase() ? value : -value)
  }, 0)
  return perspective === 'white' ? score : -score
}

function chooseChessMove(board: string[][], side: ChessSide, difficulty: ChessDifficulty): ChessMove | null {
  const moves = getChessMovesForSide(board, side)
  if (!moves.length) return null
  if (difficulty === 'easy') return moves[Math.floor(Math.random() * moves.length)]

  const scoredMoves = moves.map((move) => {
    const next = applyChessMove(board, move)
    if (difficulty === 'medium') return { move, score: evaluateChessBoard(next, side) }

    const replies = getChessMovesForSide(next, side === 'white' ? 'black' : 'white')
    const score = replies.length
      ? Math.min(...replies.map((reply) => evaluateChessBoard(applyChessMove(next, reply), side)))
      : evaluateChessBoard(next, side)
    return { move, score }
  })
  const bestScore = Math.max(...scoredMoves.map(({ score }) => score))
  const bestMoves = scoredMoves.filter(({ score }) => score === bestScore).map(({ move }) => move)
  if (difficulty === 'hard') return bestMoves[Math.floor(Math.random() * bestMoves.length)]

  const topMoves = scoredMoves
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(3, scoredMoves.length))
    .map(({ move }) => move)
  return topMoves[Math.floor(Math.random() * topMoves.length)]
}

function ChessGame() {
  const [board, setBoard] = useState(initialChess.map((row) => [...row]))
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [turn, setTurn] = useState<ChessSide>('white')
  const [mode, setMode] = useState<ChessMode>('friend')
  const [humanColor, setHumanColor] = useState<ChessSide>('white')
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('medium')
  const [started, setStarted] = useState(false)
  const [notice, setNotice] = useState('Pilih bidak putih untuk memulai.')
  const legalMoves = selected ? chessMoves(board, selected[0], selected[1]) : []

  useEffect(() => {
    if (!started || mode !== 'ai' || turn === humanColor) return
    const timer = window.setTimeout(() => {
      const aiColor = humanColor === 'white' ? 'black' : 'white'
      const move = chooseChessMove(board, aiColor, difficulty)
      if (!move) {
        setNotice('AI tidak memiliki langkah yang tersedia. Atur ulang untuk bermain lagi.')
        return
      }
      setBoard(applyChessMove(board, move))
      setTurn(humanColor)
      setSelected(null)
      setNotice(`AI bergerak. Giliran ${humanColor === 'white' ? 'putih' : 'hitam'}.`)
    }, difficulty === 'easy' ? 350 : difficulty === 'medium' ? 550 : 800)
    return () => window.clearTimeout(timer)
  }, [board, difficulty, humanColor, mode, started, turn])

  function startGame() {
    setBoard(initialChess.map((row) => [...row]))
    setSelected(null)
    setTurn('white')
    setStarted(true)
    setNotice(mode === 'ai' && humanColor === 'black' ? 'AI mulai sebagai putih. Tunggu langkahnya.' : `Giliran ${humanColor === 'white' ? 'putih' : 'hitam'} untuk memulai.`)
  }

  function clickSquare(y: number, x: number) {
    if (!started || (mode === 'ai' && turn !== humanColor)) return
    if (selected && legalMoves.some(([my, mx]) => my === y && mx === x)) {
      const next = applyChessMove(board, [selected[0], selected[1], y, x])
      const nextTurn = turn === 'white' ? 'black' : 'white'
      setBoard(next)
      setTurn(nextTurn)
      setNotice(mode === 'ai' ? 'Langkah dimainkan.' : `Giliran ${nextTurn === 'white' ? 'putih' : 'hitam'}.`)
      setSelected(null)
      return
    }
    const piece = board[y][x]
    if (piece && (piece === piece.toUpperCase()) === (turn === 'white')) setSelected([y, x])
    else setSelected(null)
  }

  const squareOrder = Array.from({ length: 64 }, (_, index): [number, number] => {
    const displayY = Math.floor(index / 8)
    const displayX = index % 8
    return humanColor === 'black' ? [7 - displayY, 7 - displayX] : [displayY, displayX]
  })

  if (!started) return <div className="game-content chess-setup">
    <p className="game-intro">Tentukan lawan dan warna bidakmu sebelum memulai.</p>
    <fieldset className="chess-setting">
      <legend>Lawan</legend>
      <div className="chess-choice-row">
        <button type="button" className={mode === 'ai' ? 'chess-choice is-active' : 'chess-choice'} onClick={() => setMode('ai')}><span>✦</span><b>Lawan AI</b><small>Main melawan komputer</small></button>
        <button type="button" className={mode === 'friend' ? 'chess-choice is-active' : 'chess-choice'} onClick={() => setMode('friend')}><span>♟</span><b>Teman</b><small>Dua pemain bergantian</small></button>
      </div>
    </fieldset>
    <fieldset className="chess-setting">
      <legend>Warna bidakmu</legend>
      <div className="chess-choice-row chess-color-row">
        <button type="button" className={humanColor === 'white' ? 'chess-choice is-active' : 'chess-choice'} onClick={() => setHumanColor('white')}><span className="color-piece white-color">♙</span><b>Putih</b><small>Memulai lebih dulu</small></button>
        <button type="button" className={humanColor === 'black' ? 'chess-choice is-active' : 'chess-choice'} onClick={() => setHumanColor('black')}><span className="color-piece black-color">♟</span><b>Hitam</b><small>Bergerak setelah putih</small></button>
      </div>
    </fieldset>
    {mode === 'ai' && <fieldset className="chess-setting">
      <legend>Kesulitan AI</legend>
      <div className="difficulty-row">
        {(['easy', 'medium', 'hard'] as const).map((level) => <button type="button" key={level} className={difficulty === level ? 'difficulty-choice is-active' : 'difficulty-choice'} onClick={() => setDifficulty(level)}>{level === 'easy' ? 'Easy' : level === 'medium' ? 'Medium' : 'Hard'}</button>)}
      </div>
    </fieldset>}
    <button className="primary-button chess-start-button" onClick={startGame}>Mulai bermain <span>▶</span></button>
  </div>

  return <div className="game-content"><p className="game-intro">{mode === 'ai' ? `Melawan AI · ${difficulty === 'easy' ? 'Easy' : difficulty === 'medium' ? 'Medium' : 'Hard'} · kamu bermain ${humanColor === 'white' ? 'putih' : 'hitam'}` : 'Catur dua pemain lokal'} · giliran <b>{turn === 'white' ? 'putih' : 'hitam'}</b>.</p>
    <div className="chess-layout"><div className="chess-board" role="grid" aria-label="Papan catur">{squareOrder.map(([y, x]) => { const piece = board[y][x]; const possible = legalMoves.some(([my, mx]) => my === y && mx === x); return <button role="gridcell" aria-label={`${String.fromCharCode(97 + x)}${8 - y}${piece ? ` ${piece}` : ''}`} onClick={() => clickSquare(y, x)} key={`${y}-${x}`} className={`${(x + y) % 2 ? 'dark-square' : 'light-square'} ${selected?.[0] === y && selected[1] === x ? 'selected-square' : ''} ${possible ? 'possible-square' : ''}`}>{piece && <span className={piece === piece.toUpperCase() ? 'white-piece' : 'black-piece'}>{chessGlyph[piece]}</span>}</button> })}</div>
      <div className="chess-info"><div className={`turn-marker ${turn}`}></div><p>{notice}</p><span>♙ putih · ♟ hitam</span><button className="secondary-button" onClick={() => setStarted(false)}>Ubah pengaturan</button><button className="secondary-button" onClick={startGame}>Atur ulang papan</button><small>Versi santai: belum termasuk cek, rokade, dan en passant.</small></div>
    </div>
  </div>
}

const objectMissions = [
  { key: 'cat', label: 'Kucing', matches: ['cat'] },
  { key: 'dog', label: 'Anjing', matches: ['dog'] },
  { key: 'banana', label: 'Pisang', matches: ['banana'] },
  { key: 'sports car', label: 'Mobil Balap / Mobil', matches: ['sports car', 'sport car'] },
  { key: 'coffee mug', label: 'Cangkir Kopi', matches: ['coffee mug'] },
  { key: 'laptop', label: 'Laptop / Komputer', matches: ['laptop'] },
  { key: 'acoustic guitar', label: 'Gitar', matches: ['acoustic guitar'] },
  { key: 'cellular telephone', label: 'Handphone / HP', matches: ['cellular telephone', 'cellular phone', 'cellphone', 'mobile phone'] },
  { key: 'water bottle', label: 'Botol Minum', matches: ['water bottle'] },
]

function ObjectGame({ onReward }: { onReward: (score: number) => void }) {
  const [mission, setMission] = useState(() => objectMissions[Math.floor(Math.random() * objectMissions.length)])
  const [fileUrl, setFileUrl] = useState('')
  const [imageReady, setImageReady] = useState(false)
  const [result, setResult] = useState('')
  const [detected, setDetected] = useState<ObjectPrediction[]>([])
  const [model, setModel] = useState<MobileNet | null>(null)
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [modelError, setModelError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [isDetecting, setIsDetecting] = useState(false)
  const [solved, setSolved] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    let cancelled = false
    async function loadDetector() {
      try {
        const tf = await import('@tensorflow/tfjs-core')
        await Promise.all([
          import('@tensorflow/tfjs-converter'),
          import('@tensorflow/tfjs-backend-webgl'),
          import('@tensorflow/tfjs-backend-cpu'),
        ])
        let webglReady = false
        try {
          webglReady = await tf.setBackend('webgl')
        } catch {
          webglReady = false
        }
        if (!webglReady && !(await tf.setBackend('cpu'))) throw new Error('Backend WebGL dan CPU tidak tersedia.')
        await tf.ready()
        const mobilenet = await import('@tensorflow-models/mobilenet')
        const loadedModel = await mobilenet.load()
        if (cancelled) return
        setModel(loadedModel)
        setModelStatus('ready')
        setModelError('')
      } catch (error) {
        if (!cancelled) {
          setModelStatus('error')
          setModelError(error instanceof Error ? error.message : 'Kesalahan tidak diketahui.')
        }
      }
    }
    void loadDetector()
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  function chooseFile(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setResult('Pilih file gambar (JPG, PNG, atau WebP).'); return }
    if (file.size > 10 * 1024 * 1024) { setResult('Ukuran gambar maksimal 10 MB.'); return }
    setFileUrl(URL.createObjectURL(file))
    setImageReady(false)
    setResult('')
    setDetected([])
    setSolved(false)
  }

  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl) }, [fileUrl])

  async function checkImage() {
    const image = imageRef.current
    if (!model || !image || !imageReady || isDetecting || solved) return
    setIsDetecting(true)
    setResult('')
    try {
      const predictions = await model.classify(image, 3)
      setDetected(predictions)
      const bestMatch = predictions[0]
      const matchesTarget = bestMatch && mission.matches.some((keyword) => bestMatch.className.toLowerCase().includes(keyword))
      if (matchesTarget) {
        setResult(`Berhasil! AI mengenali "${bestMatch.className}" dengan keyakinan ${Math.round(bestMatch.probability * 100)}%. +25 poin`)
        setSolved(true)
        onReward(25)
      } else if (predictions.length) {
        const topPrediction = predictions[0]
        setResult(`AI mengenali "${topPrediction.className}" (${Math.round(topPrediction.probability * 100)}%), bukan target "${mission.label}". Coba lagi dengan foto yang lebih jelas.`)
      } else {
        setResult(`AI belum mengenali objek pada foto. Coba ambil foto ${mission.label} dengan pencahayaan lebih baik.`)
      }
    } catch (error) {
      setResult(`Deteksi gagal: ${error instanceof Error ? error.message : 'Terjadi kesalahan saat membaca gambar.'}`)
    } finally {
      setIsDetecting(false)
    }
  }

  function newMission() {
    const availableMissions = objectMissions.filter((item) => item.key !== mission.key)
    setMission(availableMissions[Math.floor(Math.random() * availableMissions.length)])
    setFileUrl('')
    setImageReady(false)
    setDetected([])
    setResult('')
    setSolved(false)
  }

  return <div className="game-content">
    <p className="mission-label">MISI DETEKSI AI</p>
    <h3 className="mission-title">Target misi: {mission.label}</h3>
    <p className="game-intro">Unggah foto objek target. MobileNet akan mengklasifikasikan gambar dan memeriksa kecocokannya.</p>
    <label className={`upload-box ${fileUrl ? 'has-photo' : ''}`}>
      {fileUrl ? <img ref={imageRef} src={fileUrl} alt="Pratinjau foto yang akan diperiksa AI" onLoad={() => setImageReady(true)} /> : <><span className="upload-icon">📷</span><b>Ambil atau pilih foto</b><small>Gambar diproses secara lokal di perangkatmu.</small></>}
      <input type="file" accept="image/*" capture="environment" disabled={solved} onChange={(event) => { chooseFile(event.target.files?.[0]); event.currentTarget.value = '' }} />
    </label>
    <div className="detector-controls">
      <span className={`detector-status ${modelStatus}`}>{modelStatus === 'loading' ? 'Memuat model AI…' : modelStatus === 'ready' ? 'Model AI siap' : 'Model AI gagal dimuat'}</span>
      {modelStatus === 'ready' && <button className="primary-button" onClick={checkImage} disabled={!imageReady || isDetecting || solved}>{isDetecting ? 'Mendeteksi objek…' : solved ? 'Misi selesai ✓' : 'Periksa foto ✦'}</button>}
      {modelStatus === 'error' && <button className="secondary-button" onClick={() => { setModelError(''); setModelStatus('loading'); setLoadAttempt((attempt) => attempt + 1) }}>Coba muat ulang</button>}
    </div>
    {modelError && <p className="feedback">Model tidak dapat dimuat. Periksa koneksi internet lalu coba lagi. ({modelError})</p>}
    {result && <p className={solved ? 'feedback good' : 'feedback'} role="status">{result}</p>}
    {detected.length > 0 && <p className="detected-list">Hasil klasifikasi: {detected.map((item) => `${item.className} ${Math.round(item.probability * 100)}%`).join(' · ')}</p>}
    <p className="privacy-note">Model AI diunduh saat pertama digunakan; foto tetap di perangkat dan tidak dikirim ke server.</p>
    <button className="text-button" onClick={newMission}>↻ Misi baru</button>
  </div>
}

function QuizGame({ onReward }: { onReward: (score: number) => void }) {
  const questionTime = 15
  const [questions, setQuestions] = useState(() => [...quizBank].sort(() => Math.random() - 0.5).slice(0, 10))
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [timeLeft, setTimeLeft] = useState(questionTime)
  const [finished, setFinished] = useState(false)
  const timeLeftRef = useRef(questionTime)
  const answeredRef = useRef(false)
  const submitAnswerRef = useRef<(answer: number | null, timedOut?: boolean) => void>(() => {})

  const submitAnswer = useCallback((answer: number | null, timedOut = false) => {
    if (answeredRef.current || (answer === null && !timedOut)) return
    answeredRef.current = true
    const correct = answer !== null && answer === questions[index].answer
    const earned = correct ? 10 + timeLeftRef.current * 2 : 0
    const updatedScore = score + earned
    setScore(updatedScore)
    if (correct) setCorrectCount((count) => count + 1)
    if (index === questions.length - 1) {
      setFinished(true)
      onReward(updatedScore)
    } else {
      setIndex(index + 1)
      timeLeftRef.current = questionTime
      setTimeLeft(questionTime)
    }
  }, [index, onReward, questions, score, questionTime])

  useEffect(() => {
    submitAnswerRef.current = submitAnswer
  }, [submitAnswer])

  useEffect(() => {
    if (finished) return
    answeredRef.current = false
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, timeLeftRef.current - 1)
      timeLeftRef.current = remaining
      setTimeLeft(remaining)
      if (remaining === 0) {
        window.clearInterval(timer)
        submitAnswerRef.current(null, true)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [finished, index])

  function restart() {
    setQuestions([...quizBank].sort(() => Math.random() - 0.5).slice(0, 10))
    setIndex(0); setScore(0); setCorrectCount(0); timeLeftRef.current = questionTime; setTimeLeft(questionTime); setFinished(false)
  }
  if (finished) return <div className="quiz-result"><div className="result-emoji">{correctCount >= 7 ? '🎉' : '✨'}</div><p className="eyebrow">KUIS SELESAI</p><h3>{score} poin terkumpul!</h3><p>{correctCount} dari 10 jawaban benar. {correctCount >= 7 ? 'Keren! Pengetahuanmu luas.' : 'Coba lagi dan jawab lebih cepat untuk mengumpulkan lebih banyak poin.'}</p><button className="primary-button" onClick={restart}>Coba lagi ↻</button></div>
  const question = questions[index]
  return <div className="game-content quiz-content">
    <div className="quiz-progress"><span>SOAL {index + 1} DARI 10</span><span className="quiz-score">🏆 {score} poin</span></div>
    <div className="progress-track"><span style={{ width: `${((index + 1) / 10) * 100}%` }} /></div>
    <div className={`quiz-timer ${timeLeft <= 5 ? 'is-urgent' : ''}`} aria-live="polite"><span>WAKTU TERSISA</span><b>00:{String(timeLeft).padStart(2, '0')}</b></div>
    <div className="quiz-timer-track"><span style={{ width: `${(timeLeft / questionTime) * 100}%` }} /></div>
    <p className="quiz-category">{question.category} · Soal acak</p>
    <h3 className="quiz-question">{question.question}</h3>
    <div className="quiz-options">{question.options.map((option, optionIndex) => <button className="quiz-option" key={option} onClick={() => submitAnswer(optionIndex)}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}</button>)}</div>
    <p className="quiz-disclaimer">Pilih jawaban untuk langsung lanjut. Jawaban benar mendapat 10 poin + 2 poin untuk setiap detik tersisa; waktu habis = 0 poin.</p>
  </div>
}

export default App
