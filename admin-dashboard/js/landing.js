(function () {
  const DEMO = { email: 'admin@civis.pk', password: 'civis2026', name: 'Ayesha Khan', role: 'City Administrator' };

  const form = document.getElementById('loginForm');
  const err = document.getElementById('authErr');
  const errText = document.getElementById('authErrText');
  const pwd = document.getElementById('password');
  const eye = document.getElementById('eye');

  if (eye) {
    eye.addEventListener('click', function () {
      const show = pwd.type === 'password';
      pwd.type = show ? 'text' : 'password';
      eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = document.getElementById('email').value.trim().toLowerCase();
      const pass = pwd.value;
      err.classList.remove('show');

      if (email !== DEMO.email || pass !== DEMO.password) {
        errText.textContent = email !== DEMO.email
          ? 'Use the demo account: admin@civis.pk'
          : 'Wrong password. The demo password is civis2026.';
        err.classList.add('show');
        form.classList.remove('shake');
        return;
      }

      try {
        sessionStorage.setItem('civis.session', JSON.stringify({ name: DEMO.name, role: DEMO.role, email: DEMO.email }));
      } catch (_) { /* private mode: dashboard will fall back to demo */ }
      window.location.href = 'dashboard.html';
    });
  }

  document.getElementById('yr').textContent = new Date().getFullYear();

  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }
})();
