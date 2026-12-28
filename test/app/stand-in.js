// Runs inside the game's page. It replaces the real screen by a picture: the game gets it as a video, the same kind of
// source as a real screen, and everything after that (worker, word finder, cutting) is the real code.
async function standIn(png, windows) {
  const bytes = Uint8Array.from(atob(png), ch => ch.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes])), k = document.createElement('canvas');
  k.width = picture.width; k.height = picture.height; const g = k.getContext('2d');
  g.drawImage(picture, 0, 0); setInterval(() => g.drawImage(picture, 0, 0), 50);
  Live.start = async function () {
    const v = document.createElement('video'); v.muted = true; v.srcObject = k.captureStream(20); await v.play();
    Object.assign(this, {
      info: { ox: 0, oy: 0, sw: G.W, sh: G.H }, stream: v.srcObject, video: v, ok: true, next: 0, lastSig: null,
      F: null, ready: null, asking: false, fresh: true
    });
  };
  newWindows(windows);
}
