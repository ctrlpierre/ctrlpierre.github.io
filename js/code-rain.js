/* Fond : des lignes de code DSP (Pyo, PyTorch…) s'écrivent puis s'effacent.
   Reprise de bg-scintillement.js : moins de lignes pour garder le texte lisible, net sur écrans Retina,
   plus discret une fois l'ouverture passée, en pause derrière les scènes de nuit et quand l'onglet est caché. */
(() => {
  "use strict";
  const canvas = document.getElementById("code-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const PP = window.PP || { lightVisible: true, reduceMotion: false };
  const FONT = 13;
  const SNIPPETS = [
    "import pyo", "import torch", "import torchaudio",
    "s = pyo.Server(duplex=0).boot()", "s.start()",
    "src = pyo.Sine(freq=440, mul=0.2).out()",
    "stft = torch.stft(waveform, n_fft=2048, hop_length=512)",
    "spec = torch.abs(stft)",
    "mel = torchaudio.transforms.MelSpectrogram(sample_rate=44100)",
    "loss = torch.nn.functional.mse_loss(y_pred, y_true)",
    "optimizer.zero_grad()", "loss.backward()", "optimizer.step()",
    "class AudioDSPNet(torch.nn.Module):",
    "    self.conv = torch.nn.Conv2d(1, 16, (31, 1), padding=(15, 0))",
    "env = pyo.Adsr(attack=0.01, decay=0.1, sustain=0.6, release=0.2)",
    "bquad = pyo.Biquad(src, freq=1000, q=1, type=0)",
    "chorus = pyo.Chorus(src, depth=2, feedback=0.4).out()",
    "waveform, sr = torchaudio.load('signal.wav')",
    "inv_spec = torch.istft(stft, n_fft=2048)",
    "params = model(log_mel)",
    "delay = pyo.Delay(src, delay=0.25, feedback=0.5).out()",
    "window = torch.hann_window(2048)",
    "phase = torch.angle(stft)",
    "grain = pyo.Granulator(table, env, pitch=1).out()",
    "lfo = pyo.LFO(freq=0.5, type=3)",
    "keypoints = inference_topdown(hrnet, frame)",
    "v = np.gradient(wrist_xy, axis=0)",
    "gamma = lambda x: integrate(t**(x-1) * exp(-t), (t, 0, oo))",
  ];
  let maxLines = 120;
  let W = 0, H = 0, dpr = 1, lines = [], last = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT + 'px "IBM Plex Mono", Consolas, monospace';
    ctx.textBaseline = "alphabetic";
    maxLines = Math.round(Math.max(36, Math.min(120, (W * H) / 10800))); // densité constante quel que soit l'écran
  }

  class Line {
    constructor(instant) {
      this.text = SNIPPETS[(Math.random() * SNIPPETS.length) | 0];
      this.x = Math.random() * Math.max(40, W - 320);
      this.y = FONT + Math.random() * (H - FONT);
      this.opacity = instant ? 0.1 + Math.random() * 0.12 : 0.01;
      this.chars = instant ? this.text.length : 0;
      this.state = instant ? "holding" : "typing";
      this.speed = Math.random() * 1.2 + 0.4;
      this.fade = 0.0025 + Math.random() * 0.0035;
      this.hold = ((Math.random() * 90) | 0) + 40;
    }
    update() {
      if (this.state === "typing") {
        if (this.opacity < 0.24) this.opacity += 0.03;
        this.chars += this.speed;
        if (this.chars >= this.text.length) { this.chars = this.text.length; this.state = "holding"; }
      } else if (this.state === "holding") {
        if (--this.hold <= 0) this.state = "fading";
      } else {
        this.opacity -= this.fade;
      }
    }
    draw(k) {
      ctx.fillStyle = `rgba(120, 118, 112, ${Math.max(0, this.opacity * k)})`;
      ctx.fillText(this.text.substring(0, Math.floor(this.chars)), this.x, this.y);
    }
  }

  // Intensité : pleine sur l'ouverture, réduite ensuite pour ne pas gêner la lecture
  const intensity = () => Math.max(0.35, 1 - window.scrollY / (window.innerHeight * 0.9));

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || !PP.lightVisible || now - last < 32) return; // ~30 i/s suffit
    last = now;
    ctx.clearRect(0, 0, W, H);
    if (lines.length < maxLines && Math.random() < 0.35) lines.push(new Line(false));
    const k = intensity();
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      l.update(); l.draw(k);
      if (l.state === "fading" && l.opacity <= 0) lines.splice(i, 1);
    }
  }

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (PP.reduceMotion) { ctx.clearRect(0, 0, W, H); lines.forEach((l) => l.draw(1)); }
  });
  if (PP.reduceMotion) {
    for (let i = 0; i < 60; i++) lines.push(new Line(true));
    lines.forEach((l) => l.draw(1));
  } else {
    for (let i = 0; i < maxLines / 3; i++) lines.push(new Line(true)); // la page n'arrive pas vide
    requestAnimationFrame(frame);
  }
})();
