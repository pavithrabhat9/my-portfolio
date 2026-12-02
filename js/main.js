// Interactions: scroll progress, nav, reveals, counters, pointer glow, cursor.
// No dependencies, no build step.

(function () {
  'use strict';

  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- scroll progress + sticky bar state ---------- */
  var bar = document.getElementById('bar');
  var barSpan = document.querySelector('.progress span');
  var queued = false;

  function onScroll() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () {
      var y = window.pageYOffset || doc.scrollTop || 0;
      var max = doc.scrollHeight - window.innerHeight;
      if (barSpan) {
        barSpan.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
      }
      if (bar) bar.classList.toggle('is-stuck', y > 6);
      queued = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- mobile navigation ---------- */
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('siteNav');

  function closeNav() {
    if (!nav || !toggle) return;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeNav();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        closeNav();
        toggle.focus();
      }
    });
  }

  /* ---------- active section ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  var targets = links
    .map(function (link) {
      return document.getElementById(link.getAttribute('href').slice(1));
    })
    .filter(Boolean);

  if ('IntersectionObserver' in window && targets.length) {
    var seen = {};
    var navObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          seen[entry.target.id] = entry.isIntersecting;
        });

        var current = null;
        targets.forEach(function (target) {
          if (seen[target.id] && !current) current = target;
        });

        links.forEach(function (link) {
          if (current && link.getAttribute('href') === '#' + current.id) {
            link.setAttribute('aria-current', 'true');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      },
      { rootMargin: '-45% 0px -45% 0px' }
    );

    targets.forEach(function (target) {
      navObserver.observe(target);
    });
  }

  /* ---------- reveal on scroll ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window) || reduce.matches) {
    reveals.forEach(function (el) {
      el.classList.add('is-in');
    });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );

    reveals.forEach(function (el) {
      revealObserver.observe(el);
    });

    // Safety net: anything already on screen is never left hidden.
    window.setTimeout(function () {
      reveals.forEach(function (el) {
        if (!el.classList.contains('is-in') && el.getBoundingClientRect().top < window.innerHeight * 1.15) {
          el.classList.add('is-in');
        }
      });
    }, 2200);
  }

  /* ---------- animated counters ---------- */
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));

  function format(el, value) {
    var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var pad = parseInt(el.getAttribute('data-pad') || '0', 10);
    var out = value.toFixed(decimals);
    while (out.length < pad) out = '0' + out;
    return out;
  }

  function runCounter(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    if (isNaN(target)) return;

    if (reduce.matches) {
      el.textContent = format(el, target);
      return;
    }

    var start = null;
    var duration = 1400;

    el.textContent = format(el, 0);

    function step(now) {
      if (start === null) start = now;
      var progress = Math.min((now - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = format(el, target * eased);
      if (progress < 1) window.requestAnimationFrame(step);
      else el.textContent = format(el, target);
    }

    window.requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window && counters.length) {
    var counterObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runCounter(entry.target);
            counterObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );

    counters.forEach(function (el) {
      counterObserver.observe(el);
    });
  } else {
    counters.forEach(runCounter);
  }

  /* ---------- pointer glow on cards ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.card, .mini, .stack-card'), function (el) {
    el.addEventListener('pointermove', function (event) {
      var rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
      el.style.setProperty('--my', (event.clientY - rect.top) + 'px');
    });
  });

  /* ---------- cursor follower ---------- */
  var cursor = document.querySelector('.cursor');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (cursor && finePointer && !reduce.matches) {
    var tx = 0;
    var ty = 0;
    var cx = 0;
    var cy = 0;
    var moved = false;

    document.addEventListener('pointermove', function (event) {
      tx = event.clientX;
      ty = event.clientY;
      if (!moved) {
        moved = true;
        cx = tx;
        cy = ty;
        cursor.classList.add('on');
      }
    });

    (function frame() {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      cursor.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0) translate(-50%,-50%)';
      window.requestAnimationFrame(frame);
    })();

    document.addEventListener('pointerover', function (event) {
      if (event.target.closest('a, button')) cursor.classList.add('grow');
    });
    document.addEventListener('pointerout', function (event) {
      if (event.target.closest('a, button')) cursor.classList.remove('grow');
    });
  }
})();
