document.addEventListener('DOMContentLoaded', function () {
    // Browser history doesn't reliably restore the independently scrolling reading column.
    const column = document.querySelector('.l-center');
    if (history.state && history.state.readingTop && !location.hash) {
        column.scrollTo({ top: history.state.readingTop, behavior: 'instant' });
    }
    column.addEventListener('scrollend', () => {
        history.replaceState(Object.assign({}, history.state, { readingTop: column.scrollTop }), '');
    });

    document.querySelectorAll('a[target="_blank"]').forEach((a) => {
        const rel = (a.getAttribute('rel') || '').toLowerCase();
        if (!rel.includes('noopener') || !rel.includes('noreferrer')) {
            a.setAttribute('rel', 'noopener noreferrer');
        }
    });

    const toggleButton = document.getElementById('dark-mode-toggle');
    if (toggleButton) {
        toggleButton.addEventListener('click', () => {
            const currentMode = document.documentElement.dataset.theme;
            const newMode = currentMode === 'light' ? 'dark' : 'light';
            document.documentElement.dataset.theme = newMode;
            localStorage.setItem('mode', newMode);
        });
    }

    const navToggle = document.getElementById('nav-toggle');
    const navbar = document.querySelector('.c-navbar');
    
    if (navToggle && navbar) {
        function setMenuOpen(open) {
            navbar.classList.toggle('show', open);
            navToggle.setAttribute('aria-expanded', String(open));
            if (open) navbar.querySelector('a').focus();
            else navToggle.focus();
        }

        navToggle.addEventListener('click', () => setMenuOpen(true));
        navbar.addEventListener('click', () => {
            if (navbar.classList.contains('show')) setMenuOpen(false);
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navbar.classList.contains('show')) setMenuOpen(false);
        });
    }

    const favicon = document.getElementById('favicon');
    if (favicon) {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

        function updateFavicon() {
            if (prefersDark.matches) {
                favicon.href = '/assets/site-logo.png'; 
            } else {
                favicon.href = '/assets/site-logo-dark-font.png';
            }
        }

        updateFavicon();

        prefersDark.addEventListener('change', updateFavicon);
    }
});

