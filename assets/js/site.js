/* Shared behaviour for Vine School of Music and Vine Kids. */
(function () {
  var cfg = window.VINE || {};

  // Mobile navigation
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".nav");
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
  document.querySelectorAll("[data-contact]").forEach(function (el) {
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

  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  // Enquiry forms: turn the answers into a ready-to-send WhatsApp message or email.
  document.querySelectorAll("form[data-enquiry]").forEach(function (form) {
    var status = form.querySelector(".form-status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var lines = [form.getAttribute("data-enquiry")];
      form.querySelectorAll("input, select, textarea").forEach(function (f) {
        if (!f.value.trim()) return;
        var label = form.querySelector('label[for="' + f.id + '"]');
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

  // Vine Kids xylophone
  var xylo = document.querySelector("[data-xylophone]");
  if (xylo) {
    var ctx = null;
    var bars = Array.prototype.slice.call(xylo.querySelectorAll("button[data-freq]"));
    var keys = "asdfghjk";

    function play(bar) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = ctx || new AudioCtx();
        if (ctx.state === "suspended") ctx.resume();
        var now = ctx.currentTime;
        var freq = parseFloat(bar.getAttribute("data-freq"));
        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.5, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        gain.connect(ctx.destination);
        [[freq, "sine", 1], [freq * 4, "sine", 0.18]].forEach(function (p) {
          var osc = ctx.createOscillator();
          var g = ctx.createGain();
          osc.type = p[1];
          osc.frequency.value = p[0];
          g.gain.value = p[2];
          osc.connect(g);
          g.connect(gain);
          osc.start(now);
          osc.stop(now + 1.2);
        });
      }
      bar.classList.remove("hit");
      void bar.offsetWidth;
      bar.classList.add("hit");
    }

    bars.forEach(function (bar) {
      bar.addEventListener("pointerdown", function (e) { e.preventDefault(); play(bar); });
      bar.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(bar); }
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      var i = keys.indexOf(e.key.toLowerCase());
      if (i > -1 && bars[i]) play(bars[i]);
    });

    // "Play me a tune": the scale up and back down.
    var tune = document.querySelector("[data-tune]");
    if (tune) {
      tune.addEventListener("click", function () {
        var order = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0];
        order.forEach(function (n, i) {
          setTimeout(function () { play(bars[n]); }, i * 260);
        });
      });
    }
  }
})();
