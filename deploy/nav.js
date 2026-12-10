(function () {
    var cfg     = window.NAV_CONFIG || {};
    var variant = cfg.variant || 'inner'; // 'home' | 'inner'
    var active  = cfg.active  || null;    // 'about' | 'home' | null
    var root    = cfg.root    || '';      // path prefix for subdirectories e.g. '../'
    var overlay = cfg.overlay || null;    // 'blur' for home page only
    var theme   = cfg.theme   || 'dark';  // 'dark' | 'light'

    var desktopIcons, mobileItems;

    if (variant === 'home') {
        // words rather than glyphs on the home page
        desktopIcons =
            '<button class="nav-icon nav-word" data-page="gallery" aria-label="Grid">grid</button>' +
            '<a class="nav-icon nav-word" href="' + root + 'films.html" aria-label="Films">films</a>' +
            '<a class="nav-icon nav-word" href="' + root + 'case-studies.html" aria-label="Case studies">case studies</a>' +
            '<a class="nav-icon nav-word" href="' + root + 'about.html" aria-label="About">about</a>' +
            '<button class="nav-icon nav-word" id="nav-contact-btn" aria-label="Contact">contact</button>';
        mobileItems =
            '<button class="mobile-menu-item" data-page="gallery">grid</button>' +
            '<a class="mobile-menu-item" href="' + root + 'films.html">films</a>' +
            '<a class="mobile-menu-item" href="' + root + 'case-studies.html">case studies</a>' +
            '<a class="mobile-menu-item" href="' + root + 'about.html">about</a>' +
            '<button class="mobile-menu-item" id="nav-mobile-contact-btn">contact</button>';
    } else {
        // the inner pages carry the same three words; here GRID is a link back to
        // the grid on the home page rather than the in-page gallery toggle
        desktopIcons =
            '<a class="nav-icon nav-word' + (active === 'home' ? ' active' : '') + '" href="' + root + 'index.html" aria-label="Grid">grid</a>' +
            '<a class="nav-icon nav-word' + (active === 'films' ? ' active' : '') + '" href="' + root + 'films.html" aria-label="Films">films</a>' +
            '<a class="nav-icon nav-word' + (active === 'case-studies' ? ' active' : '') + '" href="' + root + 'case-studies.html" aria-label="Case studies">case studies</a>' +
            '<a class="nav-icon nav-word' + (active === 'about' ? ' active' : '') + '" href="' + root + 'about.html" aria-label="About">about</a>' +
            '<button class="nav-icon nav-word" id="nav-contact-btn" aria-label="Contact">contact</button>';
        mobileItems =
            '<a class="mobile-menu-item" href="' + root + 'index.html">grid</a>' +
            '<a class="mobile-menu-item" href="' + root + 'films.html">films</a>' +
            '<a class="mobile-menu-item" href="' + root + 'case-studies.html">case studies</a>' +
            '<a class="mobile-menu-item" href="' + root + 'about.html">about</a>' +
            '<button class="mobile-menu-item" id="nav-mobile-contact-btn">contact</button>';
    }

    var navHTML =
        '<nav class="nav' + (theme === 'light' ? ' nav-light' : '') + '">' +
        '  <div class="nav-container">' +
        '    <div class="nav-logo">' +
        '      <a href="' + root + 'index.html" style="display:flex;align-items:center;">' +
        '        <img src="' + root + 'Light-Work-Logo-Vector.svg" alt="Light Work Visual Language Studio" style="height:38px;width:auto;transition:opacity 0.3s ease;">' +
        '      </a>' +
        '    </div>' +
        '    <div class="nav-divider"></div>' +
        '    <div class="nav-desktop">' + desktopIcons + '</div>' +
        '    <div class="nav-mobile">' +
        '      <button class="hamburger" id="hamburger"><span></span><span></span><span></span></button>' +
        '    </div>' +
        '  </div>' +
        '</nav>' +
        '<div class="mobile-menu hidden" id="mobile-menu">' + mobileItems + '</div>' +
        (function () {
            if (overlay === 'blur') {
                return '<div class="contact-overlay hidden" id="contact-overlay">';
            } else if (theme === 'light') {
                return '<div class="contact-overlay hidden" id="contact-overlay" style="background:#ffffff;backdrop-filter:none;-webkit-backdrop-filter:none;">';
            } else {
                return '<div class="contact-overlay hidden" id="contact-overlay" style="background:#181818;backdrop-filter:none;-webkit-backdrop-filter:none;">';
            }
        })() +
        '  <div class="contact-columns">' +
        '    <div class="contact-col">' +
        '      <a href="' + root + 'call.html" class="contact-book-btn"' + (theme === 'light' && overlay !== 'blur' ? ' style="color:#181818;"' : '') + '>Book a Call</a>' +
        '    </div>' +
        '    <div class="contact-col-divider"' + (theme === 'light' && overlay !== 'blur' ? ' style="background:rgba(0,0,0,0.2);"' : '') + '></div>' +
        '    <div class="contact-col">' +
        '      <a href="mailto:nate@lightwork.art" class="contact-email"' + (theme === 'light' && overlay !== 'blur' ? ' style="color:#181818;"' : '') + '>nate@lightwork.art</a>' +
        '    </div>' +
        '  </div>' +
        '</div>';

    // The nav ships in the HTML on pages that server-render it, so a crawler
    // sees the links without running scripts. Only inject where it is absent;
    // either way the handlers below bind to whatever is in the document.
    if (!document.querySelector('.nav')) {
        document.body.insertAdjacentHTML('afterbegin', navHTML);
    }

    var hamburger        = document.getElementById('hamburger');
    var mobileMenu       = document.getElementById('mobile-menu');
    var contactOverlay   = document.getElementById('contact-overlay');
    var contactBtn       = document.getElementById('nav-contact-btn');
    var mobileContactBtn = document.getElementById('nav-mobile-contact-btn');

    function syncMenuWidth() {
        var nav = document.querySelector('.nav');
        if (nav && mobileMenu) mobileMenu.style.width = nav.offsetWidth + 'px';
    }

    function closeMobileMenu() {
        mobileMenu.classList.add('hidden');
        hamburger.classList.remove('active');
    }

    hamburger.addEventListener('click', function (e) {
        e.stopPropagation();
        syncMenuWidth();
        hamburger.classList.toggle('active');
        mobileMenu.classList.toggle('hidden');
    });

    if (contactBtn) {
        contactBtn.addEventListener('click', function () {
            contactOverlay.classList.toggle('hidden');
        });
    }

    if (mobileContactBtn) {
        mobileContactBtn.addEventListener('click', function () {
            closeMobileMenu();
            contactOverlay.classList.toggle('hidden');
        });
    }

    // Close mobile menu on any non-contact item click
    mobileMenu.querySelectorAll('.mobile-menu-item').forEach(function (item) {
        if (item !== mobileContactBtn) {
            item.addEventListener('click', closeMobileMenu);
        }
    });

    contactOverlay.addEventListener('click', function (e) {
        if (e.target === contactOverlay) contactOverlay.classList.add('hidden');
    });

    document.addEventListener('click', function (e) {
        if (!mobileMenu.classList.contains('hidden') &&
            !mobileMenu.contains(e.target) &&
            !hamburger.contains(e.target)) {
            closeMobileMenu();
        }
    });

    window.addEventListener('load', syncMenuWidth);
    window.addEventListener('resize', syncMenuWidth);
})();
