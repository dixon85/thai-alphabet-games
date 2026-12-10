// The audio latency test's recorder (/review/latency, Stage 5.4.3): an AudioWorklet that hands the page every
// block of microphone samples with the audio clock's frame number, so the page can tell exactly when a click came
// back. A file of its own because worklets load from a URL, and the site's Content-Security-Policy allows scripts
// only from the site.
class LatencyRecorder extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    // eslint-disable-next-line no-undef -- currentFrame is a global of the audio worklet scope
    if (channel) this.port.postMessage({ frame: currentFrame, samples: channel.slice(0) })
    return true
  }
}
registerProcessor('latency-recorder', LatencyRecorder)
