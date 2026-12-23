const soundUrl = `${import.meta.env.BASE_URL}sounds/transfer-complete.mp3`;

let audioContext;
let soundBuffer;

// ブラウザーが再生を許可できるよう、送金や支払いの「はい」を押したときに準備する。
export function prepareTransferCompleteSound() {
  if (!window.AudioContext) return;
  try {
    audioContext ??= new window.AudioContext();
    audioContext.resume().catch(() => {});
    soundBuffer ??= fetch(soundUrl).then(response => {
      if (!response.ok) throw new Error('送金完了音を取得できません。');
      return response.arrayBuffer();
    }).then(bytes => audioContext.decodeAudioData(bytes)).catch(() => {
      soundBuffer = undefined;
      return null;
    });
  } catch {
    // 音声を使えない環境でも送金は続ける。
  }
}

export async function playTransferCompleteSound(signal) {
  const buffer = await soundBuffer;
  if (!buffer || signal.aborted || audioContext.state !== 'running') return;

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext.destination);
  source.start();
}
