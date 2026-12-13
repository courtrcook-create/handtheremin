// Shared take recorder: video of the stage with the app's own sound, saved as video or MP3.
// A page opts in with <div id="recpanel" data-app="Name"></div> and window.__mix = () => ({ac, out, canvas}).
(() => {
  const host = document.getElementById('recpanel'); if (!host) return;
  const app = host.dataset.app || 'Take';
  const css = document.createElement('style');
  css.textContent = `
.recp{margin-top:20px;background:var(--panel);border:1px solid var(--rule);border-radius:16px;padding:20px 22px;display:grid;gap:14px}
.recp h2{font-size:32px;margin:0}
.recp p{margin:6px 0 0;color:var(--dim);max-width:70ch}
.recrow{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}
.recbtn{background:#e0574a;color:#fff;border:0;border-radius:999px;min-height:48px;padding:0 26px;font-weight:600;font-size:16px;cursor:pointer;font-family:inherit}
.recbtn[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.takes{display:grid;gap:8px}
.take{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;border-top:1px solid var(--rule);padding-top:10px}
.take b{font-size:18px;min-width:6ch}
.take span{color:var(--dim);font-size:14px;font-variant-numeric:tabular-nums}
.take input{background:var(--bg);border:1px solid var(--rule);border-radius:999px;min-height:40px;padding:0 14px;font-size:15px;flex:1 1 180px;color:var(--ink);font-family:inherit}
.takebtn{border:1px solid var(--rule);background:var(--bg);color:var(--ink);border-radius:999px;min-height:40px;padding:0 16px;cursor:pointer;font-size:15px;font-family:inherit}
.recdot{position:absolute;top:14px;right:14px;z-index:5;background:#000c;border:1px solid #e0574a;color:#ffb4ab;border-radius:999px;padding:7px 14px 7px 28px;font-size:14px;font-variant-numeric:tabular-nums;pointer-events:none}
.recdot::before{content:"";position:absolute;left:11px;top:50%;width:10px;height:10px;margin-top:-5px;border-radius:50%;background:#e0574a;animation:recblink 1s steps(2) infinite}
@keyframes recblink{50%{opacity:.2}}
@media (prefers-reduced-motion:reduce){.recdot::before{animation:none}}`;
  document.head.appendChild(css);
  host.className = 'wrap';
  host.innerHTML = `<div class="recp">
    <div><h2>Record a take</h2><p>Press record, play, press stop. Each take keeps the video of the stage with the sound it made, and you can save it as a video or an MP3. Takes live on this page until you close it, so save the ones you love.</p></div>
    <div class="recrow"><button class="recbtn" id="recgo" aria-pressed="false">Record</button><span id="recnote" style="color:var(--dim);font-size:14px"></span></div>
    <div class="takes" id="rectakes"></div></div>`;
  const stage = document.querySelector('.stage');
  const dot = document.createElement('div'); dot.className = 'recdot'; dot.hidden = true; dot.textContent = 'REC 0:00';
  if (stage) stage.appendChild(dot);

  const pick = list => (window.MediaRecorder && list.find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } })) || '';
  const VMIME = pick(['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']);
  const AMIME = pick(['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']);
  const fmt = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const safe = t => (t || app + ' take').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || app + ' take';
  const note = t => { document.getElementById('recnote').textContent = t; };
  const takes = []; let dest = null, destCtx = null, rv = null, ra = null, t0 = 0, tick = null;

  function save(blob, name){
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function start(){
    const mix = window.__mix && window.__mix();
    if (!mix) { note('Press Start on the stage first, then record.'); return; }
    if (!window.MediaRecorder || !mix.canvas.captureStream) { note('This browser cannot record. Try Chrome, or Safari on a recent iPhone.'); return; }
    if (mix.ac.state !== 'running') mix.ac.resume();
    if (!dest || destCtx !== mix.ac) { dest = mix.ac.createMediaStreamDestination(); destCtx = mix.ac; mix.out.connect(dest); }
    const vs = mix.canvas.captureStream(30), audio = dest.stream.getAudioTracks(), cv = [], ca = [];
    const r1 = new MediaRecorder(new MediaStream([...vs.getVideoTracks(), ...audio]), VMIME ? {mimeType:VMIME, videoBitsPerSecond:6000000, audioBitsPerSecond:192000} : undefined);
    const r2 = new MediaRecorder(new MediaStream(audio), AMIME ? {mimeType:AMIME, audioBitsPerSecond:192000} : undefined);
    r1.ondataavailable = e => { if (e.data.size) cv.push(e.data); };
    r2.ondataavailable = e => { if (e.data.size) ca.push(e.data); };
    Promise.all([new Promise(r => r1.onstop = r), new Promise(r => r2.onstop = r)]).then(() => {
      vs.getTracks().forEach(t => t.stop());
      const n = takes.length + 1, vt = r1.mimeType || VMIME || 'video/webm', at = r2.mimeType || AMIME || 'audio/webm';
      takes.push({n, name:app + ' take ' + n, dur:r1.dur, video:new Blob(cv, {type:vt}), audio:new Blob(ca, {type:at}), ext:vt.includes('mp4') ? 'mp4' : 'webm', ac:mix.ac});
      render(); note('Take ' + n + ' saved below.');
    });
    r1.start(1000); r2.start(1000); t0 = performance.now(); rv = r1; ra = r2;
    const b = document.getElementById('recgo'); b.textContent = 'Stop'; b.setAttribute('aria-pressed', 'true'); dot.hidden = false; note('');
    tick = setInterval(() => { dot.textContent = 'REC ' + fmt(performance.now() - t0); }, 250);
  }
  function stop(){
    if (!rv) return;
    rv.dur = performance.now() - t0; rv.stop(); ra.stop(); clearInterval(tick); rv = ra = null;
    const b = document.getElementById('recgo'); b.textContent = 'Record'; b.setAttribute('aria-pressed', 'false'); dot.hidden = true;
  }
  document.getElementById('recgo').addEventListener('click', () => rv ? stop() : start());
  const list = document.getElementById('rectakes');
  function render(){
    list.innerHTML = takes.slice().reverse().map(t => `<div class="take" data-n="${t.n}"><b>Take ${t.n}</b><span>${fmt(t.dur)}</span>
      <input type="text" aria-label="Name for take ${t.n}" data-act="name"><button class="takebtn" data-act="video">Video</button><button class="takebtn" data-act="mp3">MP3</button></div>`).join('');
    list.querySelectorAll('.take').forEach(el => { el.querySelector('input').value = takes.find(t => t.n === +el.dataset.n).name; });
  }
  list.addEventListener('input', e => { const el = e.target.closest('.take'); if (el) takes.find(t => t.n === +el.dataset.n).name = e.target.value; });
  list.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const t = takes.find(x => x.n === +b.closest('.take').dataset.n);
    if (b.dataset.act === 'video') save(t.video, safe(t.name) + '.' + t.ext);
    if (b.dataset.act === 'mp3') {
      const was = b.textContent; b.textContent = 'Making MP3…'; b.disabled = true;
      try { if (!t.mp3) t.mp3 = await mp3(t); save(t.mp3, safe(t.name) + '.mp3'); }
      catch (err) { console.error(err); note('Could not make the MP3. The video download still has the sound.'); }
      b.textContent = was; b.disabled = false;
    }
  });
  let lame = null;
  const loadLame = () => window.lamejs ? Promise.resolve() : lame ??= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s);
  });
  async function mp3(t){
    await loadLame();
    const buf = await t.ac.decodeAudioData(await t.audio.arrayBuffer());
    const to16 = ch => { const o = new Int16Array(ch.length); for (let i = 0; i < ch.length; i++) { const v = Math.max(-1, Math.min(1, ch[i])); o[i] = v < 0 ? v * 32768 : v * 32767; } return o; };
    const L = to16(buf.getChannelData(0)), R = to16(buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0));
    const enc = new lamejs.Mp3Encoder(2, buf.sampleRate, 192), out = [];
    for (let i = 0; i < L.length; i += 1152) {
      const d = enc.encodeBuffer(L.subarray(i, i + 1152), R.subarray(i, i + 1152)); if (d.length) out.push(new Uint8Array(d));
      if (i % (1152 * 400) === 0) await new Promise(r => setTimeout(r));
    }
    const f = enc.flush(); if (f.length) out.push(new Uint8Array(f));
    return new Blob(out, {type:'audio/mpeg'});
  }
})();
