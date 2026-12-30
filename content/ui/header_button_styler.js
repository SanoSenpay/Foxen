// content/ui/header_button_styler.js

const BUTTON_STYLE_ID = 'foxen-header-button-styles';
const STORAGE_KEY = 'foxenHeaderButtonStyles';
let stylerDebounceTimer;

// --- Helper Functions for Color Manipulation ---
function hexToHsl(H) {
    let r = 0, g = 0, b = 0;
    if (H.length == 4) {
        r = "0x" + H[1] + H[1]; g = "0x" + H[2] + H[2]; b = "0x" + H[3] + H[3];
    } else if (H.length == 7) {
        r = "0x" + H[1] + H[2]; g = "0x" + H[3] + H[4]; b = "0x" + H[5] + H[6];
    }
    r /= 255; g /= 255; b /= 255;
    let cmin = Math.min(r,g,b), cmax = Math.max(r,g,b), delta = cmax - cmin, h = 0, s = 0, l = 0;
    if (delta == 0) h = 0;
    else if (cmax == r) h = ((g - b) / delta) % 6;
    else if (cmax == g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
    l = (cmax + cmin) / 2;
    s = delta == 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
    s = +(s * 100).toFixed(1);
    l = +(l * 100).toFixed(1);
    return [h, s, l];
}

function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    let c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c/2, r = 0, g = 0, b = 0;
    if (0 <= h && h < 60) { r = c; g = x; b = 0; } 
    else if (60 <= h && h < 120) { r = x; g = c; b = 0; } 
    else if (120 <= h && h < 180) { r = 0; g = c; b = x; } 
    else if (180 <= h && h < 240) { r = 0; g = x; b = c; } 
    else if (240 <= h && h < 300) { r = x; g = 0; b = c; } 
    else if (300 <= h && h < 360) { r = 0; g = 0; b = c; }
    r = Math.round((r + m) * 255).toString(16);
    g = Math.round((g + m) * 255).toString(16);
    b = Math.round((b + m) * 255).toString(16);
    if (r.length == 1) r = "0" + r;
    if (g.length == 1) g = "0" + g;
    if (b.length == 1) b = "0" + b;
    return "#" + r + g + b;
}

// --- Core Logic ---

async function saveButtonStyles(settings) {
    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
    await storage.set({ 
        [STORAGE_KEY]: settings,
        foxenAccentColor: settings.color
    });
    if (settings.color) {
        try {
            localStorage.setItem('foxen_accent_color', settings.color);
            sessionStorage.setItem('foxen_accent_color', settings.color);
        } catch (_) {}
        document.documentElement.style.setProperty('--fxn-accent', settings.color);
        window.__fptUserAccent = settings.color;
        window.__foxenAccentColor = settings.color;
    }
}

async function loadAndApplyButtonStyles() {
    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
    const data = await storage.get([STORAGE_KEY, 'foxenAccentColor']);
    const cachedAccent = (function() { try { return localStorage.getItem('foxen_accent_color') || sessionStorage.getItem('foxen_accent_color'); } catch (_) { return null; } })();
    const savedAccent = data.foxenAccentColor || cachedAccent || data[STORAGE_KEY]?.color;
    const defaults = { color: savedAccent || '#C026D3', size: 14, opacity: 100 };
    const settings = { ...defaults, ...(data[STORAGE_KEY] || {}) };
    if (savedAccent) {
        settings.color = savedAccent;
        document.documentElement.style.setProperty('--fxn-accent', savedAccent);
        document.documentElement.style.setProperty('--fxn-btn-color', savedAccent);
        window.__fptUserAccent = savedAccent;
        window.__foxenAccentColor = savedAccent;
    }
    applyButtonStyles(settings);
    const headerBtn = document.getElementById('foxenButton');
    if (headerBtn && settings.color) {
        headerBtn.style.setProperty('color', settings.color, 'important');
    }
}

function applyButtonStyles(settings) {
    let styleTag = document.getElementById(BUTTON_STYLE_ID);
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = BUTTON_STYLE_ID;
        (document.head || document.documentElement).appendChild(styleTag);
    }

    const color = settings.color || '#C026D3';
    window.__foxenAccentColor = color;
    document.documentElement.style.setProperty('--fxn-accent', color);
    document.documentElement.style.setProperty('--fxn-btn-color', color);

    const isLightPage = document.documentElement?.classList?.contains('fxn-theme-light')
        || document.documentElement?.classList?.contains('fxn-custom-theme-off');
    let btnFg = color;
    if (!isLightPage && typeof window.__fxnComputeAccentTokens === 'function') {
        try {
            const tokens = window.__fxnComputeAccentTokens(color);
            if (tokens && tokens.luminance < 0.06) btnFg = tokens.fgDark;
        } catch (_) {}
    } else if (!isLightPage && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) {
        let h = color.slice(1);
        if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
        const r = parseInt(h.slice(0,2),16)/255, g = parseInt(h.slice(2,4),16)/255, b = parseInt(h.slice(4,6),16)/255;
        const lin = c => c <= 0.04045 ? c/12.92 : Math.pow((c+0.055)/1.055, 2.4);
        const lum = 0.2126*lin(r) + 0.7152*lin(g) + 0.0722*lin(b);
        if (lum < 0.06) btnFg = '#e4e4e7';
    }

    styleTag.textContent = `
        #foxenButton,
        .navbar-default .navbar-nav>li>a#foxenButton {
            --fxn-btn-color: ${btnFg} !important;
            color: ${btnFg} !important;
            font-family: 'Jim Nightshade', cursive !important;
            font-size: 21px !important;
            letter-spacing: 2px !important;
            opacity: ${(settings.opacity || 100) / 100} !important;
        }
        #foxenButton::before {
            background: ${btnFg} !important;
        }
    `;

    const headerBtn = document.getElementById('foxenButton');
    if (headerBtn) {
        headerBtn.style.setProperty('color', btnFg, 'important');
    }

    // Update styler UI if it exists
    const styler = document.getElementById('foxen-button-styler');
    if (styler) {
        styler.querySelector('#styler-color').value = settings.color;
        styler.querySelector('#styler-size').value = settings.size;
        styler.querySelector('#styler-size-value').textContent = `${settings.size}px`;
        styler.querySelector('#styler-opacity').value = settings.opacity;
        styler.querySelector('#styler-opacity-value').textContent = `${settings.opacity}%`;
    }
}

function createButtonStyler() {
    if (document.getElementById('foxen-button-styler')) return;

    const styler = createElement('div', { id: 'foxen-button-styler' });
    styler.innerHTML = `
        <div class="foxen-styler-header">
            <h4>Настройка кнопки</h4>
            <button class="close-btn">&times;</button>
        </div>
        <div class="styler-control">
            <label for="styler-color">Основной цвет</label>
            <input type="color" id="styler-color">
        </div>
        <div class="styler-control">
            <label for="styler-size">Размер шрифта: <span id="styler-size-value">14px</span></label>
            <input type="range" id="styler-size" min="12" max="24" step="1">
        </div>
        <div class="styler-control">
            <label for="styler-opacity">Прозрачность: <span id="styler-opacity-value">100%</span></label>
            <input type="range" id="styler-opacity" min="20" max="100" step="5">
        </div>
    `;
    document.body.appendChild(styler);

    styler.querySelector('.close-btn').addEventListener('click', () => {
        styler.style.display = 'none';
    });
    
    document.addEventListener('click', (e) => {
        if (styler.style.display === 'block' && !styler.contains(e.target) && e.target.id !== 'foxenButton') {
             styler.style.display = 'none';
        }
    });

    styler.addEventListener('input', (e) => {
        const settings = {
            color: document.getElementById('styler-color').value,
            size: document.getElementById('styler-size').value,
            opacity: document.getElementById('styler-opacity').value,
        };
        applyButtonStyles(settings);
        
        clearTimeout(stylerDebounceTimer);
        stylerDebounceTimer = setTimeout(() => saveButtonStyles(settings), 300);
    });
}

function showButtonStyler(x, y) {
    const styler = document.getElementById('foxen-button-styler');
    if (!styler) return;
    
    styler.style.display = 'block';

    const rect = styler.getBoundingClientRect();
    let top = y + 15;
    let left = x - (rect.width / 2);

    if (left < 10) left = 10;
    if (left + rect.width > window.innerWidth - 10) left = window.innerWidth - 10 - rect.width;
    if (top + rect.height > window.innerHeight - 10) top = y - rect.height - 15;
    
    styler.style.top = `${top}px`;
    styler.style.left = `${left}px`;
}

function showHeaderButtonTooltip(buttonElement) {
    let tooltip = document.getElementById('foxen-header-button-tooltip');
    if (!tooltip) {
        tooltip = createElement('div', { id: 'foxen-header-button-tooltip' });
        // ИСПРАВЛЕНИЕ: Убрана лишняя скобка
        tooltip.textContent = "Нажми ПКМ для настройки значка";
        document.body.appendChild(tooltip);
    }
    
    const rect = buttonElement.getBoundingClientRect();
    // ИСПРАВЛЕНИЕ: Вместо `display` используем `visibility`, чтобы размеры элемента были доступны сразу
    tooltip.style.visibility = 'visible';
    tooltip.style.left = `${rect.left + rect.width / 2 - tooltip.offsetWidth / 2}px`;
    tooltip.style.top = `${rect.top - tooltip.offsetHeight - 8}px`;
    
    requestAnimationFrame(() => {
        tooltip.style.opacity = '1';
    });
}

function hideHeaderButtonTooltip() {
    const tooltip = document.getElementById('foxen-header-button-tooltip');
    if (tooltip) {
        tooltip.style.opacity = '0';
        // ИСПРАВЛЕНИЕ: Прячем элемент после завершения анимации
        tooltip.style.visibility = 'hidden';
    }
}

function initializeHeaderButtonStyler() {
    createButtonStyler();
    loadAndApplyButtonStyles();
}

// Applies the saved colour/size/opacity to the header button WITHOUT creating the
// styler panel. Safe to call at page load so the button looks right before the popup
// (which builds the panel) is ever opened.
function applyHeaderButtonStylesEarly() {
    loadAndApplyButtonStyles();
}
