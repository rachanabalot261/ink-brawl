'use strict';
// Copies one frame of the screen into memory away from the game, so the fight stays smooth.
onmessage = async e => {
  const { v, buf, token } = e.data;
  try {
    const w = v.visibleRect.width, h = v.visibleRect.height, o = { format: 'RGBA', colorSpace: 'srgb' },
      size = v.allocationSize(o);
    const b = buf && buf.byteLength === size ? buf : new ArrayBuffer(size), lay = await v.copyTo(b, o); v.close();
    postMessage({ token, b, w, h, stride: lay[0].stride }, [b]);
  } catch (x) { v.close(); postMessage({ token, err: x.message }); }
};
