const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')

function createPlayer() {
  const processors = []
  const gains = []

  function createNode() {
    return {
      connections: [],
      connect(target) { this.connections.push(target) },
      disconnect(target) {
        this.connections = target
          ? this.connections.filter((connection) => connection !== target)
          : []
      },
    }
  }

  class AudioContext {
    constructor() {
      this.currentTime = 10
      this.sampleRate = 44100
      this.destination = createNode()
    }

    createGain() {
      const node = createNode()
      node.gain = {
        value: 1,
        setValueAtTime(value) { this.value = value },
      }
      gains.push(node)
      return node
    }

    createScriptProcessor() {
      const node = createNode()
      processors.push(node)
      return node
    }

    createOscillator() {
      return { ...createNode(), start() {}, stop() {} }
    }
  }

  const window = { AudioContext, XMView: { stop() {}, resume() {} } }
  const source = readFileSync(path.join(__dirname, '../docs/.vuepress/public/xm-player/xm.js'), 'utf8')
  vm.runInNewContext(source, { window })
  const player = window.XMPlayer
  player.init()
  player.xm = {
    songpats: [0],
    patterns: [[[], []]],
    nchan: 2,
    channelinfo: [{ mute: 1, samp: { old: true } }, { samp: { old: true } }],
    initialTempo: 6,
    initialBpm: 125,
  }

  return { player, processors, gains }
}

test('seeking while playing silences the previous buffer and resets every voice', () => {
  const { player, processors, gains } = createPlayer()
  player.play()
  const oldProcessor = processors[0]
  const oldOutput = gains[1]
  assert.equal(player.seekToPosition(0, 1), true)

  assert.equal(oldOutput.gain.value, 0)
  assert.equal(oldOutput.connections.length, 0)
  assert.equal(oldProcessor.connections.length, 0)
  assert.equal(oldProcessor.onaudioprocess, null)
  assert.deepEqual(processors[1].connections, [gains[2]])
  assert.deepEqual(gains[2].connections, [gains[0]])
  assert.equal(player.playing, true)
  assert.equal(player.xm.channelinfo[0].mute, 1)
  assert.equal(player.xm.channelinfo[0].samp, undefined)
  assert.equal(player.xm.channelinfo[1].samp, undefined)

  assert.equal(player.seekToPosition(0, 0), true)
  assert.equal(gains[2].gain.value, 0)
  assert.deepEqual(processors[2].connections, [gains[3]])
})

test('seeking while paused keeps the new buffer disconnected until playback resumes', () => {
  const { player, processors, gains } = createPlayer()
  assert.equal(player.seekToPosition(0, 1), true)
  assert.equal(gains[1].gain.value, 0)
  assert.equal(processors[1].connections.length, 0)

  player.play()
  assert.deepEqual(processors[1].connections, [gains[2]])
  player.pause()
  assert.equal(processors[1].connections.length, 0)
})
