// content/theme_flash_fix.js
// Мгновенное применение темы и устранение белой вспышки (FOUC / flashbang) на FunPay.

(function () {
    'use strict';

    if (typeof window === 'undefined') return;
    if (window.top !== window.self) return;

    // Не применяем основной стиль к саппорту (у него отдельный support_theme.js)
    if (window.location && window.location.hostname === 'support.funpay.com') {
        return;
    }

    if (window.location && (window.location.pathname.startsWith('/lots/') || window.location.pathname.startsWith('/chips/'))) {
        try { document.documentElement.classList.add('fxn-lots-page'); } catch {}
    }
    if (window.location && window.location.pathname.startsWith('/account/balance')) {
        try { document.documentElement.classList.add('fxn-balance-page'); } catch {}
    }

    const HIDE_STYLE_ID = 'foxen-flash-hide-style';
    const THEME_STYLE_ID = 'foxen-custom-theme';
    const FONT_STYLE_ID = 'foxen-google-fonts';
    const DISABLED_FEATURES_STYLE_ID = 'foxen-disabled-features';
    const BALANCE_PREHIDE_STYLE_ID = 'foxen-balance-prehide';
    const LIVE_STYLES_ID = 'foxen-magic-stick-persistent-styles';
    const BLUR_STYLE_ID = 'foxen-blur-style-early';
    const SHOWCASE_FILTERS_EARLY_STYLE_ID = 'fxn-showcase-filters-early-style';
    const CHAT_FOLDERS_EARLY_STYLE_ID = 'fxn-cf-early-style';
    const BG_CACHE_MAX_LEN = 524288; // 512 KB cap for sync localStorage/sessionStorage wallpaper cache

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
        scrollbarWidth: 8
    };

    const SELECTOR_MAP = {
        rmthub_seller_search: '#fp-rmthub-form, .fp-rmthub-form, #header .navbar-form.fp-rmthub-form, .fxn-nav-search-popover #fp-rmthub-form, #fp-rmthub-drop',
        chat_ai_rewrite_btn: '#aiModeToggleBtn',
        chat_char_counter: '#fp-chat-char-count',
        profanity_warning: '#foxenProfanityWarning',
        chat_read_all_btn: '#foxen-read-all-btn',
        chat_filter_marked_btn: '#foxen-filter-marked-btn',
        chat_folders: '#fxnChatFoldersRail, #fxnCfContextMenu, #fxnCfEditorOverlay',
        chat_menu_buyer_history: '#fp-buyer-hist-menu-btn',
        chat_menu_translate: '#fp-translate-menu-btn',
        chat_menu_export: '#fp-export-chat-menu-btn',
        chat_menu_blacklist: '#fp-blacklist-menu-btn',
        chat_image_generator_btn: '#foxenGenerateImageBtn, .generate-btn-container',
        lot_ai_gen_btn: '#foxen-ai-gen-btn-wrapper',
        lot_font_controls: '.foxen-font-controls, .foxen-symbols-panel',
        lot_keyboard_btn: '#foxenKeyboardToggleBtn',
        lot_translate_btn: '#foxen-translate-btn',
        lot_exact_price_btn: '.set-exact-price',
        lot_paste_bar: '#foxen-paste-bar',
        lot_clone_btn: '.foxen-clone-btn',
        lot_import_btn: '.foxen-import-btn',
        lot_public_clone_btn: '#foxen-public-clone-btn',
        lot_search_bar: '#fp-lot-search-bar',
        lot_select_btn: '#foxen-select-lots-btn',
        lot_reactivate_btn: '#foxen-reactivate-lots-btn',
        lot_pinned_container: '#foxen-pinned-lots-container',
        market_analytics_btn: '#fpTools-market-analytics-btn-wrapper',
        sales_stats_expand: '#fpTools-stats-extra, #fpTools-stats-expand-btn',
        notes_add_status_btn: '#foxen-add-status-btn',
        custom_screenshot: '.fxn-dock-item[data-section="custom_screenshot"], .fxn-ss-scrim, #fxn-screenshot-modal'
    };

    function hexToRgba(hex, alpha) {
        let r = 0, g = 0, b = 0;
        if (hex.length == 4) {
            r = "0x" + hex[1] + hex[1]; g = "0x" + hex[2] + hex[2]; b = "0x" + hex[3] + hex[3];
        } else if (hex.length == 7) {
            r = "0x" + hex[1] + hex[2]; g = "0x" + hex[3] + hex[4]; b = "0x" + hex[5] + hex[6];
        }
        return `rgba(${+r},${+g},${+b},${alpha})`;
    }

    function isAnimatedBackground(bgImage, isExplicitAnim = false) {
        if (isExplicitAnim) return true;
        if (!bgImage) return false;
        const s = String(bgImage).toLowerCase();
        return s.startsWith('data:image/gif') ||
               s.includes('image/gif') ||
               s.includes('.gif') ||
               s.includes('r0lgod') ||
               s.includes('r0lht2') ||
               s.includes('base64,r0l') ||
               s.includes('image/webp') ||
               s.includes('.webp') ||
               s.includes('tenor.com') ||
               s.includes('giphy.com') ||
               s.includes('gfycat.com') ||
               s.includes('blob:');
    }

    function getCustomThemeCss(settings, opts = {}) {
        let cleanBg = (settings.bgImage || '').trim();
        let bgImageCss;
        if (!cleanBg && opts.deferDefaultBg) {
            bgImageCss = 'none';
        } else if (!cleanBg) {
            bgImageCss = 'url("https://i.ibb.co/Kpm5M7gg/Foxen-BCKG.png")';
        } else if (cleanBg.startsWith('url(')) {
            bgImageCss = cleanBg;
        } else {
            bgImageCss = `url("${cleanBg.replace(/"/g, '\\"')}")`;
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
                background-image: ${bgImageCss} !important;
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
            .offer, .bg-light-style .offer { background: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; padding: 20px; border-radius: 10px; }
            .tc, .bg-light-style .tc { background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; border-radius: 10px; }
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
                    top: 66px !important;
                    width: 374px !important;
                    max-height: calc(100vh - 82px) !important;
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
            .nav-abc .nav>li>a:hover, .nav-abc .nav>li>a:focus { text-decoration: none; cursor: default; color: #ACCENT_COLOR# !important; }
            a:focus { text-decoration: none; cursor: default; color: #fff !important; }
            .list-inline>li:after { content: " ·"; color: #919191; }
            .media-user.style-circle .avatar-photo:after, .media-user.style-circle .avatar-photo::after { background: #20ff00 !important; border: 3px solid rgba(0, 0, 0, 0.34) !important; }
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
            .tc.table-hover .tc-item, .bg-light-style .tc.table-hover .tc-item { background-color: var(--fxn-theme-container-bg, ${containerBgRgba}) !important; }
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
            .bootstrap-select > .btn.dropdown-toggle, .bootstrap-select > .dropdown-toggle, .bootstrap-select .btn.btn-default.dropdown-toggle, .form-narrow .bootstrap-select .btn.dropdown-toggle, .form-narrow .bootstrap-select > .btn { background: #65a91a !important; background-color: #65a91a !important; border: 0px !important; border-radius: 8px !important; color: #fff !important; box-shadow: none !important; }
            .bootstrap-select > .btn.dropdown-toggle:hover, .bootstrap-select > .btn.dropdown-toggle:focus, .bootstrap-select > .btn.dropdown-toggle:active, .open > .bootstrap-select > .btn.dropdown-toggle, .open > .bootstrap-select > .btn { background: #589516 !important; background-color: #589516 !important; border: 0px !important; color: #fff !important; }
            .bootstrap-select .dropdown-toggle .filter-option { background: transparent !important; background-color: transparent !important; border: 0px !important; color: #fff !important; }
            .bootstrap-select .dropdown-toggle .caret, .bootstrap-select .dropdown-toggle .bs-caret, .bootstrap-select .dropdown-toggle span { color: #fff !important; border-top-color: #fff !important; }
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
            .payment-title { color: #fff !important; font-weight: bold; }
            .bootstrap-select .dropdown-menu>li>a { color: #b0b0b0 !important; }
            .bootstrap-select .dropdown-menu>.active>a, .bootstrap-select .dropdown-menu>.active>a:hover, .bootstrap-select .dropdown-menu>.active>a:focus { background-color: #1b1b1b !important; color: #82dd1e !important; }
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
            if (!settings.showCircles) { circleCss += ` .cd-container { display: none !important; }`; }
            themedCss += circleCss;
        }
        if (settings.enableImprovedSeparators) {
            themedCss += `
                .tc:not(.tc-selling):not(.tc-finance) .tc-item > div { position: relative; border-top: none !important; }
                .tc:not(.tc-selling):not(.tc-finance) .tc-item > div::before { content: ""; position: absolute; top: 0; left: 0; width: 100%; height: 1px; background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.22) 20%, rgba(255, 255, 255, 0.38) 50%, rgba(255, 255, 255, 0.22) 80%, transparent 100%) !important; filter: blur(1px); box-shadow: 0 0 8px rgba(255, 255, 255, 0.16); pointer-events: none; }
                .dropdown-menu>li+li, .dropdown-menu .dropdown-menu>li { border-top: none !important; position: relative; }
                .dropdown-menu>li+li::before, .dropdown-menu .dropdown-menu>li::before { content: ""; position: absolute; top: 0; left: 8px; right: 8px; height: 1px; background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.22) 20%, rgba(255, 255, 255, 0.38) 50%, rgba(255, 255, 255, 0.22) 80%, transparent 100%) !important; filter: blur(1px); box-shadow: 0 0 8px rgba(255, 255, 255, 0.16); pointer-events: none; }
                #header .dropdown-menu > li::before, #header .dropdown-menu > li + li::before, #header .dropdown-menu .dropdown-menu > li::before { content: none !important; display: none !important; }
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
                .tc .tc-item,
                .tc.table-hover .tc-item,
                .bg-light-style .tc.table-hover .tc-item {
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
                ::-webkit-scrollbar { width: ${settings.scrollbarWidth}px; }
                ::-webkit-scrollbar-track { background: ${settings.scrollbarTrackColor}; }
                ::-webkit-scrollbar-thumb { background: ${settings.scrollbarThumbColor}; border-radius: ${settings.scrollbarWidth}px; }
                ::-webkit-scrollbar-thumb:hover { background: ${settings.scrollbarThumbColor}CC; }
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

    function manageFontImports(settings) {
        if (document.getElementById(FONT_STYLE_ID)) return;
        const font = settings.font;
        const isGoogleFont = GOOGLE_FONTS.includes(font);
        if (isGoogleFont) {
            const styleEl = document.createElement('style');
            styleEl.id = FONT_STYLE_ID;
            styleEl.textContent = `@import url('https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}:wght@400;700&display=swap');`;
            (document.head || document.documentElement).appendChild(styleEl);
        }
    }

    function getEarlyBlurCss() {
        return `
            /* Early Blur Shield for Contact List (Zero-Flash on reload) */
            html.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .media-user-name,
            html.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .contact-item-message,
            html.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .avatar-photo,
            html.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .media-object,
            html.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .contact-item-time,
            html.fxn-blur-chats a.contact-item:not(.active):not(:hover) .media-user-name,
            html.fxn-blur-chats a.contact-item:not(.active):not(:hover) .contact-item-message,
            html.fxn-blur-chats a.contact-item:not(.active):not(:hover) .avatar-photo,
            html.fxn-blur-chats a.contact-item:not(.active):not(:hover) .media-object,
            html.fxn-blur-chats a.contact-item:not(.active):not(:hover) .contact-item-time,
            html.fxn-blur-chats .contact-item:not(.active):not(:hover) .media-user-name,
            html.fxn-blur-chats .contact-item:not(.active):not(:hover) .contact-item-message,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .media-user-name,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .contact-item-message,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .avatar-photo,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .media-object,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):not(:hover) .contact-item-time,
            body.fxn-blur-chats a.contact-item:not(.active):not(:hover) .media-user-name,
            body.fxn-blur-chats a.contact-item:not(.active):not(:hover) .contact-item-message,
            body.fxn-blur-chats a.contact-item:not(.active):not(:hover) .avatar-photo,
            body.fxn-blur-chats a.contact-item:not(.active):not(:hover) .media-object,
            body.fxn-blur-chats a.contact-item:not(.active):not(:hover) .contact-item-time,
            body.fxn-blur-chats .contact-item:not(.active):not(:hover) .media-user-name,
            body.fxn-blur-chats .contact-item:not(.active):not(:hover) .contact-item-message {
                filter: blur(6px) !important;
                user-select: none !important;
            }
            html.fxn-blur-chats .contact-list .contact-item.active,
            html.fxn-blur-chats .contact-list .contact-item.active *,
            html.fxn-blur-chats a.contact-item.active,
            html.fxn-blur-chats a.contact-item.active *,
            html.fxn-blur-chats .contact-item.active,
            html.fxn-blur-chats .contact-item.active *,
            body.fxn-blur-chats .contact-list .contact-item.active,
            body.fxn-blur-chats .contact-list .contact-item.active *,
            body.fxn-blur-chats a.contact-item.active,
            body.fxn-blur-chats a.contact-item.active *,
            body.fxn-blur-chats .contact-item.active,
            body.fxn-blur-chats .contact-item.active * {
                filter: blur(0px) !important;
                user-select: auto !important;
            }
            html.fxn-blur-chats .contact-list .contact-item:hover,
            html.fxn-blur-chats .contact-list .contact-item:hover *,
            html.fxn-blur-chats .contact-list .contact-item:not(.active):hover,
            html.fxn-blur-chats .contact-list .contact-item:not(.active):hover *,
            html.fxn-blur-chats a.contact-item:not(.active):hover,
            html.fxn-blur-chats a.contact-item:not(.active):hover *,
            html.fxn-blur-chats a.contact-item:hover,
            html.fxn-blur-chats a.contact-item:hover *,
            html.fxn-blur-chats .contact-item:hover,
            html.fxn-blur-chats .contact-item:hover *,
            body.fxn-blur-chats .contact-list .contact-item:hover,
            body.fxn-blur-chats .contact-list .contact-item:hover *,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):hover,
            body.fxn-blur-chats .contact-list .contact-item:not(.active):hover *,
            body.fxn-blur-chats a.contact-item:not(.active):hover,
            body.fxn-blur-chats a.contact-item:not(.active):hover *,
            body.fxn-blur-chats a.contact-item:hover,
            body.fxn-blur-chats a.contact-item:hover *,
            body.fxn-blur-chats .contact-item:hover,
            body.fxn-blur-chats .contact-item:hover * {
                filter: blur(0px) !important;
                user-select: auto !important;
            }
            .contact-item,
            .contact-item .media-user-name,
            .contact-item .contact-item-message,
            .contact-item .avatar-photo,
            .contact-item .media-object,
            .contact-item .contact-item-time {
                transition: filter 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
            }

            /* Early Blur Shield for Messages (Zero-Flash on reload) */
            html.fxn-blur-messages .chat-msg-text,
            html.fxn-blur-messages .chat-message-text,
            html.fxn-blur-messages .chat-msg-item:not(:hover) .media-user-name,
            html.fxn-blur-messages .chat-msg-item:not(:hover) .chat-msg-author-link,
            html.fxn-blur-messages .chat-msg-item:not(:hover) .chat-msg-author,
            html.fxn-blur-messages .chat-msg-item:not(:hover) img,
            html.fxn-blur-messages .chat-msg-item:not(:hover) .chat-img,
            html.fxn-blur-messages .chat-msg-item:not(:hover) a[href*="/s/chat/"],
            html.fxn-blur-messages .chat-msg-item:not(:hover) .chat-msg-body,
            html.fxn-blur-messages .chat-detail-header:not(:hover) .media-user-name,
            html.fxn-blur-messages .chat-detail-header:not(:hover) .media-user-name a,
            html.fxn-blur-messages .chat-detail-header:not(:hover) .media-left a,
            html.fxn-blur-messages .chat-header:not(:hover) .chat-header-title,
            html.fxn-blur-messages .chat-header:not(:hover) .media-user-name,
            html.fxn-blur-messages .chat-header:not(:hover) .media-user-name a,
            html.fxn-blur-messages .chat-header:not(:hover) .media-left a,
            body.fxn-blur-messages .chat-msg-text,
            body.fxn-blur-messages .chat-message-text,
            body.fxn-blur-messages .chat-msg-item:not(:hover) .media-user-name,
            body.fxn-blur-messages .chat-msg-item:not(:hover) .chat-msg-author-link,
            body.fxn-blur-messages .chat-msg-item:not(:hover) .chat-msg-author,
            body.fxn-blur-messages .chat-msg-item:not(:hover) img,
            body.fxn-blur-messages .chat-msg-item:not(:hover) .chat-img,
            body.fxn-blur-messages .chat-msg-item:not(:hover) a[href*="/s/chat/"],
            body.fxn-blur-messages .chat-msg-item:not(:hover) .chat-msg-body,
            body.fxn-blur-messages .chat-detail-header:not(:hover) .media-user-name,
            body.fxn-blur-messages .chat-detail-header:not(:hover) .media-user-name a,
            body.fxn-blur-messages .chat-detail-header:not(:hover) .media-left a,
            body.fxn-blur-messages .chat-header:not(:hover) .chat-header-title,
            body.fxn-blur-messages .chat-header:not(:hover) .media-user-name,
            body.fxn-blur-messages .chat-header:not(:hover) .media-user-name a,
            body.fxn-blur-messages .chat-header:not(:hover) .media-left a {
                filter: blur(6px) !important;
                user-select: none !important;
            }
            html.fxn-blur-messages .chat-msg-item:hover,
            html.fxn-blur-messages .chat-msg-item:hover *,
            body.fxn-blur-messages .chat-msg-item:hover,
            body.fxn-blur-messages .chat-msg-item:hover *,
            html.fxn-blur-messages .chat-header:hover,
            html.fxn-blur-messages .chat-header:hover *,
            body.fxn-blur-messages .chat-header:hover,
            body.fxn-blur-messages .chat-header:hover *,
            html.fxn-blur-messages .chat-detail-header:hover,
            html.fxn-blur-messages .chat-detail-header:hover *,
            body.fxn-blur-messages .chat-detail-header:hover,
            body.fxn-blur-messages .chat-detail-header:hover * {
                filter: blur(0px) !important;
                user-select: auto !important;
            }

            /* Never blur dropdown menus, popovers, or interactive action menus in chat */
            .chat-header .dropdown-menu,
            .chat-header .dropdown-menu *,
            .chat-header-controls .dropdown-menu,
            .chat-header-controls .dropdown-menu *,
            .chat .dropdown-menu,
            .chat .dropdown-menu *,
            .dropdown-menu.dropdown-menu-right,
            .dropdown-menu.dropdown-menu-right *,
            .fxn-chat-dd-item,
            .fxn-chat-dd-item * {
                filter: none !important;
                -webkit-filter: none !important;
                user-select: auto !important;
            }

            /* Layering to prevent messages underneath dropdown from stealing hover/events */
            .chat-header,
            .chat-full-header,
            .chat-detail-header,
            body.funpay-redesigned .chat-header {
                position: relative !important;
                z-index: 1060 !important;
            }
            .chat-header-controls,
            .chat-header .dropdown,
            .chat-header-controls .dropdown {
                position: relative !important;
                z-index: 1061 !important;
            }
            .chat-header .dropdown.open,
            .chat-header-controls .dropdown.open {
                z-index: 1065 !important;
            }
            .chat-header .dropdown-menu,
            .chat-header-controls .dropdown-menu,
            .chat .dropdown-menu,
            .dropdown-menu.dropdown-menu-right {
                z-index: 99999 !important;
            }
            .chat-msg-text,
            .chat-message-text,
            .chat-msg-item .media-user-name,
            .chat-msg-item .chat-msg-author-link,
            .chat-msg-item .chat-msg-author,
            .chat-msg-item img,
            .chat-msg-item .chat-img,
            .chat-msg-item .chat-msg-body {
                transition: filter 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
            }
        `;
    }

    function getTargetParent() {
        return document.head || document.documentElement;
    }

    function getEarlyShowcaseFiltersCss() {
        return `
            .tc-item.fxn-neg-hidden,
            a.tc-item.fxn-neg-hidden,
            a.tc-item.fxn-neg-hidden + .fxn-lot-drawer-row { display: none !important; }
            body .showcase-filters .form-inline {
                display: flex !important; flex-wrap: wrap !important; align-items: flex-end !important;
                gap: 10px 8px !important; width: 100% !important;
            }
            body .showcase-filters .lot-fields:not(.hidden):not([style*="display: none"]):not([style*="display:none"]),
            body .showcase-filters .lot-fields.live:not(.hidden):not([style*="display: none"]):not([style*="display:none"]) {
                display: contents !important;
            }
            body .showcase-filters .form-group,
            body .showcase-filters .lot-field { margin: 0 !important; min-width: 0; box-sizing: border-box !important; order: 28; }
            body .showcase-filters .form-group.hidden,
            body .showcase-filters .lot-field.hidden { display: none !important; }
            body .showcase-filters .lot-field > label,
            body .showcase-filters .form-group > label.control-label {
                display: block !important; font-size: 10.5px !important; font-weight: 500 !important;
                letter-spacing: 0.02em; color: rgba(244, 244, 245, 0.56) !important;
                margin: 0 0 4px 2px !important; line-height: 1.2 !important; white-space: nowrap;
            }
            body .showcase-filters [data-fxn-filter-kind="radio"],
            body .showcase-filters .lot-field:has(.lot-field-radio-box) { order: 10; flex: 0 1 auto; max-width: 100%; min-width: 0; }
            body .showcase-filters .lot-field-radio-box {
                display: inline-flex !important; flex-wrap: wrap !important; align-items: center !important;
                gap: 3px !important; padding: 3px !important; max-width: 100% !important; border-radius: 12px !important;
                background: linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%) !important;
                border: 1px solid rgba(255,255,255,0.12) !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.16), 0 4px 16px rgba(0,0,0,0.18) !important;
                backdrop-filter: blur(18px) saturate(165%) !important;
                -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
            }
            body .showcase-filters .lot-field .lot-field-radio-box button,
            body .showcase-filters .lot-field-radio-box .btn {
                flex: 0 0 auto !important; height: 30px !important; padding: 0 13px !important; margin: 0 !important;
                border-radius: 9px !important; border: 1px solid transparent !important;
                background: transparent !important; background-image: none !important;
                color: rgba(244,244,245,0.72) !important; font-size: 12.5px !important; font-weight: 500 !important;
                line-height: 1 !important; white-space: nowrap !important; box-shadow: none !important;
            }
            body .showcase-filters .lot-field .lot-field-radio-box button.active,
            body .showcase-filters .lot-field .lot-field-radio-box button[aria-pressed="true"],
            body .showcase-filters .lot-field .lot-field-radio-box button.btn-primary:not(.btn-default),
            body .showcase-filters .lot-field-radio-box .btn.active {
                background: linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.12) 100%) !important;
                border-color: rgba(255,255,255,0.24) !important; color: #fff !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.36), 0 2px 8px rgba(0,0,0,0.24) !important;
            }
            body .showcase-filters [data-fxn-filter-kind="select"],
            body .showcase-filters .lot-field:has(select) { order: 20; flex: 1 1 165px; min-width: 148px; max-width: 230px; }
            body .showcase-filters [data-fxn-filter-kind="select"] select.form-control,
            body .showcase-filters [data-fxn-filter-kind="select"] .bootstrap-select,
            body .showcase-filters [data-fxn-filter-kind="select"] .bootstrap-select > .btn,
            body .showcase-filters .lot-field select.form-control,
            body .showcase-filters .lot-field .bootstrap-select,
            body .showcase-filters .lot-field .bootstrap-select > .btn {
                width: 100% !important; max-width: 100% !important; min-width: 0 !important;
                height: 38px !important; margin: 0 !important; box-sizing: border-box !important; border-radius: 11px !important;
                background: linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.04) 100%) !important;
                border: 1px solid rgba(255,255,255,0.14) !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.20), 0 4px 14px rgba(0,0,0,0.16) !important;
                backdrop-filter: blur(18px) saturate(165%) !important;
                -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
                color: rgba(244,244,245,0.94) !important; font-size: 13px !important; font-weight: 500 !important;
            }
            body .showcase-filters [data-fxn-filter-kind="range"],
            body .showcase-filters .lot-field:has(.lot-field-range-box) { order: 25; flex: 1 1 190px; min-width: 168px; max-width: 248px; }
            body .showcase-filters .lot-field-range-box { display: flex !important; align-items: center !important; gap: 6px !important; width: 100% !important; }
            body .showcase-filters .lot-field-range-box input,
            body .showcase-filters .lot-field-range-box .form-control,
            body .showcase-filters [data-fxn-filter-kind="range"] input.form-control {
                flex: 1 1 0 !important; min-width: 0 !important; width: 100% !important; height: 38px !important;
                padding: 0 11px !important; margin: 0 !important; border-radius: 11px !important;
                background: linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%) !important;
                border: 1px solid rgba(255,255,255,0.14) !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 4px 14px rgba(0,0,0,0.16) !important;
                backdrop-filter: blur(18px) saturate(165%) !important;
                -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
                color: rgba(244,244,245,0.94) !important; font-size: 12.5px !important; box-sizing: border-box !important;
            }
            body .showcase-filters [data-fxn-filter-kind="search"],
            body .showcase-filters .form-group.has-feedback { order: 30; flex: 1 1 220px; min-width: 190px; max-width: 300px; position: relative !important; }
            body .showcase-filters .form-group.has-feedback input,
            body .showcase-filters [data-fxn-filter-kind="search"] input.form-control {
                width: 100% !important; max-width: 100% !important; min-width: 0 !important; height: 38px !important;
                padding: 0 36px 0 13px !important; margin: 0 !important; box-sizing: border-box !important; border-radius: 11px !important;
                background: linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.035) 100%) !important;
                border: 1px solid rgba(255,255,255,0.14) !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.20), 0 4px 14px rgba(0,0,0,0.16) !important;
                backdrop-filter: blur(18px) saturate(165%) !important;
                -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
                color: rgba(244,244,245,0.94) !important; font-size: 13px !important;
            }
            body .showcase-filters .form-group.has-feedback .form-control-feedback {
                position: absolute !important; right: 0 !important; top: auto !important; bottom: 0 !important;
                width: 36px !important; height: 38px !important; line-height: 38px !important; transform: none !important;
                margin: 0 !important; pointer-events: none !important; z-index: 2 !important;
                display: flex !important; align-items: center !important; justify-content: center !important;
                color: rgba(244,244,245,0.58) !important; opacity: 1 !important;
            }
            body .showcase-filters [data-fxn-filter-kind="switch"],
            body .showcase-filters .form-group:has(.form-control-box.switch) { order: 40; flex: 0 0 auto; max-width: 100%; }
            body .showcase-filters .form-control-box.switch,
            body .form-control-box.switch {
                display: inline-flex !important; align-items: center !important; justify-content: space-between !important;
                gap: 12px !important; height: 38px !important; padding: 0 12px 0 14px !important;
                width: auto !important; min-width: 0 !important; max-width: 100% !important; border-radius: 11px !important;
                background: linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%) !important;
                border: 1px solid rgba(255,255,255,0.14) !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 4px 14px rgba(0,0,0,0.16) !important;
                backdrop-filter: blur(18px) saturate(165%) !important;
                -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
                color: rgba(244,244,245,0.90) !important; font-size: 12.5px !important; font-weight: 500 !important;
                white-space: nowrap !important; box-sizing: border-box !important; position: relative !important;
            }
            body .showcase-filters .form-control-box.switch > span:first-child,
            body .showcase-filters .form-control-box.switch > label:not(.checkbox-switch) {
                margin: 0 !important; padding: 0 !important; overflow: visible !important; white-space: nowrap !important; flex: 0 1 auto !important;
            }
            body .showcase-filters .form-control-box.switch .checkbox.checkbox-switch,
            body .form-control-box.switch .checkbox.checkbox-switch {
                position: static !important; top: auto !important; right: auto !important; bottom: auto !important; left: auto !important;
                transform: none !important; margin: 0 !important; padding: 0 !important; flex: 0 0 auto !important;
                display: inline-flex !important; align-items: center !important; width: auto !important; height: auto !important;
            }
            body .showcase-filters .form-control-box.switch .checkbox.checkbox-switch input + i,
            body .showcase-filters .form-control-box.switch .checkbox.checkbox-switch i {
                position: relative !important; top: auto !important; right: auto !important; bottom: auto !important; left: auto !important;
                margin: 0 !important; transform: none !important; flex-shrink: 0 !important;
            }
            body .col-md-3.col-sm-4.hidden-xs .pull-right { width: auto !important; display: flex !important; flex-direction: column !important; gap: 8px !important; }
            body .col-md-3.col-sm-4.hidden-xs .pull-right .btn,
            body #fpTools-market-analytics-btn {
                margin-bottom: 0 !important; min-width: 172px !important; height: 38px !important; border-radius: 11px !important;
                display: inline-flex !important; align-items: center !important; justify-content: center !important;
                padding: 0 16px !important; white-space: nowrap !important; flex: 0 0 auto !important; box-sizing: border-box !important;
                background: linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.04) 100%) !important;
                border: 1px solid rgba(255,255,255,0.16) !important;
                box-shadow: inset 0 1px 0 rgba(255,255,255,0.24), 0 4px 16px rgba(0,0,0,0.18) !important;
                backdrop-filter: blur(18px) saturate(165%) !important;
                -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
                color: rgba(244,244,245,0.94) !important; font-size: 13px !important; font-weight: 500 !important;
            }
            body .col-md-3.col-sm-4.hidden-xs .pull-right .btn-primary,
            body .col-md-3.col-sm-4.hidden-xs .pull-right a.btn {
                background: linear-gradient(180deg, rgba(255,255,255,0.19) 0%, rgba(255,255,255,0.09) 100%) !important;
                border-color: rgba(255,255,255,0.26) !important; color: #fff !important;
            }
            html.fxn-popup-theme-light body .showcase-filters .lot-field-radio-box,
            html[data-fxn-popup-theme="light"] body .showcase-filters .lot-field-radio-box,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters .lot-field-radio-box {
                background: rgba(255,255,255,0.62) !important; border-color: rgba(15,23,42,0.10) !important;
            }
            html.fxn-popup-theme-light body .showcase-filters .lot-field .lot-field-radio-box button,
            html[data-fxn-popup-theme="light"] body .showcase-filters .lot-field .lot-field-radio-box button,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters .lot-field .lot-field-radio-box button {
                color: rgba(24,24,27,0.72) !important;
            }
            html.fxn-popup-theme-light body .showcase-filters .lot-field .lot-field-radio-box button.active,
            html[data-fxn-popup-theme="light"] body .showcase-filters .lot-field .lot-field-radio-box button.active,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters .lot-field .lot-field-radio-box button.active {
                background: linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(244,244,248,0.92) 100%) !important;
                border-color: rgba(15,23,42,0.12) !important; color: #111113 !important;
            }
            html.fxn-popup-theme-light body .showcase-filters [data-fxn-filter-kind="select"] select.form-control,
            html[data-fxn-popup-theme="light"] body .showcase-filters [data-fxn-filter-kind="select"] select.form-control,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters [data-fxn-filter-kind="select"] select.form-control,
            html.fxn-popup-theme-light body .showcase-filters .lot-field-range-box input,
            html[data-fxn-popup-theme="light"] body .showcase-filters .lot-field-range-box input,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters .lot-field-range-box input,
            html.fxn-popup-theme-light body .showcase-filters .form-group.has-feedback input,
            html[data-fxn-popup-theme="light"] body .showcase-filters .form-group.has-feedback input,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters .form-group.has-feedback input,
            html.fxn-popup-theme-light body .showcase-filters .form-control-box.switch,
            html[data-fxn-popup-theme="light"] body .showcase-filters .form-control-box.switch,
            html.fxn-custom-theme-off:not(.fxn-popup-theme-dark):not([data-fxn-popup-theme="dark"]):not(.fxn-popup-theme-transparent):not([data-fxn-popup-theme="transparent"]) body .showcase-filters .form-control-box.switch {
                background: linear-gradient(180deg, rgba(255,255,255,0.86) 0%, rgba(248,249,252,0.72) 100%) !important;
                border-color: rgba(15,23,42,0.12) !important; color: #18181b !important;
            }
        `;
    }

    function ensureStyle(id) {
        let el = document.getElementById(id);
        const parent = getTargetParent();
        if (!el) {
            el = document.createElement('style');
            el.id = id;
            if (parent) parent.appendChild(el);
        } else if (document.head && el.parentNode !== document.head) {
            document.head.appendChild(el);
        }
        return el;
    }

    function cacheBgImageSafely(bgImage) {
        const clean = (typeof bgImage === 'string') ? bgImage.trim() : '';
        try {
            sessionStorage.setItem('foxen_has_custom_bg', clean ? '1' : '0');
            localStorage.setItem('foxen_has_custom_bg', clean ? '1' : '0');
        } catch (_) {}
        if (!clean) {
            try { sessionStorage.removeItem('foxen_bg_image_cache'); } catch (_) {}
            try { localStorage.removeItem('foxen_bg_image_cache'); } catch (_) {}
            return;
        }
        const isCacheable = /^https?:\/\//i.test(clean) || clean.length <= BG_CACHE_MAX_LEN;
        if (!isCacheable) {
            try { sessionStorage.removeItem('foxen_bg_image_cache'); } catch (_) {}
            try { localStorage.removeItem('foxen_bg_image_cache'); } catch (_) {}
            return;
        }
        try {
            sessionStorage.setItem('foxen_bg_image_cache', clean);
        } catch (_) {
            try { sessionStorage.removeItem('foxen_bg_image_cache'); } catch (__) {}
        }
        try {
            localStorage.setItem('foxen_bg_image_cache', clean);
        } catch (_) {
            try { localStorage.removeItem('foxen_bg_image_cache'); } catch (__) {}
        }
    }

    function escapeEarlyHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getCachedThemeData() {
        try {
            const enabledStr = sessionStorage.getItem('foxen_theme_enabled') ?? localStorage.getItem('foxen_theme_enabled');
            const cacheStr = sessionStorage.getItem('foxen_theme_cache') ?? localStorage.getItem('foxen_theme_cache');
            const accent = sessionStorage.getItem('foxen_accent_color') ?? localStorage.getItem('foxen_accent_color');
            const glass = sessionStorage.getItem('foxen_glass_blur') ?? localStorage.getItem('foxen_glass_blur');
            const popupTheme = sessionStorage.getItem('foxen_popup_theme') ?? localStorage.getItem('foxen_popup_theme');
            const headerBottomStr = sessionStorage.getItem('foxen_header_bottom') ?? localStorage.getItem('foxen_header_bottom');
            const hasCustomBg = (sessionStorage.getItem('foxen_has_custom_bg') ?? localStorage.getItem('foxen_has_custom_bg')) === '1';
            const bgImage = sessionStorage.getItem('foxen_bg_image_cache') ?? localStorage.getItem('foxen_bg_image_cache') ?? null;
            const enabled = enabledStr === null ? true : enabledStr !== '0';
            const theme = cacheStr ? JSON.parse(cacheStr) : null;
            const isBottom = headerBottomStr === '1' || theme?.headerPosition === 'bottom';
            return { enabled, theme, accent, glass, popupTheme, isBottom, hasCustomBg, bgImage };
        } catch (_) {
            return { enabled: true, theme: null, accent: null, glass: null, popupTheme: null, isBottom: false, hasCustomBg: false, bgImage: null };
        }
    }

    function setCachedThemeData(enabled, theme, bgImage) {
        try {
            sessionStorage.setItem('foxen_theme_enabled', enabled ? '1' : '0');
            localStorage.setItem('foxen_theme_enabled', enabled ? '1' : '0');
            if (theme) {
                const copy = { ...theme };
                delete copy.bgImage;
                const str = JSON.stringify(copy);
                sessionStorage.setItem('foxen_theme_cache', str);
                localStorage.setItem('foxen_theme_cache', str);
                if (theme.bgColor2) {
                    sessionStorage.setItem('foxen_accent_color', theme.bgColor2);
                    localStorage.setItem('foxen_accent_color', theme.bgColor2);
                }
                if (typeof theme.headerPosition !== 'undefined') {
                    const isB = theme.headerPosition === 'bottom';
                    sessionStorage.setItem('foxen_header_bottom', isB ? '1' : '0');
                    localStorage.setItem('foxen_header_bottom', isB ? '1' : '0');
                }
            }
            if (bgImage !== undefined) {
                cacheBgImageSafely(bgImage);
            }
        } catch (_) {}
    }

    function removeHideStyle() {
        const hideEl = document.getElementById(HIDE_STYLE_ID);
        if (hideEl) hideEl.remove();
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 1. СИНХРОННЫЙ ЩИТ (0 мс, прямо на document_start, БЕЗ await)
    // ──────────────────────────────────────────────────────────────────────────
    const cached = getCachedThemeData();
    const isThemeOn = cached.enabled !== false;
    const isBlurChats = (function() {
        try {
            return sessionStorage.getItem('foxen_blur_chat_contacts') === '1' || localStorage.getItem('foxen_blur_chat_contacts') === '1';
        } catch (_) { return false; }
    })();
    const isBlurMessages = (function() {
        try {
            return sessionStorage.getItem('foxen_blur_chat_messages') === '1' || localStorage.getItem('foxen_blur_chat_messages') === '1';
        } catch (_) { return false; }
    })();

    if (document.documentElement) {
        document.documentElement.classList.toggle('fxn-custom-theme-on', isThemeOn);
        document.documentElement.classList.toggle('fxn-custom-theme-off', !isThemeOn);
        document.documentElement.classList.toggle('fxn-header-bottom', !!cached.isBottom);
        if (isBlurChats) {
            document.documentElement.classList.add('fxn-blur-chats');
        }
        if (isBlurMessages) {
            document.documentElement.classList.add('fxn-blur-messages');
        }
        if (isBlurChats || isBlurMessages) {
            const blurStyle = ensureStyle(BLUR_STYLE_ID);
            blurStyle.textContent = getEarlyBlurCss();
        }
        // Apply Liquid Glass showcase filter layout synchronously at document_start to eliminate 1s old-panel flash
        const earlyFiltersStyle = ensureStyle(SHOWCASE_FILTERS_EARLY_STYLE_ID);
        earlyFiltersStyle.textContent = getEarlyShowcaseFiltersCss();
        if (cached.accent) {
            document.documentElement.style.setProperty('--fxn-accent', cached.accent);
            document.documentElement.style.setProperty('--fxn-active', cached.accent);
            document.documentElement.style.setProperty('--fxn-btn-color', cached.accent);
        }
        if (cached.glass) {
            document.documentElement.style.setProperty('--fxn-glass-blur', `${cached.glass}px`);
        }
        if (cached.popupTheme) {
            document.documentElement.setAttribute('data-fxn-popup-theme', cached.popupTheme);
            document.documentElement.classList.toggle('fxn-popup-theme-light', cached.popupTheme === 'light');
            document.documentElement.classList.toggle('fxn-popup-theme-dark', cached.popupTheme === 'dark');
            document.documentElement.classList.toggle('fxn-popup-theme-transparent', cached.popupTheme === 'transparent');
        }
    }

    if (isThemeOn) {
        // Устанавливаем мгновенный тёмный холст на html и скрываем пока не применятся стили
        const hideStyle = ensureStyle(HIDE_STYLE_ID);
        hideStyle.textContent = `
            html {
                background-color: #0b0b0b !important;
                color-scheme: dark !important;
            }
            html:not(.fxn-custom-theme-off) body {
                background-color: #0b0b0b !important;
            }
        `;

        // Если есть кеш темы или берем DEFAULT_THEME - СИНХРОННО внедряем стили (без вспышки стандартного фона)
        const initialSettings = { ...DEFAULT_THEME, ...(cached.theme || {}), bgImage: cached.bgImage || null };
        manageFontImports(initialSettings);

        const filterParts = [];
        if (initialSettings.bgBlur && parseFloat(initialSettings.bgBlur) > 0) filterParts.push(`blur(${initialSettings.bgBlur}px)`);
        if (initialSettings.bgBrightness !== undefined && parseFloat(initialSettings.bgBrightness) !== 100) filterParts.push(`brightness(${initialSettings.bgBrightness}%)`);
        let containerBgRgba = hexToRgba(initialSettings.containerBgColor, initialSettings.containerBgOpacity);
        if (initialSettings.enableGlassmorphism) {
            const opVal = (initialSettings.containerBgOpacity !== undefined && parseFloat(initialSettings.containerBgOpacity) < 1)
                ? parseFloat(initialSettings.containerBgOpacity)
                : 0.75;
            containerBgRgba = hexToRgba(initialSettings.containerBgColor || '#0b0b0b', opVal);
        }

        const rootStyle = document.documentElement?.style;
        if (rootStyle) {
            rootStyle.setProperty('--fxn-theme-container-bg', containerBgRgba);
            rootStyle.setProperty('--fxn-theme-bg-filter', filterParts.length ? filterParts.join(' ') : 'none');
            rootStyle.setProperty('--fxn-theme-border-radius', `${initialSettings.borderRadius ?? 8}px`);
            const activeAccent = initialSettings.bgColor2 || cached.accent || '#c026d3';
            rootStyle.setProperty('--fxn-theme-text-color', initialSettings.textColor || '#f0f0f0');
            rootStyle.setProperty('--fxn-theme-accent-color', activeAccent);
            rootStyle.setProperty('--fxn-accent', activeAccent);
            rootStyle.setProperty('--fp-accent', activeAccent);
            rootStyle.setProperty('--fxn-active', activeAccent);
            rootStyle.setProperty('--fxn-btn-color', activeAccent);
            rootStyle.setProperty('--fxn-theme-primary-color', initialSettings.bgColor1 || '#ff6d15');
            rootStyle.setProperty('--fxn-theme-link-color', initialSettings.linkColor || '#2d6bb3');
            const safeBlur = Math.min(30, Math.max(2, parseInt(initialSettings.glassmorphismBlur, 10) || 12));
            rootStyle.setProperty('--fxn-theme-glass-blur', `${safeBlur}px`);
            rootStyle.setProperty('--fxn-glass-blur', `${safeBlur}px`);

            // Синхронная предзагрузка кастомных стилей чата (скругление, свечение, тени) для исключения FOUC/мигания
            try {
                const rawChat = localStorage.getItem('foxen_chat_custom_style') || sessionStorage.getItem('foxen_chat_custom_style');
                if (rawChat) {
                    const cs = JSON.parse(rawChat);
                    if (cs && typeof cs === 'object') {
                        const rad = Math.min(60, Math.max(0, parseInt(cs.borderRadius, 10) || 16));
                        rootStyle.setProperty('--fxn-chat-border-radius', `${rad}px`);
                        if (cs.glowEnabled) {
                            const op = Math.min(1, Math.max(0.05, (parseInt(cs.glowOpacity, 10) || 50) / 100));
                            const col = cs.glowColor || '#a855f7';
                            const bl = parseInt(cs.glowBlur, 10) || 0;
                            const sp = parseInt(cs.glowSpread, 10) || 0;
                            const c = col.replace('#', '').trim();
                            const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16) || 0xa855f7;
                            const rgba = `rgba(${(n>>16)&255}, ${(n>>8)&255}, ${n&255}, ${op})`;
                            let sh;
                            if (cs.glowMode === 'shadow') {
                                sh = `0 12px ${bl}px ${sp}px ${rgba}`;
                            } else {
                                const softAlpha = Math.max(0.08, op * 0.55);
                                const wideAlpha = Math.max(0.04, op * 0.28);
                                const softRgba = `rgba(${(n>>16)&255}, ${(n>>8)&255}, ${n&255}, ${softAlpha})`;
                                const wideRgba = `rgba(${(n>>16)&255}, ${(n>>8)&255}, ${n&255}, ${wideAlpha})`;
                                sh = `0 0 ${bl}px ${sp}px ${rgba}, 0 0 ${Math.max(14, Math.round(bl * 1.5))}px ${Math.max(0, sp + 2)}px ${softRgba}, 0 0 ${Math.max(24, Math.round(bl * 2.4))}px ${Math.max(0, sp + 4)}px ${wideRgba}`;
                            }
                            rootStyle.setProperty('--fxn-chat-box-shadow', sh);
                        } else {
                            rootStyle.setProperty('--fxn-chat-box-shadow', 'none');
                        }
                    }
                }
            } catch (_) {}
        }
        document.documentElement.classList.toggle('fxn-glass-enabled', !!initialSettings.enableGlassmorphism);

        const themeStyle = ensureStyle(THEME_STYLE_ID);
        themeStyle.textContent = getCustomThemeCss(initialSettings, {
            deferDefaultBg: Boolean(cached.hasCustomBg && !cached.bgImage)
        });
    }

    // Синхронная пред-разметка папок чата на /chat/, чтобы не мелькал обычный список без папок
    if (window.location && window.location.pathname && window.location.pathname.startsWith('/chat')) {
        try {
            const cfEnabledStr = sessionStorage.getItem('foxen_cf_enabled') ?? localStorage.getItem('foxen_cf_enabled');
            const cfSnapshotRaw = sessionStorage.getItem('foxen_cf_rail_snapshot') ?? localStorage.getItem('foxen_cf_rail_snapshot');
            const cfActiveId = (sessionStorage.getItem('foxenChatActiveFolderId') ?? localStorage.getItem('foxenChatActiveFolderId') ?? 'all').trim() || 'all';
            if (cfEnabledStr !== '0') {
                const cfEarlyStyle = ensureStyle(CHAT_FOLDERS_EARLY_STYLE_ID);
                cfEarlyStyle.textContent = `
                    html.fxn-blur-chats #fxnChatFoldersRail,
                    html.fxn-blur-chats #fxnChatFoldersRail *,
                    body.fxn-blur-chats #fxnChatFoldersRail,
                    body.fxn-blur-chats #fxnChatFoldersRail * {
                        filter: none !important;
                    }
                    @media (min-width: 1200px) {
                        .chat-full-container .container:has(.chat-full.fxn-cf-pos-left) {
                            width: min(1240px, calc(100vw - 32px)) !important;
                            max-width: min(1240px, calc(100vw - 32px)) !important;
                        }
                    }
                    @media (min-width: 992px) {
                        .chat-full.fxn-cf-pos-left {
                            display: flex !important;
                            flex-direction: row !important;
                            align-items: stretch !important;
                        }
                        .chat-full.fxn-cf-pos-left > .chat-contacts {
                            flex: 0 0 280px !important;
                            min-width: 240px !important;
                        }
                        .chat-full.fxn-cf-pos-left > .chat {
                            flex: 1 1 auto !important;
                            min-width: 0 !important;
                        }
                        .chat-full.fxn-cf-pos-left > .chat-detail {
                            flex: 0 0 268px !important;
                        }
                    }
                    #fxnChatFoldersRail.fxn-cf-rail {
                        --fxn-cf-accent: var(--fxn-accent, #c026d3);
                        --fxn-cf-accent-fg: var(--fxn-accent-fg, var(--fxn-accent, #c026d3));
                        --fxn-cf-accent-soft: var(--fxn-accent-soft, color-mix(in srgb, var(--fxn-accent, #c026d3) 14%, transparent));
                        --fxn-cf-accent-border: var(--fxn-accent-border, color-mix(in srgb, var(--fxn-accent, #c026d3) 36%, transparent));
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                        gap: 8px;
                        box-sizing: border-box;
                        padding: 8px 6px;
                        user-select: none;
                        flex-shrink: 0;
                        font-family: var(--fxn-font-sans, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
                        z-index: 5;
                    }
                    #fxnChatFoldersRail[data-pos="left"] {
                        width: 68px;
                        flex: 0 0 68px;
                        border-right: 1px solid rgba(255, 255, 255, 0.08);
                        background: rgba(8, 11, 18, 0.30);
                        backdrop-filter: none;
                        -webkit-backdrop-filter: none;
                    }
                    #fxnChatFoldersRail[data-pos="top"] {
                        flex-direction: row;
                        align-items: center;
                        width: 100%;
                        padding: 6px 8px;
                        gap: 6px;
                        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                        background: rgba(8, 11, 18, 0.24);
                        border-radius: 0;
                    }
                    #fxnChatFoldersRail .fxn-cf-list {
                        display: flex;
                        flex-direction: column;
                        gap: 4px;
                        overflow-y: auto;
                        overflow-x: hidden;
                        scrollbar-width: none;
                        flex: 1 1 auto;
                        min-height: 0;
                        padding: 2px 0;
                    }
                    #fxnChatFoldersRail .fxn-cf-list::-webkit-scrollbar { display: none; }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-list {
                        flex-direction: row;
                        overflow-x: auto;
                        overflow-y: hidden;
                        align-items: center;
                        gap: 4px;
                        padding: 0 2px;
                    }
                    #fxnChatFoldersRail .fxn-cf-tab {
                        position: relative;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        gap: 4px;
                        width: 100%;
                        min-height: 52px;
                        padding: 8px 4px 6px;
                        margin: 0;
                        border: 1px solid transparent;
                        border-radius: 12px;
                        background: transparent;
                        color: rgba(226, 232, 240, 0.68);
                        cursor: pointer;
                        box-sizing: border-box;
                    }
                    #fxnChatFoldersRail .fxn-cf-tab.active {
                        background: color-mix(in srgb, var(--fxn-cf-folder-color, var(--fxn-cf-accent)) 13%, rgba(255, 255, 255, 0.04));
                        border-color: color-mix(in srgb, var(--fxn-cf-folder-color, var(--fxn-cf-accent)) 28%, rgba(255, 255, 255, 0.06));
                        color: #f8fafc;
                    }
                    #fxnChatFoldersRail .fxn-cf-tab.active::before {
                        content: '';
                        position: absolute;
                        left: 0;
                        top: 50%;
                        transform: translateY(-50%);
                        width: 3px;
                        height: 20px;
                        border-radius: 0 3px 3px 0;
                        background: var(--fxn-cf-folder-color, var(--fxn-cf-accent));
                    }
                    #fxnChatFoldersRail .fxn-cf-tab.active .fxn-cf-glyph {
                        color: var(--fxn-cf-folder-color, var(--fxn-cf-accent-fg));
                    }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-tab {
                        flex-direction: row;
                        width: auto;
                        min-height: 32px;
                        padding: 4px 10px;
                        gap: 6px;
                        border-radius: 10px;
                        white-space: nowrap;
                        flex-shrink: 0;
                    }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-tab.active::before {
                        left: 10px;
                        right: 10px;
                        top: auto;
                        bottom: 0;
                        transform: none;
                        width: auto;
                        height: 2px;
                        border-radius: 2px 2px 0 0;
                    }
                    #fxnChatFoldersRail .fxn-cf-glyph {
                        font-family: "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", var(--fxn-font-sans, sans-serif);
                        font-size: 19px;
                        line-height: 1;
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        width: 20px;
                        height: 20px;
                        flex-shrink: 0;
                    }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-glyph {
                        font-size: 15px;
                        width: 16px;
                        height: 16px;
                    }
                    #fxnChatFoldersRail .fxn-cf-lbl {
                        font-size: 10.5px;
                        font-weight: 500;
                        line-height: 1.15;
                        max-width: 100%;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                    }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-lbl { font-size: 12px; }
                    #fxnChatFoldersRail .fxn-cf-badge {
                        position: absolute;
                        top: 4px;
                        right: 4px;
                        min-width: 16px;
                        height: 16px;
                        padding: 0 4px;
                        border-radius: 999px;
                        background: var(--fxn-cf-accent);
                        color: var(--fxn-accent-on, #ffffff);
                        font-size: 10px;
                        font-weight: 600;
                        line-height: 16px;
                        text-align: center;
                        font-variant-numeric: tabular-nums;
                        box-sizing: border-box;
                    }
                    #fxnChatFoldersRail .fxn-cf-badge[hidden] { display: none !important; }
                    #fxnChatFoldersRail .fxn-cf-foot {
                        margin-top: auto;
                        padding-top: 8px;
                        border-top: 1px solid rgba(255, 255, 255, 0.08);
                        display: flex;
                        justify-content: center;
                        flex-shrink: 0;
                    }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-foot {
                        margin-top: 0;
                        margin-left: auto;
                        padding-top: 0;
                        padding-left: 6px;
                        border-top: none;
                        border-left: 1px solid rgba(255, 255, 255, 0.08);
                    }
                    #fxnChatFoldersRail .fxn-cf-add-btn {
                        width: 44px;
                        height: 36px;
                        border-radius: 10px;
                        border: 1px solid rgba(255, 255, 255, 0.09);
                        background: rgba(255, 255, 255, 0.04);
                        color: rgba(226, 232, 240, 0.78);
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        padding: 0;
                        cursor: pointer;
                    }
                    #fxnChatFoldersRail[data-pos="top"] .fxn-cf-add-btn {
                        width: 32px;
                        height: 32px;
                    }
                    html.fxn-custom-theme-off #fxnChatFoldersRail[data-pos="left"],
                    html.fxn-theme-light #fxnChatFoldersRail[data-pos="left"],
                    html.fxn-popup-theme-light #fxnChatFoldersRail[data-pos="left"],
                    html.fxn-custom-theme-off #fxnChatFoldersRail[data-pos="top"],
                    html.fxn-theme-light #fxnChatFoldersRail[data-pos="top"],
                    html.fxn-popup-theme-light #fxnChatFoldersRail[data-pos="top"] {
                        background: rgba(241, 245, 249, 0.88);
                        border-color: rgba(15, 23, 42, 0.09);
                    }
                    html.fxn-custom-theme-off #fxnChatFoldersRail .fxn-cf-tab,
                    html.fxn-theme-light #fxnChatFoldersRail .fxn-cf-tab,
                    html.fxn-popup-theme-light #fxnChatFoldersRail .fxn-cf-tab,
                    html.fxn-custom-theme-off #fxnChatFoldersRail .fxn-cf-add-btn,
                    html.fxn-theme-light #fxnChatFoldersRail .fxn-cf-add-btn,
                    html.fxn-popup-theme-light #fxnChatFoldersRail .fxn-cf-add-btn {
                        color: #475569;
                    }
                    .chat-full .contact-list { transition: opacity 100ms ease; }
                    ${cfActiveId !== 'all' ? '.chat-full:not(.fxn-cf-filtered) .contact-list { opacity: 0 !important; }' : ''}
                `;

                let cfSnapshot = null;
                if (cfSnapshotRaw) {
                    const parsed = JSON.parse(cfSnapshotRaw);
                    if (Array.isArray(parsed) && parsed.length > 0) cfSnapshot = parsed;
                }
                const mountEarlyRail = () => {
                    const chatFull = document.querySelector('.chat-full');
                    const chatContacts = chatFull?.querySelector?.('.chat-contacts');
                    const contactList = chatContacts?.querySelector?.('.contact-list');
                    if (!chatFull || !chatContacts || !contactList) return false;
                    if (document.getElementById('fxnChatFoldersRail')) return true;

                    const effPos = (window.innerWidth || 1280) <= 991 ? 'top' : 'left';
                    chatFull.classList.add('fxn-cf-enabled', `fxn-cf-pos-${effPos}`);

                    if (cfSnapshot) {
                        const rail = document.createElement('aside');
                        rail.id = 'fxnChatFoldersRail';
                        rail.className = 'fxn-cf-rail';
                        rail.setAttribute('aria-label', 'Папки чатов');
                        rail.dataset.pos = effPos;

                        const resolvedActive = cfSnapshot.some(f => f && f.id === cfActiveId) ? cfActiveId : cfSnapshot[0].id;
                        const tabsHtml = cfSnapshot.map(f => {
                            if (!f || !f.id) return '';
                            const isActive = f.id === resolvedActive;
                            const isOrder = f.rule === 'unconfirmed' || f.rule === 'unconfirmed_sales' || f.rule === 'unconfirmed_purchases';
                            const colorStyle = f.color ? ` style="--fxn-cf-folder-color:${escapeEarlyHtml(f.color)};"` : '';
                            return `<button type="button" class="fxn-cf-tab${isActive ? ' active' : ''}${isOrder ? ' is-order-tab' : ''}" role="tab" draggable="true" aria-selected="${isActive ? 'true' : 'false'}" data-folder-id="${escapeEarlyHtml(f.id)}" title="${escapeEarlyHtml(f.name)}"${colorStyle}><span class="fxn-cf-glyph" aria-hidden="true">${escapeEarlyHtml(f.icon || '❖')}</span><span class="fxn-cf-lbl">${escapeEarlyHtml(f.name)}</span><span class="fxn-cf-badge" data-badge-for="${escapeEarlyHtml(f.id)}" hidden></span></button>`;
                        }).join('');

                        rail.innerHTML = `<div class="fxn-cf-list" role="tablist" aria-label="Папки">${tabsHtml}</div><div class="fxn-cf-foot"><button type="button" class="fxn-cf-add-btn" title="Создать папку" aria-label="Создать папку"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg></button></div>`;

                        if (effPos === 'top') {
                            const header = chatContacts.querySelector('.chat-full-header');
                            if (header && header.insertAdjacentElement) {
                                header.insertAdjacentElement('afterend', rail);
                            } else {
                                chatContacts.insertBefore(rail, contactList);
                            }
                        } else {
                            chatFull.insertBefore(rail, chatContacts);
                        }
                    }
                    return true;
                };

                if (!mountEarlyRail() && typeof MutationObserver !== 'undefined' && document.documentElement) {
                    const cfObserver = new MutationObserver(() => {
                        if (mountEarlyRail()) cfObserver.disconnect();
                    });
                    cfObserver.observe(document.documentElement, { childList: true, subtree: true });
                    setTimeout(() => { try { cfObserver.disconnect(); } catch (_) {} }, 1500);
                }

                // Safety net: never leave contact list invisible
                setTimeout(() => {
                    const el = document.getElementById(CHAT_FOLDERS_EARLY_STYLE_ID);
                    if (el) el.remove();
                }, 1200);
            }
        } catch (_) {}
    }

    // Перемещаем стили в head когда он будет готов, чтобы они были в самом низу каскада
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            const themeEl = document.getElementById(THEME_STYLE_ID);
            if (themeEl && document.head && themeEl.parentNode !== document.head) {
                document.head.appendChild(themeEl);
            }
            const blurEl = document.getElementById(BLUR_STYLE_ID);
            if (blurEl && document.head && blurEl.parentNode !== document.head) {
                document.head.appendChild(blurEl);
            }
            const cfEarlyEl = document.getElementById(CHAT_FOLDERS_EARLY_STYLE_ID);
            if (cfEarlyEl && document.head && cfEarlyEl.parentNode !== document.head) {
                document.head.appendChild(cfEarlyEl);
            }
        });
    }

    // Защитный таймаут: гарантируем, что пре-хайд удалится в любом случае через 1 сек
    const safetyTimer = setTimeout(removeHideStyle, 1000);

    // ──────────────────────────────────────────────────────────────────────────
    // 2. АСИНХРОННАЯ СВЕРКА С ХРАНИЛИЩЕМ (ОДИН вызов chrome.storage.local.get)
    // ──────────────────────────────────────────────────────────────────────────
    (async () => {
        try {
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            if (!extApi || !extApi.storage || !extApi.storage.local) {
                removeHideStyle();
                return;
            }

            const data = await extApi.storage.local.get([
                'enableCustomTheme',
                'foxenTheme',
                'foxenThemeBgImage',
                'foxenThemeBgIsAnimated',
                'headerPositionBottom',
                'hideBalance',
                'foxenDisabledFeatures',
                'foxenLiveStyles',
                'foxenPopupTheme',
                'foxenAccentColor',
                'foxenGlassBlur',
                'foxenHeaderButtonStyles',
                'foxen_blur_chat_contacts',
                'foxen_blur_chat_messages',
                'foxen_chat_custom_style'
            ]);

            const enableCustomTheme = data.enableCustomTheme !== false;
            const bgImage = data.foxenThemeBgImage || data.foxenTheme?.bgImage || null;
            const isAnim = !!data.foxenThemeBgIsAnimated || isAnimatedBackground(bgImage);
            const isBottom = data.headerPositionBottom === true || data.foxenTheme?.headerPosition === 'bottom';
            const settings = { 
                ...DEFAULT_THEME, 
                ...(data.foxenTheme || {}), 
                headerPosition: isBottom ? 'bottom' : 'top',
                bgImage 
            };

            // Обновляем кеш (включая безопасный кеш обоев)
            setCachedThemeData(enableCustomTheme, settings, bgImage);

            const popupTheme = data.foxenPopupTheme || (data.foxenTheme?.menuTransparent ? 'transparent' : (cached.popupTheme || 'dark'));
            const accentColor = data.foxenAccentColor || data.foxenHeaderButtonStyles?.color || cached.accent || '#c026d3';
            const glassBlur = data.foxenGlassBlur || cached.glass || 16;

            try {
                sessionStorage.setItem('foxen_header_bottom', isBottom ? '1' : '0');
                localStorage.setItem('foxen_header_bottom', isBottom ? '1' : '0');
                sessionStorage.setItem('foxen_accent_color', accentColor);
                localStorage.setItem('foxen_accent_color', accentColor);
                sessionStorage.setItem('foxen_glass_blur', String(glassBlur));
                localStorage.setItem('foxen_glass_blur', String(glassBlur));
                sessionStorage.setItem('foxen_popup_theme', popupTheme);
                localStorage.setItem('foxen_popup_theme', popupTheme);
            } catch (_) {}

            if (typeof data.foxen_blur_chat_contacts === 'boolean') {
                try {
                    sessionStorage.setItem('foxen_blur_chat_contacts', data.foxen_blur_chat_contacts ? '1' : '0');
                    localStorage.setItem('foxen_blur_chat_contacts', data.foxen_blur_chat_contacts ? '1' : '0');
                } catch (_) {}
                if (document.documentElement) {
                    document.documentElement.classList.toggle('fxn-blur-chats', data.foxen_blur_chat_contacts);
                }
                if (document.body) {
                    document.body.classList.toggle('fxn-blur-chats', data.foxen_blur_chat_contacts);
                }
            }
            if (typeof data.foxen_blur_chat_messages === 'boolean') {
                try {
                    sessionStorage.setItem('foxen_blur_chat_messages', data.foxen_blur_chat_messages ? '1' : '0');
                    localStorage.setItem('foxen_blur_chat_messages', data.foxen_blur_chat_messages ? '1' : '0');
                } catch (_) {}
                if (document.documentElement) {
                    document.documentElement.classList.toggle('fxn-blur-messages', data.foxen_blur_chat_messages);
                }
                if (document.body) {
                    document.body.classList.toggle('fxn-blur-messages', data.foxen_blur_chat_messages);
                }
            }
            if (data.foxen_chat_custom_style && typeof data.foxen_chat_custom_style === 'object') {
                try {
                    localStorage.setItem('foxen_chat_custom_style', JSON.stringify(data.foxen_chat_custom_style));
                    sessionStorage.setItem('foxen_chat_custom_style', JSON.stringify(data.foxen_chat_custom_style));
                } catch (_) {}
            }
            const curBlurChats = sessionStorage.getItem('foxen_blur_chat_contacts') === '1' || localStorage.getItem('foxen_blur_chat_contacts') === '1';
            const curBlurMsgs = sessionStorage.getItem('foxen_blur_chat_messages') === '1' || localStorage.getItem('foxen_blur_chat_messages') === '1';
            if (curBlurChats || curBlurMsgs) {
                ensureStyle(BLUR_STYLE_ID).textContent = getEarlyBlurCss();
            } else {
                const bEl = document.getElementById(BLUR_STYLE_ID);
                if (bEl) bEl.remove();
            }

            if (document.documentElement) {
                document.documentElement.classList.toggle('fxn-custom-theme-on', enableCustomTheme);
                document.documentElement.classList.toggle('fxn-custom-theme-off', !enableCustomTheme);
                document.documentElement.classList.toggle('fxn-header-bottom', isBottom);
                document.documentElement.classList.toggle('fxn-animated-bg', enableCustomTheme && !!isAnim);
                document.documentElement.setAttribute('data-fxn-popup-theme', popupTheme);
                document.documentElement.classList.toggle('fxn-popup-theme-light', popupTheme === 'light');
                document.documentElement.classList.toggle('fxn-popup-theme-dark', popupTheme === 'dark');
                document.documentElement.classList.toggle('fxn-popup-theme-transparent', popupTheme === 'transparent');

                document.documentElement.style.setProperty('--fxn-accent', accentColor);
                document.documentElement.style.setProperty('--fxn-active', accentColor);
                document.documentElement.style.setProperty('--fxn-btn-color', accentColor);
                document.documentElement.style.setProperty('--fxn-glass-blur', `${glassBlur}px`);
            }
            if (document.body) {
                document.body.classList.toggle('fxn-animated-bg', enableCustomTheme && !!isAnim);
            }

            if (!enableCustomTheme) {
                const existingTheme = document.getElementById(THEME_STYLE_ID);
                if (existingTheme) existingTheme.remove();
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
                removeHideStyle();
            } else {
                manageFontImports(settings);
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
                    const safeBlur = Math.min(30, Math.max(2, parseInt(settings.glassmorphismBlur, 10) || 12));
                    rootStyle.setProperty('--fxn-theme-glass-blur', `${safeBlur}px`);
                    rootStyle.setProperty('--fxn-glass-blur', `${safeBlur}px`);
                }
                document.documentElement.classList.toggle('fxn-glass-enabled', !!settings.enableGlassmorphism);
                if (document.body) document.body.classList.toggle('fxn-glass-enabled', !!settings.enableGlassmorphism);

                const themeStyle = ensureStyle(THEME_STYLE_ID);
                const newCss = getCustomThemeCss(settings);
                if (themeStyle.textContent !== newCss) {
                    themeStyle.textContent = newCss;
                }
            }

            // Маскировка баланса
            if (data.hideBalance === true) {
                const balStyle = ensureStyle(BALANCE_PREHIDE_STYLE_ID);
                balStyle.textContent = `
                    .badge-balance, .balances-value {
                        color: transparent !important;
                        text-shadow: none !important;
                    }
                    .badge-balance::after { content: '••••'; color: #9099b8; }
                `;
            }

            // Отключенные функции
            const disabled = Array.isArray(data.foxenDisabledFeatures) ? data.foxenDisabledFeatures : [];
            const cfIsDisabled = disabled.includes('chat_folders');
            try {
                sessionStorage.setItem('foxen_cf_enabled', cfIsDisabled ? '0' : '1');
                localStorage.setItem('foxen_cf_enabled', cfIsDisabled ? '0' : '1');
            } catch (_) {}
            if (cfIsDisabled) {
                const earlyCfStyle = document.getElementById(CHAT_FOLDERS_EARLY_STYLE_ID);
                if (earlyCfStyle) earlyCfStyle.remove();
                const earlyCfRail = document.getElementById('fxnChatFoldersRail');
                if (earlyCfRail) earlyCfRail.remove();
                const cfWrap = document.querySelector('.chat-full');
                if (cfWrap) cfWrap.classList.remove('fxn-cf-enabled', 'fxn-cf-pos-left', 'fxn-cf-pos-top', 'fxn-cf-filtered');
            }
            if (disabled.length) {
                const selectors = disabled.map(id => SELECTOR_MAP[id]).filter(Boolean);
                if (selectors.length) {
                    const boosted = selectors
                        .flatMap(s => s.split(','))
                        .map(s => s.trim())
                        .filter(Boolean)
                        .map(s => (/^(?:html|body)\b/i.test(s) ? s : `html body ${s}`));
                    const offStyle = ensureStyle(DISABLED_FEATURES_STYLE_ID);
                    offStyle.textContent = boosted.join(', ') + ' { display: none !important; }';
                }
            }

            // MagicStick live styles
            const savedStyles = data.foxenLiveStyles;
            if (savedStyles && typeof savedStyles === 'object' && Object.keys(savedStyles).length > 0) {
                let cssText = '';
                for (const selector in savedStyles) {
                    cssText += `${selector} {\n`;
                    for (const prop in savedStyles[selector]) {
                        cssText += `  ${prop}: ${savedStyles[selector][prop]} !important;\n`;
                    }
                    cssText += '}\n';
                }
                if (cssText) {
                    const liveStyleEl = ensureStyle(LIVE_STYLES_ID);
                    liveStyleEl.textContent = cssText;
                }
            }

            try {
                const extApi = typeof browser !== 'undefined' ? browser : chrome;
                if (extApi?.storage?.onChanged) {
                    extApi.storage.onChanged.addListener((changes, area) => {
                        if (area !== 'local') return;
                        const root = document.documentElement;
                        if (!root) return;

                        if (changes.foxenPopupTheme) {
                            const newTheme = changes.foxenPopupTheme.newValue || 'dark';
                            try {
                                sessionStorage.setItem('foxen_popup_theme', newTheme);
                                localStorage.setItem('foxen_popup_theme', newTheme);
                            } catch (_) {}
                            root.setAttribute('data-fxn-popup-theme', newTheme);
                            root.classList.toggle('fxn-popup-theme-light', newTheme === 'light');
                            root.classList.toggle('fxn-popup-theme-dark', newTheme === 'dark');
                            root.classList.toggle('fxn-popup-theme-transparent', newTheme === 'transparent');
                            document.dispatchEvent(new CustomEvent('foxenThemeChanged', { detail: { theme: newTheme } }));
                        }
                        if (changes.foxenAccentColor || changes.foxenHeaderButtonStyles) {
                            const newAccent = changes.foxenAccentColor?.newValue || changes.foxenHeaderButtonStyles?.newValue?.color;
                            if (newAccent) {
                                try {
                                    sessionStorage.setItem('foxen_accent_color', newAccent);
                                    localStorage.setItem('foxen_accent_color', newAccent);
                                } catch (_) {}
                                root.style.setProperty('--fxn-accent', newAccent);
                                root.style.setProperty('--fxn-active', newAccent);
                                root.style.setProperty('--fxn-btn-color', newAccent);
                                document.dispatchEvent(new CustomEvent('foxenThemeChanged', { detail: { accent: newAccent } }));
                            }
                        }
                        if (changes.foxen_blur_chat_contacts) {
                            const blurEnabled = !!changes.foxen_blur_chat_contacts.newValue;
                            try {
                                sessionStorage.setItem('foxen_blur_chat_contacts', blurEnabled ? '1' : '0');
                                localStorage.setItem('foxen_blur_chat_contacts', blurEnabled ? '1' : '0');
                            } catch (_) {}
                            root.classList.toggle('fxn-blur-chats', blurEnabled);
                            if (document.body) document.body.classList.toggle('fxn-blur-chats', blurEnabled);
                            const msgsOn = sessionStorage.getItem('foxen_blur_chat_messages') === '1' || localStorage.getItem('foxen_blur_chat_messages') === '1';
                            if (blurEnabled || msgsOn) {
                                ensureStyle(BLUR_STYLE_ID).textContent = getEarlyBlurCss();
                            } else {
                                const bEl = document.getElementById(BLUR_STYLE_ID);
                                if (bEl) bEl.remove();
                            }
                        }
                        if (changes.foxen_blur_chat_messages) {
                            const blurMsgEnabled = !!changes.foxen_blur_chat_messages.newValue;
                            try {
                                sessionStorage.setItem('foxen_blur_chat_messages', blurMsgEnabled ? '1' : '0');
                                localStorage.setItem('foxen_blur_chat_messages', blurMsgEnabled ? '1' : '0');
                            } catch (_) {}
                            root.classList.toggle('fxn-blur-messages', blurMsgEnabled);
                            if (document.body) document.body.classList.toggle('fxn-blur-messages', blurMsgEnabled);
                            const chatsOn = sessionStorage.getItem('foxen_blur_chat_contacts') === '1' || localStorage.getItem('foxen_blur_chat_contacts') === '1';
                            if (blurMsgEnabled || chatsOn) {
                                ensureStyle(BLUR_STYLE_ID).textContent = getEarlyBlurCss();
                            } else {
                                const bEl = document.getElementById(BLUR_STYLE_ID);
                                if (bEl) bEl.remove();
                            }
                        }
                        if (changes.foxenGlassBlur) {
                            const newBlur = changes.foxenGlassBlur.newValue || 16;
                            try {
                                sessionStorage.setItem('foxen_glass_blur', String(newBlur));
                                localStorage.setItem('foxen_glass_blur', String(newBlur));
                            } catch (_) {}
                            root.style.setProperty('--fxn-glass-blur', `${newBlur}px`);
                        }
                        if (changes.foxenThemeBgImage) {
                            cacheBgImageSafely(changes.foxenThemeBgImage.newValue || '');
                        }
                        if (changes.headerPositionBottom || changes.foxenTheme) {
                            const newBottom = changes.headerPositionBottom?.newValue === true || changes.foxenTheme?.newValue?.headerPosition === 'bottom';
                            try {
                                sessionStorage.setItem('foxen_header_bottom', newBottom ? '1' : '0');
                                localStorage.setItem('foxen_header_bottom', newBottom ? '1' : '0');
                            } catch (_) {}
                            root.classList.toggle('fxn-header-bottom', newBottom);
                            if (document.body) document.body.classList.toggle('fxn-header-bottom', newBottom);
                        }
                    });
                }
            } catch (_) {}
        } catch (error) {
            console.error('[Foxen] theme_flash_fix error:', error);
        } finally {
            clearTimeout(safetyTimer);
            requestAnimationFrame(removeHideStyle);
        }
    })();
})();