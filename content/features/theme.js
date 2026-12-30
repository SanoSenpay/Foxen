let bottomBarObserver = null;
const BOTTOM_BAR_STYLE_ID = 'foxen-bottom-bar-style';
const THEME_OVERRIDE_STYLE_ID = 'foxen-theme-override';

function applyDropupClassForBottomBar() {
    const dropdowns = document.querySelectorAll('#header .navbar-nav > li.dropdown');
    dropdowns.forEach(dd => {
        dd.classList.add('dropup');
    });
    const mobileDropdowns = document.querySelectorAll('#navbar li.dropdown');
     mobileDropdowns.forEach(dd => {
        dd.classList.add('dropup');
    });
}

function enableBottomBar() {
    document.documentElement.classList.add('fxn-header-bottom');
    if (document.body) document.body.classList.add('fxn-header-bottom');
    try {
        sessionStorage.setItem('foxen_header_bottom', '1');
        localStorage.setItem('foxen_header_bottom', '1');
    } catch (_) {}

    if (document.getElementById(BOTTOM_BAR_STYLE_ID)) return;

    const styleEl = document.createElement('style');
    styleEl.id = BOTTOM_BAR_STYLE_ID;
    styleEl.textContent = `
        body { padding-bottom: 65px !important; padding-top: 0 !important; }
        #header { top: auto !important; bottom: 0 !important; border-top: 1px solid #e4e4e4; border-bottom: none !important; position: fixed; width: 100%; z-index: 1040; }
        .navbar-default { border-color: rgba(0,0,0,0) !important; }
        #header .navbar-default { border-top: 1px solid #e4e4e466; border-bottom: none !important; }
        #header .dropup .dropdown-menu { top: auto !important; bottom: calc(100% - 1px); margin-top: 0; margin-bottom: 7px; box-shadow: 0 -4px 12px rgba(0,0,0,.175); border-radius: 4px; }
        .navbar-form .dropdown-autocomplete { top: auto !important; bottom: 100% !important; border-bottom: none !important; border-top: 1px solid #e4e4e4 !important; box-shadow: 0 -4px 12px rgba(0,0,0,.175); border-radius: 4px 4px 0 0; }
        @media (max-width: 991px) {
            #navbar.in, #navbar.collapsing { top: auto; bottom: 100%; position: absolute; right: 1px; left: auto; width: 240px; margin-bottom: 12px; border-radius: 4px; }
            .navbar-collapse { max-height: calc(100vh - 80px); }
        }
    `;
    document.head.appendChild(styleEl);

    applyDropupClassForBottomBar();

    bottomBarObserver = new MutationObserver((mutationsList) => {
        for(const mutation of mutationsList) {
            if (mutation.type === 'childList' && document.querySelector('#header li.dropdown:not(.dropup)')) {
                applyDropupClassForBottomBar();
            }
        }
    });

    const ensureHeaderExists = setInterval(() => {
        const header = document.getElementById('header');
        if (header) {
            clearInterval(ensureHeaderExists);
            applyDropupClassForBottomBar();
            bottomBarObserver.observe(header, { childList: true, subtree: true });
        }
    }, 100);
}

function disableBottomBar() {
    document.documentElement.classList.remove('fxn-header-bottom');
    if (document.body) document.body.classList.remove('fxn-header-bottom');
    try {
        sessionStorage.setItem('foxen_header_bottom', '0');
        localStorage.setItem('foxen_header_bottom', '0');
    } catch (_) {}

    const styleEl = document.getElementById(BOTTOM_BAR_STYLE_ID);
    if (styleEl) styleEl.remove();

    document.body.style.paddingBottom = '';

    if (bottomBarObserver) {
        bottomBarObserver.disconnect();
        bottomBarObserver = null;
    }

    const dropdowns = document.querySelectorAll('#header .dropup');
    dropdowns.forEach(dd => dd.classList.remove('dropup'));
}

async function applyHeaderPosition() {
    const ext = typeof browser !== 'undefined' ? browser : chrome;
    const { foxenTheme = {}, headerPositionBottom } = await ext.storage.local.get(['foxenTheme', 'headerPositionBottom']);
    const isBottom = headerPositionBottom === true || foxenTheme.headerPosition === 'bottom';

    if (isBottom) {
        enableBottomBar();
    } else {
        disableBottomBar();
    }
}

const GOOGLE_FONTS = ['Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Source Sans Pro'];
const DEFAULT_THEME = {
    bgColor1: '#ff6d15',
    bgColor2: '#f4cf78',
    containerBgColor: '#0b0b0b',
    containerBgOpacity: 1,
    textColor: '#f0f0f0',
    linkColor: '#2d6bb3',
    bgImage: null,
    font: 'Helvetica Neue',
    bgBlur: 0,
    bgBrightness: 100,
    borderRadius: 8,
    enableCircleCustomization: false,
    showCircles: true,
    circleSize: 100,
    circleOpacity: 100,
    circleBlur: 0,
    enableImprovedSeparators: false,
    headerPosition: 'top',
    enableGlassmorphism: false,
    glassmorphismBlur: 10,
    enableCustomScrollbar: false,
    scrollbarThumbColor: '#555555',
    scrollbarTrackColor: '#222222',
    scrollbarWidth: 8,
    // Прозрачное меню Foxen
    menuTransparent: false,
    menuTintColor: '#2a1033',   // тёмно-пурпурный
    menuOpacity: 3,             // %
    menuBlurEnabled: true,
    menuBlur: 8,                // px
    scrimBlurEnabled: true,     // размытие страницы под затемнением
    // Контур тексту
    textOutlineEnabled: false,
    textOutlineColor: '#000000',
    textOutlineWidth: 1         // px
};

function hexToRgba(hex, alpha = 1) {
    if (!hex || typeof hex !== 'string') return `rgba(42, 16, 51, ${alpha})`;
    let c = hex.trim();
    if (c.startsWith('var(')) return c;
    if (c.startsWith('rgb')) return c.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
    if (c.startsWith('#')) {
        let r = 0, g = 0, b = 0;
        if (c.length === 4) {
            r = parseInt(c[1] + c[1], 16);
            g = parseInt(c[2] + c[2], 16);
            b = parseInt(c[3] + c[3], 16);
        } else if (c.length === 7) {
            r = parseInt(c.slice(1, 3), 16);
            g = parseInt(c.slice(3, 5), 16);
            b = parseInt(c.slice(5, 7), 16);
        }
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return c;
}

function manageFontImports(settings) {
    const fontStyleId = 'foxen-google-fonts';
    let styleEl = document.getElementById(fontStyleId);
    const font = settings.font;
    const isGoogleFont = GOOGLE_FONTS.includes(font);
    const newContent = isGoogleFont ? `@import url('https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}:wght@400;700&display=swap');` : '';

    if (!styleEl) {
        styleEl = createElement('style', { id: fontStyleId });
        document.head.appendChild(styleEl);
    }

    if (styleEl.textContent !== newContent) {
        styleEl.textContent = newContent;
    }
}

function getCustomThemeCss(settings) {
    let cleanBg = (settings.bgImage || '').trim();
    let bgImageUrl;
    if (!cleanBg) {
        bgImageUrl = 'url("https://i.ibb.co/Kpm5M7gg/Foxen-BCKG.png")';
    } else if (cleanBg.startsWith('url(')) {
        bgImageUrl = cleanBg;
    } else {
        bgImageUrl = `url("${cleanBg.replace(/"/g, '\\"')}")`;
    }
    const containerBgRgba = hexToRgba(settings.containerBgColor, settings.containerBgOpacity);

    const hasBlur = settings.bgBlur && parseFloat(settings.bgBlur) > 0;
    const hasBrightness = settings.bgBrightness !== undefined && parseFloat(settings.bgBrightness) !== 100;
    let filterParts = [];
    if (hasBlur) filterParts.push(`blur(${settings.bgBlur}px)`);
    if (hasBrightness) filterParts.push(`brightness(${settings.bgBrightness}%)`);
    const filterFallback = filterParts.length ? filterParts.join(' ') : 'none';

    let baseCss = `
        body::before {
            content: '' !important;
            position: fixed !important;
            top: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            left: 0 !important;
            inset: 0 !important;
            width: auto !important;
            height: auto !important;
            background-color: #0b0b0b !important;
            background-image: ${bgImageUrl} !important;
            background-repeat: no-repeat !important;
            background-position: center center !important;
            background-size: cover !important;
            filter: var(--fxn-theme-bg-filter, ${filterFallback});
            -webkit-filter: var(--fxn-theme-bg-filter, ${filterFallback});
            z-index: -1 !important;
            pointer-events: none !important;
        }
        html {
            background-color: #0b0b0b !important;
            color-scheme: dark !important;
            min-height: 100% !important;
            height: auto !important;
        }
        body, body.bg-light-style {
            min-height: 100% !important;
            min-height: 100dvh !important;
            height: auto !important;
            background: transparent !important;
            background-color: transparent !important;
        }
        .wrapper, .bg-light-style .wrapper {
            min-height: 100vh !important;
            min-height: 100dvh !important;
            height: auto !important;
            background: transparent !important;
            background-color: transparent !important;
        }
        .content-orders, .bg-light-style .content-orders, .bg-light-color #header, .bg-light-color #footer, .wrapper-footer, .bg-light-style .wrapper-footer, #footer, .bg-light-style #footer { background: transparent !important; }
        .wrapper-content, .bg-light-style .wrapper-content, .wrapper-footer, .bg-light-style .wrapper-footer { background: transparent !important; background-color: rgba(0,0,0,0.4) !important; }
        #header, header, .bg-light-style #header, .bg-light-color #header { background: transparent !important; background-color: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; border: none !important; border-color: transparent !important; box-shadow: none !important; }
        #header nav.navbar, #header nav.navbar.navbar-default { background: transparent !important; background-color: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; border: 1px solid rgba(255, 255, 255, 0.12) !important; }
        #header nav.navbar::before, #header nav.navbar.navbar-default::before { background: rgba(16, 18, 22, 0.72) !important; background-color: rgba(16, 18, 22, 0.72) !important; }
        #header .container, #header .navbar-header, #header .navbar-collapse:not(.in):not(.collapsing) { background: transparent !important; background-color: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; border-color: transparent !important; }
        body { font-family: '${settings.font}', Helvetica Neue, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.428571429; color: #TEXT_COLOR# !important; }
        .profile-cover-img { background-clip: border-box; background: url(https://funpay.com/img/layout/profile-header.jpg) no-repeat center bottom; background-size: 100% auto; }
        .profile-cover { overflow: unset; }
        .media-user-name { color: #TEXT_COLOR# !important; }
        .media-user-name a { color: #fff !important; }
        .bg-light-color, .bg-light-style { background-color: transparent !important; }
        .game-title a { color: #ACCENT_COLOR# !important; text-decoration: none; }
        .navbar-right.logged .dropdown-menu { border-radius: 8px; }
        .user-link-name { color: #ACCENT_COLOR# !important; }
        .product-page .page-content { background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; border-radius: var(--fxn-chat-border-radius, 14px); margin-top: 12px; margin-bottom: 20px; padding: 20px; }
        .product-page .page-content.fxn-has-glass-layer { background: transparent !important; background-color: transparent !important; }
        .btn-default:active:hover, .btn-default:active:focus, .btn-default:active.focus, .btn-default.active:hover, .btn-default.active:focus, .btn-default.active.focus { color: #fff !important; background-color: transparent !important; border: 0px !important; }
        .fa-info-circle:before { filter: brightness(0) invert(1); }
        .chat-form-input .form-group { transform: none !important; width: 100% !important; margin: 0 !important; }
        .tc.table-hover .tc-item.transaction-status-waiting { background-color: #b17f2e94 !important; }
        .tc.table-hover .tc-item.transaction-status-waiting:hover { background-color: #b37f2abf !important; }
        .tc.table-hover .tc-item.warning, .tc .tc-item.warning, a.tc-item.warning {
            opacity: 0.60 !important;
            filter: grayscale(15%) !important;
            animation: none !important;
            border: none !important;
            box-shadow: none !important;
            transform: none !important;
            transition: opacity 0.22s ease, background-color 0.22s ease, filter 0.22s ease !important;
        }
        .tc.table-hover .tc-item.warning:hover, .tc .tc-item.warning:hover, a.tc-item.warning:hover {
            opacity: 0.88 !important;
            filter: none !important;
            animation: none !important;
            border: none !important;
            box-shadow: none !important;
            transform: none !important;
            background-color: rgba(255, 255, 255, 0.04) !important;
        }
        .tc-finance .tc-header>div, .tc-finance .tc-item>div { border-bottom: #505050 1px solid !important; border-top: #505050 0px solid !important; }
        .tc.table-hover .tc-item.info { background-color: #1f508994 !important; }
        .tc.table-hover .tc-item.info:hover { background-color: #1f5089bf !important; }
        .tc.table-hover .tc-item:hover, .tc.table-hover a.tc-item:hover { background-color: #1b1b1b !important; }
        .navbar-default .navbar-nav>.active>a, .navbar-default .navbar-nav>.active>a:hover, .navbar-default .navbar-nav>.active>a:focus { color: #LINK_COLOR# !important; font-weight: 700; background-color: transparent !important; }
        .counter-list .counter-item { background: #14141480 !important; border: 0px solid #feff00; border-radius: 20px; outline: 0; }
        .content-with-cd-wide, .bg-light-style .content-with-cd-wide { background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; border-radius: 10px; }
        body.funpay-redesigned, body.funpay-redesigned #content, body.funpay-redesigned .content-with-cd-wide, body.funpay-redesigned .redesigned-content-container { background: transparent !important; background-color: transparent !important; border: none !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
        
            .row:has(> [class*="col-"] > .chat-promo) > [class*="col-"],
            .row:has(> [class*="col-"] > .chat) > [class*="col-"],
            .fxn-lots-page .col-lg-9,
            .fxn-lots-page .col-md-9,
            .fxn-lots-page .col-sm-8,
            body:has(.showcase-filters) .col-lg-9,
            body:has(.showcase-filters) .col-md-9,
            body:has(.showcase-filters) .col-sm-8,
            body:has(.showcase-table) .col-lg-9,
            body:has(.showcase-table) .col-md-9,
            body:has(.showcase-table) .col-sm-8 {
                background: transparent !important;
                background-color: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: none !important;
                box-shadow: none !important;
            }
            .content-with-cd:not(.content-with-cd-wide):not(.content-with-cd-narrow), .counter-list, .counter-list-wide { background: transparent !important; background-color: transparent !important; border: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; box-shadow: none !important; }
        a.tc-item { color: #TEXT_COLOR# !important; text-decoration: none; }
        .cd { position: relative; z-index: 100; border-radius: 50%; width: 700px; height: 700px; filter: brightness(.8); border: 0px; }
        a.cd-satellite { transform: translate(-25px); }
        .offer, .bg-light-style .offer, .fxn-lot-banner-side-panel { background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; padding: 20px; border-radius: 10px; }
        .tc, .bg-light-style .tc, .chat, .chat-full .chat, .chat-contacts, .chat-detail, .chat-bookmarks, .fxn-chat-translate-banner { background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; }
        .tc-finance { border-top: 0px solid #322f34; border-bottom: #322f34 0px solid; border-left: #322f34 0px solid; border-right: #322f34 0px solid; border-radius: 10px; }
        .modal-content, .bg-light-style .modal-content { background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; border: 0px solid #999; border-radius: 10px; -webkit-box-shadow: 0 3px 9px rgba(0, 0, 0, .5); box-shadow: 0 3px 9px #00000080; background-clip: padding-box; outline: 0; }
        label.control-label { color: #ffba4cc4 !important; }
        .counter-item { background: #0b0b0b90 !important; color: #TEXT_COLOR# !important; }
        .counter-item:hover, .counter-item:focus, .counter-item:active, .counter-item:active:hover { background: #0b0b0bad !important; color: #TEXT_COLOR# !important; }
        .counter-item.active { background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; color: #fff !important; }
        .counter-item.active:hover, .counter-item.active:focus, .counter-item.active:active, .counter-item.active:active:hover { background: #101010 !important; color: #fff !important; }
        .form-control-box { background: rgba(255, 255, 255, 0.04) !important; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 9px; }
        h5, .h5, .form-group>label { color: #fff !important; }
        .bootstrap-select .dropdown-menu.inner { background-color: #0f0f0f !important; }
        .btn-dark { background-color: #222 !important; border-radius: 10px; border-color: #fff; }
        .btn-gray:hover { background-color: #2a5590 !important; color: #fff !important; border-radius: 10px; border-color: #2a5590; }

        /* Standalone Category Chat & Promo Floating Glass Card */
        .chat:not(.chat-full *):not(.chat-full):not(.affix):not(.affix-bottom):not(.chat-float):not(:has(~ .chat-detail)):not(:has(~ .chat-detail-list)):not(.chat-contacts ~ .chat),
        .chat-promo {
            transform: none !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
            margin-top: 14px !important;
            margin-bottom: 20px !important;
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
            border-radius: var(--fxn-chat-border-radius, 14px) !important;
            border: 1px solid rgba(255, 255, 255, 0.05) !important;
            background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important;
            backdrop-filter: blur(var(--fxn-theme-glass-blur, 16px)) saturate(140%) !important;
            -webkit-backdrop-filter: blur(var(--fxn-theme-glass-blur, 16px)) saturate(140%) !important;
            box-shadow: 0 8px 22px rgba(0, 0, 0, 0.24) !important;
            overflow: hidden !important;
        }
        .chat:not(.chat-full *):not(.chat-full):not(.affix):not(.affix-bottom):not(.chat-float):not(:has(~ .chat-detail)) .chat-header,
        .chat-promo .chat-header {
            border-top-left-radius: var(--fxn-chat-border-radius, 14px) !important;
            border-top-right-radius: var(--fxn-chat-border-radius, 14px) !important;
            border-bottom: 1px solid var(--fxn-divider-color, rgba(255, 255, 255, 0.08)) !important;
            padding: 10px 16px !important;
        }
        .chat:not(.chat-full *):not(.chat-full):not(.affix):not(.affix-bottom):not(.chat-float):not(:has(~ .chat-detail)) .chat-message-container {
            border-left: none !important;
            border-right: none !important;
        }
        .chat:not(.chat-full *):not(.chat-full):not(.affix):not(.affix-bottom):not(.chat-float):not(:has(~ .chat-detail)) .chat-form {
            border-top: 1px solid var(--fxn-divider-color, rgba(255, 255, 255, 0.08)) !important;
            border-bottom-left-radius: var(--fxn-chat-border-radius, 14px) !important;
            border-bottom-right-radius: var(--fxn-chat-border-radius, 14px) !important;
        }

        /* Seller Profile Sticky Affix Chat - Fixed neatly below sticky navbar with exact column width (strictly excluding .chat-full on /chat) */
        .chat.affix:not(.chat-full *):not(.chat-full),
        .chat.affix-bottom:not(.chat-full *):not(.chat-full),
        .chat.chat-float:not(.chat-full *):not(.chat-full) {
            margin-top: 0 !important;
            margin-bottom: 0 !important;
            box-sizing: border-box !important;
            border-radius: var(--fxn-chat-border-radius, 14px) !important;
            border: 1px solid rgba(255, 255, 255, 0.05) !important;
            background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important;
            backdrop-filter: blur(var(--fxn-theme-glass-blur, 16px)) saturate(140%) !important;
            -webkit-backdrop-filter: blur(var(--fxn-theme-glass-blur, 16px)) saturate(140%) !important;
            box-shadow: 0 8px 22px rgba(0, 0, 0, 0.24) !important;
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            z-index: 1000 !important;
        }
        @media (min-width: 992px) {
            .chat.affix:not(.chat-full *):not(.chat-full) {
                position: fixed !important;
                top: 76px !important;
                width: 374px !important;
                max-height: calc(100vh - 92px) !important;
            }
            .chat.affix-bottom:not(.chat-full *):not(.chat-full) {
                position: absolute !important;
                width: 374px !important;
            }
        }
        @media (min-width: 1200px) {
            .chat.affix:not(.chat-full *):not(.chat-full) {
                width: 451px !important;
            }
            .chat.affix-bottom:not(.chat-full *):not(.chat-full) {
                width: 451px !important;
            }
        }
        html.fxn-header-bottom .chat.affix:not(.chat-full *):not(.chat-full),
        body.fxn-header-bottom .chat.affix:not(.chat-full *):not(.chat-full) {
            top: 16px !important;
            max-height: calc(100vh - 92px) !important;
        }
        .chat.affix:not(.chat-full *):not(.chat-full) .chat-header,
        .chat.chat-float:not(.chat-full *):not(.chat-full) .chat-header {
            border-top-left-radius: var(--fxn-chat-border-radius, 14px) !important;
            border-top-right-radius: var(--fxn-chat-border-radius, 14px) !important;
            border-bottom: 1px solid var(--fxn-divider-color, rgba(255, 255, 255, 0.08)) !important;
            padding: 10px 16px !important;
            flex-shrink: 0 !important;
        }
        .chat.affix:not(.chat-full *):not(.chat-full) .chat-message-container,
        .chat.chat-float:not(.chat-full *):not(.chat-full) .chat-message-container {
            border-left: none !important;
            border-right: none !important;
            flex: 1 1 auto !important;
            min-height: 0 !important;
            overflow-y: auto !important;
        }
        .chat.affix:not(.chat-full *):not(.chat-full) .chat-form,
        .chat.chat-float:not(.chat-full *):not(.chat-full) .chat-form {
            border-top: 1px solid var(--fxn-divider-color, rgba(255, 255, 255, 0.08)) !important;
            border-bottom-left-radius: var(--fxn-chat-border-radius, 14px) !important;
            border-bottom-right-radius: var(--fxn-chat-border-radius, 14px) !important;
            flex-shrink: 0 !important;
        }

        /* Mobile & Tablet Responsive Chat Layout: 100% single-pane switching (0% peek / 0% right clipping) */
        @media (max-width: 991px) {
            .chat-full,
            .chat-full.chat-bookmarks-nonempty {
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                isolation: auto !important;
                transform: none !important;
            }
        }
        @media (max-width: 767px) {
            .chat-full-container {
                padding: 6px 0 0 0 !important;
                margin: 0 !important;
                overflow: hidden !important;
                width: 100% !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
            }
            html.fxn-header-bottom .chat-full-container,
            body.fxn-header-bottom .chat-full-container {
                padding-top: 0 !important;
            }
            html:not(.fxn-header-bottom) #content.content-chat-index .chat-full {
                height: calc(100dvh - 76px) !important;
                max-height: calc(100dvh - 76px) !important;
            }
            .chat-full-container .container {
                padding-left: 0 !important;
                padding-right: 0 !important;
                margin-left: 0 !important;
                margin-right: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
            }
            .chat-full {
                display: flex !important;
                width: 100% !important;
                min-width: 100% !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
                margin: 0 !important;
                border-radius: 0 !important;
                transform: none !important;
                -webkit-transition: none !important;
                transition: none !important;
                overflow: hidden !important;
            }
            .chat-full.moved {
                transform: none !important;
            }
            .chat-full:not(.moved) > .chat-contacts {
                display: flex !important;
                flex-direction: column !important;
                width: 100% !important;
                min-width: 100% !important;
                max-width: 100% !important;
                flex: 1 1 100% !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
                border-radius: 0 !important;
                margin: 0 !important;
            }
            .chat-full:not(.moved) > .chat {
                display: none !important;
            }
            .chat-full.moved > .chat-contacts {
                display: none !important;
            }
            .chat-full.moved > .chat {
                display: flex !important;
                flex-direction: column !important;
                width: 100% !important;
                min-width: 100% !important;
                max-width: 100% !important;
                flex: 1 1 100% !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
                border-radius: 0 !important;
                margin: 0 !important;
            }
            .chat-full > .chat-contacts .contact-list {
                overflow-x: hidden !important;
                width: 100% !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
            }
            .chat-full > .chat-contacts .contact-item {
                width: 100% !important;
                max-width: 100% !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
            }
            .chat-full > .chat-contacts .contact-item .media-user-name,
            .chat-full > .chat-contacts .contact-item .contact-item-message {
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
            }
            .chat-full > .chat-contacts .contact-item .contact-item-time {
                flex-shrink: 0 !important;
                white-space: nowrap !important;
            }
            body.funpay-redesigned .chat-full .chat-header,
            .fxn-custom-theme-on .chat-full .chat-header,
            .chat-full .chat-header {
                padding-left: 48px !important;
                padding-right: 10px !important;
                position: relative !important;
                display: flex !important;
                align-items: center !important;
                box-sizing: border-box !important;
            }
            .chat-full .chat-header .chat-back {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                position: absolute !important;
                left: 8px !important;
                top: 50% !important;
                transform: translateY(-50%) !important;
                width: 32px !important;
                height: 32px !important;
                border-radius: 9px !important;
                background: rgba(255, 255, 255, 0.06) !important;
                border: 1px solid rgba(255, 255, 255, 0.1) !important;
                color: #f4f4f5 !important;
                cursor: pointer !important;
                z-index: 12 !important;
            }
            .chat-full .chat-header .media-user-name,
            .chat-full .chat-header .chat-header-title {
                min-width: 0 !important;
                max-width: calc(100% - 116px) !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
                margin-left: 0 !important;
            }
            .chat-full .chat-header-controls {
                right: 8px !important;
                gap: 5px !important;
            }
            .chat-full .chat-form {
                width: 100% !important;
                max-width: 100% !important;
                padding: 8px 10px !important;
                box-sizing: border-box !important;
            }
        }
        .dropdown-menu { background-color: #0f0f0f !important; border-radius: 8px; }
        .navbar-default { border-color: #e4e4e466 !important; }
        .chat-form-btn .btn-round,
        .chat-form-btn button[type="submit"],
        .chat-form-btn button,
        .chat-form .chat-form-btn button,
        .chat-form button.btn-round,
        .chat-form button.btn-primary,
        .chat-form-btn .btn-chat-send {
            background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(232, 238, 247, 0.86) 100%) !important;
            background-color: rgba(244, 247, 252, 0.92) !important;
            border: 1px solid rgba(255, 255, 255, 0.52) !important;
            color: #0f1218 !important;
            border-radius: 50% !important;
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 4px 14px rgba(0, 0, 0, 0.28) !important;
            transition: transform 0.14s ease, background 0.14s ease, box-shadow 0.14s ease !important;
        }
        .chat-form-btn .btn-round i,
        .chat-form-btn button[type="submit"] i,
        .chat-form-btn button i,
        .chat-form-btn button svg {
            color: #0f1218 !important;
            fill: currentColor;
        }
        .chat-form-btn .btn-round:hover,
        .chat-form-btn button[type="submit"]:hover,
        .chat-form-btn button:hover,
        .chat-form .chat-form-btn button:hover,
        .chat-form button.btn-round:hover,
        .chat-form button.btn-primary:hover,
        .chat-form-btn .btn-chat-send:hover {
            background: #ffffff !important;
            background-color: #ffffff !important;
            border-color: rgba(255, 255, 255, 0.82) !important;
            filter: none !important;
            color: #0f1218 !important;
            transform: translateY(-1px) !important;
            box-shadow: inset 0 1px 0 #ffffff, 0 6px 18px rgba(0, 0, 0, 0.32) !important;
        }
        .chat-img { border-radius: 8px; }
        .btn-danger { border: 0px !important; border-radius: 8px; }
        .btn-gray:not(.promo-game-item .btn-group .btn) { background-color: #3466a1 !important; border-radius: 8px; color: #fff !important; border: 0px; }
        .btn-primary:not(.promo-game-item .btn-group .btn), .bg-light-style .btn-primary:not(.promo-game-item .btn-group .btn) { border: 0px solid #fff !important; border-radius: 8px; background-color: #PRIMARY_COLOR# !important; color: #fff !important; }
        .btn-primary:not(.promo-game-item .btn-group .btn):hover, .btn-primary:not(.promo-game-item .btn-group .btn):focus, .btn-primary:not(.promo-game-item .btn-group .btn):active { background-color: #1a3d6e !important; color: #fff !important; }
        .btn-default:not(.promo-game-item .btn-group .btn), .bg-light-style .btn-default:not(.promo-game-item .btn-group .btn) { border: 0px solid #fff !important; border-radius: 8px; background-color: #PRIMARY_COLOR#60 !important; color: #fff !important; }
        .btn-default:not(.promo-game-item .btn-group .btn):hover, .btn-default:not(.promo-game-item .btn-group .btn):focus, .btn-default:not(.promo-game-item .btn-group .btn):active { border: 0px solid #1e4f8700 !important; background-color: #PRIMARY_COLOR# !important; color: #fff !important; }
        /* Promo Game Server Switcher Segmented Control */
        .promo-game-item .btn-group, .promo-game-item .btn-group-xs { display: inline-flex !important; align-items: center !important; background: rgba(255, 255, 255, 0.06) !important; border: 1px solid rgba(255, 255, 255, 0.1) !important; border-radius: 7px !important; padding: 2px !important; gap: 2px !important; margin-top: 2px !important; margin-bottom: 8px !important; vertical-align: middle !important; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25) !important; flex-wrap: nowrap !important; }
        .promo-game-item .btn-group .btn, .promo-game-item .btn-group-xs > .btn { display: inline-flex !important; align-items: center !important; justify-content: center !important; float: none !important; height: 22px !important; min-height: 22px !important; max-height: 22px !important; padding: 0 8px !important; font-size: 11px !important; font-weight: 600 !important; letter-spacing: 0.3px !important; line-height: 1 !important; border-radius: 5px !important; border: none !important; margin: 0 !important; cursor: pointer !important; transition: all 0.15s ease !important; outline: none !important; box-shadow: none !important; white-space: nowrap !important; }
        .promo-game-item .btn-group .btn.btn-gray, .promo-game-item .btn-group .btn:not(.btn-primary) { background: transparent !important; color: var(--fxn-theme-text-color, #9ca3af) !important; opacity: 0.82 !important; }
        .promo-game-item .btn-group .btn.btn-gray:hover, .promo-game-item .btn-group .btn:not(.btn-primary):hover { background: rgba(255, 255, 255, 0.12) !important; color: #ffffff !important; opacity: 1 !important; }
        .promo-game-item .btn-group .btn.btn-primary, .promo-game-item .btn-group .btn.active { background: var(--fxn-active, var(--fxn-accent, #ACCENT_COLOR#)) !important; color: #ffffff !important; opacity: 1 !important; font-weight: 700 !important; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35) !important; }
        .block-info { color: #ffffffd9 !important; }
        .navbar-form .form-control { background-color: transparent !important; }
        .logo-color, .footer-block-als { filter: brightness(0) invert(1) !important; }
        .nav-abc ul .active a, .nav-abc ul .active a:hover, .nav-abc ul .active a:focus { text-decoration: none; cursor: default; color: #ACCENT_COLOR# !important; }
        a:focus { text-decoration: none; cursor: default; color: #fff !important; }
        .list-inline>li:after { content: " ·"; color: #919191; }
        .media-user.style-circle.online .avatar-photo:after, .media-user.style-circle.online .avatar-photo::after { background: #20ff00 !important; border: 3px solid rgba(0, 0, 0, 0.34) !important; }
        .media-user.style-circle:not(.online) .avatar-photo:after, .media-user.style-circle:not(.online) .avatar-photo::after, .media-user.style-circle.offline .avatar-photo:after, .media-user.style-circle.offline .avatar-photo::after { background: #71717a !important; border: 3px solid rgba(0, 0, 0, 0.34) !important; }
        .counter-list-wide { padding-bottom: 20px; padding-top: 20px; }
        .dropdown-menu>li+li, .dropdown-menu .dropdown-menu>li { border-top: #6a6a6a70 1px solid !important; border: 0px; }
        .dropdown-menu>li:first-child>a { border-radius: 8px 8px 0 0; }
        .dropdown-menu>li:last-child>a { border-radius: 0 0 8px 8px; }
        .navbar-nav>li>.dropdown-menu, .dropdown-menu, .nav-tabs .dropdown-menu { border-radius: 8px; }
        .navbar-default .navbar-nav>li>a:not(#foxenButton) { color: #TEXT_COLOR# !important; }
        .navbar-default .navbar-nav>li>a:not(#foxenButton):hover, .navbar-default .navbar-nav>li>a:not(#foxenButton):focus { color: #ddd !important; }
        #foxenButton { color: var(--fxn-btn-color, var(--fxn-accent, #c026d3)) !important; }
        #foxenButton::before { background: var(--fxn-btn-color, var(--fxn-accent, #c026d3)) !important; }
        .ajax-alert { border-radius: 10px; }
        .offer-tc-container { border-top: #ff0000 0px solid !important; }
        .tc:not(.tc-selling):not(.tc-finance) .tc-item>div { border-top: #505050 1px solid !important; }
        .review-container { border-top: #505050 1px solid !important; }
        a:hover { color: #ACCENT_COLOR# !important; text-decoration: underline; }
        a.tc-item:hover, a.tc-item:hover div, a.tc-item:hover .tc-desc-text, a.tc-item:hover .tc-server { color: #TEXT_COLOR# !important; text-decoration: none; }
        .panel, .bg-light-style .panel { background-color: #423e3e !important; }
        .contact-item:hover { background: #4040956b !important; }
        a { color: #LINK_COLOR#; text-decoration: none; }
        .panel-default>.panel-heading { background-color: #292929 !important; border-color: #2d2d2d61 !important; color: #ddd !important; }
        .tc.table-hover .tc-item:not(.fxn-has-banner), .bg-light-style .tc.table-hover .tc-item:not(.fxn-has-banner) { background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; }
        .chat-not-selected .chat-message-container { border-top: 0px solid #fff !important; border-bottom: 0px solid #fff !important; }
        .chat-message-container { border-left: 0px solid #fff !important; border-right: 0px solid #fff !important; }
        .dropdown-menu>li>a:hover, .dropdown-menu>li>a:focus { color: #fff !important; background-color: #292828 !important; }
        .navbar-nav>li>.dropdown-menu>.active>a { background: #LINK_COLOR#85 !important; color: #fff !important; }
        .navbar-nav>li>.dropdown-menu>.active>a:hover { background: #LINK_COLOR#b5 !important; }
        .navbar-default .navbar-nav>.open>a, .navbar-default .navbar-nav>.open>a:hover, .navbar-default .navbar-nav>.open>a:focus { color: #LINK_COLOR# !important; }
        .btn-default:active, .btn-default.active, .open>.btn-default.dropdown-toggle { color: #4384d0 !important; background-color: #ff6c1130 !important; border-color: red !important; }
        .contact-item-message { color: #ffffff73 !important; }
        .contact-item.active { background: #6f6dff90 !important; color: #ffffffd4 !important; }
        .contact-item.active:hover, .contact-item.active:focus { background: #6f6dffb5 !important; }
        .contact-item.unread { background: #ff9d00a1 !important; }
        .contact-item.unread, .contact-item.unread .contact-item-message { color: #ffffffd4 !important; }
        .chat-form, .chat-form form { display: flex !important; align-items: center !important; gap: 6px !important; }
    .chat-form .chat-form-attach, .chat-form .fxn-ai-toggle-cell, .chat-form .fxn-chat-translate-cell, .chat-form .fxn-tpl-popover-cell, .chat-form .chat-form-btn { display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 6px !important; margin: 0 !important; padding: 0 !important; }
        .chat-form { border: #8924b100 0px solid !important; }
        .chat-form-input .form-control, .chat-form-input .hiddendiv { padding: 10px 12px !important; background-color: rgba(255, 255, 255, 0.055) !important; border: 1px solid rgba(255, 255, 255, 0.14) !important; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10) !important; border-radius: 14px !important; }
        .badge { display: inline-block; min-width: 20px; padding: 3px 5px 5px; font-size: 12px; font-weight: 500; color: #fff !important; line-height: 12px; vertical-align: middle; white-space: nowrap; text-align: center; background-color: #0b0b0b55 !important; border-radius: 10px; }
        .payment-card, .bg-light-style .payment-card { background: #0009 !important; padding: 20px; border-radius: 10px; margin: 12px 0; }
        .form-control, .bg-light-style .form-control { border: 1px solid rgba(255,255,255,0.15) !important; background-color: #060606 !important; color: #TEXT_COLOR# !important; border-radius: 10px; }
        .review-item-answer { display: inline-block; padding: 15px; background: #0f0f0f !important; border-radius: 10px; position: relative; color: #fff !important; }
        .setting-item .btn-gray { background-color: #LINK_COLOR# !important; color: #fff !important; border-radius: 8px; }
        .setting-item .btn-gray:hover, .setting-item .btn-gray:focus, .setting-item .btn-gray:active { background-color: #244f81 !important; color: #fff !important; }
        p { color: #ffffffd9 !important; }
        .btn-success { border-radius: 8px; border: 0px !important; }
        .drop-area { background-color: #1e1e1e !important; border-radius: 8px; color: #d3d3d3 !important; border: 1px solid #0f0f0f !important; }
        .drop-area.hover { background-color: #323232 !important; }
        .drop-area.error { background: #ff3434c7 !important; border: #f00 !important; color: #TEXT_COLOR# !important; }
        .btn-info { border-radius: 8px; background-color: #11a8d5 !important; border: 0px !important; margin-right: 5px; }
        .btn-warning { border-radius: 8px; background-color: #ffa002 !important; border: 0px !important; }
        .details, .form-narrow, .bg-light-style .details, .bg-light-style .form-narrow { background-color: #0009 !important; padding: 20px; margin-bottom: 20px; border-radius: 10px; }
        .form-narrow .btn-block, .form-narrow .form-control, .form-narrow .input-group { background-color: #0f0f0f !important; border-radius: 8px; }
        .nav-tabs>li.active>a, .nav-tabs>li.active>a:hover, .nav-tabs>li.active>a:focus { color: #fff !important; background-color: transparent !important; }
        .nav-tabs>li>a { color: #b5b5b5 !important; }
        .lot-fields-multilingual .nav-tabs a { color: #b5b5b5 !important; }
        table.table-clickable tbody tr a { color: #14e6a4 !important; text-decoration: none; }
        table.table-clickable tbody tr a:hover { color: #fff !important; text-decoration: underline; }
        .caret { color: #888 !important; }
        .sort::after { color: #555 !important; }
        .bootstrap-select.form-control, .bootstrap-select.btn-group { background: transparent !important; background-color: transparent !important; border: none !important; padding: 0 !important; box-shadow: none !important; height: auto !important; }
        .bootstrap-select > .btn.dropdown-toggle, .bootstrap-select > .dropdown-toggle, .bootstrap-select .btn.btn-default.dropdown-toggle, .form-narrow .bootstrap-select .btn.dropdown-toggle, .form-narrow .bootstrap-select > .btn { background: #141414 !important; background-color: #141414 !important; border: 1px solid rgba(255, 255, 255, 0.15) !important; border-radius: 10px !important; color: #TEXT_COLOR# !important; box-shadow: none !important; padding: 9px 14px !important; min-height: 42px !important; display: flex !important; align-items: center !important; justify-content: space-between !important; width: 100% !important; transition: border-color 0.15s, background-color 0.15s !important; }
        .bootstrap-select > .btn.dropdown-toggle:hover, .bootstrap-select > .btn.dropdown-toggle:focus, .bootstrap-select > .btn.dropdown-toggle:active, .open > .bootstrap-select > .btn.dropdown-toggle, .open > .bootstrap-select > .btn { background: #1c1c1c !important; background-color: #1c1c1c !important; border-color: rgba(255, 255, 255, 0.3) !important; color: #fff !important; }
        .open > .bootstrap-select > .btn.dropdown-toggle, .bootstrap-select.open > .btn.dropdown-toggle { border-color: #PRIMARY_COLOR# !important; }
        .bootstrap-select .dropdown-toggle .filter-option { background: transparent !important; background-color: transparent !important; border: 0px !important; color: #TEXT_COLOR# !important; text-align: left !important; display: block !important; width: 100% !important; min-width: 0 !important; overflow: hidden !important; }
        .bootstrap-select .dropdown-toggle .filter-option-inner, .bootstrap-select .dropdown-toggle .filter-option-inner-inner { width: 100% !important; min-width: 0 !important; display: block !important; }
        .bootstrap-select .dropdown-toggle .payment, .payment { width: 100% !important; display: flex !important; flex-wrap: nowrap !important; align-items: center !important; justify-content: space-between !important; gap: 12px !important; padding-right: 18px !important; box-sizing: border-box !important; }
        .payment .payment-title { flex: 1 1 auto !important; width: auto !important; min-width: 0 !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; color: #fff !important; font-weight: 500 !important; text-align: left !important; }
        .payment .payment-value { flex: 0 0 auto !important; width: auto !important; white-space: nowrap !important; text-align: right !important; margin-left: auto !important; font-weight: 700 !important; color: #ffffff !important; }
        .bootstrap-select .dropdown-toggle .caret, .bootstrap-select .dropdown-toggle .bs-caret, .bootstrap-select .dropdown-toggle span.caret { color: #ffffffaa !important; border-top-color: #ffffffaa !important; margin-left: auto !important; flex-shrink: 0 !important; }
        .has-feedback .form-control { border-radius: 8px; }
        .withdraw-box .slave { background-color: #303030 !important; border-radius: 8px; }
        .withdraw-box .slave:hover { background-color: #3e3e3e !important; border-radius: 8px; }
        .input-group .form-control:first-child, .input-group-addon:first-child, .input-group-btn:first-child>.btn, .input-group-btn:first-child>.btn-group>.btn, .input-group-btn:first-child>.dropdown-toggle, .input-group-btn:last-child>.btn:not(:last-child):not(.dropdown-toggle), .input-group-btn:last-child>.btn-group:not(:last-child)>.btn { border-radius: 10px 0 0 10px; }
        .btn-default.dropdown-toggle { color: #fff !important; border: 0px !important; background-color: #PRIMARY_COLOR# !important; }
        .btn-default.dropdown-toggle:hover, .btn-default.dropdown-toggle:focus, .btn-default.dropdown-toggle:active, .btn-default.dropdown-toggle:active:hover, .open>.btn-default.dropdown-toggle, .open>.btn-default.dropdown-toggle:hover, .open>.btn-default.dropdown-toggle:focus, .open>.btn-default.dropdown-toggle:active { color: #fff !important; border: 0px !important; background-color: #1a3d6e !important; }
        .chat-header .chat-header-controls > a,
        .chat-header .chat-header-controls > button,
        .chat-header .chat-header-controls .btn,
        .chat-header .chat-header-controls .btn.btn-gray,
        .chat-header .chat-header-controls .btn.btn-default,
        .chat-header .chat-header-controls .btn.btn-default.dropdown-toggle,
        .chat-header .chat-header-controls .fxn-search-toggle,
        .chat-header .chat-header-controls .dropdown > button,
        .chat-header .chat-header-controls .dropdown > .btn,
        .chat-header .chat-header-controls .notice-button-container > button,
        .chat-header .chat-header-controls .notice-button-container > .btn,
        .chat-header .chat-header-controls #fxnMobDetailToggleBtn {
            width: 32px !important; min-width: 32px !important; max-width: 32px !important;
            height: 32px !important; min-height: 32px !important; max-height: 32px !important;
            border-radius: 9px !important;
            background: rgba(255, 255, 255, 0.08) !important;
            background-color: rgba(255, 255, 255, 0.08) !important;
            backdrop-filter: blur(10px) saturate(140%) !important;
            -webkit-backdrop-filter: blur(10px) saturate(140%) !important;
            border: 1px solid rgba(255, 255, 255, 0.14) !important;
            color: #f4f4f5 !important;
            box-shadow: none !important;
            padding: 0 !important; margin: 0 !important;
            display: inline-flex !important; align-items: center !important; justify-content: center !important;
        }
        .chat-header .chat-header-controls > a:hover,
        .chat-header .chat-header-controls > button:hover,
        .chat-header .chat-header-controls .btn:hover,
        .chat-header .chat-header-controls .btn.btn-gray:hover,
        .chat-header .chat-header-controls .btn.btn-default:hover,
        .chat-header .chat-header-controls .btn.btn-default.dropdown-toggle:hover,
        .chat-header .chat-header-controls .open > .btn.dropdown-toggle,
        .chat-header .chat-header-controls .fxn-search-toggle:hover,
        .chat-header .chat-header-controls .dropdown > button:hover,
        .chat-header .chat-header-controls .notice-button-container > button:hover,
        .chat-header .chat-header-controls .notice-button-container > .btn:hover,
        .chat-header .chat-header-controls #fxnMobDetailToggleBtn:hover {
            background: rgba(255, 255, 255, 0.16) !important;
            background-color: rgba(255, 255, 255, 0.16) !important;
            border-color: rgba(255, 255, 255, 0.26) !important;
            color: #ffffff !important;
        }
        @media (min-width: 992px) {
            .chat-header .chat-header-controls #fxnMobDetailToggleBtn,
            #fxnMobDetailToggleBtn {
                display: none !important;
            }
        }
        .form-control[disabled], .form-control[readonly], fieldset[disabled] .form-control { background-color: #484343 !important; }
        .bootstrap-select .dropdown-menu { background-color: #0f0f0f !important; border: 1px solid rgba(255, 255, 255, 0.15) !important; border-radius: 10px !important; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6) !important; padding: 6px 0 !important; overflow: hidden !important; }
        .bootstrap-select .dropdown-menu>li>a { color: #d0d0d0 !important; padding: 9px 16px !important; transition: background 0.15s, color 0.15s !important; }
        .bootstrap-select .dropdown-menu>li>a:hover, .bootstrap-select .dropdown-menu>li>a:focus { background-color: rgba(255, 255, 255, 0.08) !important; color: #ffffff !important; }
        .bootstrap-select .dropdown-menu>.active>a, .bootstrap-select .dropdown-menu>.active>a:hover, .bootstrap-select .dropdown-menu>.active>a:focus { background-color: #PRIMARY_COLOR#40 !important; color: #ffffff !important; }
        .chat-header { border: #bd59be00 0px solid !important; }
        .form-inline .form-control { background-color: #0f0f0f !important; border-radius: 8px; }
        .chat-contacts, .chat-detail, .chat-bookmarks { background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; border: #fff 0px solid !important; }
        .chat:has(~ .chat-detail), .chat-contacts:not(.chat-full *):not(.chat-full) { border-radius: 10px 0 0 10px; }
        .chat:has(~ .chat-detail) ~ .chat-detail, .chat-detail:not(.chat-full *):not(.chat-full) { border-radius: 0 10px 10px 0; }
        .chat:not(.chat-full):not(:has(~ .chat-detail)) { border-radius: var(--fxn-chat-border-radius, 14px) !important; }
        .chat, .chat-full .chat { background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; }
        .chat-full, .chat-full.chat-bookmarks-nonempty { border-radius: var(--fxn-chat-border-radius, 16px) !important; overflow: hidden !important; box-shadow: var(--fxn-chat-box-shadow, none) !important; }
        .chat-full .chat, .chat-full.chat-bookmarks-nonempty .chat, .chat-contacts ~ .chat, .chat-contacts + .chat, .chat:has(~ .chat-detail), .chat:has(~ .chat-detail-list), body.funpay-redesigned .chat-full .chat, body.funpay-redesigned .chat-contacts ~ .chat, body.funpay-redesigned .chat:has(~ .chat-detail), body.funpay-redesigned .chat:has(~ .chat-detail-list) { box-shadow: none !important; border: none !important; border-left: none !important; border-right: none !important; border-top: none !important; border-bottom: none !important; outline: none !important; }
        .chat-full .chat, .chat-full .chat-contacts, .chat-full .chat-detail, .chat-full .chat-bookmarks, .chat-full .chat-header, .chat-full .chat-full-header, .chat-full.chat-bookmarks-nonempty .chat, .chat-full.chat-bookmarks-nonempty .chat-contacts, .chat-full.chat-bookmarks-nonempty .chat-detail, .chat-full.chat-bookmarks-nonempty .chat-bookmarks { border-radius: 0 !important; }
        .contact-item { border-bottom: #fff 0px !important; }
        .chat-full-header { border-bottom: #fff 0px solid !important; }
        .chat-full .chat { border-bottom: 0px solid transparent !important; }
        .chat { border-top: 0px solid #fff !important; border-bottom: 0px solid transparent !important; }
        .alert-info { background-color: #709fdc3b !important; border-color: #709fdc !important; color: #fff !important; border-radius: 8px; }
        .alert-info, .alert-info .chat-msg-text, .alert-info .chat-msg-text * { color: #fff !important; }
        .alert-info a, .alert-info .chat-msg-text a { color: #LINK_COLOR# !important; }
        .fa-exclamation-circle:before { filter: brightness(0) invert(1); }
        .chat-message-list-date .inside { background-color: #0f0f0f !important; color: #fff !important; border-radius: 8px; }
        .custom-scroll::-webkit-scrollbar, .chat-message-list::-webkit-scrollbar, .chat-empty::-webkit-scrollbar, .chat-form-input .form-control::-webkit-scrollbar, .chat-form-input .hiddendiv::-webkit-scrollbar { background: #e600ff00; width: 5px; height: 10px; }
        .custom-scroll::-webkit-scrollbar-thumb, .chat-message-list::-webkit-scrollbar-thumb, .chat-empty::-webkit-scrollbar-thumb, .chat-form-input .form-control::-webkit-scrollbar-thumb, .chat-form-input .hiddendiv::-webkit-scrollbar-thumb { background: #1f1f2090; }
        .chat-form-input .form-control, .chat-form-input .hiddendiv { transform: none !important; }
        .form-inline .form-control { background-color: #171718 !important; border-radius: 10px; }
        .theme-select { color: #d3cfc9 !important; background-color: #181a1b !important; background-image: none; border-color: #383c3f !important; box-shadow: #00000012 0 1px 1px inset; }
    `;

    let themedCss = baseCss
        .replace(/#PRIMARY_COLOR#60/gi, `${settings.bgColor1}60`)
        .replace(/#LINK_COLOR#85/gi, `${settings.linkColor}85`)
        .replace(/#LINK_COLOR#b5/gi, `${settings.linkColor}b5`)
        .replace(/#ff6d15/gi, `var(--fxn-theme-primary-color, ${settings.bgColor1})`)
        .replace(/#PRIMARY_COLOR#/gi, `var(--fxn-theme-primary-color, ${settings.bgColor1})`)
        .replace(/#f4cf78/gi, `var(--fxn-theme-accent-color, ${settings.bgColor2})`)
        .replace(/#ACCENT_COLOR#/gi, `var(--fxn-theme-accent-color, ${settings.bgColor2})`)
        .replace(/#f0f0f0/gi, `var(--fxn-theme-text-color, ${settings.textColor})`)
        .replace(/#TEXT_COLOR#/gi, `var(--fxn-theme-text-color, ${settings.textColor})`)
        .replace(/#2d6bb3/gi, `var(--fxn-theme-link-color, ${settings.linkColor})`)
        .replace(/#LINK_COLOR#/gi, `var(--fxn-theme-link-color, ${settings.linkColor})`);

    themedCss = themedCss.replace(/border-radius: \d+px/g, `border-radius: var(--fxn-theme-border-radius, ${settings.borderRadius}px)`);

    if (settings.enableCircleCustomization) {
        let circleCss = `.cd-container .cd, .corner-cd, .profile-cover-img {
            transition: transform 0.3s ease, filter 0.3s ease, opacity 0.3s ease;
            transform: scale(${settings.circleSize / 100});
            filter: blur(${settings.circleBlur}px);
            opacity: ${settings.circleOpacity / 100};
        }`;
        if (!settings.showCircles) {
            circleCss += ` .cd-container { display: none !important; }`;
        }
        themedCss += circleCss;
    }

    if (settings.enableImprovedSeparators) {
        themedCss += `
            .tc:not(.tc-selling):not(.tc-finance) .tc-item > div {
                position: relative;
                border-top: none !important;
            }
            .tc:not(.tc-selling):not(.tc-finance) .tc-item > div::before {
                content: "";
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 1px;
                background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.22) 20%, rgba(255, 255, 255, 0.38) 50%, rgba(255, 255, 255, 0.22) 80%, transparent 100%) !important;
                filter: blur(1px);
                box-shadow: 0 0 8px rgba(255, 255, 255, 0.16);
                pointer-events: none;
            }
            .dropdown-menu>li+li, .dropdown-menu .dropdown-menu>li {
                border-top: none !important;
                position: relative;
            }
            .dropdown-menu>li+li::before, .dropdown-menu .dropdown-menu>li::before {
                content: "";
                position: absolute;
                top: 0;
                left: 8px;
                right: 8px;
                height: 1px;
                background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.22) 20%, rgba(255, 255, 255, 0.38) 50%, rgba(255, 255, 255, 0.22) 80%, transparent 100%) !important;
                filter: blur(1px);
                box-shadow: 0 0 8px rgba(255, 255, 255, 0.16);
                pointer-events: none;
            }
            #header .dropdown-menu > li::before,
            #header .dropdown-menu > li + li::before,
            #header .dropdown-menu .dropdown-menu > li::before {
                content: none !important;
                display: none !important;
            }
        `;
    }

    if (settings.enableGlassmorphism) {
        const opVal = (settings.containerBgOpacity !== undefined && parseFloat(settings.containerBgOpacity) < 1)
            ? parseFloat(settings.containerBgOpacity)
            : 0.75;
        const glassBg = hexToRgba(settings.containerBgColor || '#0b0b0b', opVal);
        const safeBlur = Math.min(30, Math.max(2, parseInt(settings.glassmorphismBlur, 10) || 12));
        themedCss += `
            #header, header, .bg-light-style #header, .bg-light-color #header {
                background: transparent !important;
                background-color: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: none !important;
                border-color: transparent !important;
                box-shadow: none !important;
            }
            #header nav.navbar,
            #header nav.navbar.navbar-default {
                background: transparent !important;
                background-color: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: 1px solid rgba(255, 255, 255, 0.12) !important;
            }
            #header nav.navbar::before,
            #header nav.navbar.navbar-default::before {
                background: ${glassBg} !important;
                background-color: ${glassBg} !important;
                backdrop-filter: blur(var(--fxn-theme-glass-blur, ${safeBlur}px)) saturate(150%) !important;
                -webkit-backdrop-filter: blur(var(--fxn-theme-glass-blur, ${safeBlur}px)) saturate(150%) !important;
            }
            #header .container,
            #header .navbar-header,
            #header .navbar-collapse:not(.in):not(.collapsing) {
                background: transparent !important;
                background-color: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: none !important;
                border-color: transparent !important;
                box-shadow: none !important;
            }
            .offer, 
            .fxn-lot-banner-side-panel,
            .fxn-offer-pencil-dropdown,
            .fxn-nav-search-popover,
            .fxn-nav-activity-menu,
            .tc:not(.offer .tc), 
            .content-with-cd-wide, 
            .content-with-cd-narrow, 
            .modal-content, 
            .chat-contacts, 
            .chat-detail, 
            .chat, 
            .chat-full .chat,
            .chat-bookmarks,
            .chat-full,
            .fxn-chat-translate-banner,
            .dropdown-menu, 
            .navbar-collapse.no-transition.collapse.in,
            .navbar-collapse.in,
            #header .navbar-collapse.in,
            #header .navbar-collapse.collapsing,
            #header #navbar.in,
            #header #navbar.collapsing,
            #fp-rmthub-drop,
            .fp-rmthub-drop,
            .panel, 
            .payment-card, 
            .details, 
            .form-narrow, 
            .user-card,
            .bootstrap-select > .btn.dropdown-toggle,
            .fxn-peek-panel,
            .foxen-stats-container,
            .fp-stat-card,
            .fp-stats-card,
            .fxn-fin-card,
            .fxn-fin-block,
            .fxn-fin-modal,
            .fxn-profile-card,
            .container.profile-header.fxn-profile-card {
                background: ${glassBg} !important;
                background-color: ${glassBg} !important;
                backdrop-filter: blur(var(--fxn-theme-glass-blur, ${safeBlur}px)) saturate(140%) !important;
                -webkit-backdrop-filter: blur(var(--fxn-theme-glass-blur, ${safeBlur}px)) saturate(140%) !important;
                border: 1px solid rgba(255, 255, 255, 0.08) !important;
                border-radius: var(--fxn-theme-border-radius, 10px) !important;
                isolation: isolate !important;
            }
            .offer .tc,
            .offer .tc.table-hover,
            .tc .tc-header,
            .tc .tc-item:not(.fxn-has-banner),
            .tc.table-hover .tc-item:not(.fxn-has-banner),
            .bg-light-style .tc.table-hover .tc-item:not(.fxn-has-banner) {
                background: transparent !important;
                background-color: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
            }
            .tc.table-hover .tc-item:hover,
            .tc.table-hover a.tc-item:hover {
                background-color: rgba(255, 255, 255, 0.06) !important;
            }
            .fxn-order-glass-layer {
                background: ${glassBg} !important;
                background-color: ${glassBg} !important;
                backdrop-filter: blur(var(--fxn-theme-glass-blur, ${safeBlur}px)) saturate(135%) !important;
                -webkit-backdrop-filter: blur(var(--fxn-theme-glass-blur, ${safeBlur}px)) saturate(135%) !important;
            }
            .content-with-cd:not(.content-with-cd-wide):not(.content-with-cd-narrow),
            .counter-list,
            .counter-list-wide {
                background: transparent !important;
                background-color: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border: none !important;
                box-shadow: none !important;
            }
        `;
    }

    if (settings.enableCustomScrollbar) {
        themedCss += `
            ::-webkit-scrollbar {
                width: ${settings.scrollbarWidth}px;
            }
            ::-webkit-scrollbar-track {
                background: ${settings.scrollbarTrackColor};
            }
            ::-webkit-scrollbar-thumb {
                background: ${settings.scrollbarThumbColor};
                border-radius: ${settings.scrollbarWidth}px;
            }
            ::-webkit-scrollbar-thumb:hover {
                background: ${settings.scrollbarThumbColor}CC; 
            }
        `;
    }

    if (settings.headerPosition === 'bottom') {
        themedCss += `
            body { padding-bottom: 65px !important; padding-top: 0 !important; }
            #header { top: auto !important; bottom: 0 !important; border-top: 1px solid #e4e4e4; border-bottom: none !important; position: fixed; width: 100%; z-index: 1040; }
            .navbar-default { border-color: rgba(0,0,0,0) !important; }
            #header .navbar-default { border-top: 1px solid #e4e4e466; border-bottom: none !important; }
            #header .dropup .dropdown-menu, #header .dropdown-menu { top: auto !important; bottom: calc(100% - 1px); margin-top: 0; margin-bottom: 7px; box-shadow: 0 -4px 12px rgba(0,0,0,.175); }
            .navbar-form .dropdown-autocomplete { top: auto !important; bottom: 100% !important; border-bottom: none !important; border-top: 1px solid #e4e4e4 !important; box-shadow: 0 -4px 12px rgba(0,0,0,.175); border-radius: 4px 4px 0 0; }
            @media (max-width: 991px) {
                #navbar.in, #navbar.collapsing { top: auto; bottom: 100%; position: absolute; right: 1px; left: auto; width: 240px; margin-bottom: 12px; border-radius: 4px; }
                .navbar-collapse { max-height: calc(100vh - 80px); }
            }
        `;
    }

    // Universal anti-flicker: disable underlying page backdrop-filter while transparent Foxen popup is open
    themedCss += `
        html body.fxn-popup-transparent-open > :not(.foxen-popup):not(.fxn-popup):not(#foxen-popup),
        html body.fxn-popup-transparent-open > :not(.foxen-popup):not(.fxn-popup):not(#foxen-popup) *,
        html body.fxn-popup-transparent-open > :not(.foxen-popup):not(.fxn-popup):not(#foxen-popup) *::before,
        html body.fxn-popup-transparent-open > :not(.foxen-popup):not(.fxn-popup):not(#foxen-popup) *::after,
        html body.fxn-popup-transparent-open #header,
        html body.fxn-popup-transparent-open #header *,
        html body.fxn-popup-transparent-open #header *::before,
        html body.fxn-popup-transparent-open #header *::after,
        html body.fxn-popup-transparent-open #content,
        html body.fxn-popup-transparent-open #content *,
        html body.fxn-popup-transparent-open #content *::before,
        html body.fxn-popup-transparent-open #content *::after {
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
        }
    `;

    return themedCss;
}

function isAnimatedBackground(bgImage, isExplicitAnim = false) {
    if (isExplicitAnim) return true;
    if (!bgImage) return false;
    const s = String(bgImage).toLowerCase();
    return s.startsWith('data:image/gif') ||
           s.includes('image/gif') ||
           s.includes('.gif') ||
           s.includes('r0lgod') || // GIF89a base64
           s.includes('r0lht2') || // GIF87a base64
           s.includes('base64,r0l') ||
           s.includes('image/webp') ||
           s.includes('.webp') ||
           s.includes('tenor.com') ||
           s.includes('giphy.com') ||
           s.includes('gfycat.com') ||
           s.includes('blob:');
}

async function migrateBgImageStorage() {
    try {
        const ext = typeof browser !== 'undefined' ? browser : chrome;
        const data = await ext.storage.local.get(['foxenTheme', 'foxenThemeBgImage', 'foxenThemeBgIsAnimated']);
        if (data.foxenTheme && data.foxenTheme.bgImage) {
            const bg = data.foxenTheme.bgImage;
            const isAnim = isAnimatedBackground(bg);
            const cleanedTheme = { ...data.foxenTheme };
            delete cleanedTheme.bgImage;
            await ext.storage.local.set({
                foxenThemeBgImage: bg,
                foxenThemeBgIsAnimated: isAnim,
                foxenTheme: cleanedTheme
            });
        }
    } catch (_) {}
}
migrateBgImageStorage();

async function applyCustomTheme() {
    const ext = typeof browser !== 'undefined' ? browser : chrome;
    const { enableCustomTheme = true, foxenTheme = {}, foxenThemeBgImage, foxenThemeBgIsAnimated, headerPositionBottom } = await ext.storage.local.get(['enableCustomTheme', 'foxenTheme', 'foxenThemeBgImage', 'foxenThemeBgIsAnimated', 'headerPositionBottom']);
    const isBottom = headerPositionBottom === true || foxenTheme.headerPosition === 'bottom';
    const bgImage = foxenThemeBgImage || foxenTheme.bgImage || null;
    let styleEl = document.getElementById('foxen-custom-theme');
    let overrideStyleEl = document.getElementById(THEME_OVERRIDE_STYLE_ID);
    const flashFixStyle = document.getElementById('foxen-flash-fix');
    const flashHideStyle = document.getElementById('foxen-flash-hide-style');

    // Контур тексту работает независимо от кастомной темы.
    applyFptTextOutline({ ...DEFAULT_THEME, ...foxenTheme, headerPosition: isBottom ? 'bottom' : 'top' });

    if (!enableCustomTheme) {
        try {
            sessionStorage.setItem('foxen_theme_enabled', '0');
            localStorage.setItem('foxen_theme_enabled', '0');
        } catch (_) {}
        document.documentElement.classList.remove('fxn-custom-theme-on');
        document.documentElement.classList.add('fxn-custom-theme-off');
        document.documentElement.classList.remove('fxn-animated-bg');
        if (document.body) document.body.classList.remove('fxn-animated-bg');
        const popup = document.querySelector('.foxen-popup');
        if (popup) popup.classList.remove('fxn-animated-bg');
        if (styleEl) styleEl.remove();
        const rootStyle = document.documentElement?.style;
        if (rootStyle) {
            rootStyle.removeProperty('--fxn-theme-container-bg');
            rootStyle.removeProperty('--fxn-theme-bg-filter');
            rootStyle.removeProperty('--fxn-theme-border-radius');
            rootStyle.removeProperty('--fxn-theme-text-color');
            rootStyle.removeProperty('--fxn-theme-accent-color');
            rootStyle.removeProperty('--fxn-theme-primary-color');
            rootStyle.removeProperty('--fxn-theme-link-color');
        }
        manageFontImports({font: 'Helvetica Neue'});
        if (!overrideStyleEl) {
            overrideStyleEl = document.createElement('style');
            overrideStyleEl.id = THEME_OVERRIDE_STYLE_ID;
            document.head.appendChild(overrideStyleEl);
        }
        overrideStyleEl.textContent = `
            .fp-stats-header h1, .stat-card-value, .detail-value { color: #111 !important; }
            .stat-card-label, .detail-label { color: #555 !important; }
        `;
        if (flashFixStyle) flashFixStyle.remove();
        if (flashHideStyle) flashHideStyle.remove();
        if (typeof fxnApplyThemeVars === 'function') {
            requestAnimationFrame(() => { try { fxnApplyThemeVars(); } catch (_) {} });
            setTimeout(() => { try { fxnApplyThemeVars(); } catch (_) {} }, 120);
            setTimeout(() => { try { fxnApplyThemeVars(); } catch (_) {} }, 400);
        }
        return;
    }
    
    if (overrideStyleEl) {
        overrideStyleEl.remove();
    }
    document.documentElement.classList.add('fxn-custom-theme-on');
    document.documentElement.classList.remove('fxn-custom-theme-off');

    const settings = { ...DEFAULT_THEME, ...foxenTheme, headerPosition: isBottom ? 'bottom' : 'top', bgImage };
    window._foxenThemeSettings = { ...settings, bgImage: null };

    const isAnim = isAnimatedBackground(settings.bgImage, !!foxenThemeBgIsAnimated);
    document.documentElement.classList.toggle('fxn-animated-bg', !!isAnim);
    if (document.body) document.body.classList.toggle('fxn-animated-bg', !!isAnim);
    const popup = document.querySelector('.foxen-popup');
    if (popup) popup.classList.toggle('fxn-animated-bg', !!isAnim);

    try {
        sessionStorage.setItem('foxen_theme_enabled', '1');
        localStorage.setItem('foxen_theme_enabled', '1');
        const cacheSettings = { ...settings };
        delete cacheSettings.bgImage; // Never store any bgImage in foxen_theme_cache
        const cacheStr = JSON.stringify(cacheSettings);
        sessionStorage.setItem('foxen_theme_cache', cacheStr);
        localStorage.setItem('foxen_theme_cache', cacheStr);
        const cleanBg = (typeof settings.bgImage === 'string') ? settings.bgImage.trim() : '';
        sessionStorage.setItem('foxen_has_custom_bg', cleanBg ? '1' : '0');
        localStorage.setItem('foxen_has_custom_bg', cleanBg ? '1' : '0');
        const canCacheBg = cleanBg && (/^https?:\/\//i.test(cleanBg) || cleanBg.length <= 524288);
        if (canCacheBg) {
            try { sessionStorage.setItem('foxen_bg_image_cache', cleanBg); } catch (_) { try { sessionStorage.removeItem('foxen_bg_image_cache'); } catch (__) {} }
            try { localStorage.setItem('foxen_bg_image_cache', cleanBg); } catch (_) { try { localStorage.removeItem('foxen_bg_image_cache'); } catch (__) {} }
        } else {
            try { sessionStorage.removeItem('foxen_bg_image_cache'); } catch (_) {}
            try { localStorage.removeItem('foxen_bg_image_cache'); } catch (_) {}
        }
    } catch (_) {}

    // Initialize root CSS variables for instantaneous zero-IPC updates
    const filterParts = [];
    if (settings.bgBlur && parseFloat(settings.bgBlur) > 0) filterParts.push(`blur(${settings.bgBlur}px)`);
    if (settings.bgBrightness !== undefined && parseFloat(settings.bgBrightness) !== 100) filterParts.push(`brightness(${settings.bgBrightness}%)`);
    let containerBgRgba = hexToRgba(settings.containerBgColor, settings.containerBgOpacity);
    if (settings.enableGlassmorphism) {
        const opVal = (settings.containerBgOpacity !== undefined && parseFloat(settings.containerBgOpacity) < 1)
            ? parseFloat(settings.containerBgOpacity)
            : 0.75;
        containerBgRgba = hexToRgba(settings.containerBgColor || '#0b0b0b', opVal);
    }

    const rootStyle = document.documentElement?.style;
    if (rootStyle) {
        rootStyle.setProperty('--fxn-theme-container-bg', containerBgRgba);
        rootStyle.setProperty('--fxn-theme-bg-filter', filterParts.length ? filterParts.join(' ') : 'none');
        rootStyle.setProperty('--fxn-theme-border-radius', `${settings.borderRadius ?? 8}px`);
        rootStyle.setProperty('--fxn-theme-text-color', settings.textColor || '#f0f0f0');
        rootStyle.setProperty('--fxn-theme-accent-color', settings.bgColor2 || '#f4cf78');
        rootStyle.setProperty('--fxn-theme-primary-color', settings.bgColor1 || '#ff6d15');
        rootStyle.setProperty('--fxn-theme-link-color', settings.linkColor || '#2d6bb3');
        const safeBlur = Math.min(30, Math.max(0, parseInt(settings.glassmorphismBlur, 10) || 12));
        rootStyle.setProperty('--fxn-theme-glass-blur', `${safeBlur}px`);

        const cachedAccent = (function() { try { return localStorage.getItem('foxen_accent_color') || sessionStorage.getItem('foxen_accent_color'); } catch (_) { return null; } })();
        const activeAccent = window.__foxenAccentColor || settings.bgColor2 || cachedAccent || '#c026d3';
        if (activeAccent) {
            rootStyle.setProperty('--fxn-theme-accent-color', activeAccent);
            rootStyle.setProperty('--fxn-accent', activeAccent);
            rootStyle.setProperty('--fp-accent', activeAccent);
            rootStyle.setProperty('--fxn-active', activeAccent);
            rootStyle.setProperty('--fxn-btn-color', activeAccent);
            const hb = document.getElementById('foxenButton');
            if (hb) hb.style.setProperty('color', activeAccent, 'important');
        }
    }
    document.documentElement.classList.toggle('fxn-glass-enabled', !!settings.enableGlassmorphism);
    if (document.body) document.body.classList.toggle('fxn-glass-enabled', !!settings.enableGlassmorphism);

    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'foxen-custom-theme';
        (document.head || document.documentElement).appendChild(styleEl);
    } else if (document.head && styleEl.parentNode !== document.head) {
        document.head.appendChild(styleEl);
    }

    manageFontImports(settings);
    let themeCss = getCustomThemeCss(settings);
    themeCss += ` body { visibility: visible !important; } `; 
    if (styleEl.textContent !== themeCss) {
        styleEl.textContent = themeCss;
    }
    if (flashFixStyle) flashFixStyle.remove();
    if (flashHideStyle) flashHideStyle.remove();
    try { applyHeaderPosition().catch(() => {}); } catch (_) {}
    // фон становится тёмным не мгновенно - пересчитываем палитру на след. кадрах
    if (typeof fxnApplyThemeVars === 'function') {
        requestAnimationFrame(() => { try { fxnApplyThemeVars(); } catch (_) {} });
        setTimeout(() => { try { fxnApplyThemeVars(); } catch (_) {} }, 120);
        setTimeout(() => { try { fxnApplyThemeVars(); } catch (_) {} }, 400);
    }
}

function updateCirclePreview() {
    const previewContainer = document.getElementById('circlePreviewContainer');
    const previewEl = document.getElementById('circlePreview');
    if (!previewEl || !previewContainer) return;

    const showEl = document.getElementById('showCircles');
    const show = showEl ? (showEl.checked ?? showEl.classList.contains('on')) : true;
    const size = document.getElementById('circleSize')?.value || 100;
    const opacity = document.getElementById('circleOpacity')?.value || 100;
    const blur = document.getElementById('circleBlur')?.value || 0;

    previewContainer.style.opacity = show ? '1' : '0.3';
    previewEl.style.transform = `scale(${size / 100})`;
    previewEl.style.opacity = opacity / 100;
    previewEl.style.filter = `blur(${blur}px)`;
}

async function updateThemePreview() {
    const ext = typeof browser !== 'undefined' ? browser : chrome;
    const { foxenTheme = {}, foxenThemeBgImage, foxenAccentColor, enableCustomTheme = true, enableRedesignedHomepage = true, headerPositionBottom } = await ext.storage.local.get(['foxenTheme', 'foxenThemeBgImage', 'foxenAccentColor', 'enableCustomTheme', 'enableRedesignedHomepage', 'headerPositionBottom']);
    const isBottom = headerPositionBottom === true || foxenTheme.headerPosition === 'bottom';
    const bgImage = foxenThemeBgImage || foxenTheme.bgImage || null;
    const activeAccent = foxenTheme.bgColor2 || foxenAccentColor || window.__foxenAccentColor || (function() { try { return localStorage.getItem('foxen_accent_color'); } catch(_) { return null; } })() || DEFAULT_THEME.bgColor2;
    const settings = { ...DEFAULT_THEME, ...foxenTheme, headerPosition: isBottom ? 'bottom' : 'top', bgColor2: activeAccent, bgImage };

    const setToggle = (id, val) => {
        const el = document.getElementById(id);
        if (!el) return;
        if ('checked' in el) el.checked = !!val;
        el.classList.toggle('on', !!val);
    };

    const setSwatch = (id, color) => {
        const el = document.getElementById(id);
        if (el && color) el.style.background = color;
    };

    setToggle('enableCustomThemeCheckbox', enableCustomTheme);
    setToggle('enableGlassmorphism', settings.enableGlassmorphism);
    setToggle('headerPositionBottom', isBottom);
    setToggle('enableCustomScrollbar', settings.enableCustomScrollbar);
    setToggle('enableImprovedSeparators', settings.enableImprovedSeparators);
    setToggle('enableRedesignedHomepage', enableRedesignedHomepage);
    setToggle('enableCircleCustomization', settings.enableCircleCustomization);
    setToggle('showCircles', settings.showCircles);

    setSwatch('themeBgColor1Swatch', settings.bgColor1);
    setSwatch('themeBgColor2Swatch', settings.bgColor2);
    setSwatch('themeContainerBgColorSwatch', settings.containerBgColor);
    setSwatch('themeTextColorSwatch', settings.textColor);
    setSwatch('themeLinkColorSwatch', settings.linkColor);

    const elements = {
        previewDiv: document.getElementById('bg-image-preview'),
        color1Input: document.getElementById('themeColor1') || document.getElementById('themeBgColor1'),
        color2Input: document.getElementById('themeColor2') || document.getElementById('themeBgColor2'),
        containerBgColorInput: document.getElementById('themeContainerBgColor'),
        textColorInput: document.getElementById('themeTextColor'),
        linkColorInput: document.getElementById('themeLinkColor'),
        fontSelect: document.getElementById('themeFont') || document.getElementById('themeFontSelect'),
        bgBlurSlider: document.getElementById('themeBgBlur'),
        bgBlurValue: document.getElementById('themeBgBlurValue'),
        bgBrightnessSlider: document.getElementById('themeBgBrightness'),
        bgBrightnessValue: document.getElementById('themeBgBrightnessValue'),
        containerBgOpacitySlider: document.getElementById('themeContainerBgOpacity'),
        containerBgOpacityValue: document.getElementById('themeContainerBgOpacityValue'),
        borderRadiusSlider: document.getElementById('themeBorderRadius'),
        borderRadiusValue: document.getElementById('themeBorderRadiusValue'),
        circleCustomizationControls: document.getElementById('circleCustomizationControls'),
        circleSize: document.getElementById('circleSize'),
        circleSizeValue: document.getElementById('circleSizeValue'),
        circleOpacity: document.getElementById('circleOpacity'),
        circleOpacityValue: document.getElementById('circleOpacityValue'),
        circleBlur: document.getElementById('circleBlur'),
        circleBlurValue: document.getElementById('circleBlurValue'),
        headerPositionSelect: document.getElementById('headerPositionSelect'),
        glassmorphismControls: document.getElementById('glassmorphismControls'),
        glassmorphismBlur: document.getElementById('glassmorphismBlur'),
        glassmorphismBlurValue: document.getElementById('glassmorphismBlurValue'),
        customScrollbarControls: document.getElementById('customScrollbarControls'),
        scrollbarThumbColor: document.getElementById('scrollbarThumbColor'),
        scrollbarTrackColor: document.getElementById('scrollbarTrackColor'),
        scrollbarWidth: document.getElementById('scrollbarWidth'),
        scrollbarWidthValue: document.getElementById('scrollbarWidthValue'),
        generatePaletteBtn: document.getElementById('generatePaletteBtn'),
    };

    if(elements.previewDiv) {
        if (settings.bgImage) {
            elements.previewDiv.style.backgroundImage = `url(${settings.bgImage})`;
            elements.previewDiv.textContent = '';
            if (elements.generatePaletteBtn) elements.generatePaletteBtn.disabled = false;
        } else {
            elements.previewDiv.style.backgroundImage = 'none';
            elements.previewDiv.textContent = 'Нет изображения';
            if (elements.generatePaletteBtn) elements.generatePaletteBtn.disabled = true;
        }
    }
    if(elements.color1Input) elements.color1Input.value = settings.bgColor1;
    if(elements.color2Input) elements.color2Input.value = settings.bgColor2;
    if(elements.containerBgColorInput) elements.containerBgColorInput.value = settings.containerBgColor;
    if(elements.textColorInput) elements.textColorInput.value = settings.textColor;
    if(elements.linkColorInput) elements.linkColorInput.value = settings.linkColor;
    if(elements.fontSelect) elements.fontSelect.value = settings.font;
    if(elements.bgBlurSlider) elements.bgBlurSlider.value = settings.bgBlur;
    if(elements.bgBlurValue) elements.bgBlurValue.textContent = `${settings.bgBlur}px`;
    if(elements.bgBrightnessSlider) elements.bgBrightnessSlider.value = settings.bgBrightness;
    if(elements.bgBrightnessValue) elements.bgBrightnessValue.textContent = `${settings.bgBrightness}%`;
    if(elements.containerBgOpacitySlider) elements.containerBgOpacitySlider.value = settings.containerBgOpacity * 100;
    if(elements.containerBgOpacityValue) elements.containerBgOpacityValue.textContent = `${Math.round(settings.containerBgOpacity * 100)}%`;
    if(elements.borderRadiusSlider) elements.borderRadiusSlider.value = settings.borderRadius;
    if(elements.borderRadiusValue) elements.borderRadiusValue.textContent = `${settings.borderRadius}px`;

    if (elements.circleCustomizationControls) elements.circleCustomizationControls.style.display = settings.enableCircleCustomization ? 'block' : 'none';
    if (elements.circleSize) elements.circleSize.value = settings.circleSize;
    if (elements.circleSizeValue) elements.circleSizeValue.textContent = `${settings.circleSize}%`;
    if (elements.circleOpacity) elements.circleOpacity.value = settings.circleOpacity;
    if (elements.circleOpacityValue) elements.circleOpacityValue.textContent = `${settings.circleOpacity}%`;
    if (elements.circleBlur) elements.circleBlur.value = settings.circleBlur;
    if (elements.circleBlurValue) elements.circleBlurValue.textContent = `${settings.circleBlur}px`;
    if(elements.headerPositionSelect) elements.headerPositionSelect.value = settings.headerPosition || 'top';

    if (elements.glassmorphismControls) elements.glassmorphismControls.style.display = settings.enableGlassmorphism ? 'flex' : 'none';
    if (elements.glassmorphismBlur) elements.glassmorphismBlur.value = settings.glassmorphismBlur;
    if (elements.glassmorphismBlurValue) elements.glassmorphismBlurValue.textContent = `${settings.glassmorphismBlur}px`;

    if (elements.customScrollbarControls) elements.customScrollbarControls.style.display = settings.enableCustomScrollbar ? 'block' : 'none';
    if (elements.scrollbarThumbColor) elements.scrollbarThumbColor.value = settings.scrollbarThumbColor;
    if (elements.scrollbarTrackColor) elements.scrollbarTrackColor.value = settings.scrollbarTrackColor;
    if (elements.scrollbarWidth) elements.scrollbarWidth.value = settings.scrollbarWidth;
    if (elements.scrollbarWidthValue) elements.scrollbarWidthValue.textContent = `${settings.scrollbarWidth}px`;

    updateCirclePreview();
    syncFptMenuControls();
    if (typeof window.updateFoxenAllSliders === 'function') {
        window.updateFoxenAllSliders(document.getElementById('theme') || document);
    }
}

function toggleThemeControls(disabled) {
    const controls = [
        'uploadBgImageBtn', 'removeBgImageBtn', 'bgImageInput',
        'themeColor1', 'themeColor2', 'themeContainerBgColor', 'themeTextColor', 'themeLinkColor',
        'themeFontSelect', 'themeBgBlur', 'themeBgBrightness', 'themeContainerBgOpacity', 'themeBorderRadius',
        'resetThemeBtn',
        'enableCircleCustomization', 'showCircles', 'circleSize', 'circleOpacity', 'circleBlur',
        'enableImprovedSeparators', 'headerPositionSelect', 'enableRedesignedHomepage',
        'enableGlassmorphism', 'glassmorphismBlur',
        'enableCustomScrollbar', 'scrollbarThumbColor', 'scrollbarTrackColor', 'scrollbarWidth',
        'generatePaletteBtn', 'randomizeThemeBtn', 'exportThemeBtn', 'importThemeBtn'
    ];
    controls.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = disabled;
    });

    const circleControlsContainer = document.getElementById('circleCustomizationControls');
    if (circleControlsContainer) {
        if (disabled) {
            circleControlsContainer.style.display = 'none';
        } else {
            const enableCirclesCheckbox = document.getElementById('enableCircleCustomization');
            circleControlsContainer.style.display = enableCirclesCheckbox.checked ? 'block' : 'none';
        }
    }
    const glassControls = document.getElementById('glassmorphismControls');
    const glassToggleEl = document.getElementById('enableGlassmorphism');
    const isGlassActive = glassToggleEl ? (glassToggleEl.checked || glassToggleEl.classList?.contains('on')) : false;
    if (glassControls) glassControls.style.display = (!disabled && isGlassActive) ? 'flex' : 'none';
    
    const scrollbarControls = document.getElementById('customScrollbarControls');
    if (scrollbarControls) scrollbarControls.style.display = (!disabled && document.getElementById('enableCustomScrollbar').checked) ? 'block' : 'none';
}

async function randomizeTheme() {
    const ext = typeof browser !== 'undefined' ? browser : chrome;
    const { foxenTheme: currentTheme = {} } = await ext.storage.local.get(['foxenTheme']);
    const randomHex = () => '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0');
    const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    const fontsWithDefault = ['Helvetica Neue', ...GOOGLE_FONTS];

    const randomTheme = {
        bgColor1: randomHex(),
        bgColor2: randomHex(),
        containerBgColor: randomHex(),
        containerBgOpacity: Math.random() * 0.8 + 0.2, 
        textColor: randomHex(),
        linkColor: randomHex(),
        font: fontsWithDefault[randomInt(0, fontsWithDefault.length - 1)],
        bgBlur: randomInt(0, 15),
        bgBrightness: randomInt(50, 120),
        borderRadius: randomInt(0, 25),
        enableCircleCustomization: Math.random() > 0.5,
        showCircles: Math.random() > 0.3,
        circleSize: randomInt(70, 130),
        circleOpacity: randomInt(20, 100),
        circleBlur: randomInt(0, 30),
        enableImprovedSeparators: Math.random() > 0.5,
        headerPosition: Math.random() > 0.5 ? 'top' : 'bottom',
        enableGlassmorphism: Math.random() > 0.5,
        glassmorphismBlur: randomInt(5, 20),
        enableCustomScrollbar: Math.random() > 0.5,
        scrollbarThumbColor: randomHex(),
        scrollbarTrackColor: randomHex(),
        scrollbarWidth: randomInt(4, 12)
    };

    delete randomTheme.bgImage;

    try {
        await ext.storage.local.set({ foxenTheme: randomTheme });
        await applyCustomTheme();
        await applyHeaderPosition();
        await updateThemePreview();
        showNotification('Тема рандомизирована! ✨');
    } catch (error) {
        console.error('Foxen: Error randomizing theme:', error);
        showNotification('Ошибка при рандомизации темы.', true);
    }
}

async function exportTheme() {
    const ext = typeof browser !== 'undefined' ? browser : chrome;
    const { foxenTheme = {}, foxenThemeBgImage, foxenUserProfile, fpCurrentUserInfo } = await ext.storage.local.get(['foxenTheme', 'foxenThemeBgImage', 'foxenUserProfile', 'fpCurrentUserInfo']);
    const bgImage = foxenThemeBgImage || foxenTheme.bgImage || null;

    let author = 'FoxenTeam';
    let foxenId = 'FX-000000';
    const uName = (foxenUserProfile?.username || fpCurrentUserInfo?.username || '').toLowerCase();
    const fId = String(foxenUserProfile?.foxen_id || '').toUpperCase();
    const uId = String(fpCurrentUserInfo?.userId || foxenUserProfile?.userId || '');
    const isVireon = uName === 'vireonshop' || uId === '15508026' || fId === 'FX-000001';
    const isSano = uName === 'sanosenpai' || uName === 'sanosenpay' || uId === '13781813' || fId === 'FX-000000';
    const isAdminOrOfficial = isVireon || isSano || uName === 'foxenteam' || !uName || foxenUserProfile?.is_admin || foxenUserProfile?.is_official;

    if (isVireon) {
        author = 'VireonShop';
        foxenId = 'FX-000001';
    } else if (isSano) {
        author = 'SanoSenpai';
        foxenId = 'FX-000000';
    } else if (isAdminOrOfficial) {
        author = 'FoxenTeam';
        foxenId = 'FX-000000';
    } else if (foxenUserProfile) {
        if (foxenUserProfile.username) author = foxenUserProfile.username;
        if (foxenUserProfile.foxen_id) foxenId = foxenUserProfile.foxen_id;
        else if (foxenUserProfile.userId) foxenId = `FX-${foxenUserProfile.userId}`;
    } else if (fpCurrentUserInfo?.userId) {
        author = fpCurrentUserInfo.username || author;
        foxenId = `FX-${fpCurrentUserInfo.userId}`;
    }

    const settingsToExport = {
        name: "Моя тема",
        author: author,
        foxen_id: foxenId,
        ...DEFAULT_THEME,
        ...foxenTheme,
        bgImage
    };

    const themeName = prompt("Введите название темы:", "Моя тема");
    if (!themeName || themeName.trim() === "") {
        return;
    }
    settingsToExport.name = themeName.trim();

    const fileName = `${themeName.trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '_')}.fptheme`;
    const fileContent = JSON.stringify(settingsToExport, null, 2);
    const blob = new Blob([fileContent], { type: 'application/json' });

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);

    showNotification(`Тема "${themeName}" экспортирована!`);
}

async function importThemeObject(importedTheme) {
    if (!importedTheme || typeof importedTheme !== 'object') {
        throw new Error("Неверный формат файла темы.");
    }
    const ext = typeof browser !== 'undefined' ? browser : chrome;

    // Извлечение палитры цветов (поддержка объектов с colors и плоских полей)
    const colors = importedTheme.colors || {};
    const bgColor1 = importedTheme.bgColor1 || colors.bgColor1 || DEFAULT_THEME.bgColor1;
    const bgColor2 = importedTheme.bgColor2 || colors.bgColor2 || DEFAULT_THEME.bgColor2;
    const containerBgColor = importedTheme.containerBgColor || colors.containerBgColor || DEFAULT_THEME.containerBgColor;
    const textColor = importedTheme.textColor || colors.textColor || DEFAULT_THEME.textColor;
    const linkColor = importedTheme.linkColor || colors.linkColor || DEFAULT_THEME.linkColor;

    const enableGlass = importedTheme.enableGlassmorphism !== undefined ? Boolean(importedTheme.enableGlassmorphism) : true;
    let containerOpacity = importedTheme.containerBgOpacity !== undefined ? parseFloat(importedTheme.containerBgOpacity) : (enableGlass ? 0.75 : 1);
    if (enableGlass && containerOpacity >= 1) {
        containerOpacity = 0.75;
    }

    // Базовые параметры оформления
    const baseTheme = {
        ...DEFAULT_THEME,
        enableCustomTheme: true,
        enableGlassmorphism: enableGlass,
        containerBgOpacity: containerOpacity,
        glassmorphismBlur: importedTheme.glassmorphismBlur !== undefined ? parseInt(importedTheme.glassmorphismBlur, 10) : 14,
        borderRadius: importedTheme.borderRadius !== undefined ? parseInt(importedTheme.borderRadius, 10) : 10
    };

    const merged = {
        ...baseTheme,
        ...importedTheme,
        bgColor1,
        bgColor2,
        containerBgColor,
        textColor,
        linkColor,
        enableGlassmorphism: enableGlass,
        containerBgOpacity: containerOpacity,
        enableCustomTheme: true
    };

    const importedBg = merged.bgImage || null;
    const cleanedTheme = { ...merged };
    delete cleanedTheme.bgImage;

    const toSet = {
        foxenTheme: cleanedTheme,
        enableCustomTheme: true
    };

    if (importedBg) {
        const isAnim = isAnimatedBackground(importedBg);
        toSet.foxenThemeBgImage = importedBg;
        toSet.foxenThemeBgIsAnimated = isAnim;
        await ext.storage.local.set(toSet);
    } else {
        await ext.storage.local.remove(['foxenThemeBgImage', 'foxenThemeBgIsAnimated']);
        await ext.storage.local.set(toSet);
    }

    const accentColor = cleanedTheme.bgColor2 || cleanedTheme.linkColor;
    if (accentColor) {
        await ext.storage.local.set({ foxenAccentColor: accentColor });
        window.__foxenAccentColor = accentColor;
        window.__fptUserAccent = accentColor;
        try {
            localStorage.setItem('foxen_accent_color', accentColor);
            sessionStorage.setItem('foxen_accent_color', accentColor);
        } catch (_) {}
    }

    await applyCustomTheme();
    await applyHeaderPosition();
    await updateThemePreview();

    return cleanedTheme;
}
window.foxenImportThemeObject = importThemeObject;
window.foxenImportTheme = importThemeObject;

// Слушатель для вызова импорта из web_bridge или других контекстов
window.addEventListener('message', async (e) => {
    if (e.data && e.data.source === 'foxen-bridge' && e.data.action === 'FOXEN_EXEC_THEME_IMPORT') {
        try {
            await importThemeObject(e.data.theme);
            window.postMessage({ source: 'foxen-theme-engine', action: 'FOXEN_THEME_IMPORTED_DONE' }, '*');
        } catch (err) {
            console.error('[Foxen Theme Engine] Ошибка импорта темы из bridge:', err);
        }
    }
});

function importTheme(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const importedTheme = JSON.parse(e.target.result);
            if (importedTheme && (importedTheme.bgColor1 || importedTheme.colors || importedTheme.title || importedTheme.name)) {
                await importThemeObject(importedTheme);
                showNotification('Тема успешно импортирована!');
            } else {
                throw new Error("Неверный формат файла темы.");
            }
        } catch (err) {
            showNotification(`Ошибка импорта: ${err.message}`, true);
        }
    };
    reader.readAsText(file);
    event.target.value = ''; 
}

async function generatePaletteFromImage() {
    const ext = typeof browser !== 'undefined' ? browser : chrome;
    const { foxenTheme = {}, foxenThemeBgImage } = await ext.storage.local.get(['foxenTheme', 'foxenThemeBgImage']);
    const bgImage = foxenThemeBgImage || foxenTheme.bgImage;
    if (!bgImage) {
        showNotification('Сначала загрузите фоновое изображение.', true);
        return;
    }

    const btn = document.getElementById('generatePaletteBtn');
    if (!btn) return;
    
    const btnTextSpan = btn.querySelector('span:not(.material-icons)');
    const originalText = btnTextSpan ? btnTextSpan.textContent : 'Создать палитру';
    
    btn.disabled = true;
    if (btnTextSpan) btnTextSpan.textContent = 'Анализ...';

    try {
        const img = new Image();
        img.crossOrigin = "Anonymous"; 
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        
        const promise = new Promise((resolve, reject) => {
            img.onload = async () => {
                const size = 100;
                canvas.width = size;
                canvas.height = size;
                ctx.drawImage(img, 0, 0, size, size);
                
                const imageData = ctx.getImageData(0, 0, size, size).data;
                const colorMap = {};
                for (let i = 0; i < imageData.length; i += 4) {
                    if (imageData[i+3] < 128) continue; 
                    const r = Math.round(imageData[i] / 32) * 32;
                    const g = Math.round(imageData[i+1] / 32) * 32;
                    const b = Math.round(imageData[i+2] / 32) * 32;
                    const key = `${r},${g},${b}`;
                    colorMap[key] = (colorMap[key] || 0) + 1;
                }

                const sortedColors = Object.entries(colorMap).sort((a, b) => b[1] - a[1]);
                
                const toHex = (rgbStr) => {
                    const [r, g, b] = rgbStr.split(',').map(Number);
                    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).padStart(6, '0')}`;
                };
                
                const getContrastColor = (hex) => {
                    const [r,g,b] = hex.match(/\w\w/g).map(x => parseInt(x,16));
                    return (r*0.299 + g*0.587 + b*0.114) > 128 ? '#111111' : '#FFFFFF';
                };

                const newPalette = {};
                if (sortedColors.length > 0) newPalette.containerBgColor = toHex(sortedColors[0][0]);
                if (sortedColors.length > 1) newPalette.bgColor1 = toHex(sortedColors[1][0]);
                if (sortedColors.length > 2) newPalette.bgColor2 = toHex(sortedColors[2][0]);
                if (sortedColors.length > 3) newPalette.linkColor = toHex(sortedColors[3][0]);
                
                if (newPalette.containerBgColor) newPalette.textColor = getContrastColor(newPalette.containerBgColor);
                
                const finalTheme = { ...foxenTheme, ...newPalette };
                delete finalTheme.bgImage;

                await ext.storage.local.set({ foxenTheme: finalTheme });
                await applyCustomTheme();
                await updateThemePreview();
                showNotification('Палитра успешно сгенерирована!');
                resolve();
            };
            img.onerror = () => { reject(new Error('Не удалось загрузить изображение для анализа.')); };
        });
        
        img.src = bgImage;
        await promise;

    } catch (error) {
        showNotification(`Ошибка: ${error.message}`, true);
    } finally {
        btn.disabled = false;
        if (btnTextSpan) btnTextSpan.textContent = originalText;
    }
}

function createShareThemeModal() {
    if (document.getElementById('foxen-share-theme-modal')) return;

    const modalOverlay = createElement('div', { id: 'foxen-share-theme-modal', class: 'foxen-share-modal-overlay' });
    modalOverlay.innerHTML = `
        <div class="foxen-share-modal-content">
            <div class="foxen-share-modal-header">
                <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:32px;height:32px;border-radius:8px;background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);display:flex;align-items:center;justify-content:center;color:#38bdf8;">
                        <span class="material-symbols-rounded" style="font-size:18px;">palette</span>
                    </div>
                    <h3 style="margin:0;font-size:16px;font-weight:600;color:#f8fafc;">Поделиться темой</h3>
                </div>
                <button class="foxen-share-modal-close" type="button" aria-label="Закрыть">&times;</button>
            </div>
            <div class="foxen-share-modal-body">
                <p>Вы можете сохранить свои цвета и оформление, нажав кнопку <strong>«Экспорт темы»</strong> (будет создан файл с расширением <code>.fptheme</code>).</p>
                <div class="fxn-share-theme-banner" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:12px 14px;margin:14px 0;display:flex;align-items:center;gap:12px;">
                    <span class="material-symbols-rounded" style="font-size:24px;color:#38bdf8;">grid_view</span>
                    <div>
                        <div style="font-size:13px;font-weight:600;color:#f1f5f9;">Каталог тем Foxen</div>
                        <div style="font-size:11.5px;color:#94a3b8;">Публикуйте свои темы и устанавливайте работы других продавцов</div>
                    </div>
                </div>
                <p style="margin-bottom:0;">Загрузить готовую тему в общий доступ можно в каталоге тем Foxen на сайте <a href="https://foxen.cc/catalog/themes/" target="_blank" rel="noopener">foxen.cc/catalog/themes/</a>.</p>
            </div>
            <div class="foxen-share-modal-footer">
                <a href="https://foxen.cc/catalog/themes/" target="_blank" rel="noopener" class="btn btn-solid" style="display:inline-flex;align-items:center;gap:8px;text-decoration:none;font-weight:600;font-size:13px;">
                    <span class="material-symbols-rounded" style="font-size:18px;">open_in_new</span>
                    <span>Перейти в каталог тем</span>
                </a>
            </div>
        </div>
    `;
    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.style.display = 'none';
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });
    modalOverlay.querySelector('.foxen-share-modal-close').addEventListener('click', closeModal);
}

function setupThemeCustomizationHandlers() {
    const fontSelect = document.getElementById('themeFont') || document.getElementById('themeFontSelect');
    if (fontSelect && fontSelect.options.length === 0) {
        const allFonts = ['Системный (Helvetica Neue)', 'Inter', 'Roboto', 'Montserrat', 'Open Sans', 'JetBrains Mono', 'Fira Code', ...GOOGLE_FONTS];
        allFonts.forEach(font => {
            const option = document.createElement('option');
            option.value = font.includes('Helvetica Neue') ? 'Helvetica Neue' : font;
            option.textContent = font;
            fontSelect.appendChild(option);
        });
    }

    // Connect Unified Modern Color Picker Swatches & Tracks
    let _themeSaveTimer = null;
    const saveThemeDebounced = (patch) => {
        clearTimeout(_themeSaveTimer);
        _themeSaveTimer = setTimeout(async () => {
            try {
                const ext = typeof browser !== 'undefined' ? browser : chrome;
                const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
                const next = { ...DEFAULT_THEME, ...foxenTheme, ...patch };
                delete next.bgImage;
                await ext.storage.local.set({ foxenTheme: next });
                await applyCustomTheme();
            } catch (_) {}
        }, 50);
    };

    function applyLiveThemeProperty(key, val) {
        const root = document.documentElement;
        if (!root) return;

        if (key === 'themeBgBlur' || key === 'themeBgBrightness' || key === 'bgBlur' || key === 'bgBrightness') {
            const b = document.getElementById('themeBgBlur')?.value ?? window._foxenThemeSettings?.bgBlur ?? 0;
            const br = document.getElementById('themeBgBrightness')?.value ?? window._foxenThemeSettings?.bgBrightness ?? 100;
            let f = '';
            if (parseFloat(b) > 0) f += `blur(${b}px) `;
            if (parseFloat(br) !== 100) f += `brightness(${br}%)`;
            root.style.setProperty('--fxn-theme-bg-filter', f.trim() || 'none');
        } else if (key === 'themeContainerBgColor' || key === 'themeContainerBgOpacity' || key === 'containerBgColor' || key === 'containerBgOpacity') {
            const c = document.getElementById('themeContainerBgColor')?.value ?? window._foxenThemeSettings?.containerBgColor ?? '#0b0b0b';
            const opVal = document.getElementById('themeContainerBgOpacity')?.value ?? (window._foxenThemeSettings?.containerBgOpacity ? window._foxenThemeSettings.containerBgOpacity * 100 : 75);
            const op = (parseFloat(opVal) || 75) / 100;
            root.style.setProperty('--fxn-theme-container-bg', hexToRgba(c, op));
        } else if (key === 'themeBorderRadius' || key === 'borderRadius') {
            root.style.setProperty('--fxn-theme-border-radius', `${val}px`);
        } else if (key === 'themeTextColor' || key === 'textColor') {
            root.style.setProperty('--fxn-theme-text-color', val);
        } else if (key === 'themeLinkColor' || key === 'linkColor') {
            root.style.setProperty('--fxn-theme-link-color', val);
        } else if (key === 'themeBgColor1' || key === 'bgColor1' || key === 'themeColor1') {
            root.style.setProperty('--fxn-theme-primary-color', val);
        } else if (key === 'themeBgColor2' || key === 'bgColor2' || key === 'themeColor2') {
            root.style.setProperty('--fxn-theme-accent-color', val);
            root.style.setProperty('--fxn-accent', val);
            root.style.setProperty('--fxn-btn-color', val);
            window.__foxenAccentColor = val;
            window.__fptUserAccent = val;
            try {
                localStorage.setItem('foxen_accent_color', val);
                sessionStorage.setItem('foxen_accent_color', val);
            } catch (_) {}
            const hb = document.getElementById('foxenButton');
            if (hb) hb.style.setProperty('color', val, 'important');
        } else if (key === 'glassmorphismBlur') {
            const b = Math.min(30, Math.max(2, parseInt(val, 10) || 12));
            root.style.setProperty('--fxn-theme-glass-blur', `${b}px`);
        } else if (key === 'enableGlassmorphism') {
            document.body?.classList.toggle('fxn-glass-enabled', !!val);
        }
    }

    // Connect Unified Modern Color Picker Swatches & Tracks
    const bindSwatch = (swatchId, trackId, key) => {
        const sw = document.getElementById(swatchId);
        const tr = document.getElementById(trackId);
        const elementsToBind = [sw, tr].filter(Boolean);

        elementsToBind.forEach(el => {
            if (el && !el.dataset.fxnBound) {
                el.dataset.fxnBound = '1';
                el.addEventListener('click', async () => {
                    const { foxenTheme = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenTheme');
                    const curTheme = { ...DEFAULT_THEME, ...foxenTheme };
                    const curVal = curTheme[key] || '#c026d3';
                    if (typeof foxenOpenColorPicker === 'function') {
                        foxenOpenColorPicker(el, curVal, async (newHex, isFinal) => {
                            if (sw) sw.style.background = newHex;
                            const hiddenInput = document.getElementById(key) || document.getElementById('theme' + key.charAt(0).toUpperCase() + key.slice(1));
                            if (hiddenInput) hiddenInput.value = newHex;
                            curTheme[key] = newHex;
                            applyLiveThemeProperty(key, newHex);

                            if (key === 'bgColor2' || key === 'themeBgColor2') {
                                window.__foxenAccentColor = newHex;
                                window.__fptUserAccent = newHex;
                                try {
                                    localStorage.setItem('foxen_accent_color', newHex);
                                    sessionStorage.setItem('foxen_accent_color', newHex);
                                } catch (_) {}
                                const headerBtn = document.getElementById('foxenButton');
                                if (headerBtn) headerBtn.style.setProperty('color', newHex, 'important');
                                if (typeof applyButtonStyles === 'function') applyButtonStyles({ color: newHex });
                                document.documentElement.style.setProperty('--fxn-active', newHex);
                                document.documentElement.style.setProperty('--fxn-accent', newHex);
                                document.documentElement.style.setProperty('--fxn-btn-color', newHex);
                                const popupEl = document.querySelector('.foxen-popup');
                                if (popupEl) {
                                    popupEl.style.setProperty('--fxn-active', newHex);
                                    popupEl.style.setProperty('--fxn-accent', newHex);
                                }
                                const ext = typeof browser !== 'undefined' ? browser : chrome;
                                ext.storage?.local?.set({
                                    foxenAccentColor: newHex,
                                    foxenHeaderButtonStyles: { color: newHex }
                                });
                            }

                            if (isFinal) {
                                clearTimeout(_themeSaveTimer);
                                const ext = typeof browser !== 'undefined' ? browser : chrome;
                                delete curTheme.bgImage;
                                await ext.storage.local.set({ foxenTheme: curTheme });
                            } else {
                                saveThemeDebounced({ [key]: newHex });
                            }
                        });
                    }
                });
            }
        });
    };

    bindSwatch('themeBgColor1Swatch', 'themeBgColor1Track', 'bgColor1');
    bindSwatch('themeBgColor2Swatch', 'themeBgColor2Track', 'bgColor2');
    bindSwatch('themeContainerBgColorSwatch', 'themeContainerBgColorTrack', 'containerBgColor');
    bindSwatch('themeTextColorSwatch', 'themeTextColorTrack', 'textColor');
    bindSwatch('themeLinkColorSwatch', 'themeLinkColorTrack', 'linkColor');

    // Particle FX Swatches
    const bindFxSwatch = (swatchId, inputId, defaultColor) => {
        const sw = document.getElementById(swatchId);
        if (sw && !sw.dataset.fxnBound) {
            sw.dataset.fxnBound = '1';
            sw.addEventListener('click', async () => {
                const { foxenCursorFx = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenCursorFx');
                const curVal = (inputId === 'cursorFxColor1' ? foxenCursorFx.color1 : foxenCursorFx.color2) || defaultColor;
                if (typeof foxenOpenColorPicker === 'function') {
                    foxenOpenColorPicker(sw, curVal, async (newHex, isFinal) => {
                        sw.style.background = newHex;
                        const hiddenInput = document.getElementById(inputId);
                        if (hiddenInput) hiddenInput.value = newHex;
                        if (inputId === 'cursorFxColor1') foxenCursorFx.color1 = newHex;
                        else foxenCursorFx.color2 = newHex;
                        if (typeof cursorFx !== 'undefined' && cursorFx.updateConfig) cursorFx.updateConfig(foxenCursorFx);
                        if (isFinal) {
                            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenCursorFx });
                        }
                    });
                }
            });
        }
    };
    bindFxSwatch('cursorFxColor1Swatch', 'cursorFxColor1', '#FF6B6B');
    bindFxSwatch('cursorFxColor2Swatch', 'cursorFxColor2', '#C026D3');

    const liveUpdate = (event) => {
        const el = event.target;
        const patch = {};

        switch(el.id) {
            case 'themeColor1': patch.bgColor1 = el.value; break;
            case 'themeColor2': patch.bgColor2 = el.value; break;
            case 'themeContainerBgColor': patch.containerBgColor = el.value; break;
            case 'themeTextColor': patch.textColor = el.value; break;
            case 'themeLinkColor': patch.linkColor = el.value; break;
            case 'themeBgBlur':
                patch.bgBlur = el.value;
                const vBlur = document.getElementById('themeBgBlurValue');
                if (vBlur) vBlur.textContent = `${el.value}px`;
                break;
            case 'themeBgBrightness':
                patch.bgBrightness = el.value;
                const vBri = document.getElementById('themeBgBrightnessValue');
                if (vBri) vBri.textContent = `${el.value}%`;
                break;
            case 'themeContainerBgOpacity':
                patch.containerBgOpacity = el.value / 100;
                const vOp = document.getElementById('themeContainerBgOpacityValue');
                if (vOp) vOp.textContent = `${el.value}%`;
                break;
            case 'themeBorderRadius':
                patch.borderRadius = el.value;
                const vRad = document.getElementById('themeBorderRadiusValue');
                if (vRad) vRad.textContent = `${el.value}px`;
                break;
            case 'circleSize': patch.circleSize = el.value; break;
            case 'circleOpacity': patch.circleOpacity = el.value; break;
            case 'circleBlur': patch.circleBlur = el.value; break;
            case 'glassmorphismBlur': patch.glassmorphismBlur = el.value; break;
            case 'scrollbarThumbColor': patch.scrollbarThumbColor = el.value; break;
            case 'scrollbarTrackColor': patch.scrollbarTrackColor = el.value; break;
            case 'scrollbarWidth': patch.scrollbarWidth = el.value; break;
        }

        applyLiveThemeProperty(el.id, el.value);
        if (typeof window.updateFoxenSliderFill === 'function') {
            window.updateFoxenSliderFill(el);
        }
        saveThemeDebounced(patch);
    };

    const liveControls = [
        'themeBgColor1', 'themeBgColor2', 'themeColor1', 'themeColor2', 'themeContainerBgColor', 'themeTextColor', 'themeLinkColor',
        'themeBgBlur', 'themeBgBrightness', 'themeContainerBgOpacity', 'themeBorderRadius',
        'circleSize', 'circleOpacity', 'circleBlur', 'glassmorphismBlur',
        'scrollbarThumbColor', 'scrollbarTrackColor', 'scrollbarWidth'
    ];
    liveControls.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', liveUpdate);
        el.addEventListener('change', async () => {
            clearTimeout(_themeSaveTimer);
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
            const newSettings = { ...DEFAULT_THEME, ...foxenTheme };
            if (el.id === 'themeBgBlur') newSettings.bgBlur = el.value;
            else if (el.id === 'themeBgBrightness') newSettings.bgBrightness = el.value;
            else if (el.id === 'themeContainerBgOpacity') newSettings.containerBgOpacity = el.value / 100;
            else if (el.id === 'themeBorderRadius') newSettings.borderRadius = el.value;
            else if (el.id === 'themeBgColor1' || el.id === 'themeColor1') newSettings.bgColor1 = el.value;
            else if (el.id === 'themeBgColor2' || el.id === 'themeColor2') newSettings.bgColor2 = el.value;
            else if (el.id === 'themeContainerBgColor') newSettings.containerBgColor = el.value;
            else if (el.id === 'themeTextColor') newSettings.textColor = el.value;
            else if (el.id === 'themeLinkColor') newSettings.linkColor = el.value;
            else if (el.id === 'glassmorphismBlur') newSettings.glassmorphismBlur = el.value;
            delete newSettings.bgImage;
            await ext.storage.local.set({ foxenTheme: newSettings });
            await applyCustomTheme();
        });
    });

    const changeControls = [
        'themeFont', 'themeFontSelect', 'enableCustomThemeCheckbox', 'bgImageInput',
        'enableCircleCustomization', 'showCircles', 'enableImprovedSeparators',
        'headerPositionSelect', 'headerPositionBottom', 'enableGlassmorphism', 'enableCustomScrollbar'
    ];
    changeControls.forEach(id => {
        document.getElementById(id)?.addEventListener('change', async (event) => {
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
            const newSettings = { ...DEFAULT_THEME, ...foxenTheme };
            let applyAll = true;

            const isChecked = event.target.checked ?? event.target.classList?.contains('on');

            if (id === 'enableCustomThemeCheckbox') {
                await ext.storage.local.set({ enableCustomTheme: isChecked });
                toggleThemeControls(!isChecked);
            } else if (id === 'bgImageInput') {
                 const file = event.target.files[0];
                 if (!file) return;
                 const isAnim = file.type.includes('gif') || 
                                file.name.toLowerCase().endsWith('.gif') || 
                                file.type.includes('webp') || 
                                file.name.toLowerCase().endsWith('.webp');
                 const reader = new FileReader();
                 reader.onload = async (readEvent) => {
                     const bgData = readEvent.target.result;
                     const isAnimDetected = isAnim || isAnimatedBackground(bgData);
                     await ext.storage.local.set({
                         foxenThemeBgImage: bgData,
                         foxenThemeBgIsAnimated: isAnimDetected
                     });
                     const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
                     const cleanedTheme = { ...DEFAULT_THEME, ...foxenTheme };
                     delete cleanedTheme.bgImage;
                     await ext.storage.local.set({ foxenTheme: cleanedTheme });
                     await applyCustomTheme();
                     await updateThemePreview();
                 };
                 reader.readAsDataURL(file);
                 applyAll = false;
            } else {
                if (id === 'enableCircleCustomization') {
                    const c = document.getElementById('circleCustomizationControls');
                    if (c) c.style.display = isChecked ? 'block' : 'none';
                    newSettings.enableCircleCustomization = isChecked;
                } else if (id === 'showCircles') {
                    newSettings.showCircles = isChecked;
                } else if (id === 'enableImprovedSeparators') {
                    newSettings.enableImprovedSeparators = isChecked;
                } else if (id === 'themeFont' || id === 'themeFontSelect') {
                     newSettings.font = event.target.value;
                } else if (id === 'headerPositionBottom') {
                     const isBottom = Boolean(isChecked);
                     newSettings.headerPosition = isBottom ? 'bottom' : 'top';
                     await ext.storage.local.set({ headerPositionBottom: isBottom });
                } else if (id === 'headerPositionSelect') {
                     newSettings.headerPosition = event.target.value;
                     await ext.storage.local.set({ headerPositionBottom: event.target.value === 'bottom' });
                } else if (id === 'enableGlassmorphism') {
                     const g = document.getElementById('glassmorphismControls');
                     if (g) g.style.display = isChecked ? 'flex' : 'none';
                     newSettings.enableGlassmorphism = isChecked;
                     if (isChecked && (!newSettings.containerBgOpacity || newSettings.containerBgOpacity >= 1)) {
                         newSettings.containerBgOpacity = 0.75;
                         const opInput = document.getElementById('themeContainerBgOpacity');
                         if (opInput) opInput.value = 75;
                         const opVal = document.getElementById('themeContainerBgOpacityValue');
                         if (opVal) opVal.textContent = '75%';
                     }
                } else if (id === 'enableCustomScrollbar') {
                     const s = document.getElementById('customScrollbarControls');
                     if (s) s.style.display = isChecked ? 'block' : 'none';
                     newSettings.enableCustomScrollbar = isChecked;
                }
                delete newSettings.bgImage;
                await ext.storage.local.set({ foxenTheme: newSettings });
            }

            if(applyAll) {
                applyCustomTheme();
                applyHeaderPosition();
                updateCirclePreview();
            }
        });
    });

    document.getElementById('enableRedesignedHomepage')?.addEventListener('change', async (event) => {
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ enableRedesignedHomepage: event.target.checked });
        const genCheckbox = document.getElementById('enableRedesignedHomepageGeneral');
        if (genCheckbox) genCheckbox.checked = event.target.checked;
        showNotification('Настройка сохранена. Страница будет перезагружена.', false);
        setTimeout(() => window.location.reload(), 1500);
    });

    ['themeBgBlur', 'themeBgBrightness', 'themeContainerBgOpacity', 'themeBorderRadius', 'circleSize', 'circleOpacity', 'circleBlur', 'glassmorphismBlur', 'scrollbarWidth'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', (e) => {
             const valueLabel = document.getElementById(`${id}Value`);
             if (!valueLabel) return;
             if (id === 'themeBgBlur' || id === 'themeBorderRadius' || id === 'circleBlur' || id === 'glassmorphismBlur' || id === 'scrollbarWidth') valueLabel.textContent = `${e.target.value}px`;
             else if (id === 'themeBgBrightness' || id === 'themeContainerBgOpacity' || id === 'circleSize' || id === 'circleOpacity') valueLabel.textContent = `${e.target.value}%`;
             updateCirclePreview();
             if (typeof window.updateFoxenSliderFill === 'function') {
                 window.updateFoxenSliderFill(e.target);
             }
        });
    });

    document.getElementById('uploadBgImageBtn')?.addEventListener('click', () => document.getElementById('bgImageInput').click());

    document.getElementById('removeBgImageBtn')?.addEventListener('click', async () => {
         const ext = typeof browser !== 'undefined' ? browser : chrome;
         await ext.storage.local.remove(['foxenThemeBgImage', 'foxenThemeBgIsAnimated']);
         const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
         delete foxenTheme.bgImage;
         await ext.storage.local.set({ foxenTheme });
         document.documentElement.classList.remove('fxn-animated-bg');
         if (document.body) document.body.classList.remove('fxn-animated-bg');
         document.querySelector('.foxen-popup')?.classList.remove('fxn-animated-bg');
         await applyCustomTheme();
         await updateThemePreview();
         showNotification('Фоновое изображение удалено.');
    });

    document.getElementById('resetThemeBtn')?.addEventListener('click', async () => {
        if (!confirm('Вы уверены, что хотите сбросить все настройки темы и оформления?')) return;
        const ext = typeof browser !== 'undefined' ? browser : chrome;
        await ext.storage.local.remove(['foxenTheme', 'foxenThemeBgImage', 'foxenThemeBgIsAnimated']);
        await ext.storage.local.set({ enableRedesignedHomepage: true });
        document.documentElement.classList.remove('fxn-animated-bg');
        if (document.body) document.body.classList.remove('fxn-animated-bg');
        document.querySelector('.foxen-popup')?.classList.remove('fxn-animated-bg');
        applyCustomTheme();
        applyHeaderPosition();
        updateThemePreview();
        showNotification('Настройки темы сброшены. Страница будет перезагружена для применения.');
        setTimeout(() => window.location.reload(), 1500);
    });

    createShareThemeModal();
    document.getElementById('shareThemeBtn')?.addEventListener('click', () => {
        const modal = document.getElementById('foxen-share-theme-modal');
        if (modal) modal.style.display = 'flex';
    });
    document.getElementById('randomizeThemeBtn')?.addEventListener('click', randomizeTheme);
    document.getElementById('exportThemeBtn')?.addEventListener('click', exportTheme);
    document.getElementById('fxnMasterExportThemeBtn')?.addEventListener('click', exportTheme);
    document.getElementById('importThemeBtn')?.addEventListener('click', () => {
        document.getElementById('importThemeInput')?.click();
    });
    document.getElementById('fxnMasterImportThemeBtn')?.addEventListener('click', () => {
        document.getElementById('fxnMasterImportThemeFile')?.click();
    });
    document.getElementById('importThemeInput')?.addEventListener('change', importTheme);
    document.getElementById('fxnMasterImportThemeFile')?.addEventListener('change', importTheme);
    document.getElementById('generatePaletteBtn')?.addEventListener('click', generatePaletteFromImage);

    setupFptMenuTransparency();
}

// ════════════════════════════════════════════════════════════════════════════
// Прозрачное меню Foxen
// ════════════════════════════════════════════════════════════════════════════

let _fptCachedIsAnim = null;
let _fptCachedIsAnimTime = 0;

async function checkIsAnimatedBg(s, ext) {
    const now = Date.now();
    if (_fptCachedIsAnim !== null && (now - _fptCachedIsAnimTime < 4000)) {
        return _fptCachedIsAnim;
    }
    try {
        const bgData = await ext.storage.local.get(['foxenThemeBgImage', 'foxenThemeBgIsAnimated']);
        const isAnim = !!bgData.foxenThemeBgIsAnimated || isAnimatedBackground(bgData.foxenThemeBgImage || s.bgImage);
        _fptCachedIsAnim = isAnim;
        _fptCachedIsAnimTime = now;
        return isAnim;
    } catch (_) {
        return false;
    }
}

// Применяет настройки прозрачности к окну .foxen-popup.
// Может принять явные значения (из контролов) - иначе читает из storage.
let _fptMenuTransparencySeq = 0;

async function applyFptMenuTransparency(override) {
    const seq = ++_fptMenuTransparencySeq;
    const popup = document.querySelector('.foxen-popup');
    if (!popup) return;
    const windowEl = popup.querySelector('.window');

    const ext = typeof browser !== 'undefined' ? browser : chrome;
    let stored = {};
    try {
        stored = await ext.storage.local.get(['foxenTheme', 'foxenPopupTheme', 'foxenGlassBlur']);
    } catch (_) {}
    if (seq !== _fptMenuTransparencySeq) return;

    const s = override ? { ...DEFAULT_THEME, ...(stored.foxenTheme || {}), ...override } : { ...DEFAULT_THEME, ...(stored.foxenTheme || {}) };
    const popupTheme = stored.foxenPopupTheme;
    const hasExplicitOverride = !!(override && override.__explicit === true && Object.prototype.hasOwnProperty.call(override, 'menuTransparent'));
    const isTransparent = hasExplicitOverride
        ? !!override.menuTransparent
        : (popupTheme === 'transparent'
            ? true
            : (popupTheme === 'dark' || popupTheme === 'light'
                ? false
                : !!s.menuTransparent));

    const isAnim = await checkIsAnimatedBg(s, ext);
    if (seq !== _fptMenuTransparencySeq) return;

    if (isAnim) {
        document.documentElement.classList.add('fxn-animated-bg');
        if (document.body) document.body.classList.add('fxn-animated-bg');
        popup.classList.add('fxn-animated-bg');
    } else {
        document.documentElement.classList.remove('fxn-animated-bg');
        if (document.body) document.body.classList.remove('fxn-animated-bg');
        popup.classList.remove('fxn-animated-bg');
    }

    // Скрим не размываем, чтобы не нагружать GPU (размытие остаётся только на самом окне Foxen)
    const disableScrimBlur = (s.scrimBlurEnabled === false) || isTransparent || isAnim;
    popup.classList.toggle('fxn-no-scrim-blur', disableScrimBlur);

    if (isTransparent) {
        const alpha = Math.max(0, Math.min(100, parseFloat(s.menuOpacity ?? DEFAULT_THEME.menuOpacity))) / 100;
        const tintC = s.menuTintColor || DEFAULT_THEME.menuTintColor;
        popup.style.setProperty('--fxn-menu-bg', hexToRgba(tintC, alpha));
        popup.style.setProperty('--fxn-menu-navbtn', hexToRgba(tintC, Math.min(1, alpha + 0.02)));
        popup.style.setProperty('--fxn-menu-navactive', hexToRgba(tintC, Math.min(1, alpha + 0.08)));
        popup.classList.add('fxn-menu-transparent');
        if (windowEl) {
            windowEl.classList.add('transparent-theme');
            windowEl.classList.remove('light-theme');
        }
        popup.classList.remove('light-theme');
        document.body?.classList.toggle('fxn-popup-transparent-open', popup.classList.contains('active'));

        let lightBg = false;
        try {
            if (document.documentElement.classList.contains('fxn-theme-light')) {
                lightBg = true;
            } else if (typeof fxnResolveBg === 'function' && typeof fxnLuma === 'function') {
                lightBg = fxnLuma(fxnResolveBg()) >= 0.5;
            }
        } catch (_) {}
        popup.classList.toggle('fxn-menu-on-light', lightBg);
        popup.classList.toggle('fxn-menu-on-dark', !lightBg);
        popup.style.setProperty('--fxn-menu-scrim', lightBg ? 'rgba(245,245,250,0.80)' : 'rgba(15,16,22,0.45)');

        // Безопасный радиус размытия (ограничен 24px); не сбрасываем блюр из-за анимаций/частиц
        const rawBlur = s.menuBlur ?? stored.foxenGlassBlur ?? window.__foxenGlassBlur ?? 16;
        const parsedBlur = parseInt(rawBlur, 10);
        const safeBlur = Number.isFinite(parsedBlur) ? Math.min(24, Math.max(0, parsedBlur)) : 16;
        const blurEnabled = s.menuBlurEnabled !== false;
        if (blurEnabled && safeBlur > 0) {
            popup.style.setProperty('--fxn-menu-blur', `${safeBlur}px`);
            popup.style.setProperty('--fxn-glass-blur', `${safeBlur}px`);
            if (windowEl) windowEl.style.setProperty('--fxn-glass-blur', `${safeBlur}px`);
            document.documentElement.style.setProperty('--fxn-glass-blur', `${safeBlur}px`);
            popup.classList.add('fxn-menu-blur');
        } else {
            popup.classList.remove('fxn-menu-blur');
            popup.style.setProperty('--fxn-menu-blur', '0px');
            popup.style.setProperty('--fxn-glass-blur', '0px');
            if (windowEl) windowEl.style.setProperty('--fxn-glass-blur', '0px');
        }
    } else if (hasExplicitOverride || (popupTheme !== 'transparent' && (!windowEl?.classList.contains('transparent-theme') || popupTheme === 'dark' || popupTheme === 'light'))) {
        popup.classList.remove('fxn-menu-transparent', 'fxn-menu-blur', 'fxn-menu-on-light', 'fxn-menu-on-dark');
        if (windowEl) windowEl.classList.remove('transparent-theme');
        document.body?.classList.remove('fxn-popup-transparent-open');
        popup.style.removeProperty('--fxn-menu-bg');
        popup.style.removeProperty('--fxn-menu-navbtn');
        popup.style.removeProperty('--fxn-menu-navactive');
        popup.style.removeProperty('--fxn-menu-scrim');
        popup.style.removeProperty('--fxn-menu-blur');
    }
}

// Загружает значения в контролы и навешивает обработчики для прозрачности и оформления меню Foxen.
// Поддерживает двустороннюю синхронизацию контролов на панели темы и в модальном окне настроек меню.
let _fptMenuTransparencyWired = false;
let _menuSaveTimer = null;

async function setupFptMenuTransparency() {
    const { foxenTheme = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenTheme');
    const s = { ...DEFAULT_THEME, ...foxenTheme };

    // Селекторы элементов на странице и в модальном окне
    const enabledEls = [document.getElementById('fxnMenuTransparentEnabled'), document.getElementById('fxnModalMenuTransparent')].filter(Boolean);
    const tintEls = [document.getElementById('fxnMenuTintColor'), document.getElementById('fxnModalMenuTintColor')].filter(Boolean);
    const opacityEls = [document.getElementById('fxnMenuOpacity'), document.getElementById('fxnModalMenuOpacity')].filter(Boolean);
    const opacityValEls = [document.getElementById('fxnMenuOpacityValue'), document.getElementById('fxnModalMenuOpacityValue')].filter(Boolean);
    const blurEnabledEls = [document.getElementById('fxnMenuBlurEnabled'), document.getElementById('fxnModalMenuBlurEnabled')].filter(Boolean);
    const blurEls = [document.getElementById('fxnMenuBlur'), document.getElementById('fxnModalMenuBlur')].filter(Boolean);
    const blurValEls = [document.getElementById('fxnMenuBlurValue'), document.getElementById('fxnModalMenuBlurValue')].filter(Boolean);
    const scrimBlurEls = [document.getElementById('fxnScrimBlurEnabled'), document.getElementById('fxnModalScrimBlurEnabled')].filter(Boolean);

    const controlsBoxes = [document.getElementById('fxnMenuTransparentControls'), document.getElementById('fxnModalMenuTransparentControls')].filter(Boolean);
    const blurControlBoxes = [document.getElementById('fxnMenuBlurControls'), document.getElementById('fxnModalMenuBlurControls')].filter(Boolean);
    const outlineGroups = [document.getElementById('fxnTextOutlineGroup'), document.getElementById('fxnModalTextOutlineGroup')].filter(Boolean);

    syncFptMenuControls();

    const saveMenuSettings = async (patch) => {
        try {
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenTheme = {}, foxenPopupTheme } = await ext.storage.local.get(['foxenTheme', 'foxenPopupTheme']);
            const next = { ...DEFAULT_THEME, ...foxenTheme, ...patch };
            delete next.__explicit;
            delete next.bgImage;
            const payload = { foxenTheme: next };
            if (Object.prototype.hasOwnProperty.call(patch, 'menuTransparent')) {
                const nextPopupTheme = patch.menuTransparent
                    ? 'transparent'
                    : (foxenPopupTheme === 'light' ? 'light' : 'dark');
                payload.foxenPopupTheme = nextPopupTheme;
                try {
                    localStorage.setItem('foxen_popup_theme', nextPopupTheme);
                    sessionStorage.setItem('foxen_popup_theme', nextPopupTheme);
                } catch (_) {}
            }
            await ext.storage.local.set(payload);
        } catch (_) {}
    };

    const debouncedSaveMenuSettings = (patch) => {
        clearTimeout(_menuSaveTimer);
        _menuSaveTimer = setTimeout(() => saveMenuSettings(patch), 300);
    };

    const getMenuState = () => {
        const isTransp = enabledEls[0] ? (enabledEls[0].checked ?? enabledEls[0].classList.contains('on')) : !!s.menuTransparent;
        const tint = (tintEls[0] && tintEls[0].value) || DEFAULT_THEME.menuTintColor;
        const op = opacityEls[0] ? parseFloat(opacityEls[0].value) : DEFAULT_THEME.menuOpacity;
        const blurEn = blurEnabledEls[0] ? (blurEnabledEls[0].checked ?? blurEnabledEls[0].classList.contains('on')) : DEFAULT_THEME.menuBlurEnabled;
        const blur = blurEls[0] ? parseFloat(blurEls[0].value) : DEFAULT_THEME.menuBlur;
        const scrimBlurEn = scrimBlurEls[0] ? (scrimBlurEls[0].checked ?? scrimBlurEls[0].classList.contains('on')) : (s.scrimBlurEnabled !== false);
        return {
            menuTransparent: isTransp,
            menuTintColor: tint,
            menuOpacity: op,
            menuBlurEnabled: blurEn,
            menuBlur: blur,
            scrimBlurEnabled: scrimBlurEn
        };
    };

    const onMenuChange = (patch, saveNow = false) => {
        const current = { ...getMenuState(), ...patch };
        const popup = document.querySelector('.foxen-popup');

        // При перетаскивании ползунка (saveNow === false): обновляем CSS переменные мгновенно без IPC
        if (!saveNow && popup) {
            if ('menuBlur' in patch) {
                const b = Math.min(20, Math.max(0, parseInt(patch.menuBlur, 10) || 0));
                popup.style.setProperty('--fxn-menu-blur', `${b}px`);
                blurValEls.forEach(el => { el.textContent = `${b}px`; });
            }
            if ('menuOpacity' in patch) {
                const alpha = Math.max(0, Math.min(100, parseFloat(patch.menuOpacity))) / 100;
                const tintC = current.menuTintColor || DEFAULT_THEME.menuTintColor;
                popup.style.setProperty('--fxn-menu-bg', hexToRgba(tintC, alpha));
                popup.style.setProperty('--fxn-menu-navbtn', hexToRgba(tintC, Math.min(1, alpha + 0.02)));
                popup.style.setProperty('--fxn-menu-navactive', hexToRgba(tintC, Math.min(1, alpha + 0.08)));
                opacityValEls.forEach(el => { el.textContent = `${Math.round(patch.menuOpacity)}%`; });
            }
            if ('menuTintColor' in patch) {
                const alpha = Math.max(0, Math.min(100, parseFloat(current.menuOpacity))) / 100;
                const tintC = patch.menuTintColor || DEFAULT_THEME.menuTintColor;
                popup.style.setProperty('--fxn-menu-bg', hexToRgba(tintC, alpha));
                popup.style.setProperty('--fxn-menu-navbtn', hexToRgba(tintC, Math.min(1, alpha + 0.02)));
                popup.style.setProperty('--fxn-menu-navactive', hexToRgba(tintC, Math.min(1, alpha + 0.08)));
            }
            debouncedSaveMenuSettings(current);
            return;
        }

        enabledEls.forEach(el => {
            if ('checked' in el) el.checked = !!current.menuTransparent;
            el.classList.toggle('on', !!current.menuTransparent);
        });
        controlsBoxes.forEach(box => {
            box.style.display = current.menuTransparent ? 'flex' : 'none';
            if (current.menuTransparent) box.style.flexDirection = 'column';
        });
        outlineGroups.forEach(grp => {
            grp.style.display = current.menuTransparent ? '' : 'none';
        });

        scrimBlurEls.forEach(el => {
            if ('checked' in el) el.checked = current.scrimBlurEnabled !== false;
            el.classList.toggle('on', current.scrimBlurEnabled !== false);
        });

        tintEls.forEach(el => { el.value = current.menuTintColor; });
        const tintDot = document.getElementById('fxnModalMenuTintDot');
        const tintHex = document.getElementById('fxnModalMenuTintHex');
        if (tintDot) tintDot.style.background = current.menuTintColor;
        if (tintHex) tintHex.textContent = current.menuTintColor;

        opacityEls.forEach(el => { el.value = current.menuOpacity; });
        opacityValEls.forEach(el => { el.textContent = `${Math.round(current.menuOpacity)}%`; });

        blurEnabledEls.forEach(el => {
            if ('checked' in el) el.checked = !!current.menuBlurEnabled;
            el.classList.toggle('on', !!current.menuBlurEnabled);
        });
        blurControlBoxes.forEach(box => {
            box.style.display = current.menuBlurEnabled ? 'block' : 'none';
        });
        blurEls.forEach(el => { el.value = current.menuBlur; });
        blurValEls.forEach(el => { el.textContent = `${Math.round(current.menuBlur)}px`; });

        applyFptMenuTransparency({ ...current, __explicit: true });
        if (saveNow) {
            clearTimeout(_menuSaveTimer);
            saveMenuSettings(current);
        } else {
            debouncedSaveMenuSettings(current);
        }

        const oEnabled = document.getElementById('fxnTextOutlineEnabled') || document.getElementById('fxnModalTextOutlineEnabled');
        const oColor = document.getElementById('fxnTextOutlineColor') || document.getElementById('fxnModalTextOutlineColor');
        const oWidth = document.getElementById('fxnTextOutlineWidth') || document.getElementById('fxnModalTextOutlineWidth');
        const outlineColorVal = (oColor && oColor.value) || '#000000';
        const outlineDot = document.getElementById('fxnModalTextOutlineDot');
        const outlineHex = document.getElementById('fxnModalTextOutlineHex');
        if (outlineDot) outlineDot.style.background = outlineColorVal;
        if (outlineHex) outlineHex.textContent = outlineColorVal;

        applyFptTextOutline({
            ...current,
            textOutlineEnabled: !!(oEnabled && (oEnabled.checked ?? oEnabled.classList.contains('on'))),
            textOutlineColor: outlineColorVal,
            textOutlineWidth: oWidth ? parseFloat(oWidth.value) : 1
        });
    };

    const wireListener = (el, event, handler) => {
        if (!el || el.dataset.fptWired === 'true') return;
        el.dataset.fptWired = 'true';
        el.addEventListener(event, handler);
    };

    enabledEls.forEach(el => {
        wireListener(el, 'change', (e) => {
            const isChecked = el.tagName === 'INPUT' ? el.checked : (e.detail?.checked ?? el.classList.contains('on'));
            onMenuChange({ menuTransparent: isChecked }, true);
        });
    });

    scrimBlurEls.forEach(el => {
        wireListener(el, 'change', (e) => {
            const isChecked = el.tagName === 'INPUT' ? el.checked : (e.detail?.checked ?? el.classList.contains('on'));
            onMenuChange({ scrimBlurEnabled: isChecked }, true);
        });
    });

    tintEls.forEach(el => {
        wireListener(el, 'input', (e) => onMenuChange({ menuTintColor: e.target.value }, false));
        wireListener(el, 'change', (e) => onMenuChange({ menuTintColor: e.target.value }, true));
    });

    opacityEls.forEach(el => {
        wireListener(el, 'input', (e) => onMenuChange({ menuOpacity: parseFloat(e.target.value) }, false));
        wireListener(el, 'change', (e) => onMenuChange({ menuOpacity: parseFloat(e.target.value) }, true));
    });

    blurEnabledEls.forEach(el => {
        wireListener(el, 'change', (e) => {
            const isChecked = el.tagName === 'INPUT' ? el.checked : (e.detail?.checked ?? el.classList.contains('on'));
            onMenuChange({ menuBlurEnabled: isChecked }, true);
        });
    });

    blurEls.forEach(el => {
        wireListener(el, 'input', (e) => onMenuChange({ menuBlur: parseFloat(e.target.value) }, false));
        wireListener(el, 'change', (e) => onMenuChange({ menuBlur: parseFloat(e.target.value) }, true));
    });

    const resetBtn = document.getElementById('fxnModalResetMenuBtn');
    if (resetBtn && resetBtn.dataset.fptWired !== 'true') {
        resetBtn.dataset.fptWired = 'true';
        resetBtn.addEventListener('click', async () => {
            const defaults = {
                menuTransparent: DEFAULT_THEME.menuTransparent,
                menuTintColor: DEFAULT_THEME.menuTintColor,
                menuOpacity: DEFAULT_THEME.menuOpacity,
                menuBlurEnabled: DEFAULT_THEME.menuBlurEnabled,
                menuBlur: DEFAULT_THEME.menuBlur,
                scrimBlurEnabled: DEFAULT_THEME.scrimBlurEnabled,
                textOutlineEnabled: DEFAULT_THEME.textOutlineEnabled,
                textOutlineColor: DEFAULT_THEME.textOutlineColor,
                textOutlineWidth: DEFAULT_THEME.textOutlineWidth
            };
            await saveMenuSettings(defaults);
            syncFptMenuControls();
            if (typeof showNotification === 'function') {
                showNotification('Настройки меню Foxen сброшены к стандартным');
            }
        });
    }

    setupFptTextOutline();
}

// Пере-синхронизирует контролы из storage (вызывается при каждом открытии меню или модалки)
async function syncFptMenuControls() {
    const { foxenTheme = {}, foxenPopupTheme } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(['foxenTheme', 'foxenPopupTheme']);
    const s = { ...DEFAULT_THEME, ...foxenTheme };
    const effectiveTransparent = foxenPopupTheme === 'transparent'
        ? true
        : (foxenPopupTheme === 'dark' || foxenPopupTheme === 'light'
            ? false
            : !!s.menuTransparent);
    s.menuTransparent = effectiveTransparent;

    // 1. Меню
    const enabledEls = [document.getElementById('fxnMenuTransparentEnabled'), document.getElementById('fxnModalMenuTransparent')].filter(Boolean);
    const tintEls = [document.getElementById('fxnMenuTintColor'), document.getElementById('fxnModalMenuTintColor')].filter(Boolean);
    const opacityEls = [document.getElementById('fxnMenuOpacity'), document.getElementById('fxnModalMenuOpacity')].filter(Boolean);
    const opacityValEls = [document.getElementById('fxnMenuOpacityValue'), document.getElementById('fxnModalMenuOpacityValue')].filter(Boolean);
    const blurEnabledEls = [document.getElementById('fxnMenuBlurEnabled'), document.getElementById('fxnModalMenuBlurEnabled')].filter(Boolean);
    const blurEls = [document.getElementById('fxnMenuBlur'), document.getElementById('fxnModalMenuBlur')].filter(Boolean);
    const blurValEls = [document.getElementById('fxnMenuBlurValue'), document.getElementById('fxnModalMenuBlurValue')].filter(Boolean);
    const scrimBlurEls = [document.getElementById('fxnScrimBlurEnabled'), document.getElementById('fxnModalScrimBlurEnabled')].filter(Boolean);

    const controlsBoxes = [document.getElementById('fxnMenuTransparentControls'), document.getElementById('fxnModalMenuTransparentControls')].filter(Boolean);
    const blurControlBoxes = [document.getElementById('fxnMenuBlurControls'), document.getElementById('fxnModalMenuBlurControls')].filter(Boolean);
    const outlineGroups = [document.getElementById('fxnTextOutlineGroup'), document.getElementById('fxnModalTextOutlineGroup')].filter(Boolean);

    enabledEls.forEach(el => {
        if ('checked' in el) el.checked = !!s.menuTransparent;
        el.classList.toggle('on', !!s.menuTransparent);
    });
    controlsBoxes.forEach(box => {
        box.style.display = s.menuTransparent ? 'flex' : 'none';
        if (s.menuTransparent) box.style.flexDirection = 'column';
    });
    outlineGroups.forEach(grp => {
        grp.style.display = s.menuTransparent ? '' : 'none';
    });

    const isScrimBlur = s.scrimBlurEnabled !== false;
    scrimBlurEls.forEach(el => {
        if ('checked' in el) el.checked = isScrimBlur;
        el.classList.toggle('on', isScrimBlur);
    });

    const currentTint = s.menuTintColor || DEFAULT_THEME.menuTintColor;
    tintEls.forEach(el => { el.value = currentTint; });
    const tintDot = document.getElementById('fxnModalMenuTintDot');
    const tintHex = document.getElementById('fxnModalMenuTintHex');
    if (tintDot) tintDot.style.background = currentTint;
    if (tintHex) tintHex.textContent = currentTint;

    const op = s.menuOpacity !== undefined ? s.menuOpacity : DEFAULT_THEME.menuOpacity;
    opacityEls.forEach(el => { el.value = op; });
    opacityValEls.forEach(el => { el.textContent = `${Math.round(op)}%`; });

    const blurEn = s.menuBlurEnabled !== undefined ? s.menuBlurEnabled : DEFAULT_THEME.menuBlurEnabled;
    blurEnabledEls.forEach(el => {
        if ('checked' in el) el.checked = !!blurEn;
        el.classList.toggle('on', !!blurEn);
    });
    blurControlBoxes.forEach(box => {
        box.style.display = blurEn ? 'block' : 'none';
    });

    const blur = s.menuBlur !== undefined ? s.menuBlur : DEFAULT_THEME.menuBlur;
    blurEls.forEach(el => { el.value = blur; });
    blurValEls.forEach(el => { el.textContent = `${Math.round(blur)}px`; });

    // 2. Контур текста
    const oEnEls = [document.getElementById('fxnTextOutlineEnabled'), document.getElementById('fxnModalTextOutlineEnabled')].filter(Boolean);
    const oCtlBoxes = [document.getElementById('fxnTextOutlineControls'), document.getElementById('fxnModalTextOutlineControls')].filter(Boolean);
    const oColEls = [document.getElementById('fxnTextOutlineColor'), document.getElementById('fxnModalTextOutlineColor')].filter(Boolean);
    const oWEs = [document.getElementById('fxnTextOutlineWidth'), document.getElementById('fxnModalTextOutlineWidth')].filter(Boolean);
    const oWVEs = [document.getElementById('fxnTextOutlineWidthValue'), document.getElementById('fxnModalTextOutlineWidthValue')].filter(Boolean);

    oEnEls.forEach(el => {
        if ('checked' in el) el.checked = !!s.textOutlineEnabled;
        el.classList.toggle('on', !!s.textOutlineEnabled);
    });
    oCtlBoxes.forEach(box => {
        box.style.display = s.textOutlineEnabled ? 'flex' : 'none';
        if (s.textOutlineEnabled) box.style.flexDirection = 'column';
    });
    const currentOutlineColor = s.textOutlineColor || '#000000';
    oColEls.forEach(el => { el.value = currentOutlineColor; });
    const outlineDot = document.getElementById('fxnModalTextOutlineDot');
    const outlineHex = document.getElementById('fxnModalTextOutlineHex');
    if (outlineDot) outlineDot.style.background = currentOutlineColor;
    if (outlineHex) outlineHex.textContent = currentOutlineColor;

    oWEs.forEach(el => { el.value = s.textOutlineWidth !== undefined ? s.textOutlineWidth : 1; });
    oWVEs.forEach(el => { el.textContent = `${s.textOutlineWidth !== undefined ? s.textOutlineWidth : 1}px`; });

    applyFptMenuTransparency(s);
    applyFptTextOutline(s);
    if (typeof window.updateFoxenAllSliders === 'function') {
        window.updateFoxenAllSliders();
    }
}

// ── Контур тексту ───────────────────────────────────────────────────────────
async function applyFptTextOutline(override) {
    let s = override;
    if (!s) {
        const { foxenTheme = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenTheme');
        s = { ...DEFAULT_THEME, ...foxenTheme };
    }
    const STYLE_ID = 'fxn-text-outline-style';
    let styleEl = document.getElementById(STYLE_ID);

    const liveTranspEl = document.getElementById('fxnMenuTransparentEnabled') || document.getElementById('fxnModalMenuTransparent');
    const menuTransparent = liveTranspEl ? (liveTranspEl.checked ?? liveTranspEl.classList.contains('on')) : !!s.menuTransparent;

    if (!s.textOutlineEnabled || !menuTransparent) {
        if (styleEl) styleEl.remove();
        return;
    }
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = STYLE_ID;
        document.head.appendChild(styleEl);
    }
    const w = Math.max(0, parseFloat(s.textOutlineWidth) || 0);
    const c = s.textOutlineColor || '#000000';
    if (w <= 0) { if (styleEl) styleEl.textContent = ''; return; }

    const o = w.toFixed(2);
    const shadow = [
        `${o}px 0 0 ${c}`, `-${o}px 0 0 ${c}`, `0 ${o}px 0 ${c}`, `0 -${o}px 0 ${c}`,
        `${o}px ${o}px 0 ${c}`, `-${o}px -${o}px 0 ${c}`, `${o}px -${o}px 0 ${c}`, `-${o}px ${o}px 0 ${c}`
    ].join(', ');
    styleEl.textContent = `
        .foxen-popup h1, .foxen-popup h2, .foxen-popup h3, .foxen-popup h4,
        .foxen-popup h5, .foxen-popup p, .foxen-popup span:not(.material-symbols-rounded):not(.material-icons):not(.nav-icon),
        .foxen-popup label, .foxen-popup a, .foxen-popup li, .foxen-popup small,
        .foxen-popup .range-label, .foxen-popup b, .foxen-popup strong, .foxen-popup code {
            text-shadow: ${shadow} !important;
        }
        .foxen-popup input, .foxen-popup textarea, .foxen-popup select,
        .foxen-popup .material-symbols-rounded, .foxen-popup .material-icons,
        .foxen-popup .nav-icon {
            text-shadow: none !important;
        }
    `;
}

async function setupFptTextOutline() {
    const { foxenTheme = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenTheme');
    const s = { ...DEFAULT_THEME, ...foxenTheme };

    const enabledEls = [document.getElementById('fxnTextOutlineEnabled'), document.getElementById('fxnModalTextOutlineEnabled')].filter(Boolean);
    const controlsBoxes = [document.getElementById('fxnTextOutlineControls'), document.getElementById('fxnModalTextOutlineControls')].filter(Boolean);
    const colorEls = [document.getElementById('fxnTextOutlineColor'), document.getElementById('fxnModalTextOutlineColor')].filter(Boolean);
    const widthEls = [document.getElementById('fxnTextOutlineWidth'), document.getElementById('fxnModalTextOutlineWidth')].filter(Boolean);
    const widthValEls = [document.getElementById('fxnTextOutlineWidthValue'), document.getElementById('fxnModalTextOutlineWidthValue')].filter(Boolean);

    const wireListener = (el, event, handler) => {
        if (!el || el.dataset.fptOutlineWired === 'true') return;
        el.dataset.fptOutlineWired = 'true';
        el.addEventListener(event, handler);
    };

    const read = () => {
        const isEn = enabledEls[0] ? (enabledEls[0].checked ?? enabledEls[0].classList.contains('on')) : !!s.textOutlineEnabled;
        const col = (colorEls[0] && colorEls[0].value) || '#000000';
        const w = widthEls[0] ? parseFloat(widthEls[0].value) : 1;
        return {
            textOutlineEnabled: isEn,
            textOutlineColor: col,
            textOutlineWidth: w
        };
    };

    const save = async () => {
        try {
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
            const next = { ...DEFAULT_THEME, ...foxenTheme, ...read() };
            delete next.bgImage;
            await ext.storage.local.set({ foxenTheme: next });
        } catch (_) {}
    };

    const onOutlineChange = (patch, saveNow = false) => {
        const cur = { ...read(), ...patch };
        enabledEls.forEach(el => {
            if ('checked' in el) el.checked = !!cur.textOutlineEnabled;
            el.classList.toggle('on', !!cur.textOutlineEnabled);
        });
        controlsBoxes.forEach(box => {
            box.style.display = cur.textOutlineEnabled ? 'flex' : 'none';
            if (cur.textOutlineEnabled) box.style.flexDirection = 'column';
        });
        colorEls.forEach(el => { el.value = cur.textOutlineColor; });
        const outlineDot = document.getElementById('fxnModalTextOutlineDot');
        const outlineHex = document.getElementById('fxnModalTextOutlineHex');
        if (outlineDot) outlineDot.style.background = cur.textOutlineColor;
        if (outlineHex) outlineHex.textContent = cur.textOutlineColor;

        widthEls.forEach(el => { el.value = cur.textOutlineWidth; });
        widthValEls.forEach(el => { el.textContent = `${cur.textOutlineWidth}px`; });

        applyFptTextOutline({ ...DEFAULT_THEME, ...s, ...cur });
        if (saveNow) save();
    };

    enabledEls.forEach(el => {
        wireListener(el, 'change', (e) => {
            const isChecked = el.tagName === 'INPUT' ? el.checked : (e.detail?.checked ?? el.classList.contains('on'));
            onOutlineChange({ textOutlineEnabled: isChecked }, true);
        });
    });

    colorEls.forEach(el => {
        wireListener(el, 'input', (e) => onOutlineChange({ textOutlineColor: e.target.value }, false));
        wireListener(el, 'change', (e) => onOutlineChange({ textOutlineColor: e.target.value }, true));
    });

    widthEls.forEach(el => {
        wireListener(el, 'input', (e) => onOutlineChange({ textOutlineWidth: parseFloat(e.target.value) }, false));
        wireListener(el, 'change', (e) => onOutlineChange({ textOutlineWidth: parseFloat(e.target.value) }, true));
    });
}

function initResponsiveNavbar() {
    if (window.__foxenResponsiveNavbarInit) {
        if (typeof window.__foxenRefreshNavbarLayout === 'function') {
            window.__foxenRefreshNavbarLayout();
        }
        return;
    }

    const header = document.getElementById('header');
    if (!header) {
        const obs = new MutationObserver(() => {
            if (document.getElementById('header')) {
                obs.disconnect();
                initResponsiveNavbar();
            }
        });
        obs.observe(document.documentElement, { childList: true, subtree: true });
        return;
    }

    const nav = header.querySelector('nav.navbar');
    const navHeader = nav?.querySelector('.navbar-header');
    const brand = navHeader?.querySelector('.navbar-brand');
    const navRight = nav?.querySelector('.navbar-nav.navbar-right');
    if (!nav || !navHeader || !brand) return;

    window.__foxenResponsiveNavbarInit = true;

    const root = document.documentElement;
    const CLS_SEARCH = 'fxn-nav-compact-search';
    const CLS_HIDE_FIN = 'fxn-nav-hide-fin-label';
    const CLS_LINKS = 'fxn-nav-compact-links';

    let searchBtn = document.getElementById('fxnNavSearchBtn');
    if (!searchBtn) {
        searchBtn = document.createElement('button');
        searchBtn.type = 'button';
        searchBtn.id = 'fxnNavSearchBtn';
        searchBtn.setAttribute('aria-label', 'Поиск');
        searchBtn.setAttribute('aria-expanded', 'false');
        searchBtn.title = 'Поиск по играм и продавцам';
        searchBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>';
        brand.insertAdjacentElement('afterend', searchBtn);
    }

    let searchPopover = document.querySelector('body > .fxn-nav-search-popover') || nav.querySelector('.fxn-nav-search-popover');
    if (!searchPopover) {
        searchPopover = document.createElement('div');
        searchPopover.className = 'fxn-nav-search-popover';
        searchPopover.setAttribute('role', 'dialog');
        searchPopover.setAttribute('aria-label', 'Поиск');
        (document.body || document.documentElement).appendChild(searchPopover);
    } else if (searchPopover.parentElement !== document.body && document.body) {
        document.body.appendChild(searchPopover);
    }

    function positionSearchPopover() {
        if (!searchPopover || !nav) return;
        const r = nav.getBoundingClientRect();
        const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
        const navW = Math.max(220, Math.round(r.width));
        const popW = navW <= 560 ? navW : Math.min(520, navW);
        const isBottom = root.classList.contains('fxn-header-bottom') || (document.body && document.body.classList.contains('fxn-header-bottom'));
        if (isBottom) {
            searchPopover.style.top = 'auto';
            searchPopover.style.bottom = `${Math.max(8, Math.round(window.innerHeight - r.top + 8))}px`;
        } else {
            searchPopover.style.bottom = 'auto';
            searchPopover.style.top = `${Math.max(8, Math.round(r.bottom + 8))}px`;
        }
        const centeredLeft = Math.round(r.left + (r.width - popW) / 2);
        const left = Math.max(10, Math.min(centeredLeft, vw - popW - 10));
        searchPopover.style.left = `${left}px`;
        searchPopover.style.width = `${popW}px`;
    }

    let activityLi = document.getElementById('fxnNavActivityLi');
    let activityBtn = document.getElementById('fxnNavActivityBtn');
    let activityBadge = document.getElementById('fxnNavActivityBadge');
    let activityMenu = activityLi?.querySelector('.fxn-nav-activity-menu') || null;

    let isApplying = false;
    let rafId = 0;

    function getActivityLinks() {
        if (!navRight) return [];
        const selectors = [
            { sel: 'a.menu-item-orders', fallback: 'Покупки' },
            { sel: 'a.menu-item-trade', fallback: 'Продажи' },
            { sel: 'a.menu-item-chat', fallback: 'Сообщения' }
        ];
        const items = [];
        selectors.forEach(({ sel, fallback }) => {
            const a = navRight.querySelector(sel);
            if (!a) return;
            const li = a.closest('li');
            if (li) li.classList.add('fxn-nav-activity-src');
            items.push({ a, fallback });
        });
        return items;
    }

    function ensureUserTag() {
        if (!navRight) return;
        const userLink = navRight.querySelector('.user-link');
        const userLi = userLink?.closest('li');
        if (userLi) userLi.classList.add('fxn-nav-user-li');
        tagMobileDuplicates(userLi);
    }

    // FunPay renders the user-menu items (username, settings, language, currency, logout)
    // both inside the avatar dropdown AND as flat top-level <li> for the mobile menu.
    // On the desktop pill navbar the flat copies must stay hidden.
    function tagMobileDuplicates(userLi) {
        if (!userLi) return;
        nav.querySelectorAll('.navbar-nav > li').forEach((li) => {
            if (li === userLi || li.id === 'fxnNavActivityLi' || li.id === 'foxenButtonLi' || li.id === 'foxen-piggy-bank-icon-li') return;
            const a = li.querySelector(':scope > a');
            if (!a) return;
            const cls = a.className || '';
            const href = a.getAttribute('href') || '';
            const isDup =
                /menu-item-(logout|settings|langs|currencies)/.test(cls) ||
                /account\/logout|\/account\/settings|\/settings/.test(href) ||
                (/\/users\/\d+/.test(href) && !a.querySelector('.user-link-photo') && !a.classList.contains('user-link')) ||
                (a.classList.contains('user-link-dropdown') === false && !!a.querySelector('.user-link-name') && !a.querySelector('.user-link-photo'));
            if (isDup) li.classList.add('fxn-nav-mobile-dup');
        });
    }

    function ensureActivityDropdown() {
        if (!navRight) return;
        const links = getActivityLinks();
        if (!links.length) return;

        if (!activityLi) {
            activityLi = document.createElement('li');
            activityLi.id = 'fxnNavActivityLi';
            activityLi.innerHTML = `
                <button type="button" id="fxnNavActivityBtn" aria-label="Покупки, продажи и сообщения" aria-expanded="false" title="Покупки, продажи, сообщения">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"></polyline><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"></path></svg>
                    <span id="fxnNavActivityBadge"></span>
                </button>
                <div class="fxn-nav-activity-menu" role="menu"></div>
            `;
            const balLi = navRight.querySelector('a.menu-item-balance')?.closest('li');
            if (balLi) {
                balLi.insertAdjacentElement('beforebegin', activityLi);
            } else {
                const userLi = navRight.querySelector('.user-link')?.closest('li');
                if (userLi) userLi.insertAdjacentElement('beforebegin', activityLi);
                else navRight.appendChild(activityLi);
            }
            activityBtn = activityLi.querySelector('#fxnNavActivityBtn');
            activityBadge = activityLi.querySelector('#fxnNavActivityBadge');
            activityMenu = activityLi.querySelector('.fxn-nav-activity-menu');

            activityBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                closeSearchPopover();
                syncActivityMenu();
                const open = activityLi.classList.toggle('is-open');
                activityBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
        }
    }

    function syncActivityMenu() {
        const links = getActivityLinks();
        if (!activityMenu || !activityBadge) return;
        let total = 0;
        const frag = document.createDocumentFragment();
        links.forEach(({ a, fallback }) => {
            const clone = a.cloneNode(true);
            const srcBadge = clone.querySelector('.badge');
            let badgeText = '';
            if (srcBadge) {
                const raw = (srcBadge.textContent || '').trim();
                const hidden = a.querySelector('.badge')?.classList.contains('hidden');
                if (raw && !hidden) {
                    badgeText = raw;
                    const n = parseInt(raw, 10);
                    if (Number.isFinite(n) && n > 0) total += n;
                }
                srcBadge.remove();
            }
            const label = (clone.textContent || '').replace(/\s+/g, ' ').trim() || fallback;
            const item = document.createElement('a');
            item.className = 'fxn-nav-act-item';
            item.href = a.getAttribute('href') || '#';
            item.setAttribute('role', 'menuitem');
            const lblSpan = document.createElement('span');
            lblSpan.textContent = label;
            item.appendChild(lblSpan);
            if (badgeText) {
                const b = document.createElement('span');
                b.className = 'fxn-nav-act-badge';
                b.textContent = badgeText;
                item.appendChild(b);
            }
            frag.appendChild(item);
        });
        activityMenu.innerHTML = '';
        activityMenu.appendChild(frag);
        if (total > 0) {
            activityBadge.textContent = total > 99 ? '99+' : String(total);
            activityBadge.classList.add('has-count');
        } else {
            activityBadge.textContent = '';
            activityBadge.classList.remove('has-count');
        }
    }

    function closeSearchPopover() {
        if (searchPopover.classList.contains('is-open')) {
            searchPopover.classList.remove('is-open');
            searchBtn.setAttribute('aria-expanded', 'false');
        }
    }

    function closeActivityMenu() {
        if (activityLi && activityLi.classList.contains('is-open')) {
            activityLi.classList.remove('is-open');
            activityBtn?.setAttribute('aria-expanded', 'false');
        }
    }

    function getSearchForms() {
        const gameForm = document.querySelector('form.promo-games-filter');
        const rmtForm = document.getElementById('fp-rmthub-form');
        return { gameForm, rmtForm };
    }

    function syncSearchFormsMount(isCompact) {
        const { gameForm, rmtForm } = getSearchForms();
        if (isCompact) {
            if (gameForm && gameForm.parentElement !== searchPopover) {
                searchPopover.appendChild(gameForm);
            }
            if (rmtForm && rmtForm.parentElement !== searchPopover) {
                searchPopover.appendChild(rmtForm);
            }
        } else {
            closeSearchPopover();
            if (gameForm && gameForm.parentElement !== navHeader) {
                searchBtn.insertAdjacentElement('afterend', gameForm);
            }
            if (rmtForm && rmtForm.parentElement !== navHeader) {
                const anchor = gameForm || searchBtn;
                anchor.insertAdjacentElement('afterend', rmtForm);
            }
        }
    }

    function applyTier(tier) {
        root.classList.toggle(CLS_SEARCH, tier >= 1);
        root.classList.toggle(CLS_HIDE_FIN, tier >= 2);
        root.classList.toggle(CLS_LINKS, tier >= 3);
        syncSearchFormsMount(tier >= 1);
    }

    function evaluateNavbarLayout() {
        if (isApplying) return;
        isApplying = true;
        try {
            ensureUserTag();
            ensureActivityDropdown();
            syncActivityMenu();

            const w = window.innerWidth || document.documentElement.clientWidth || 1280;
            if (w < 768) {
                root.classList.add(CLS_SEARCH);
                root.classList.remove(CLS_HIDE_FIN, CLS_LINKS);
                syncSearchFormsMount(true);
                return;
            }

            let tier = 0;
            if (w < 980) tier = 3;
            else if (w < 1120) tier = 2;
            else if (w < 1300) tier = 1;

            applyTier(tier);

            // Dynamic overflow guard: escalate tier until navbar fits strictly on one row
            const cf = nav.querySelector('.container-fluid');
            if (cf) {
                while (tier < 3 && cf.scrollWidth > cf.clientWidth + 2) {
                    tier += 1;
                    applyTier(tier);
                }
            }
        } finally {
            isApplying = false;
        }
    }

    let navEvalTimer = null;
    function scheduleEvaluate() {
        if (navEvalTimer) return;
        navEvalTimer = setTimeout(() => {
            navEvalTimer = null;
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
                rafId = 0;
                evaluateNavbarLayout();
            });
        }, 100);
    }

    searchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeActivityMenu();
        const open = searchPopover.classList.toggle('is-open');
        searchBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            positionSearchPopover();
            const firstInput = searchPopover.querySelector('input');
            if (firstInput) setTimeout(() => firstInput.focus(), 30);
        }
    });

    window.addEventListener('scroll', () => {
        if (searchPopover.classList.contains('is-open')) {
            positionSearchPopover();
        }
    }, { passive: true });

    document.addEventListener('click', (e) => {
        const target = e.target;
        if (!target) return;
        if (searchPopover.classList.contains('is-open')) {
            const insideSearch = searchPopover.contains(target)
                || searchBtn.contains(target)
                || !!target.closest?.('#fp-rmthub-drop');
            if (!insideSearch) closeSearchPopover();
        }
        if (activityLi && activityLi.classList.contains('is-open')) {
            if (!activityLi.contains(target)) closeActivityMenu();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeSearchPopover();
            closeActivityMenu();
        }
    });

    window.addEventListener('resize', () => {
        if (searchPopover.classList.contains('is-open')) positionSearchPopover();
        scheduleEvaluate();
    }, { passive: true });
    if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(scheduleEvaluate);
        ro.observe(document.documentElement);
    }

    const mo = new MutationObserver((mutations) => {
        if (isApplying) return;
        for (const m of mutations) {
            if (m.target && (m.target.id === 'fxnNavActivityMenu' || m.target.classList?.contains('fxn-nav-activity-menu') || m.target.id === 'fxnNavActivityBadge')) {
                continue;
            }
            scheduleEvaluate();
            break;
        }
    });
    mo.observe(header, { childList: true, subtree: true });

    window.__foxenRefreshNavbarLayout = evaluateNavbarLayout;
    evaluateNavbarLayout();
}

// Ensure custom theme, header position, responsive pill navbar and animated-bg safeguards are applied on load
window.applyCustomTheme = applyCustomTheme;
window.applyHeaderPosition = applyHeaderPosition;
window.initResponsiveNavbar = initResponsiveNavbar;
applyCustomTheme().catch(() => {});
applyHeaderPosition().catch(() => {});
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initResponsiveNavbar(), { once: true });
} else {
    initResponsiveNavbar();
}

// Real-time synchronization across all tabs on theme changes
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local') {
            if (changes.foxenTheme || changes.foxenThemeBgImage || changes.foxenAccentColor) {
                if (typeof applyCustomTheme === 'function') {
                    applyCustomTheme().catch(() => {});
                }
            }
            if (changes.headerPositionBottom || changes.foxenTheme) {
                if (typeof applyHeaderPosition === 'function') {
                    applyHeaderPosition().catch(() => {});
                }
            }
        }
    });
}