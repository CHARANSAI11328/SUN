// AudioWorkletProcessor for 16 kHz 16-bit PCM mic capture and 24 kHz PCM playback.
class SunPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.playbackQueue = [];
    this.currentChunk = null;
    this.currentOffset = 0;

    this.port.onmessage = (event) => {
      const data = event.data;
      if (data && data.type === "audio" && data.buffer) {
        const int16 = new Int16Array(data.buffer);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
          float32[i] = int16[i] / 32768;
        }
        this.playbackQueue.push(float32);
      } else if (data && data.type === "clear") {
        this.playbackQueue = [];
        this.currentChunk = null;
        this.currentOffset = 0;
      }
    };
  }

  process(inputs, outputs) {
    // 1. Capture mic input (16 kHz expected from AudioContext or downsampled) -> Int16 PCM
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      const channel = input[0];
      const pcm = new Int16Array(channel.length);
      for (let i = 0; i < channel.length; i++) {
        const s = Math.max(-1, Math.min(1, channel[i]));
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage({ type: "mic", buffer: pcm.buffer }, [pcm.buffer]);
    }

    // 2. Play queued 24 kHz PCM chunks immediately
    const output = outputs[0];
    if (output && output[0]) {
      const outChannel = output[0];
      let outIdx = 0;
      while (outIdx < outChannel.length) {
        if (!this.currentChunk || this.currentOffset >= this.currentChunk.length) {
          this.currentChunk = this.playbackQueue.shift() || null;
          this.currentOffset = 0;
        }
        if (!this.currentChunk) {
          outChannel[outIdx++] = 0;
          continue;
        }
        const remainingOut = outChannel.length - outIdx;
        const remainingIn = this.currentChunk.length - this.currentOffset;
        const copyCount = Math.min(remainingOut, remainingIn);
        for (let i = 0; i < copyCount; i++) {
          outChannel[outIdx + i] = this.currentChunk[this.currentOffset + i];
        }
        outIdx += copyCount;
        this.currentOffset += copyCount;
      }
    }

    return true;
  }
}

registerProcessor("sun-pcm-processor", SunPcmProcessor);
