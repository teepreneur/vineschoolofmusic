/* Shared behaviour for Vine School of Music and Vine Kids. */
(function () {
  var cfg = window.VINE || {};
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- Navigation, contact details, enquiry forms ---------- */

  var toggle = $(".nav-toggle");
  var nav = $(".nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Contact details from config.js. Rows with no value are removed.
  var links = {
    phone: function (v) { return "tel:" + v.replace(/[^+\d]/g, ""); },
    whatsapp: function (v) { return "https://wa.me/" + v.replace(/\D/g, ""); },
    email: function (v) { return "mailto:" + v; },
    facebook: function (v) { return v; }
  };
  $$("[data-contact]").forEach(function (el) {
    var key = el.getAttribute("data-contact");
    var value = cfg[key];
    var row = el.closest("li") || el;
    if (!value) { row.remove(); return; }
    if (el.tagName === "A") {
      el.href = links[key] ? links[key](value) : "#";
      if (!el.hasAttribute("data-keep-text")) el.textContent = key === "whatsapp" ? "Message us on WhatsApp" : value;
    } else {
      el.textContent = value;
    }
  });

  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // Enquiry forms: turn the answers into a ready-to-send WhatsApp message or email.
  $$("form[data-enquiry]").forEach(function (form) {
    var status = $(".form-status", form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var lines = [form.getAttribute("data-enquiry")];
      $$("input, select, textarea", form).forEach(function (f) {
        if (!f.value.trim()) return;
        var label = $('label[for="' + f.id + '"]', form);
        lines.push((label ? label.textContent.trim() : f.name) + ": " + f.value.trim());
      });
      var text = lines.join("\n");
      if (cfg.whatsapp) {
        window.open("https://wa.me/" + cfg.whatsapp.replace(/\D/g, "") + "?text=" + encodeURIComponent(text), "_blank", "noopener");
        status.textContent = "WhatsApp is opening with your message. Press send to reach us.";
      } else if (cfg.email) {
        window.location.href = "mailto:" + cfg.email + "?subject=" + encodeURIComponent(lines[0]) + "&body=" + encodeURIComponent(text);
        status.textContent = "Your email app is opening with your message. Press send to reach us.";
      } else {
        status.textContent = "We can't take messages here yet. Please reach us on our Facebook page.";
      }
    });
  });

  /* ---------- Sound: a small synthesiser, no audio files ---------- */

  var ac = null;
  var noise = null;
  var master = null;
  var analyser = null;
  // Everything plays through one output so the sound-wave display can read it.
  function bus(c) {
    if (!master) {
      master = c.createGain();
      analyser = c.createAnalyser();
      analyser.fftSize = 2048;
      master.connect(analyser);
      analyser.connect(c.destination);
    }
    return master;
  }
  function audio() {
    var A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    if (!ac) ac = new A();
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  // osc: [wave, frequency multiple, level]. a = attack, d = length in seconds.
  var VOICES = {
    xylo:   { osc: [["sine", 1, 1], ["sine", 4, 0.18]], a: 0.005, d: 1.1, peak: 0.5 },
    keys:   { osc: [["triangle", 1, 1], ["sine", 2, 0.25]], a: 0.008, d: 1.5, peak: 0.5 },
    guitar: { osc: [["sawtooth", 1, 1]], a: 0.004, d: 1.3, peak: 0.34, lp: [3400, 450], octave: 0.5 },
    sax:    { osc: [["sawtooth", 1, 1], ["square", 1, 0.3]], a: 0.06, d: 0.75, peak: 0.22, lp: [1500, 1100], vib: 5.5, hold: true },
    voice:  { osc: [["sine", 1, 1], ["triangle", 2, 0.18]], a: 0.09, d: 0.9, peak: 0.4, vib: 5, hold: true }
  };

  function tone(freq, voiceName, delay) {
    var c = audio();
    if (!c) return;
    var v = VOICES[voiceName] || VOICES.keys;
    var t = c.currentTime + (delay || 0);
    var f = freq * (v.octave || 1);
    var out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(v.peak, t + v.a);
    if (v.hold) out.gain.setValueAtTime(v.peak, t + v.d * 0.6);
    out.gain.exponentialRampToValueAtTime(0.0001, t + v.d);
    var dest = out;
    if (v.lp) {
      var lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(v.lp[0], t);
      lp.frequency.exponentialRampToValueAtTime(v.lp[1], t + v.d);
      out.connect(lp);
      dest = lp;
    }
    dest.connect(bus(c));
    var lfo = null;
    if (v.vib) {
      lfo = c.createOscillator();
      var depth = c.createGain();
      lfo.frequency.value = v.vib;
      depth.gain.value = f * 0.008;
      lfo.connect(depth);
      lfo.start(t);
      lfo.stop(t + v.d + 0.05);
      lfo = depth;
    }
    v.osc.forEach(function (o) {
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = o[0];
      osc.frequency.value = f * o[1];
      if (lfo) lfo.connect(osc.frequency);
      g.gain.value = o[2];
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + v.d + 0.05);
    });
  }

  function drum(kind, delay) {
    var c = audio();
    if (!c) return;
    var t = c.currentTime + (delay || 0);
    var g = c.createGain();
    g.connect(bus(c));
    if (kind === "kick" || kind === "tom") {
      var o = c.createOscillator();
      var hi = kind === "kick" ? 150 : 240;
      var lo = kind === "kick" ? 45 : 120;
      var len = kind === "kick" ? 0.32 : 0.28;
      o.frequency.setValueAtTime(hi, t);
      o.frequency.exponentialRampToValueAtTime(lo, t + 0.14);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g);
      o.start(t);
      o.stop(t + len + 0.02);
      return;
    }
    if (!noise) {
      noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      var data = noise.getChannelData(0);
      for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    var src = c.createBufferSource();
    var filter = c.createBiquadFilter();
    var spec = { snare: ["bandpass", 1800, 0.6, 0.2], hat: ["highpass", 7000, 0.3, 0.07], shaker: ["highpass", 5000, 0.25, 0.12] }[kind];
    src.buffer = noise;
    filter.type = spec[0];
    filter.frequency.value = spec[1];
    g.gain.setValueAtTime(spec[2], t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + spec[3]);
    src.connect(filter);
    filter.connect(g);
    src.start(t);
    src.stop(t + spec[3] + 0.02);
  }

  function flash(el, cls, ms) {
    cls = cls || "hit";
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    if (ms) setTimeout(function () { el.classList.remove(cls); }, ms);
  }

  // Make an element playable by pointer, Enter/Space and (optionally) a letter key.
  function playable(el, fn) {
    el._play = fn;
    el.addEventListener("pointerdown", function (e) { e.preventDefault(); el.focus({ preventScroll: true }); fn(); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    $$('[data-key="' + e.key.toLowerCase().replace(/[^a-z]/g, "") + '"]').some(function (el) {
      if (el.offsetParent === null || !el._play) return false;
      el._play();
      return true;
    });
  });

  /* ---------- Animation: a canvas that reacts to every note ---------- */

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // opts.wave draws the live sound wave over a staff; opts.shape is "leaf" or "bubble".
  function makeStage(canvas, opts) {
    if (!canvas) return { burst: function () {} };
    var g = canvas.getContext("2d");
    var parts = [];
    var running = false;
    var until = 0;
    var samples = null;

    function size() {
      var r = canvas.getBoundingClientRect();
      var d = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(r.width * d), h = Math.round(r.height * d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      g.setTransform(d, 0, 0, d, 0, 0);
      return r;
    }

    function drawWave(r) {
      var mid = r.height / 2, i;
      g.lineWidth = 1;
      g.strokeStyle = "#6b1c2d";
      for (i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(0, mid + i * r.height * 0.16);
        g.lineTo(r.width, mid + i * r.height * 0.16);
        g.stroke();
      }
      g.lineWidth = 3;
      g.lineJoin = "round";
      g.strokeStyle = "#5fd07e";
      g.beginPath();
      if (analyser) {
        if (!samples) samples = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(samples);
        // Start at a rising zero crossing so the wave stands still instead of sliding.
        var start = 0;
        for (i = 1; i < samples.length / 2; i++) {
          if (samples[i - 1] < 128 && samples[i] >= 128) { start = i; break; }
        }
        var span = samples.length / 2;
        for (i = 0; i < span; i++) {
          var y = mid - ((samples[start + i] - 128) / 128) * r.height * 0.75;
          if (i === 0) g.moveTo(0, y); else g.lineTo((i / (span - 1)) * r.width, y);
        }
      } else {
        g.moveTo(0, mid);
        g.lineTo(r.width, mid);
      }
      g.stroke();
    }

    function drawPart(p) {
      g.save();
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 2.2));
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.beginPath();
      if (opts.shape === "leaf") {
        g.moveTo(-p.s, p.s);
        g.quadraticCurveTo(-p.s, -p.s, p.s, -p.s);
        g.quadraticCurveTo(p.s, p.s, -p.s, p.s);
        g.fill();
      } else {
        g.arc(0, 0, p.s, 0, Math.PI * 2);
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = "#8f0f24";
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.75)";
        g.beginPath();
        g.arc(-p.s * 0.35, -p.s * 0.35, p.s * 0.22, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function frame(now) {
      var r = size();
      g.clearRect(0, 0, r.width, r.height);
      if (opts.wave) drawWave(r);
      parts = parts.filter(function (p) { return p.life > 0 && p.y > -40; });
      parts.forEach(function (p) {
        p.t += 0.016;
        p.x += p.vx + Math.sin(p.t * 3 + p.phase) * 0.7;
        p.y += p.vy;
        p.rot += p.spin;
        p.life -= 0.016 / p.dur;
        drawPart(p);
      });
      if (parts.length || now < until) requestAnimationFrame(frame);
      else running = false;
    }

    function wake() {
      until = performance.now() + 2600;
      if (!running) { running = true; requestAnimationFrame(frame); }
    }

    function burst(el, color, count) {
      if (reduceMotion) { if (opts.wave) wake(); return; }
      var cr = canvas.getBoundingClientRect();
      var er = el ? el.getBoundingClientRect() : null;
      var x = er ? er.left + er.width / 2 - cr.left : Math.random() * cr.width;
      var y = er ? Math.min(er.top - cr.top, cr.height) : cr.height;
      for (var i = 0; i < (count || 2); i++) {
        parts.push({
          x: x + (Math.random() - 0.5) * 24, y: y + Math.random() * 10,
          vx: (Math.random() - 0.5) * 0.8, vy: -(1.2 + Math.random() * 1.6),
          s: opts.shape === "leaf" ? 7 + Math.random() * 7 : 9 + Math.random() * 13,
          rot: Math.random() * 6, spin: opts.shape === "leaf" ? (Math.random() - 0.5) * 0.08 : 0,
          phase: Math.random() * 6, t: 0, life: 1, dur: 1.6 + Math.random() * 1.4, color: color
        });
      }
      wake();
    }

    var first = size();
    if (opts.wave) drawWave(first);
    window.addEventListener("resize", function () { if (!running) { var r = size(); g.clearRect(0, 0, r.width, r.height); if (opts.wave) drawWave(r); } });
    return { burst: burst };
  }

  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stopAll() { timers.forEach(clearTimeout); timers = []; }

  /* ---------- Vine School of Music ---------- */

  // The staff in the hero: each leaf is a note.
  var staffNotes = $$(".note[data-note]");
  staffNotes.forEach(function (n) {
    playable(n, function () { tone(parseFloat(n.getAttribute("data-note")), "keys"); flash(n); });
  });
  var staffPlay = $("[data-staff-play]");
  if (staffPlay) {
    staffPlay.addEventListener("click", function () {
      stopAll();
      staffNotes.forEach(function (n, i) { later(n._play, i * 380); });
    });
  }

  // Try an instrument
  var panel = $("[data-try-panel]");
  if (panel) {
    var piano = $("[data-piano]", panel);
    var pads = $("[data-pads]", panel);
    var book = $("[data-book]", panel);
    var help = $("[data-try-help]", panel);
    var current = "keys";
    var stage = makeStage($("[data-stage]", panel), { wave: true, shape: "leaf" });
    var colours = { keys: "#ffc83a", guitar: "#5fd07e", sax: "#a66ad6", voice: "#ee5a6c", drums: "#8fd2f2" };
    var names = {
      keys: ["keyboard", "Piano or keyboard"], guitar: ["guitar", "Guitar"], sax: ["saxophone", "Saxophone"],
      voice: ["voice", "Voice"], drums: ["drums", "Drums"]
    };
    // [note name, frequency, letter key, is black, white keys to its left]
    var NOTES = [
      ["C", 261.63, "a"], ["C#", 277.18, "w", 1, 1], ["D", 293.66, "s"], ["D#", 311.13, "e", 1, 2], ["E", 329.63, "d"],
      ["F", 349.23, "f"], ["F#", 369.99, "t", 1, 4], ["G", 392.0, "g"], ["G#", 415.3, "y", 1, 5], ["A", 440.0, "h"],
      ["A#", 466.16, "u", 1, 6], ["B", 493.88, "j"], ["C", 523.25, "k"]
    ];
    var whites = [];
    NOTES.forEach(function (n) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = n[3] ? "black" : "white";
      b.setAttribute("data-key", n[2]);
      b.setAttribute("aria-label", "Play " + n[0].replace("#", " sharp"));
      b.innerHTML = "<span>" + n[2].toUpperCase() + "</span>";
      if (n[3]) b.style.left = (n[4] * 12.5) + "%";
      else whites.push(b);
      playable(b, function () { tone(n[1], current); flash(b, "hit", 180); stage.burst(b, colours[current], 2); });
      piano.appendChild(b);
    });
    $$("[data-drum]", pads).forEach(function (b) {
      playable(b, function () { drum(b.getAttribute("data-drum")); flash(b, "hit", 120); stage.burst(b, colours.drums, 3); });
    });

    function choose(voice) {
      stopAll();
      current = voice;
      $$("[data-voice]", panel).forEach(function (t) {
        t.setAttribute("aria-pressed", String(t.getAttribute("data-voice") === voice));
      });
      var isDrums = voice === "drums";
      piano.hidden = isDrums;
      pads.hidden = !isDrums;
      $("[data-demo]", panel).textContent = isDrums ? "Play a groove" : "Play a phrase";
      help.textContent = isDrums ? "On a computer, press A, S, D and F." : "On a computer, the letters on each key play it.";
      book.textContent = "Book a " + names[voice][0] + " trial";
    }
    $$("[data-voice]", panel).forEach(function (t) {
      t.addEventListener("click", function () { choose(t.getAttribute("data-voice")); });
    });
    $$("[data-try]").forEach(function (a) {
      a.addEventListener("click", function () { choose(a.getAttribute("data-try")); });
    });

    $("[data-demo]", panel).addEventListener("click", function () {
      stopAll();
      if (current === "drums") {
        var hit = {};
        $$("[data-drum]", pads).forEach(function (b) { hit[b.getAttribute("data-drum")] = b._play; });
        ["kick", "hat", "snare", "hat", "kick", "kick", "snare", "hat", "kick", "hat", "snare", "hat", "kick", "kick", "snare", "tom"]
          .forEach(function (d, i) { later(hit[d], i * 210); });
      } else {
        var step = current === "sax" || current === "voice" ? 330 : 230;
        [0, 2, 4, 7, 5, 4, 2, 4, 0].forEach(function (w, i) { later(whites[w]._play, i * step); });
      }
    });

    book.addEventListener("click", function () {
      var select = $("#s-instrument");
      if (select) select.value = names[current][1];
    });
  }

  // Ear test: which of two notes is higher?
  var ear = $("[data-ear]");
  if (ear) {
    var gaps = [12, 7, 4, 2, 1];
    var dots = $$(".ear-dots li", ear);
    var answers = $$("[data-ear-answer]", ear);
    var earPlay = $("[data-ear-play]", ear);
    var earStatus = $(".ear-status", ear);
    var round = 0, score = 0, pair = null;

    function setRound() {
      dots.forEach(function (d, i) { d.classList.toggle("now", i === round); });
      pair = null;
      answers.forEach(function (b) { b.disabled = true; });
      earPlay.textContent = "Play the two notes";
    }
    setRound();

    earPlay.addEventListener("click", function () {
      if (round >= gaps.length) {
        round = 0; score = 0;
        dots.forEach(function (d) { d.className = ""; });
        setRound();
        earStatus.textContent = "Round 1 of 5. Press play to listen.";
        return;
      }
      if (!pair) {
        var base = 262 * Math.pow(2, Math.floor(Math.random() * 6) / 12);
        var other = base * Math.pow(2, gaps[round] / 12);
        pair = Math.random() < 0.5 ? [base, other] : [other, base];
      }
      tone(pair[0], "keys", 0);
      tone(pair[1], "keys", 0.75);
      answers.forEach(function (b) { b.disabled = false; });
      earPlay.textContent = "Play them again";
      earStatus.textContent = "Round " + (round + 1) + " of 5. Which note was higher?";
    });

    answers.forEach(function (b) {
      b.addEventListener("click", function () {
        if (!pair) return;
        var correct = (pair[0] > pair[1] ? "1" : "2") === b.getAttribute("data-ear-answer");
        if (correct) score++;
        dots[round].classList.add(correct ? "right" : "wrong");
        round++;
        if (round < gaps.length) {
          setRound();
          earStatus.textContent = (correct ? "Correct. " : "Not that time. ") + "Round " + (round + 1) + " of 5. Press play.";
        } else {
          dots.forEach(function (d) { d.classList.remove("now"); });
          answers.forEach(function (x) { x.disabled = true; });
          pair = null;
          earPlay.textContent = "Start again";
          earStatus.textContent = "You got " + score + " of 5. " +
            (score === 5 ? "A sharp ear. Lessons will put it to work." : score >= 3 ? "A good ear, and it gets better with training." : "Ears can be trained. That is what lessons are for.");
        }
      });
    });
  }

  /* ---------- Vine Kids ---------- */

  var xylo = $("[data-xylophone]");
  if (xylo) {
    var bars = $$("button[data-freq]", xylo);
    var copyStatus = $("[data-copy-status]");
    var game = null; // { seq: [bar indexes], at: position the child has reached, stars }

    var bubbles = makeStage($(".hero-fx"), { shape: "bubble" });
    function ring(i) {
      tone(parseFloat(bars[i].getAttribute("data-freq")), "xylo");
      flash(bars[i]);
      bubbles.burst(bars[i], getComputedStyle(bars[i]).getPropertyValue("--c").trim(), 3);
    }
    function showSequence() {
      game.at = -1; // not listening while the tune plays
      game.seq.forEach(function (n, i) {
        later(function () { ring(n); flash(bars[n], "glow", 380); }, 500 + i * 620);
      });
      later(function () { game.at = 0; copyStatus.textContent = "Your turn! Tap the same bars."; }, 500 + game.seq.length * 620);
    }
    function newSequence(length) {
      var seq = [];
      while (seq.length < length) {
        var n = Math.floor(Math.random() * bars.length);
        if (n !== seq[seq.length - 1]) seq.push(n);
      }
      game.seq = seq;
      copyStatus.textContent = "Listen and watch…";
      showSequence();
    }

    bars.forEach(function (bar, i) {
      playable(bar, function () {
        ring(i);
        if (!game || game.at < 0) return;
        if (game.seq[game.at] !== i) {
          copyStatus.textContent = "Nearly! Listen again.";
          stopAll();
          showSequence();
          return;
        }
        game.at++;
        if (game.at === game.seq.length) {
          game.stars++;
          game.at = -1;
          copyStatus.textContent = "You did it! " + new Array(game.stars + 1).join("★") + " Here comes another.";
          later(function () { drum("shaker"); tone(1046.5, "xylo", 0.1); tone(1318.5, "xylo", 0.22); }, 350);
          later(function () { newSequence(Math.min(2 + Math.floor(game.stars / 2), 5)); }, 1700);
        }
      });
    });

    var copy = $("[data-copy]");
    if (copy) {
      copy.addEventListener("click", function () {
        stopAll();
        game = { seq: [], at: -1, stars: 0 };
        copy.textContent = "Start again";
        newSequence(2);
      });
    }
    var tune = $("[data-tune]");
    if (tune) {
      tune.addEventListener("click", function () {
        stopAll();
        if (game) { game = null; copy.textContent = "Copy me game"; copyStatus.textContent = "Long bars sound low. Short bars sound high."; }
        [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0].forEach(function (n, i) { later(function () { ring(n); }, i * 260); });
      });
    }
  }

  // The five beats of a class: each card plays a short sound of its own.
  var C = 523.25, D = 587.33, E = 659.25, F = 698.46, G = 783.99, A = 880;
  var JINGLES = {
    hello: [1.9, function () { [C, E, G, E, C, E, G].forEach(function (f, i) { tone(f, i < 4 ? "xylo" : "voice", i * 0.24); }); }],
    march: [2.2, function () {
      for (var i = 0; i < 8; i++) drum(i % 2 ? "snare" : "kick", i * 0.26);
      [C, C, G, G].forEach(function (f, i) { tone(f / 2, "keys", i * 0.52); });
    }],
    band: [2.2, function () {
      for (var i = 0; i < 8; i++) { drum("shaker", i * 0.26); if (i % 4 === 0) drum("tom", i * 0.26); }
      [E, G, A, G, E, D, C].forEach(function (f, i) { tone(f, "xylo", i * 0.26); });
    }],
    listen: [3.4, function () { [E, G, A, G, E].forEach(function (f, i) { tone(f / 2, "sax", i * 0.62); }); }],
    goodbye: [2.6, function () { [G, E, D, C].forEach(function (f, i) { tone(f, "voice", i * 0.5); tone(f, "xylo", i * 0.5); }); }]
  };
  $$("[data-jingle]").forEach(function (b) {
    b.addEventListener("click", function () {
      var j = JINGLES[b.getAttribute("data-jingle")];
      var card = b.closest("li");
      $$(".flow li.playing").forEach(function (li) { li.classList.remove("playing"); });
      j[1]();
      card.classList.add("playing");
      setTimeout(function () { card.classList.remove("playing"); }, j[0] * 1000);
    });
  });

  // High or low?
  var hl = $("[data-highlow]");
  if (hl) {
    var hlPlay = $("[data-hl-play]", hl);
    var hlStatus = $(".hl-status", hl);
    var choices = $$("[data-hl]", hl);
    var answer = null, sound = null, stars = 0;

    function sing() {
      if (answer === "high") { tone(sound, "xylo"); tone(sound * 1.26, "xylo", 0.18); }
      else { tone(sound, "keys"); tone(sound * 0.84, "keys", 0.3); }
    }
    hlPlay.addEventListener("click", function () {
      if (!answer) {
        answer = Math.random() < 0.5 ? "high" : "low";
        sound = answer === "high" ? 1320 + Math.random() * 500 : 98 + Math.random() * 40;
        choices.forEach(function (c) { c.disabled = false; c.classList.remove("right", "wrong"); });
        hlStatus.textContent = "Was that high or low?";
        hlPlay.textContent = "Hear it again";
      }
      sing();
    });
    choices.forEach(function (c) {
      c.addEventListener("click", function () {
        if (!answer) return;
        var correct = c.getAttribute("data-hl") === answer;
        if (correct) {
          stars++;
          c.classList.add("right");
          tone(1046.5, "xylo", 0.05); tone(1318.5, "xylo", 0.17); tone(1568, "xylo", 0.29);
          hlStatus.textContent = "Yes, that was " + answer + "! " + new Array(stars + 1).join("★");
        } else {
          c.classList.add("wrong");
          hlStatus.textContent = "That one was " + answer + ". Try another!";
        }
        choices.forEach(function (x) { x.disabled = true; });
        answer = null;
        hlPlay.textContent = "Play another sound";
      });
    });
  }
})();
