<template>
  <section ref="playerRoot" class="xm-player" :class="{ 'is-collapsed': collapsed }" @dragover.prevent @drop.prevent="handleDrop">
    <header class="xm-header">
      <span class="xm-cover" aria-hidden="true">XM</span>
      <span class="xm-info">
        <span class="xm-brand">XM 音乐</span>
        <span class="xm-track" :class="{ 'is-track-playing': collapsed && playing }"><span class="xm-track-text">{{ currentTrack }}</span></span>
      </span>
      <span class="xm-controls">
        <button class="nav-button" :disabled="!ready || currentTrackIndex < 0" title="上一首" @click.stop="previousTrack"><StepBackward /></button>
        <button class="quick-button" :disabled="!ready" :title="playing ? '暂停音乐' : '播放音乐'" @click.stop="togglePlay">
          <Pause v-if="playing" />
          <Play v-else />
        </button>
        <button class="nav-button" :disabled="!ready || currentTrackIndex < 0" title="下一首" @click.stop="nextTrack"><StepForward /></button>
        <button class="expand-button" :aria-label="collapsed ? '展开 XM 播放器' : '收起 XM 播放器'" @click.stop="toggleCollapsed">
          <ChevronUp v-if="collapsed" />
          <ChevronDown v-else />
        </button>
      </span>
    </header>

    <div class="xm-body">
      <div class="controls">
        <button :disabled="!ready" @click="togglePlay">{{ playing ? '暂停' : '播放' }}</button>
        <button @click="showTracks = !showTracks">曲目</button>
        <button @click="openFilePicker">本地 XM 文件</button>
        <label class="volume-control">
          <span>音量</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            :value="volume"
            aria-label="播放音量"
            @input="setPlayerVolume"
          />
          <span class="volume-value">{{ volume }}%</span>
        </label>
        <input ref="fileInput" type="file" accept=".xm,audio/x-xm" hidden @change="handleFile" />
        <div v-if="showTracks" class="tracks">
          <button v-for="track in tracks" :key="track.file" @click="loadTrack(track.file)">{{ track.name }}</button>
        </div>
      </div>
      <div class="xm-attribution">
        XM 播放器基于
        <a href="https://github.com/a1k0n/jsxm" target="_blank" rel="noopener noreferrer">a1k0n/jsxm</a>
      </div>
      <div v-if="ready" class="progress-control">
        <input
          class="progress-slider"
          type="range"
          min="0"
          max="100000"
          step="1"
          :value="seekValue"
          :aria-label="`歌曲播放进度，${elapsedTime} / ${durationTime}，${positionLabel}`"
          @focus="isSeeking = true"
          @pointerdown="isSeeking = true"
          @input="updateSeekValue"
          @change="commitSeek"
          @blur="commitSeek"
          @pointercancel="commitSeek"
        />
        <div class="progress-meta">
          <span>{{ elapsedTime }} / {{ durationTime }}</span>
        </div>
      </div>
      <div class="xm-display">
        <p v-if="status" class="status">{{ status }}</p>
        <div class="visualizer">
          <canvas id="title" ref="titleCanvas" width="640" height="22" />
          <canvas id="vu" ref="vuCanvas" width="224" height="64" />
          <canvas id="gfxpattern" ref="patternCanvas" width="640" height="504" />
        </div>
        <div id="instruments" ref="instruments" class="instruments" />
      </div>
    </div>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronDown, ChevronUp, Pause, Play, StepBackward, StepForward } from '@vicons/fa'

const titleCanvas = ref(null)
const vuCanvas = ref(null)
const patternCanvas = ref(null)
const instruments = ref(null)
const fileInput = ref(null)
const playerRoot = ref(null)
const ready = ref(false)
const playing = ref(false)
const collapsed = ref(true)
const showTracks = ref(false)
const status = ref('正在加载 XM 播放器…')
const currentTrack = ref('准备中')
const currentTrackIndex = ref(-1)
const volume = ref(30)
const progressValue = ref(0)
const seekValue = ref(0)
const positionLabel = ref('曲目位置')
const elapsedTime = ref('00:00')
const durationTime = ref('00:00')
const durationSeconds = ref(0)
const isSeeking = ref(false)
let switchingTrack = false
let progressAnimationFrame = 0
let latestPosition = null

const tracks = [
  { name: 'ECLiPSE - The Drunk RazorGirl', file: 'The Drunk RazorGirl (ECLiPSE - BadCopy Pro 3.74.0403kg).xm' },
  { name: 'DIGERATI - Toilet story 4 u', file: 'Toilet story 4 u (DIGERATI - DVDIdlePro5.9.6.5crk).xm' },
  { name: 'DYNAMITE - unreeeal superhero 3', file: 'unreeeal superhero 3 (DYNAMITE - Winamp 5.0RC8crk).xm' },
  { name: 'R2R - dragon atlas', file: 'dragon atlas (R2R - Image-Line kg v1.0.1).xm' },
  { name: 'BRD - Funky Stars', file: 'Funky Stars  (BRD - Teleport Pro kg).xm' },
  { name: 'tRUE - megaman 2 wily', file: 'megaman 2 wily (tRUE - Anti-Malware 1.45 kg).xm' },
]

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-xm-src="${src}"]`)
    if (existing) {
      if (existing.dataset.loaded === 'true') return resolve()
      existing.addEventListener('load', resolve, { once: true })
      window.setTimeout(() => reject(new Error(`${src} 加载超时`)), 8000)
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.dataset.xmSrc = src
    script.addEventListener('load', () => { script.dataset.loaded = 'true'; resolve() }, { once: true })
    script.addEventListener('error', () => reject(new Error(`无法加载 ${src}`)), { once: true })
    window.setTimeout(() => reject(new Error(`${src} 加载超时`)), 8000)
    document.head.appendChild(script)
  })
}

async function getTrackData(file) {
  const url = `/xm-player/xm/${encodeURIComponent(file)}`
  let cache
  try {
    if ('caches' in window) {
      cache = await window.caches.open('xm-player-files-v1')
      const cached = await cache.match(url)
      if (cached) return await cached.arrayBuffer()
    }
  } catch {
    cache = null
  }

  const arrayBuffer = await new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('GET', url)
    request.responseType = 'arraybuffer'
    request.timeout = 8000
    request.onload = () => request.status >= 200 && request.status < 300
      ? resolve(request.response)
      : reject(new Error(`HTTP ${request.status}`))
    request.onerror = () => reject(new Error('XM 文件请求失败'))
    request.ontimeout = () => reject(new Error('请求 XM 文件超时'))
    request.send()
  })

  if (cache) {
    try {
      await cache.put(url, new Response(arrayBuffer.slice(0)))
    } catch {
      // Storage quota or browser cache restrictions should not block playback.
    }
  }
  return arrayBuffer
}

function resetPlayback() {
  if (window.XMPlayer?.stop) {
    window.XMPlayer.stop()
  } else if (window.XMPlayer?.playing) {
    window.XMPlayer.pause()
  }
  playing.value = false
}

async function loadData(arrayBuffer, name, { autoplay = false } = {}) {
  status.value = '正在解析 XM 文件…'
  resetPlayback()
  progressValue.value = 0
  seekValue.value = 0
  positionLabel.value = '曲目位置'
  elapsedTime.value = '00:00'
  durationTime.value = '00:00'
  durationSeconds.value = 0
  isSeeking.value = false
  latestPosition = null
  if (!window.XMPlayer?.load(arrayBuffer)) throw new Error('XM 文件无法解析')
  status.value = '正在绘制播放器…'
  await window.XMView.fontReady
  window.XMView.init()
  ready.value = true
  currentTrack.value = name || '本地 XM'
  const orders = window.XMPlayer.xm.songpats || []
  const patterns = window.XMPlayer.xm.patterns || []
  const totalRows = orders.reduce((total, pattern) => total + (patterns[pattern]?.length || 0), 0)
  durationSeconds.value = totalRows * window.XMPlayer.xm.tempo * 2.5 / window.XMPlayer.xm.bpm
  durationTime.value = formatPlaybackTime(durationSeconds.value)
  if (autoplay) {
    window.XMPlayer.play()
    playing.value = true
    status.value = ''
  } else {
    status.value = ''
  }
}

async function loadTrack(file, autoplay = true) {
  switchingTrack = true
  const track = tracks.find((item) => item.file === file)
  if (track) currentTrack.value = track.name
  status.value = '正在加载曲目…'
  try {
    const arrayBuffer = await getTrackData(file)
    status.value = 'XM 文件已读取，正在解析…'
    await loadData(arrayBuffer, tracks.find((track) => track.file === file)?.name, { autoplay })
    currentTrackIndex.value = tracks.findIndex((track) => track.file === file)
    switchingTrack = false
    window.requestAnimationFrame(measureCollapsedWidth)
  } catch (error) {
    switchingTrack = false
    status.value = `加载失败：${error.message}`
  }
}

function togglePlay() {
  if (!ready.value) return
  status.value = ''
  if (playing.value) {
    window.XMPlayer.pause()
    playing.value = false
  } else {
    expandPlayer()
    window.XMPlayer.play()
    playing.value = true
  }
  if (latestPosition) latestPosition.receivedAt = performance.now()
}

function previousTrack() {
  if (currentTrackIndex.value < 0) return
  const index = (currentTrackIndex.value - 1 + tracks.length) % tracks.length
  loadTrack(tracks[index].file)
}

function nextTrack() {
  if (currentTrackIndex.value < 0) return
  const index = (currentTrackIndex.value + 1) % tracks.length
  switchingTrack = true
  loadTrack(tracks[index].file)
}

function handleSongLoop() {
  if (playing.value && !switchingTrack && currentTrackIndex.value >= 0) {
    nextTrack()
  }
}

function handlePlayerPosition(songpos, row, _pattern, event) {
  const player = window.XMPlayer
  const orders = player?.xm?.songpats
  const patterns = player?.xm?.patterns
  if (!orders?.length || !patterns || songpos < 0 || songpos >= orders.length) return

  const currentRows = patterns[orders[songpos]]?.length || 0
  if (!currentRows) return
  const safeRow = Math.max(0, Math.min(currentRows - 1, row))
  latestPosition = {
    songpos,
    row: safeRow,
    rows: currentRows,
    tick: event?.tick ?? 0,
    tempo: event?.tempo || player.xm.tempo || 6,
    bpm: event?.bpm || player.xm.bpm || 125,
    audioTime: Number.isFinite(event?.t) ? event.t : player.audioctx?.currentTime,
    receivedAt: performance.now(),
  }
  updateElapsedTime(songpos, safeRow, 0, orders, patterns)
}

function formatPlaybackTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0))
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, '0')
  const remainder = (safeSeconds % 60).toString().padStart(2, '0')
  return `${minutes}:${remainder}`
}

function updateElapsedTime(songpos, row, rowFraction, orders, patterns) {
  let totalRows = 0
  let position = 0
  for (let i = 0; i < orders.length; i++) {
    const rowCount = patterns[orders[i]]?.length || 0
    totalRows += rowCount
    if (i < songpos) position += rowCount
  }
  position += row + rowFraction
  const elapsed = totalRows > 1 ? durationSeconds.value * position / (totalRows - 1) : 0
  elapsedTime.value = formatPlaybackTime(elapsed)
}

function renderProgressFrame() {
  if (ready.value && playing.value && !isSeeking.value && latestPosition) {
    const player = window.XMPlayer
    const tickDurationMs = 2500 / Math.max(1, latestPosition.bpm)
    const elapsedMs = Number.isFinite(latestPosition.audioTime) && player?.audioctx
      ? Math.max(0, (player.audioctx.currentTime - latestPosition.audioTime) * 1000)
      : Math.max(0, performance.now() - latestPosition.receivedAt)
    const tickFraction = elapsedMs / tickDurationMs
    const rowFraction = Math.min(0.98, Math.max(0, (latestPosition.tick + tickFraction) / latestPosition.tempo))
    const orders = player.xm.songpats
    const patterns = player.xm.patterns
    let totalRows = 0
    let position = 0

    for (let i = 0; i < orders.length; i++) {
      const rows = patterns[orders[i]]?.length || 0
      totalRows += rows
      if (i < latestPosition.songpos) position += rows
    }
    position += latestPosition.row + rowFraction
    const value = totalRows > 1 ? Math.round(position / (totalRows - 1) * 100000) : 0
    progressValue.value = value
    seekValue.value = value
    updateElapsedTime(latestPosition.songpos, latestPosition.row, rowFraction, orders, patterns)

    const shownRow = Math.min(latestPosition.rows - 1, Math.floor(latestPosition.row + rowFraction))
    positionLabel.value = `段落 ${latestPosition.songpos + 1}/${orders.length} · 第 ${shownRow + 1} 行`
  }

  progressAnimationFrame = window.requestAnimationFrame(renderProgressFrame)
}

function updateSeekValue(event) {
  seekValue.value = Number(event.target.value)
}

function setPlayerVolume(event) {
  volume.value = Number(event.target.value)
  window.XMPlayer?.setVolume?.(volume.value / 100)
}

function commitSeek() {
  if (!isSeeking.value) return
  isSeeking.value = false

  const player = window.XMPlayer
  const orders = player?.xm?.songpats
  const patterns = player?.xm?.patterns
  if (!orders?.length || !patterns) return

  const totalRows = orders.reduce((total, pattern) => total + (patterns[pattern]?.length || 0), 0)
  if (!totalRows) return
  let targetRowIndex = Math.round(seekValue.value / 100000 * (totalRows - 1))
  for (let songpos = 0; songpos < orders.length; songpos++) {
    const rowCount = patterns[orders[songpos]]?.length || 0
    if (targetRowIndex < rowCount) {
      if (player.seekToPosition(songpos, targetRowIndex)) {
        handlePlayerPosition(songpos, targetRowIndex)
      }
      return
    }
    targetRowIndex -= rowCount
  }
}

function handleOutsidePointer(event) {
  if (!collapsed.value && !playerRoot.value?.contains(event.target)) {
    measureCollapsedWidth()
    collapsed.value = true
  }
}

function measureCollapsedWidth() {
  const root = playerRoot.value
  if (!root) return
  const width = Math.min(440, Math.max(280, window.innerWidth - 40))
  root.style.setProperty('--xm-collapsed-width', `${width}px`)
}

function expandPlayer() {
  collapsed.value = false
}

function toggleCollapsed() {
  if (collapsed.value) {
    expandPlayer()
    return
  }
  measureCollapsedWidth()
  collapsed.value = true
}

function openFilePicker() { fileInput.value?.click() }
function openTrackList() {
  expandPlayer()
  showTracks.value = true
}
function readLocalFile(file) {
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => loadData(reader.result, file.name, { autoplay: true }).then(() => {
    currentTrackIndex.value = -1
    window.requestAnimationFrame(measureCollapsedWidth)
  }).catch((error) => { status.value = `加载失败：${error.message}` })
  reader.readAsArrayBuffer(file)
}
function handleFile(event) { readLocalFile(event.target.files?.[0]) }
function handleDrop(event) { readLocalFile(event.dataTransfer.files?.[0]) }

onMounted(async () => {
  document.addEventListener('pointerdown', handleOutsidePointer)
  window.addEventListener('resize', measureCollapsedWidth)
  window.requestAnimationFrame(measureCollapsedWidth)
  try {
    status.value = '正在加载音效模块…'
    await loadScript('/xm-player/xmeffects.js')
    status.value = '正在加载界面模块…'
    await loadScript('/xm-player/trackview.js?v=3')
    status.value = '正在加载 XM 解码器…'
    await loadScript('/xm-player/xm.js?v=7')
    window.XMPlayer.onSongLoop = handleSongLoop
    window.XMPlayer.onPosition = handlePlayerPosition
    progressAnimationFrame = window.requestAnimationFrame(renderProgressFrame)
    window.XMView.title = titleCanvas.value
    window.XMView.vu = vuCanvas.value
    window.XMView.gfxpattern = patternCanvas.value
    window.XMView.instruments = instruments.value
    status.value = '正在初始化播放器…'
    window.XMPlayer.init()
    await loadTrack(tracks[0].file, false)
  } catch (error) {
    status.value = `播放器加载失败：${error.message}`
  }
})

onBeforeUnmount(() => {
  window.cancelAnimationFrame(progressAnimationFrame)
  document.removeEventListener('pointerdown', handleOutsidePointer)
  window.removeEventListener('resize', measureCollapsedWidth)
  if (window.XMPlayer?.onSongLoop === handleSongLoop) window.XMPlayer.onSongLoop = null
  if (window.XMPlayer?.onPosition === handlePlayerPosition) window.XMPlayer.onPosition = null
  if (window.XMPlayer?.playing) window.XMPlayer.pause()
})
</script>

<style scoped>
.xm-player { --xm-transition: .32s cubic-bezier(.4, 0, .2, 1); --xm-panel: #020617f2; --xm-header: #0f172a; --xm-border: #334155; --xm-text: #dbeafe; --xm-track-text: #e2e8f0; --xm-muted: #94a3b8; --xm-accent: #4285f4; --xm-cover: #1e3a5f; --xm-button: #1e293b; --xm-button-text: #e2e8f0; --xm-control: #cbd5e1; --xm-control-hover: #26364d; --xm-disabled: #475569; --xm-play: #4285f4; --xm-play-text: #ffffff; position: fixed; z-index: 1000; left: 20px; bottom: 20px; width: min(680px, calc(100vw - 40px)); height: min(70vh, 700px); overflow: hidden; transform: none; transform-origin: left bottom; color: var(--xm-text); border: 1px solid var(--xm-border); border-radius: 12px; background: var(--xm-panel); box-shadow: 0 12px 40px #0009; backdrop-filter: blur(12px); transition: width var(--xm-transition), height var(--xm-transition), border-radius var(--xm-transition), box-shadow var(--xm-transition), background-color .2s ease, color .2s ease, border-color .2s ease; }
.xm-player.is-collapsed { width: var(--xm-collapsed-width, min(440px, calc(100vw - 40px))); height: 68px; box-shadow: 0 8px 24px #000b; }
.xm-player.is-collapsed .xm-header { padding-right: 4px; }
.xm-header { display: flex; align-items: center; gap: 12px; height: 68px; min-height: 68px; padding: 8px 14px; background: var(--xm-header); }
.xm-cover { display: grid; flex: 0 0 auto; place-items: center; width: 48px; height: 48px; border-radius: 6px; background: var(--xm-cover); color: var(--xm-accent); font-size: 12px; font-weight: 700; }
.xm-info { display: flex; min-width: 0; flex: 1; flex-direction: column; justify-content: center; gap: 4px; }
.xm-brand { flex: 0 0 auto; color: var(--xm-accent); font-size: 11px; font-weight: 700; }
.xm-track { overflow: hidden; color: var(--xm-track-text); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; transition: color .2s ease; }
.xm-track-text { display: inline-block; min-width: 100%; }
.xm-track.is-track-playing .xm-track-text { animation: track-marquee 8s ease-in-out infinite alternate; }
.xm-controls { display: flex; flex: 0 0 auto; align-items: center; gap: 5px; }
.xm-controls button { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 32px; height: 32px; min-height: 32px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--xm-control); font-size: 18px; line-height: 1; }
.xm-controls button:hover { background: var(--xm-control-hover); color: var(--xm-text); }
.xm-controls button:disabled { background: transparent; color: var(--xm-disabled); opacity: .65; }
.xm-controls svg { display: block; width: 1em; height: 1em; }
.xm-controls .quick-button { width: 38px; height: 38px; min-height: 38px; background: var(--xm-play); color: var(--xm-play-text); font-size: 16px; box-shadow: 0 3px 10px #4285f455; }
.xm-controls .quick-button:hover { background: var(--xm-accent); color: var(--xm-play-text); }
.xm-controls .quick-button:disabled { background: var(--xm-cover); color: var(--xm-muted); box-shadow: none; }
.xm-controls .expand-button { color: var(--xm-muted); }
.xm-body { position: absolute; top: 68px; right: 0; left: 0; height: calc(100% - 68px); overflow: auto; opacity: 1; transition: height var(--xm-transition), opacity var(--xm-transition); }
.xm-player.is-collapsed .xm-body { height: 0; opacity: 0; overflow: hidden; pointer-events: none; }
.xm-display { min-height: 100%; background: #000; color: #fff; }
.visualizer { overflow: auto; padding: 10px; background: #000; }
canvas { display: block; max-width: 100%; height: auto; margin: 0 auto; }
.instruments { padding: 0 10px; background: #000; }
.controls, .tracks { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; padding: 10px; }
.controls { position: sticky; z-index: 2; top: 0; background: var(--xm-panel); border-bottom: 1px solid var(--xm-border); }
.xm-attribution { padding: 7px 14px 0; color: var(--xm-muted); text-align: right; font-size: 11px; }
.xm-attribution a { color: var(--xm-accent); text-decoration: none; }
.xm-attribution a:hover { text-decoration: underline; }
.volume-control { display: inline-flex; align-items: center; gap: 7px; color: var(--xm-button-text); font-size: 12px; }
.volume-control input { width: 110px; margin: 0; accent-color: var(--xm-play); cursor: pointer; }
.volume-value { min-width: 32px; color: var(--xm-muted); text-align: right; }
.progress-control { padding: 8px 14px 10px; }
.progress-slider { display: block; width: 100%; height: 18px; margin: 0; accent-color: var(--xm-play); cursor: pointer; }
.progress-meta { display: flex; justify-content: flex-start; gap: 12px; color: var(--xm-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.tracks { display: grid; flex: 1 0 100%; box-sizing: border-box; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); border-top: 1px solid #1e293b; }
button { border: 1px solid var(--xm-disabled); border-radius: 7px; background: var(--xm-button); color: var(--xm-button-text); padding: 7px 10px; cursor: pointer; font: inherit; font-size: 13px; }
button:hover { border-color: var(--xm-play); }
button:disabled { cursor: not-allowed; opacity: .5; }
.status { margin: 0; padding: 0 10px 10px; color: var(--xm-muted); text-align: center; font-size: 12px; }
:global(html:not(.dark) .xm-player) { --xm-panel: #ffffffee; --xm-header: #f8fafc; --xm-border: #cbd5e1; --xm-text: #1e293b; --xm-track-text: #334155; --xm-muted: #64748b; --xm-accent: #4285f4; --xm-cover: #dbeafe; --xm-button: #f1f5f9; --xm-button-text: #1e293b; --xm-control: #475569; --xm-control-hover: #e2e8f0; --xm-disabled: #94a3b8; --xm-play: #4285f4; --xm-play-text: #ffffff; box-shadow: 0 12px 40px #64748b44; }
@keyframes track-marquee { from { transform: translateX(0); } to { transform: translateX(-64px); } }
@media (max-width: 600px) { .xm-player { left: 10px; right: 10px; bottom: 8px; width: calc(100vw - 20px); } .xm-cover { width: 40px; height: 40px; } .xm-header { gap: 8px; padding: 8px; } .xm-controls { gap: 2px; } .xm-controls .nav-button { display: none; } .xm-controls .expand-button { display: none; } }
</style>
