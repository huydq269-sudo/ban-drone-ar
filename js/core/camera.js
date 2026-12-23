export function createCamera(video) {
  let stream = null;
  let generation = 0;

  function stop() {
    generation++;
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
    }
    stream = null;
    video.srcObject = null;
    video.style.visibility = 'hidden';
  }

  async function start() {
    stop();
    const request = generation;
    try {
      if (!navigator.mediaDevices?.getUserMedia) return false;
      const incoming = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (request !== generation) {
        for (const track of incoming.getTracks()) track.stop();
        return false;
      }
      stream = incoming;
      video.srcObject = stream;
      await video.play();
      if (request !== generation) return false;
      video.style.visibility = 'visible';
      return true;
    } catch {
      if (request === generation) stop();
      return false;
    }
  }

  return { start, stop };
}
