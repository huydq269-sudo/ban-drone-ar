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
      // Máy yếu có lúc mất vài giây mới có hình: chờ tối đa 1,2 s rồi vào trận, hình hiện sau.
      const playing = video.play().then(() => {
        if (request === generation) video.style.visibility = 'visible';
        return request === generation;
      });
      playing.catch(() => { if (request === generation) stop(); });
      return await Promise.race([
        playing,
        new Promise(resolve => setTimeout(() => resolve(request === generation), 1200)),
      ]);
    } catch {
      if (request === generation) stop();
      return false;
    }
  }

  return { start, stop, get song() { return stream?.getVideoTracks()[0]?.readyState === 'live'; } };
}
