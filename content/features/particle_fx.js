// content/features/particle_fx.js
// =============================================================================
// FOXEN CINEMATIC FULL-PAGE PARTICLE ENGINE (adapted from effects1.html)
//  • Offscreen cached sprites, 4 depth layers, pseudo-curl turbulence & gusts
//  • Presets: snow, sakura, rain, autumn, fireflies, embers, stardust, bubbles
//  • Detailed live controls: intensity presets, palette style, density, wind,
//    speed, bokeh/glow, scale, opacity, parallax, scene extra, interactivity.
//  • Pause rule: pauses ONLY when tab/page is hidden (document.hidden) OR OS
//    window focus leaves the browser (window blur). Never pauses for Foxen UI.
// =============================================================================

(function () {
    'use strict';

    const LAYERS = [
        { name: 'far',     weight: 0.36, parallax: 10, windFactor: 0.42 },
        { name: 'midFar',  weight: 0.32, parallax: 20, windFactor: 0.72 },
        { name: 'midNear', weight: 0.23, parallax: 36, windFactor: 1.02 },
        { name: 'bokeh',   weight: 0.09, parallax: 62, windFactor: 1.42 }
    ];

    const PARTICLE_MODES = {
        snow: {
            name: 'Снег',
            extraLabel: 'Кристаллы льда',
            densityMin: 20,
            densityMax: 320,
            densityStep: 5,
            defaultPreset: 'snowfall',
            presets: {
                calm:     { label: 'Штиль',    density: 55,  wind: 0.15, speed: 0.75, bokeh: 60 },
                snowfall: { label: 'Снегопад', density: 120, wind: 0.45, speed: 1.0,  bokeh: 75 },
                blizzard: { label: 'Метель',   density: 240, wind: 1.75, speed: 1.5,  bokeh: 90 }
            }
        },
        sakura: {
            name: 'Сакура',
            extraLabel: 'Целые цветки',
            densityMin: 20,
            densityMax: 240,
            densityStep: 5,
            defaultPreset: 'bloom',
            presets: {
                breeze: { label: 'Бриз',     density: 45,  wind: 0.35, speed: 0.8,  bokeh: 65 },
                bloom:  { label: 'Цветение', density: 95,  wind: 0.65, speed: 1.0,  bokeh: 75 },
                vortex: { label: 'Вихрь',    density: 175, wind: 1.65, speed: 1.35, bokeh: 90 }
            }
        },
        rain: {
            name: 'Дождь',
            extraLabel: 'Капли на стекле и брызги',
            densityMin: 20,
            densityMax: 320,
            densityStep: 5,
            defaultPreset: 'shower',
            presets: {
                drizzle: { label: 'Морось', density: 70,  wind: 0.25, speed: 0.85, bokeh: 55 },
                shower:  { label: 'Ливень', density: 150, wind: 0.65, speed: 1.15, bokeh: 75 },
                storm:   { label: 'Гроза',  density: 260, wind: 1.45, speed: 1.45, bokeh: 90 }
            }
        },
        autumn: {
            name: 'Осень',
            extraLabel: 'Свет сквозь крону',
            densityMin: 15,
            densityMax: 180,
            densityStep: 5,
            defaultPreset: 'fall',
            presets: {
                fall:   { label: 'Листопад', density: 40,  wind: 0.35, speed: 0.85, bokeh: 70 },
                breeze: { label: 'Ветерок',  density: 80,  wind: 0.85, speed: 1.05, bokeh: 75 },
                gust:   { label: 'Шквал',    density: 140, wind: 1.65, speed: 1.35, bokeh: 85 }
            }
        },
        fireflies: {
            name: 'Светлячки',
            extraLabel: 'Шлейф света',
            densityMin: 15,
            densityMax: 160,
            densityStep: 5,
            defaultPreset: 'meadow',
            styles: [
                { id: 'warm', label: 'Тёплый золотой' },
                { id: 'aqua', label: 'Биолюминесценция' }
            ],
            presets: {
                meadow: { label: 'Поляна', density: 35,  wind: 0.1,  speed: 0.75, bokeh: 75 },
                swarm:  { label: 'Рой',    density: 70,  wind: 0.2,  speed: 1.0,  bokeh: 85 },
                dance:  { label: 'Танец',  density: 120, wind: 0.35, speed: 1.35, bokeh: 95 }
            }
        },
        embers: {
            name: 'Искры и пепел',
            extraLabel: 'Пепел',
            densityMin: 20,
            densityMax: 260,
            densityStep: 5,
            defaultPreset: 'campfire',
            styles: [
                { id: 'warm', label: 'Костёр' },
                { id: 'blue', label: 'Синее пламя' }
            ],
            presets: {
                smolder:   { label: 'Тление', density: 55,  wind: 0.25, speed: 0.75, bokeh: 65 },
                campfire:  { label: 'Костёр', density: 120, wind: 0.45, speed: 1.05, bokeh: 80 },
                firestorm: { label: 'Буря',   density: 220, wind: 1.35, speed: 1.45, bokeh: 95 }
            }
        },
        stardust: {
            name: 'Звёздная пыль',
            extraLabel: 'Метеоры',
            densityMin: 20,
            densityMax: 220,
            densityStep: 5,
            defaultPreset: 'glow',
            presets: {
                calm:   { label: 'Покой',     density: 45,  wind: 0.15, speed: 0.7,  bokeh: 75 },
                glow:   { label: 'Сияние',    density: 95,  wind: 0.3,  speed: 1.0,  bokeh: 85 },
                shower: { label: 'Звездопад', density: 165, wind: 0.5,  speed: 1.35, bokeh: 95 }
            }
        },
        bubbles: {
            name: 'Пузырьки',
            extraLabel: 'Блики и глубина',
            densityMin: 15,
            densityMax: 160,
            densityStep: 5,
            defaultPreset: 'flow',
            presets: {
                calm:  { label: 'Тихо',  density: 30,  wind: 0.15, speed: 0.75, bokeh: 65 },
                flow:  { label: 'Поток', density: 65,  wind: 0.35, speed: 1.0,  bokeh: 75 },
                storm: { label: 'Шторм', density: 125, wind: 0.9,  speed: 1.35, bokeh: 90 }
            }
        }
    };

    const PARTICLE_STORAGE_KEYS = [
        'foxenParticleEnabled',
        'foxenParticlePreset',
        'foxenParticleIntensity',
        'foxenParticleStyle',
        'foxenParticleCount',
        'foxenParticleWind',
        'foxenParticleSpeed',
        'foxenParticleScale',
        'foxenParticleBokeh',
        'foxenParticleOpacity',
        'foxenParticleParallax',
        'foxenParticleExtra',
        'foxenParticleInteractive'
    ];

    function clamp(val, min, max, fallback) {
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(min, Math.min(max, n));
    }

    function getExtStorage() {
        return (typeof browser !== 'undefined' ? browser : chrome).storage.local;
    }

    class FPTFullPageParticles {
        constructor() {
            this.canvas = null;
            this.ctx = null;
            this.animFrameId = null;
            this.isRunning = false;
            this.lastTime = performance.now();
            this.time = 0;

            this.particles = [];
            this.ripples = [];
            this.splashes = [];
            this.lensDrops = [];
            this.meteors = [];
            this.bursts = [];
            this.nextMeteorTime = 3.2;

            // User settings
            this.enabled = false;
            this.preset = 'snow';
            this.intensity = '';
            this.style = 'warm';
            this.count = 40;
            this.targetWind = 0.4;
            this.currentWind = 0.4;
            this.targetSpeed = 1.0;
            this.currentSpeed = 1.0;
            this.scale = 1.0;
            this.bokeh = 0.75; // 0..1
            this.opacity = 90; // 20..100
            this.parallax = true;
            this.extra = true;
            this.interactive = true;
            this.isLight = false;

            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.dpr = 1;

            this.windowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
            this.pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false, normX: 0, normY: 0, smoothX: 0, smoothY: 0 };
            this._lastPtrX = -9999;
            this._lastPtrY = -9999;

            this.sprites = {};
            this._loadedSpritePreset = null;
            this._flow = { fx: 0, fy: 0 };
            this._resizeTimer = null;
            this.isLight = this.detectLightPage();
            this.bindEvents();
            this.loadSettings();
        }

        // ── Offscreen sprite builders (adapted from effects1.html) ──────────
        makeCanvas(w, h) {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            return c;
        }

        buildRadial(size, stopsFn) {
            const c = this.makeCanvas(size, size);
            const gctx = c.getContext('2d');
            const r = size / 2;
            const g = gctx.createRadialGradient(r, r, 0, r, r, r);
            stopsFn(g);
            gctx.fillStyle = g;
            gctx.fillRect(0, 0, size, size);
            return c;
        }

        buildSakuraPetal(variant, isLight) {
            const s = 96;
            const c = this.makeCanvas(s, s);
            const x = c.getContext('2d');
            x.translate(s / 2, s / 2);

            const asym = (variant - 2) * 2.2;
            const width = 22 + (variant % 3) * 3;
            const len = 36 + (variant % 2) * 3;

            x.beginPath();
            x.moveTo(0, len * 0.62);
            x.bezierCurveTo(-width * 0.95, len * 0.32, -width * 1.15 + asym, -len * 0.38, -width * 0.35 + asym, -len * 0.72);
            x.quadraticCurveTo(-2, -len * 0.52, 0, -len * 0.45);
            x.quadraticCurveTo(2, -len * 0.52, width * 0.35 + asym, -len * 0.72);
            x.bezierCurveTo(width * 1.15 + asym, -len * 0.38, width * 0.95, len * 0.32, 0, len * 0.62);
            x.closePath();

            const grad = x.createLinearGradient(0, len * 0.65, 0, -len * 0.75);
            if (isLight) {
                grad.addColorStop(0.0, 'rgba(232, 148, 174, 0.98)');
                grad.addColorStop(0.35, 'rgba(248, 196, 214, 0.96)');
                grad.addColorStop(0.85, 'rgba(255, 240, 245, 0.98)');
                grad.addColorStop(1.0, 'rgba(255, 248, 250, 0.95)');
            } else {
                grad.addColorStop(0.0, 'rgba(225, 132, 165, 0.96)');
                grad.addColorStop(0.38, 'rgba(248, 190, 212, 0.95)');
                grad.addColorStop(0.82, 'rgba(255, 232, 240, 0.96)');
                grad.addColorStop(1.0, 'rgba(255, 246, 250, 0.92)');
            }
            x.fillStyle = grad;
            x.fill();

            x.strokeStyle = isLight ? 'rgba(210, 120, 148, 0.32)' : 'rgba(255, 235, 242, 0.38)';
            x.lineWidth = 1.1;
            x.stroke();

            x.save();
            x.clip();
            x.strokeStyle = isLight ? 'rgba(205, 108, 138, 0.25)' : 'rgba(212, 118, 152, 0.28)';
            x.lineWidth = 0.9;
            for (let i = -2; i <= 2; i++) {
                x.beginPath();
                x.moveTo(0, len * 0.56);
                x.quadraticCurveTo(i * 4 + asym * 0.3, 0, i * 8 + asym * 0.6, -len * 0.58);
                x.stroke();
            }
            x.restore();
            return c;
        }

        buildSakuraBlossom(petalSprite) {
            const s = 112;
            const c = this.makeCanvas(s, s);
            const x = c.getContext('2d');
            x.translate(s / 2, s / 2);
            for (let i = 0; i < 5; i++) {
                x.save();
                x.rotate((i * Math.PI * 2) / 5);
                x.translate(0, -18);
                x.scale(0.5, 0.5);
                x.drawImage(petalSprite, -48, -48);
                x.restore();
            }
            const g = x.createRadialGradient(0, 0, 1, 0, 0, 11);
            g.addColorStop(0, 'rgba(255, 220, 165, 0.95)');
            g.addColorStop(0.55, 'rgba(232, 135, 165, 0.65)');
            g.addColorStop(1, 'rgba(232, 135, 165, 0)');
            x.fillStyle = g;
            x.beginPath();
            x.arc(0, 0, 11, 0, Math.PI * 2);
            x.fill();
            return c;
        }

        buildSnowCrystal(isLight) {
            const s = 96;
            const c = this.makeCanvas(s, s);
            const x = c.getContext('2d');
            x.translate(s / 2, s / 2);
            const col = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(236, 246, 255, 0.94)';
            const glow = isLight ? 'rgba(135, 170, 208, 0.42)' : 'rgba(165, 212, 255, 0.48)';

            const g = x.createRadialGradient(0, 0, 2, 0, 0, 42);
            g.addColorStop(0, isLight ? 'rgba(255,255,255,0.65)' : 'rgba(215,236,255,0.38)');
            g.addColorStop(1, 'rgba(215,236,255,0)');
            x.fillStyle = g;
            x.fillRect(-48, -48, 96, 96);

            x.strokeStyle = col;
            x.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
                x.save();
                x.rotate((i * Math.PI) / 3);
                x.lineWidth = 2.2;
                x.beginPath();
                x.moveTo(0, 0);
                x.lineTo(0, -34);
                x.stroke();

                x.lineWidth = 1.6;
                x.beginPath();
                x.moveTo(0, -14); x.lineTo(-9, -22);
                x.moveTo(0, -14); x.lineTo(9, -22);
                x.moveTo(0, -24); x.lineTo(-7, -30);
                x.moveTo(0, -24); x.lineTo(7, -30);
                x.stroke();
                x.restore();
            }

            x.strokeStyle = glow;
            x.lineWidth = 1.5;
            x.beginPath();
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3;
                const px = Math.cos(a) * 10;
                const py = Math.sin(a) * 10;
                if (i === 0) x.moveTo(px, py);
                else x.lineTo(px, py);
            }
            x.closePath();
            x.stroke();
            return c;
        }

        buildAutumnLeaf(species, palette) {
            const s = 112;
            const c = this.makeCanvas(s, s);
            const x = c.getContext('2d');
            x.translate(s / 2, s / 2);
            const [cTop, cMid, cBase, cVein] = palette;

            x.beginPath();
            if (species === 0) {
                x.moveTo(0, 32);
                x.lineTo(0, 19);
                x.quadraticCurveTo(10, 21, 22, 18);
                x.quadraticCurveTo(17, 10, 20, 4);
                x.quadraticCurveTo(32, 3, 38, -7);
                x.quadraticCurveTo(25, -10, 20, -14);
                x.quadraticCurveTo(24, -22, 18, -28);
                x.quadraticCurveTo(10, -22, 7, -18);
                x.quadraticCurveTo(4, -34, 0, -44);
                x.quadraticCurveTo(-4, -34, -7, -18);
                x.quadraticCurveTo(-10, -22, -18, -28);
                x.quadraticCurveTo(-24, -22, -20, -14);
                x.quadraticCurveTo(-25, -10, -38, -7);
                x.quadraticCurveTo(-32, 3, -20, 4);
                x.quadraticCurveTo(-17, 10, -22, 18);
                x.quadraticCurveTo(-10, 21, 0, 19);
                x.closePath();
            } else if (species === 1) {
                x.moveTo(0, 36);
                x.bezierCurveTo(-24, 18, -26, -12, 0, -40);
                x.bezierCurveTo(26, -12, 24, 18, 0, 36);
                x.closePath();
            } else {
                x.moveTo(0, 42);
                x.bezierCurveTo(-12, 18, -11, -18, 4, -44);
                x.bezierCurveTo(14, -18, 12, 16, 0, 42);
                x.closePath();
            }

            const grad = x.createLinearGradient(-20, -40, 20, 36);
            grad.addColorStop(0.0, cTop);
            grad.addColorStop(0.55, cMid);
            grad.addColorStop(1.0, cBase);
            x.fillStyle = grad;
            x.fill();

            x.strokeStyle = 'rgba(40, 15, 10, 0.25)';
            x.lineWidth = 1.2;
            x.stroke();

            x.strokeStyle = cVein;
            x.lineWidth = 1.6;
            x.lineCap = 'round';
            x.beginPath();
            x.moveTo(0, 42);
            x.lineTo(species === 2 ? 2 : 0, -32);
            x.stroke();

            x.lineWidth = 0.9;
            if (species === 0) {
                x.beginPath();
                x.moveTo(0, 14); x.lineTo(-28, -5);
                x.moveTo(0, 14); x.lineTo(28, -5);
                x.moveTo(0, 6);  x.lineTo(-16, -22);
                x.moveTo(0, 6);  x.lineTo(16, -22);
                x.stroke();
            } else {
                for (let y = 18; y >= -20; y -= 10) {
                    x.beginPath();
                    x.moveTo(0, y);
                    x.lineTo(species === 1 ? -14 : -7, y - 9);
                    x.moveTo(0, y);
                    x.lineTo(species === 1 ? 14 : 7, y - 9);
                    x.stroke();
                }
            }
            return c;
        }

        buildLensDrop() {
            const w = 36, h = 52;
            const c = this.makeCanvas(w, h);
            const x = c.getContext('2d');
            x.translate(w / 2, h / 2);

            x.beginPath();
            x.moveTo(0, -18);
            x.bezierCurveTo(10, -4, 12, 12, 0, 18);
            x.bezierCurveTo(-12, 12, -10, -4, 0, -18);
            x.closePath();

            const g = x.createRadialGradient(-2, -3, 2, 0, 2, 18);
            g.addColorStop(0.0, 'rgba(255, 255, 255, 0.24)');
            g.addColorStop(0.65, 'rgba(180, 210, 240, 0.14)');
            g.addColorStop(1.0, 'rgba(255, 255, 255, 0.48)');
            x.fillStyle = g;
            x.fill();

            x.beginPath();
            x.arc(0, 10, 4.5, 0.2, Math.PI - 0.2);
            x.strokeStyle = 'rgba(255, 255, 255, 0.65)';
            x.lineWidth = 1.6;
            x.stroke();

            x.beginPath();
            x.ellipse(-3.5, -5, 1.8, 3.2, -0.35, 0, Math.PI * 2);
            x.fillStyle = 'rgba(255, 255, 255, 0.82)';
            x.fill();
            return c;
        }

        buildBubbleSprite(isLight) {
            const s = 64;
            const c = this.makeCanvas(s, s);
            const x = c.getContext('2d');
            const r = s * 0.42;
            const cx = s / 2, cy = s / 2;

            const fill = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
            fill.addColorStop(0, isLight ? 'rgba(255, 255, 255, 0.35)' : 'rgba(215, 240, 255, 0.18)');
            fill.addColorStop(0.75, isLight ? 'rgba(145, 195, 235, 0.12)' : 'rgba(130, 195, 255, 0.08)');
            fill.addColorStop(1, isLight ? 'rgba(90, 150, 210, 0.32)' : 'rgba(205, 230, 255, 0.36)');
            x.fillStyle = fill;
            x.beginPath();
            x.arc(cx, cy, r, 0, Math.PI * 2);
            x.fill();

            x.strokeStyle = isLight ? 'rgba(85, 130, 185, 0.45)' : 'rgba(220, 240, 255, 0.62)';
            x.lineWidth = 1.6;
            x.stroke();

            x.beginPath();
            x.arc(cx - r * 0.32, cy - r * 0.32, r * 0.32, Math.PI * 1.15, Math.PI * 1.68);
            x.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            x.lineWidth = 2.4;
            x.lineCap = 'round';
            x.stroke();

            x.beginPath();
            x.arc(cx + r * 0.35, cy + r * 0.32, r * 0.12, 0, Math.PI * 2);
            x.fillStyle = 'rgba(255, 255, 255, 0.55)';
            x.fill();
            return c;
        }

        releaseSprites() {
            const free = (val) => {
                if (!val) return;
                if (Array.isArray(val)) {
                    for (let i = 0; i < val.length; i++) free(val[i]);
                } else if (typeof val === 'object' && typeof val.width === 'number') {
                    val.width = 0;
                    val.height = 0;
                }
            };
            Object.values(this.sprites).forEach(free);
            this.sprites = {};
            this._loadedSpritePreset = null;
        }

        ensureSpritesForPreset(preset) {
            if (this._loadedSpritePreset === preset) return;
            this.releaseSprites();
            const sp = this.sprites;
            if (preset === 'sakura') {
                sp.sakuraDark = [0, 1, 2, 3, 4].map(v => this.buildSakuraPetal(v, false));
                sp.sakuraLight = [0, 1, 2, 3, 4].map(v => this.buildSakuraPetal(v, true));
                sp.sakuraBlossomDark = this.buildSakuraBlossom(sp.sakuraDark[2]);
                sp.sakuraBlossomLight = this.buildSakuraBlossom(sp.sakuraLight[2]);
                sp.sakuraBokeh = this.buildRadial(88, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 210, 226, 0.72)');
                    g.addColorStop(0.45, 'rgba(244, 174, 200, 0.34)');
                    g.addColorStop(1.0, 'rgba(235, 155, 185, 0)');
                });
            } else if (preset === 'snow') {
                sp.snowSoftDark = this.buildRadial(32, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
                    g.addColorStop(0.35, 'rgba(235, 245, 255, 0.68)');
                    g.addColorStop(1.0, 'rgba(200, 225, 255, 0)');
                });
                sp.snowSoftLight = this.buildRadial(32, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
                    g.addColorStop(0.45, 'rgba(242, 248, 255, 0.88)');
                    g.addColorStop(0.75, 'rgba(155, 182, 212, 0.32)');
                    g.addColorStop(1.0, 'rgba(155, 182, 212, 0)');
                });
                sp.snowBokehDark = this.buildRadial(96, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.82)');
                    g.addColorStop(0.32, 'rgba(238, 247, 255, 0.48)');
                    g.addColorStop(0.72, 'rgba(195, 222, 255, 0.14)');
                    g.addColorStop(1.0, 'rgba(190, 218, 255, 0)');
                });
                sp.snowBokehLight = this.buildRadial(96, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
                    g.addColorStop(0.42, 'rgba(240, 248, 255, 0.56)');
                    g.addColorStop(0.82, 'rgba(160, 188, 218, 0.14)');
                    g.addColorStop(1.0, 'rgba(160, 188, 218, 0)');
                });
                sp.snowCrystalDark = this.buildSnowCrystal(false);
                sp.snowCrystalLight = this.buildSnowCrystal(true);
            } else if (preset === 'rain') {
                sp.lensDrop = this.buildLensDrop();
            } else if (preset === 'autumn') {
                const autumnPalettes = [
                    ['#e85a30', '#c43624', '#7a1c19', 'rgba(70,18,12,0.55)'],
                    ['#f09b32', '#d46624', '#8f3318', 'rgba(75,28,12,0.5)'],
                    ['#f7d060', '#e09e2d', '#a6651c', 'rgba(85,48,14,0.45)'],
                    ['#d49b4a', '#a86428', '#6e3818', 'rgba(62,30,12,0.48)']
                ];
                sp.autumnLeaves = [
                    this.buildAutumnLeaf(0, autumnPalettes[0]),
                    this.buildAutumnLeaf(0, autumnPalettes[1]),
                    this.buildAutumnLeaf(1, autumnPalettes[2]),
                    this.buildAutumnLeaf(2, autumnPalettes[3])
                ];
                sp.autumnBokeh = this.buildRadial(88, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 212, 128, 0.65)');
                    g.addColorStop(0.45, 'rgba(230, 152, 65, 0.25)');
                    g.addColorStop(1.0, 'rgba(220, 130, 50, 0)');
                });
            } else if (preset === 'fireflies') {
                sp.fireflyWarm = this.buildRadial(72, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 255, 232, 1.0)');
                    g.addColorStop(0.14, 'rgba(255, 235, 130, 0.92)');
                    g.addColorStop(0.38, 'rgba(195, 230, 75, 0.34)');
                    g.addColorStop(0.72, 'rgba(115, 195, 55, 0.08)');
                    g.addColorStop(1.0, 'rgba(115, 195, 55, 0)');
                });
                sp.fireflyAqua = this.buildRadial(72, (g) => {
                    g.addColorStop(0.0, 'rgba(235, 255, 255, 1.0)');
                    g.addColorStop(0.14, 'rgba(120, 255, 235, 0.92)');
                    g.addColorStop(0.38, 'rgba(40, 205, 225, 0.34)');
                    g.addColorStop(0.72, 'rgba(20, 145, 195, 0.08)');
                    g.addColorStop(1.0, 'rgba(20, 145, 195, 0)');
                });
            } else if (preset === 'embers') {
                sp.emberWarm = this.buildRadial(40, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 250, 215, 1.0)');
                    g.addColorStop(0.28, 'rgba(255, 165, 45, 0.9)');
                    g.addColorStop(0.65, 'rgba(215, 55, 18, 0.35)');
                    g.addColorStop(1.0, 'rgba(160, 25, 10, 0)');
                });
                sp.emberBlue = this.buildRadial(40, (g) => {
                    g.addColorStop(0.0, 'rgba(240, 252, 255, 1.0)');
                    g.addColorStop(0.28, 'rgba(95, 215, 255, 0.9)');
                    g.addColorStop(0.65, 'rgba(25, 115, 235, 0.35)');
                    g.addColorStop(1.0, 'rgba(15, 60, 180, 0)');
                });
                sp.ashMote = this.buildRadial(18, (g) => {
                    g.addColorStop(0.0, 'rgba(220, 218, 215, 0.72)');
                    g.addColorStop(0.5, 'rgba(165, 162, 160, 0.3)');
                    g.addColorStop(1.0, 'rgba(140, 140, 140, 0)');
                });
            } else if (preset === 'bubbles') {
                sp.bubbleDark = this.buildBubbleSprite(false);
                sp.bubbleLight = this.buildBubbleSprite(true);
            } else {
                sp.starDust = this.buildRadial(28, (g) => {
                    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
                    g.addColorStop(0.32, 'rgba(180, 232, 255, 0.55)');
                    g.addColorStop(1.0, 'rgba(140, 200, 255, 0)');
                });
            }
            this._loadedSpritePreset = preset;
        }

        detectLightPage() {
            const root = document.documentElement;
            if (!root) return false;
            return root.classList.contains('fxn-theme-light') || root.classList.contains('fxn-custom-theme-off');
        }

        // ── Turbulence & organic wind (from effects1.html) ──────────────────
        flowField(x, y, t) {
            const s = 0.0028;
            const a = Math.sin(x * s + t * 0.34) * Math.cos(y * s * 1.15 - t * 0.26);
            const b = Math.cos(x * s * 0.75 - t * 0.21 + 1.7) * Math.sin(y * s * 0.8 + t * 0.31 + 0.9);
            const angle = (a + b) * Math.PI * 1.35;
            this._flow.fx = Math.cos(angle);
            this._flow.fy = Math.sin(angle);
            return this._flow;
        }

        getOrganicWind(t) {
            const gust1 = Math.sin(t * 0.22) * 0.45;
            const gust2 = Math.sin(t * 0.53 + 1.3) * 0.22;
            const gust3 = Math.cos(t * 0.11 + 2.9) * 0.33;
            return this.currentWind * 62 + (gust1 + gust2 + gust3) * (18 + Math.abs(this.currentWind) * 28);
        }

        drawSunlightShafts(t) {
            const ctx = this.ctx;
            ctx.save();
            ctx.globalCompositeOperation = this.isLight ? 'soft-light' : 'screen';
            for (let i = 0; i < 3; i++) {
                const x = this.width * (0.22 + i * 0.28) + Math.sin(t * 0.15 + i * 2) * 35;
                const g = ctx.createLinearGradient(x, 0, x + 120, this.height * 0.85);
                g.addColorStop(0, this.isLight ? 'rgba(255, 248, 220, 0.22)' : 'rgba(255, 196, 110, 0.065)');
                g.addColorStop(1, 'rgba(255, 196, 110, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(x - 60, 0);
                ctx.lineTo(x + 95, 0);
                ctx.lineTo(x + 260, this.height);
                ctx.lineTo(x + 20, this.height);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }

        handleSceneBurst(cx, cy) {
            if (!this.isRunning || !this.interactive) return;
            if (this.preset === 'stardust') {
                if (this.extra) this.spawnMeteor(cx - 40, cy - 30);
                return;
            }
            if (this.preset === 'rain') {
                for (let i = 0; i < 4; i++) {
                    this.ripples.push({
                        x: cx + (Math.random() - 0.5) * 40,
                        y: cy + (Math.random() - 0.5) * 16,
                        r: 2,
                        maxR: 26 + Math.random() * 34,
                        alpha: 0.65
                    });
                }
                return;
            }
            this.bursts.push({ x: cx, y: cy, r: 10, maxR: 240, life: 0, maxLife: 0.75 });
            if (this.bursts.length > 6) this.bursts.shift();
        }

        // ── Lifecycle & strict focus/visibility pause rule ──────────────────
        shouldRun() {
            return this.enabled && !document.hidden && this.windowFocused;
        }

        syncLoopState() {
            if (this.shouldRun()) this.startLoop();
            else this.stopLoop();
        }

        bindEvents() {
            window.addEventListener('resize', () => {
                if (!this.canvas) return;
                if (this._resizeTimer) clearTimeout(this._resizeTimer);
                this._resizeTimer = setTimeout(() => {
                    this._resizeTimer = null;
                    if (this.canvas) this.resizeCanvas();
                }, 120);
            }, { passive: true });

            if (typeof MutationObserver !== 'undefined' && document.documentElement) {
                this._themeObs = new MutationObserver(() => {
                    this.isLight = this.detectLightPage();
                });
                this._themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
            }

            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    this.stopLoop();
                } else {
                    this.windowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
                    this.syncLoopState();
                }
            });

            window.addEventListener('blur', () => {
                this.windowFocused = false;
                this.stopLoop();
            });

            window.addEventListener('focus', () => {
                this.windowFocused = true;
                this.syncLoopState();
            });

            window.addEventListener('pointermove', (e) => {
                if (!this.isRunning) return;
                if (this._lastPtrX > -9000) {
                    this.pointer.vx = Math.max(-60, Math.min(60, (e.clientX - this._lastPtrX) * 0.65));
                    this.pointer.vy = Math.max(-60, Math.min(60, (e.clientY - this._lastPtrY) * 0.65));
                }
                this._lastPtrX = e.clientX;
                this._lastPtrY = e.clientY;
                this.pointer.x = e.clientX;
                this.pointer.y = e.clientY;
                this.pointer.normX = (e.clientX / Math.max(1, this.width)) - 0.5;
                this.pointer.normY = (e.clientY / Math.max(1, this.height)) - 0.5;
                this.pointer.active = true;
            }, { passive: true });

            window.addEventListener('pointerdown', (e) => {
                if (!this.isRunning || !this.interactive) return;
                if (e.button !== 0) return;
                const t = e.target;
                if (t && typeof t.closest === 'function') {
                    if (t.closest('#foxenMainPopup, input, textarea, select, button, a, [role="dialog"], [role="button"]')) return;
                }
                this.handleSceneBurst(e.clientX, e.clientY);
            }, { passive: true });

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area !== 'local') return;
                    let shouldReinit = false;
                    let shouldSyncCount = false;

                    if (changes.foxenParticleEnabled !== undefined) {
                        this.enabled = changes.foxenParticleEnabled.newValue === true;
                        shouldReinit = true;
                    }
                    if (changes.foxenParticlePreset !== undefined) {
                        const nextPreset = changes.foxenParticlePreset.newValue || 'snow';
                        if (nextPreset !== this.preset) {
                            this.preset = nextPreset;
                            shouldReinit = true;
                        }
                    }
                    if (changes.foxenParticleIntensity !== undefined) {
                        this.intensity = changes.foxenParticleIntensity.newValue || '';
                    }
                    if (changes.foxenParticleStyle !== undefined) {
                        this.style = changes.foxenParticleStyle.newValue || 'warm';
                    }
                    if (changes.foxenParticleCount !== undefined) {
                        this.count = clamp(changes.foxenParticleCount.newValue, 15, 320, 40);
                        shouldSyncCount = true;
                    }
                    if (changes.foxenParticleWind !== undefined) {
                        this.targetWind = clamp(changes.foxenParticleWind.newValue, -2.0, 2.0, 0.4);
                    }
                    if (changes.foxenParticleSpeed !== undefined) {
                        this.targetSpeed = clamp(changes.foxenParticleSpeed.newValue, 0.2, 3.0, 1.0);
                    }
                    if (changes.foxenParticleScale !== undefined) {
                        this.scale = clamp(changes.foxenParticleScale.newValue, 0.5, 2.0, 1.0);
                    }
                    if (changes.foxenParticleBokeh !== undefined) {
                        this.bokeh = clamp(changes.foxenParticleBokeh.newValue, 0, 100, 75) / 100;
                    }
                    if (changes.foxenParticleOpacity !== undefined) {
                        this.opacity = clamp(changes.foxenParticleOpacity.newValue, 20, 100, 90);
                        this.applyCanvasOpacity();
                    }
                    if (changes.foxenParticleParallax !== undefined) {
                        this.parallax = changes.foxenParticleParallax.newValue !== false;
                    }
                    if (changes.foxenParticleExtra !== undefined) {
                        this.extra = changes.foxenParticleExtra.newValue !== false;
                    }
                    if (changes.foxenParticleInteractive !== undefined) {
                        this.interactive = changes.foxenParticleInteractive.newValue !== false;
                    }

                    if (shouldReinit) {
                        this.applyState();
                    } else if (shouldSyncCount && this.enabled) {
                        this.syncParticleCount();
                    }
                });
            }
        }

        applyCanvasOpacity() {
            if (this.canvas) {
                this.canvas.style.opacity = String(clamp(this.opacity, 20, 100, 90) / 100);
            }
        }

        async loadSettings() {
            try {
                const st = await getExtStorage().get(PARTICLE_STORAGE_KEYS);
                this.enabled = st.foxenParticleEnabled === true;
                this.preset = PARTICLE_MODES[st.foxenParticlePreset] ? st.foxenParticlePreset : 'snow';
                this.intensity = st.foxenParticleIntensity || '';
                this.style = st.foxenParticleStyle || 'warm';
                this.count = clamp(st.foxenParticleCount, 15, 320, 40);
                this.targetWind = clamp(st.foxenParticleWind, -2.0, 2.0, 0.4);
                this.currentWind = this.targetWind;
                this.targetSpeed = clamp(st.foxenParticleSpeed, 0.2, 3.0, 1.0);
                this.currentSpeed = this.targetSpeed;
                this.scale = clamp(st.foxenParticleScale, 0.5, 2.0, 1.0);
                this.bokeh = clamp(st.foxenParticleBokeh, 0, 100, 75) / 100;
                this.opacity = clamp(st.foxenParticleOpacity, 20, 100, 90);
                this.parallax = st.foxenParticleParallax !== false;
                this.extra = st.foxenParticleExtra !== false;
                this.interactive = st.foxenParticleInteractive !== false;
                this.applyState();
            } catch (_) {}
        }

        applyState() {
            if (this.enabled) {
                this.ensureSpritesForPreset(this.preset);
                this.ensureCanvas();
                this.applyCanvasOpacity();
                this.isLight = this.detectLightPage();
                this.ripples = [];
                this.splashes = [];
                this.lensDrops = [];
                this.meteors = [];
                this.bursts = [];
                this.initParticles();
                this.syncLoopState();
            } else {
                this.stopLoop();
                this.removeCanvas();
                this.releaseSprites();
                this.particles = [];
            }
        }

        ensureCanvas() {
            if (this.canvas) return;
            this.canvas = document.createElement('canvas');
            this.canvas.id = 'fxn-fullpage-particles-canvas';
            Object.assign(this.canvas.style, {
                position: 'fixed',
                top: '0',
                left: '0',
                width: '100vw',
                height: '100vh',
                pointerEvents: 'none',
                zIndex: '999990',
                opacity: String(clamp(this.opacity, 20, 100, 90) / 100)
            });
            this.ctx = this.canvas.getContext('2d', { alpha: true, willReadFrequently: false });
            (document.body || document.documentElement).appendChild(this.canvas);
            this.resizeCanvas();
        }

        removeCanvas() {
            if (this.canvas) {
                this.canvas.width = 0;
                this.canvas.height = 0;
                if (this.canvas.parentNode) {
                    this.canvas.parentNode.removeChild(this.canvas);
                }
            }
            this.canvas = null;
            this.ctx = null;
        }

        resizeCanvas() {
            if (!this.canvas) return;
            this.dpr = 1;
            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.canvas.width = Math.floor(this.width * this.dpr);
            this.canvas.height = Math.floor(this.height * this.dpr);
            if (this.ctx) this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        }

        // ── Particle Factory & Smooth Sync ──────────────────────────────────
        pickLayer() {
            const r = Math.random();
            let acc = 0;
            for (let i = 0; i < LAYERS.length; i++) {
                acc += LAYERS[i].weight;
                if (r <= acc) return i;
            }
            return 0;
        }

        createParticle(randomY = true) {
            const layer = this.pickLayer();
            const w = this.width || window.innerWidth;
            const h = this.height || window.innerHeight;
            const margin = 90;
            const base = {
                layer,
                x: -margin + Math.random() * (w + margin * 2),
                y: randomY ? (-margin + Math.random() * (h + margin * 2)) : -45 - Math.random() * 80,
                vx: 0,
                vy: 0,
                phase: Math.random() * Math.PI * 2,
                rotZ: Math.random() * Math.PI * 2,
                tiltX: Math.random() * Math.PI * 2,
                tiltY: Math.random() * Math.PI * 2,
                vRotZ: (Math.random() - 0.5) * 1.8,
                vTiltX: (Math.random() - 0.5) * 2.4,
                vTiltY: (Math.random() - 0.5) * 1.6
            };

            if (this.preset === 'sakura') {
                const isBokeh = layer === 3;
                const isBlossom = layer === 1 && Math.random() < 0.08;
                return {
                    ...base,
                    variant: Math.floor(Math.random() * 5),
                    isBlossom,
                    size: isBokeh ? (28 + Math.random() * 34) : (isBlossom ? (24 + Math.random() * 14) : (12 + layer * 6 + Math.random() * 10)),
                    speedY: isBokeh ? (62 + Math.random() * 44) : (26 + layer * 14 + Math.random() * 20),
                    alpha: isBokeh ? (0.18 + Math.random() * 0.22) : (0.55 + layer * 0.16 + Math.random() * 0.15)
                };
            }

            if (this.preset === 'snow') {
                const isBokeh = layer === 3;
                const isCrystal = (layer === 2 || layer === 1) && Math.random() < 0.28;
                return {
                    ...base,
                    isCrystal,
                    size: isBokeh ? (22 + Math.random() * 34) : (isCrystal ? (13 + layer * 5 + Math.random() * 9) : (3 + layer * 2.6 + Math.random() * 3.8)),
                    speedY: isBokeh ? (76 + Math.random() * 46) : (20 + layer * 16 + Math.random() * 18),
                    alpha: isBokeh ? (0.16 + Math.random() * 0.2) : (0.42 + layer * 0.18 + Math.random() * 0.2),
                    shimmerFreq: 0.7 + Math.random() * 1.6
                };
            }

            if (this.preset === 'rain') {
                return {
                    ...base,
                    len: 14 + layer * 14 + Math.random() * 18,
                    thick: 0.75 + layer * 0.45,
                    speedY: 380 + layer * 190 + Math.random() * 160,
                    alpha: 0.18 + layer * 0.14 + Math.random() * 0.14
                };
            }

            if (this.preset === 'autumn') {
                const isBokeh = layer === 3;
                return {
                    ...base,
                    species: Math.floor(Math.random() * 4),
                    size: isBokeh ? (34 + Math.random() * 34) : (18 + layer * 9 + Math.random() * 14),
                    speedY: isBokeh ? (55 + Math.random() * 38) : (28 + layer * 14 + Math.random() * 20),
                    alpha: isBokeh ? (0.14 + Math.random() * 0.18) : (0.64 + layer * 0.12 + Math.random() * 0.12),
                    swingFreq: 0.8 + Math.random() * 1.1,
                    swingAmp: 22 + layer * 14 + Math.random() * 18
                };
            }

            if (this.preset === 'fireflies') {
                return {
                    ...base,
                    y: Math.random() * h,
                    size: layer === 3 ? (38 + Math.random() * 26) : (18 + layer * 8 + Math.random() * 14),
                    glowPhase: Math.random() * Math.PI * 2,
                    glowFreq: 0.45 + Math.random() * 0.85,
                    wanderAngle: Math.random() * Math.PI * 2,
                    wanderSpeed: 18 + layer * 12 + Math.random() * 20,
                    trail: []
                };
            }

            if (this.preset === 'embers') {
                const isAsh = Math.random() < 0.28 && layer <= 2;
                return {
                    ...base,
                    y: randomY ? (h - Math.random() * h * 1.05) : (h + 15 + Math.random() * 40),
                    isAsh,
                    life: randomY ? Math.random() * 3.5 : 0,
                    maxLife: 2.8 + Math.random() * 4.5,
                    size: isAsh ? (4 + Math.random() * 4.5) : (layer === 3 ? (16 + Math.random() * 16) : (5 + layer * 3.5 + Math.random() * 5.5)),
                    speedY: isAsh ? (28 + Math.random() * 35) : (55 + layer * 28 + Math.random() * 55),
                    flickerFreq: 5 + Math.random() * 9
                };
            }

            if (this.preset === 'bubbles') {
                return {
                    ...base,
                    y: randomY ? Math.random() * h : h + 30 + Math.random() * 40,
                    size: 10 + layer * 8 + Math.random() * 14,
                    speedY: 22 + layer * 14 + Math.random() * 18,
                    alpha: layer === 3 ? 0.3 : (0.35 + layer * 0.16),
                    swingFreq: 0.7 + Math.random() * 1.0,
                    swingAmp: 12 + layer * 8
                };
            }

            // stardust
            return {
                ...base,
                y: Math.random() * h,
                size: layer === 3 ? (24 + Math.random() * 20) : (4 + layer * 3 + Math.random() * 4.5),
                speedY: (Math.random() - 0.5) * 16,
                alpha: layer === 3 ? (0.18 + Math.random() * 0.18) : (0.4 + layer * 0.18 + Math.random() * 0.25),
                shimmerFreq: 0.6 + Math.random() * 1.8
            };
        }

        syncParticleCount() {
            const target = Math.max(15, Math.min(320, Number(this.count) || 40));
            while (this.particles.length < target) {
                this.particles.push(this.createParticle(true));
            }
            if (this.particles.length > target) {
                this.particles.length = target;
            }
            this.particles.sort((a, b) => a.layer - b.layer);
        }

        initParticles() {
            this.particles = [];
            this.syncParticleCount();
        }

        spawnMeteor(startX, startY) {
            const x = startX !== undefined ? startX : Math.random() * this.width * 0.85;
            const y = startY !== undefined ? startY : Math.random() * this.height * 0.35;
            const angle = 0.42 + (Math.random() - 0.5) * 0.22;
            const speed = 520 + Math.random() * 280;
            this.meteors.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                len: 120 + Math.random() * 100,
                life: 0,
                maxLife: 0.85 + Math.random() * 0.5
            });
        }

        spawnLensDrop() {
            if (this.lensDrops.length > 12) return;
            this.lensDrops.push({
                x: Math.random() * this.width,
                y: -30 - Math.random() * 80,
                scale: 0.45 + Math.random() * 0.65,
                speed: 18 + Math.random() * 46,
                wobble: Math.random() * Math.PI * 2,
                trailLen: 26 + Math.random() * 42
            });
        }

        startLoop() {
            if (this.isRunning) return;
            this.isRunning = true;
            this.lastTime = performance.now();

            const loop = (now) => {
                if (!this.isRunning) return;
                const dt = Math.min(Math.max((now - this.lastTime) / 1000, 0.001), 0.05);
                this.lastTime = now;
                this.time += dt;

                this.renderFrame(dt);
                this.animFrameId = requestAnimationFrame(loop);
            };
            this.animFrameId = requestAnimationFrame(loop);
        }

        stopLoop() {
            this.isRunning = false;
            if (this.animFrameId) {
                cancelAnimationFrame(this.animFrameId);
                this.animFrameId = null;
            }
        }

        renderFrame(dt) {
            const ctx = this.ctx;
            if (!ctx) return;

            const w = this.width;
            const h = this.height;
            const t = this.time;

            // Smooth interpolation of wind, speed & camera parallax (effects1.html)
            const lerp = 1 - Math.exp(-3.4 * dt);
            this.currentWind += (this.targetWind - this.currentWind) * lerp;
            this.currentSpeed += (this.targetSpeed - this.currentSpeed) * lerp;

            const camLerp = 1 - Math.exp(-4.5 * dt);
            this.pointer.smoothX += ((this.parallax ? this.pointer.normX : 0) - this.pointer.smoothX) * camLerp;
            this.pointer.smoothY += ((this.parallax ? this.pointer.normY : 0) - this.pointer.smoothY) * camLerp;
            const ptrDecay = Math.exp(-6.5 * dt);
            this.pointer.vx *= ptrDecay;
            this.pointer.vy *= ptrDecay;

            const spd = this.currentSpeed;
            const sc = this.scale;
            const bokeh = this.bokeh;
            const windBase = this.getOrganicWind(t);
            const margin = 95;
            const sp = this.sprites;
            const hasPtrVel = this.interactive && this.pointer.active && (Math.abs(this.pointer.vx) > 0.6 || Math.abs(this.pointer.vy) > 0.6);

            ctx.clearRect(0, 0, w, h);

            if (this.preset === 'autumn' && this.extra) {
                this.drawSunlightShafts(t);
            }

            // Advance click radial wind bursts
            for (let i = this.bursts.length - 1; i >= 0; i--) {
                this.bursts[i].life += dt;
                if (this.bursts[i].life >= this.bursts[i].maxLife) this.bursts.splice(i, 1);
            }

            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                const lCfg = LAYERS[p.layer];
                const flow = this.flowField(p.x, p.y, t);

                if (hasPtrVel && p.layer >= 1) {
                    const dx = p.x - this.pointer.x;
                    const dy = p.y - this.pointer.y;
                    const distSq = dx * dx + dy * dy;
                    if (distSq < 25000 && distSq > 1) {
                        const dist = Math.sqrt(distSq);
                        const f = Math.pow(1 - dist / 158, 2) * (0.28 + p.layer * 0.16);
                        p.vx += (this.pointer.vx * 0.45 - dy * 0.08) * f * dt * 15;
                        p.vy += (this.pointer.vy * 0.38 + dx * 0.06) * f * dt * 15;
                    }
                }

                for (let b = 0; b < this.bursts.length; b++) {
                    const br = this.bursts[b];
                    const dx = p.x - br.x;
                    const dy = p.y - br.y;
                    const dSq = dx * dx + dy * dy;
                    if (dSq < br.maxR * br.maxR && dSq > 4) {
                        const d = Math.sqrt(dSq);
                        const push = (1 - d / br.maxR) * (1 - br.life / br.maxLife) * 280 * dt;
                        p.vx += (dx / d) * push;
                        p.vy += (dy / d) * push;
                    }
                }

                const drag = Math.exp(-2.8 * dt);
                p.vx *= drag;
                p.vy *= drag;

                const pxOff = -this.pointer.smoothX * lCfg.parallax;
                const pyOff = -this.pointer.smoothY * lCfg.parallax * 0.6;
                const drawSz = (p.size || 10) * sc;

                if (this.preset === 'snow') {
                    p.x += (windBase * lCfg.windFactor + flow.fx * 28 + p.vx) * dt * spd;
                    p.y += (p.speedY + flow.fy * 8 + p.vy) * dt * spd;
                    p.rotZ += p.vRotZ * 0.45 * dt;

                    if (p.y > h + margin) { p.y = -40; p.x = -margin + Math.random() * (w + margin * 2); }
                    if (p.x > w + margin) p.x = -margin;
                    if (p.x < -margin) p.x = w + margin;

                    if (p.layer === 3 && bokeh <= 0.01) continue;
                    const shimmer = 0.84 + 0.16 * Math.sin(t * p.shimmerFreq + p.phase);
                    const a = p.alpha * shimmer * (p.layer === 3 ? bokeh : 1);
                    if (a <= 0.01) continue;

                    ctx.globalAlpha = a;
                    if (p.isCrystal && this.extra && p.layer !== 3) {
                        ctx.save();
                        ctx.translate(p.x + pxOff, p.y + pyOff);
                        ctx.rotate(p.rotZ);
                        ctx.drawImage(this.isLight ? sp.snowCrystalLight : sp.snowCrystalDark, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
                        ctx.restore();
                    } else {
                        const img = p.layer === 3
                            ? (this.isLight ? sp.snowBokehLight : sp.snowBokehDark)
                            : (this.isLight ? sp.snowSoftLight : sp.snowSoftDark);
                        ctx.drawImage(img, p.x + pxOff - drawSz / 2, p.y + pyOff - drawSz / 2, drawSz, drawSz);
                    }
                } else if (this.preset === 'sakura') {
                    p.rotZ += (p.vRotZ + windBase * 0.008) * dt * spd;
                    p.tiltX += (p.vTiltX + flow.fx * 1.4) * dt * spd;
                    p.tiltY += (p.vTiltY + flow.fy * 1.1) * dt * spd;

                    const flat = Math.abs(Math.cos(p.tiltX));
                    const glideX = Math.sin(p.tiltX) * 42;
                    const liftY = 0.55 + 0.55 * (1 - flat);

                    p.x += (windBase * lCfg.windFactor + flow.fx * 34 + glideX + p.vx) * dt * spd;
                    p.y += (p.speedY * liftY + flow.fy * 12 + p.vy) * dt * spd;

                    if (p.y > h + margin) { p.y = -50; p.x = -margin + Math.random() * (w + margin * 2); }
                    if (p.x > w + margin) p.x = -margin;
                    if (p.x < -margin) p.x = w + margin;

                    if (p.layer === 3 && bokeh <= 0.01) continue;
                    let a = p.alpha * (p.layer === 3 ? bokeh : 1);
                    if (p.y < 30) a *= Math.max(0, (p.y + 40) / 70);
                    if (p.y > h - 40) a *= Math.max(0, (h + 40 - p.y) / 80);
                    if (a <= 0.01) continue;

                    ctx.save();
                    ctx.globalAlpha = a;
                    ctx.translate(p.x + pxOff, p.y + pyOff);
                    if (p.layer === 3) {
                        ctx.drawImage(sp.sakuraBokeh, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
                    } else if (p.isBlossom && this.extra) {
                        ctx.rotate(p.rotZ);
                        ctx.drawImage(this.isLight ? sp.sakuraBlossomLight : sp.sakuraBlossomDark, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
                    } else {
                        ctx.rotate(p.rotZ);
                        ctx.scale(0.25 + 0.75 * Math.abs(Math.cos(p.tiltY)), 0.18 + 0.82 * Math.abs(Math.cos(p.tiltX)));
                        const set = this.isLight ? sp.sakuraLight : sp.sakuraDark;
                        ctx.drawImage(set[p.variant], -drawSz / 2, -drawSz / 2, drawSz, drawSz);
                    }
                    ctx.restore();
                } else if (this.preset === 'rain') {
                    const vxTotal = windBase * lCfg.windFactor * 1.45 + p.vx;
                    const vyTotal = p.speedY * spd + p.vy;
                    p.x += vxTotal * dt;
                    p.y += vyTotal * dt;

                    if (p.y > h - 18 && p.layer >= 1 && Math.random() < 0.06) {
                        this.ripples.push({
                            x: p.x,
                            y: h - 10 - Math.random() * (h * 0.12),
                            r: 2,
                            maxR: 12 + p.layer * 11,
                            alpha: 0.35 + p.layer * 0.12
                        });
                        if (this.extra && p.layer >= 2 && this.splashes.length < 36) {
                            for (let k = 0; k < 2; k++) {
                                this.splashes.push({
                                    x: p.x, y: h - 8,
                                    vx: (Math.random() - 0.5) * 75,
                                    vy: -55 - Math.random() * 55,
                                    life: 0, maxLife: 0.28 + Math.random() * 0.18
                                });
                            }
                        }
                    }

                    if (p.y > h + 40) { p.y = -p.len - Math.random() * 80; p.x = -margin + Math.random() * (w + margin * 2); }
                    if (p.x > w + margin) p.x = -margin;
                    if (p.x < -margin) p.x = w + margin;

                    const angle = Math.atan2(vyTotal, vxTotal);
                    const ex = p.x + pxOff;
                    const ey = p.y + pyOff;
                    const len = p.len * sc;
                    const tx = ex - Math.cos(angle) * len;
                    const ty = ey - Math.sin(angle) * len;

                    const g = ctx.createLinearGradient(tx, ty, ex, ey);
                    const alpha = p.alpha * (p.layer === 3 ? Math.max(0.25, bokeh) : 1);
                    if (this.isLight) {
                        g.addColorStop(0, 'rgba(65, 92, 125, 0)');
                        g.addColorStop(1, `rgba(55, 82, 118, ${alpha * 0.85})`);
                    } else {
                        g.addColorStop(0, 'rgba(185, 220, 255, 0)');
                        g.addColorStop(1, `rgba(210, 234, 255, ${alpha})`);
                    }
                    ctx.globalAlpha = 1;
                    ctx.strokeStyle = g;
                    ctx.lineWidth = p.thick * sc;
                    ctx.beginPath();
                    ctx.moveTo(tx, ty);
                    ctx.lineTo(ex, ey);
                    ctx.stroke();
                } else if (this.preset === 'autumn') {
                    p.rotZ += (p.vRotZ * 0.9 + Math.sin(t * p.swingFreq + p.phase) * 0.8) * dt * spd;
                    p.tiltX += (p.vTiltX * 0.85 + flow.fx * 1.1) * dt * spd;
                    p.tiltY += (p.vTiltY * 0.75 + flow.fy * 0.9) * dt * spd;

                    const swing = Math.sin(t * p.swingFreq + p.phase) * p.swingAmp;
                    const stall = 0.65 + 0.45 * (1 - Math.abs(Math.cos(p.tiltX)));
                    p.x += (windBase * lCfg.windFactor + flow.fx * 30 + swing + p.vx) * dt * spd;
                    p.y += (p.speedY * stall + p.vy) * dt * spd;

                    if (p.y > h + margin) { p.y = -60; p.x = -margin + Math.random() * (w + margin * 2); }
                    if (p.x > w + margin) p.x = -margin;
                    if (p.x < -margin) p.x = w + margin;

                    if (p.layer === 3 && bokeh <= 0.01) continue;
                    ctx.save();
                    ctx.globalAlpha = p.alpha * (p.layer === 3 ? bokeh : 1);
                    ctx.translate(p.x + pxOff, p.y + pyOff);
                    if (p.layer === 3) {
                        ctx.drawImage(sp.autumnBokeh, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
                    } else {
                        ctx.rotate(p.rotZ);
                        ctx.scale(0.32 + 0.68 * Math.abs(Math.cos(p.tiltY)), 0.25 + 0.75 * Math.abs(Math.cos(p.tiltX)));
                        ctx.drawImage(sp.autumnLeaves[p.species], -drawSz / 2, -drawSz / 2, drawSz, drawSz);
                    }
                    ctx.restore();
                } else if (this.preset === 'fireflies') {
                    p.wanderAngle += (flow.fx * 1.4 + Math.sin(t * 0.8 + p.phase) * 0.9) * dt;
                    p.x += (Math.cos(p.wanderAngle) * p.wanderSpeed + windBase * 0.16 * lCfg.windFactor + p.vx) * dt * spd;
                    p.y += (Math.sin(p.wanderAngle) * p.wanderSpeed * 0.72 + flow.fy * 16 + p.vy) * dt * spd;

                    if (p.x > w + 40) p.x = -35;
                    if (p.x < -40) p.x = w + 35;
                    if (p.y > h + 40) p.y = -35;
                    if (p.y < -40) p.y = h + 35;

                    if (p.layer === 3 && bokeh <= 0.01) continue;
                    const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * p.glowFreq + p.glowPhase), 2.4);
                    const alpha = (0.08 + 0.92 * pulse) * (p.layer === 3 ? bokeh * 0.65 : 1);
                    const isAqua = this.style === 'aqua';

                    if (this.extra && p.layer >= 1 && p.layer < 3) {
                        p.trail.push({ x: p.x + pxOff, y: p.y + pyOff });
                        if (p.trail.length > 9) p.trail.shift();
                        if (p.trail.length > 2 && alpha > 0.2) {
                            ctx.beginPath();
                            ctx.moveTo(p.trail[0].x, p.trail[0].y);
                            for (let k = 1; k < p.trail.length; k++) ctx.lineTo(p.trail[k].x, p.trail[k].y);
                            ctx.globalAlpha = 1;
                            ctx.strokeStyle = isAqua
                                ? `rgba(80, 240, 235, ${alpha * 0.22})`
                                : `rgba(245, 232, 120, ${alpha * 0.24})`;
                            ctx.lineWidth = 1.6;
                            ctx.stroke();
                        }
                    } else if (!this.extra && p.trail.length) {
                        p.trail.length = 0;
                    }

                    ctx.globalAlpha = alpha;
                    ctx.drawImage(isAqua ? sp.fireflyAqua : sp.fireflyWarm, p.x + pxOff - drawSz / 2, p.y + pyOff - drawSz / 2, drawSz, drawSz);
                } else if (this.preset === 'embers') {
                    p.life += dt * spd;
                    p.x += (windBase * lCfg.windFactor * 0.9 + flow.fx * 48 + p.vx) * dt * spd;
                    p.y -= (p.speedY - flow.fy * 22) * dt * spd;
                    p.y += p.vy * dt;

                    if (p.y < -40 || p.life > p.maxLife) {
                        p.y = h + 15 + Math.random() * 45;
                        p.x = -margin + Math.random() * (w + margin * 2);
                        p.life = 0;
                        p.vx = 0;
                        p.vy = 0;
                    }
                    if (p.x > w + margin) p.x = -margin;
                    if (p.x < -margin) p.x = w + margin;

                    if (p.isAsh && !this.extra) continue;
                    if (p.layer === 3 && bokeh <= 0.01) continue;

                    const fade = Math.sin(Math.min(1, p.life / p.maxLife) * Math.PI);
                    const flicker = p.isAsh ? 1 : (0.68 + 0.32 * Math.sin(t * p.flickerFreq + p.phase));
                    ctx.globalAlpha = Math.max(0, fade * flicker * (p.layer === 3 ? bokeh * 0.65 : 0.95));
                    const isBlue = this.style === 'blue';
                    const img = p.isAsh ? sp.ashMote : (isBlue ? sp.emberBlue : sp.emberWarm);
                    ctx.drawImage(img, p.x + pxOff - drawSz / 2, p.y + pyOff - drawSz / 2, drawSz, drawSz);
                } else if (this.preset === 'bubbles') {
                    p.y -= (p.speedY + flow.fy * 10) * dt * spd;
                    p.x += (Math.sin(t * p.swingFreq + p.phase) * p.swingAmp + windBase * 0.14 * lCfg.windFactor + flow.fx * 14 + p.vx) * dt * spd;

                    if (p.y < -50) { p.y = h + 35 + Math.random() * 40; p.x = Math.random() * w; }
                    if (p.x > w + 40) p.x = -35;
                    if (p.x < -40) p.x = w + 35;

                    if (p.layer === 3 && (!this.extra || bokeh <= 0.01)) continue;
                    ctx.globalAlpha = p.alpha * (p.layer === 3 ? bokeh : 1);
                    ctx.drawImage(this.isLight ? sp.bubbleLight : sp.bubbleDark, p.x + pxOff - drawSz / 2, p.y + pyOff - drawSz / 2, drawSz, drawSz);
                } else {
                    // stardust
                    p.x += (windBase * 0.16 * lCfg.windFactor + flow.fx * 18 + p.vx) * dt * spd;
                    p.y += (p.speedY + flow.fy * 12 + p.vy) * dt * spd;

                    if (p.x > w + 40) p.x = -30;
                    if (p.x < -40) p.x = w + 30;
                    if (p.y > h + 40) p.y = -30;
                    if (p.y < -40) p.y = h + 30;

                    if (p.layer === 3 && bokeh <= 0.01) continue;
                    const sh = 0.65 + 0.35 * Math.sin(t * p.shimmerFreq + p.phase);
                    ctx.globalAlpha = p.alpha * sh * (p.layer === 3 ? bokeh : 1);
                    ctx.drawImage(sp.starDust, p.x + pxOff - drawSz / 2, p.y + pyOff - drawSz / 2, drawSz, drawSz);
                }
            }

            ctx.globalAlpha = 1;

            // Rain ripples, splashes & glass lens drops
            if (this.preset === 'rain') {
                for (let i = this.ripples.length - 1; i >= 0; i--) {
                    const rp = this.ripples[i];
                    rp.r += 48 * dt;
                    const prog = rp.r / rp.maxR;
                    if (prog >= 1) { this.ripples.splice(i, 1); continue; }
                    ctx.strokeStyle = this.isLight
                        ? `rgba(65, 92, 125, ${(1 - prog) * rp.alpha * 0.55})`
                        : `rgba(195, 225, 255, ${(1 - prog) * rp.alpha * 0.65})`;
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }

                for (let i = this.splashes.length - 1; i >= 0; i--) {
                    const s = this.splashes[i];
                    s.life += dt;
                    if (s.life >= s.maxLife) { this.splashes.splice(i, 1); continue; }
                    s.vy += 320 * dt;
                    s.x += s.vx * dt;
                    s.y += s.vy * dt;
                    ctx.fillStyle = `rgba(210, 232, 255, ${(1 - s.life / s.maxLife) * 0.6})`;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, 1.3, 0, Math.PI * 2);
                    ctx.fill();
                }

                if (this.extra) {
                    if (Math.random() < 0.02) this.spawnLensDrop();
                    for (let i = this.lensDrops.length - 1; i >= 0; i--) {
                        const d = this.lensDrops[i];
                        d.y += d.speed * dt;
                        d.x += Math.sin(t * 2 + d.wobble) * 8 * dt;
                        if (d.y > h + 50) { this.lensDrops.splice(i, 1); continue; }

                        const tg = ctx.createLinearGradient(d.x, d.y - d.trailLen, d.x, d.y);
                        tg.addColorStop(0, 'rgba(210, 230, 255, 0)');
                        tg.addColorStop(1, 'rgba(210, 230, 255, 0.22)');
                        ctx.strokeStyle = tg;
                        ctx.lineWidth = 2.5 * d.scale;
                        ctx.beginPath();
                        ctx.moveTo(d.x, d.y - d.trailLen);
                        ctx.lineTo(d.x, d.y - 4);
                        ctx.stroke();

                        ctx.drawImage(sp.lensDrop, d.x - 18 * d.scale, d.y - 26 * d.scale, 36 * d.scale, 52 * d.scale);
                    }
                }
            }

            // Shooting meteors for stardust
            if (this.preset === 'stardust' && this.extra) {
                if (t > this.nextMeteorTime) {
                    this.spawnMeteor();
                    this.nextMeteorTime = t + 3.8 + Math.random() * 4.5;
                }
                for (let i = this.meteors.length - 1; i >= 0; i--) {
                    const m = this.meteors[i];
                    m.life += dt;
                    m.x += m.vx * dt;
                    m.y += m.vy * dt;
                    if (m.life >= m.maxLife) { this.meteors.splice(i, 1); continue; }

                    const alpha = Math.sin((m.life / m.maxLife) * Math.PI);
                    const norm = Math.hypot(m.vx, m.vy);
                    const tx = m.x - (m.vx / norm) * m.len;
                    const ty = m.y - (m.vy / norm) * m.len;

                    const mg = ctx.createLinearGradient(tx, ty, m.x, m.y);
                    mg.addColorStop(0, 'rgba(180, 225, 255, 0)');
                    mg.addColorStop(0.75, `rgba(210, 238, 255, ${alpha * 0.65})`);
                    mg.addColorStop(1, `rgba(255, 255, 255, ${alpha})`);
                    ctx.strokeStyle = mg;
                    ctx.lineWidth = 2.2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(tx, ty);
                    ctx.lineTo(m.x, m.y);
                    ctx.stroke();
                }
            }
        }
    }

    // ── Unified UI Controller for #foxenParticleControls ────────────────────
    async function setupParticleFxUI() {
        const enabledEl = document.getElementById('foxenParticleEnabled');
        const controlsEl = document.getElementById('foxenParticleControls');
        if (!enabledEl || !controlsEl) return;

        const storage = getExtStorage();
        const st = await storage.get(PARTICLE_STORAGE_KEYS);

        const presetSel = document.getElementById('foxenParticlePreset');
        const intensityGroup = document.getElementById('foxenParticleIntensityGroup');
        const styleWrap = document.getElementById('foxenParticleStyleWrap');
        const styleGroup = document.getElementById('foxenParticleStyleGroup');

        const countSlider = document.getElementById('foxenParticleCount');
        const countVal = document.getElementById('foxenParticleCountValue');
        const windSlider = document.getElementById('foxenParticleWind');
        const windVal = document.getElementById('foxenParticleWindValue');
        const speedSlider = document.getElementById('foxenParticleSpeed');
        const speedVal = document.getElementById('foxenParticleSpeedValue');
        const bokehSlider = document.getElementById('foxenParticleBokeh');
        const bokehVal = document.getElementById('foxenParticleBokehValue');
        const scaleSlider = document.getElementById('foxenParticleScale');
        const scaleVal = document.getElementById('foxenParticleScaleValue');
        const opacitySlider = document.getElementById('foxenParticleOpacity');
        const opacityVal = document.getElementById('foxenParticleOpacityValue');

        const parallaxSw = document.getElementById('foxenParticleParallax');
        const extraSw = document.getElementById('foxenParticleExtra');
        const extraLabel = document.getElementById('foxenParticleExtraLabel');
        const interactiveSw = document.getElementById('foxenParticleInteractive');
        const resetBtn = document.getElementById('foxenParticleResetBtn');

        const setSwitch = (el, on) => {
            if (!el) return;
            el.classList.toggle('on', !!on);
            if ('checked' in el) el.checked = !!on;
            el.setAttribute('aria-checked', String(!!on));
        };
        const getSwitch = (el) => !!(el && (el.classList.contains('on') || el.checked));
        const syncSliderFill = (el) => {
            if (el && typeof window.updateFoxenSliderFill === 'function') {
                window.updateFoxenSliderFill(el);
            }
        };

        const curPreset = PARTICLE_MODES[st.foxenParticlePreset] ? st.foxenParticlePreset : 'snow';
        const curIntensity = st.foxenParticleIntensity || '';
        const curStyle = st.foxenParticleStyle || 'warm';

        const updateModeMeta = (modeKey, activeIntensity, activeStyle) => {
            const cfg = PARTICLE_MODES[modeKey] || PARTICLE_MODES.snow;
            if (extraLabel) extraLabel.textContent = cfg.extraLabel;
            if (countSlider) {
                countSlider.min = String(cfg.densityMin);
                countSlider.max = String(cfg.densityMax);
                countSlider.step = String(cfg.densityStep);
            }

            if (intensityGroup) {
                intensityGroup.innerHTML = '';
                Object.entries(cfg.presets).forEach(([key, p]) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'fxn-particle-pill' + (activeIntensity === key ? ' active' : '');
                    btn.dataset.intensity = key;
                    btn.textContent = p.label;
                    btn.addEventListener('click', () => {
                        intensityGroup.querySelectorAll('.fxn-particle-pill').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        if (countSlider) { countSlider.value = String(p.density); syncSliderFill(countSlider); }
                        if (countVal) countVal.textContent = String(p.density);
                        if (windSlider) { windSlider.value = String(p.wind); syncSliderFill(windSlider); }
                        if (windVal) windVal.textContent = Number(p.wind).toFixed(1);
                        if (speedSlider) { speedSlider.value = String(p.speed); syncSliderFill(speedSlider); }
                        if (speedVal) speedVal.textContent = `${Number(p.speed).toFixed(1)}x`;
                        if (bokehSlider) { bokehSlider.value = String(p.bokeh); syncSliderFill(bokehSlider); }
                        if (bokehVal) bokehVal.textContent = `${p.bokeh}%`;
                        storage.set({
                            foxenParticleIntensity: key,
                            foxenParticleCount: p.density,
                            foxenParticleWind: p.wind,
                            foxenParticleSpeed: p.speed,
                            foxenParticleBokeh: p.bokeh
                        });
                    });
                    intensityGroup.appendChild(btn);
                });
            }

            if (styleWrap && styleGroup) {
                if (Array.isArray(cfg.styles) && cfg.styles.length) {
                    styleWrap.style.display = 'block';
                    styleGroup.innerHTML = '';
                    const validStyle = cfg.styles.some(s => s.id === activeStyle) ? activeStyle : cfg.styles[0].id;
                    cfg.styles.forEach(item => {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'fxn-particle-pill' + (validStyle === item.id ? ' active' : '');
                        btn.dataset.style = item.id;
                        btn.textContent = item.label;
                        btn.addEventListener('click', () => {
                            styleGroup.querySelectorAll('.fxn-particle-pill').forEach(b => b.classList.remove('active'));
                            btn.classList.add('active');
                            storage.set({ foxenParticleStyle: item.id });
                        });
                        styleGroup.appendChild(btn);
                    });
                } else {
                    styleWrap.style.display = 'none';
                    styleGroup.innerHTML = '';
                }
            }
        };

        const clearActiveIntensity = () => {
            if (!intensityGroup) return;
            intensityGroup.querySelectorAll('.fxn-particle-pill').forEach(b => b.classList.remove('active'));
            storage.set({ foxenParticleIntensity: 'custom' });
        };

        const hydrateValues = (data) => {
            const en = data.foxenParticleEnabled === true;
            setSwitch(enabledEl, en);
            controlsEl.style.display = en ? 'flex' : 'none';

            const mk = PARTICLE_MODES[data.foxenParticlePreset] ? data.foxenParticlePreset : 'snow';
            const cfg = PARTICLE_MODES[mk];
            if (presetSel) presetSel.value = mk;

            const cnt = clamp(data.foxenParticleCount, cfg.densityMin, cfg.densityMax, 40);
            const wnd = clamp(data.foxenParticleWind, -2.0, 2.0, 0.4);
            const spd = clamp(data.foxenParticleSpeed, 0.2, 3.0, 1.0);
            const bkh = clamp(data.foxenParticleBokeh, 0, 100, 75);
            const scl = clamp(data.foxenParticleScale, 0.5, 2.0, 1.0);
            const opc = clamp(data.foxenParticleOpacity, 20, 100, 90);

            updateModeMeta(mk, data.foxenParticleIntensity || '', data.foxenParticleStyle || 'warm');

            if (countSlider) { countSlider.value = String(cnt); syncSliderFill(countSlider); }
            if (countVal) countVal.textContent = String(cnt);
            if (windSlider) { windSlider.value = String(wnd); syncSliderFill(windSlider); }
            if (windVal) windVal.textContent = wnd.toFixed(1);
            if (speedSlider) { speedSlider.value = String(spd); syncSliderFill(speedSlider); }
            if (speedVal) speedVal.textContent = `${spd.toFixed(1)}x`;
            if (bokehSlider) { bokehSlider.value = String(bkh); syncSliderFill(bokehSlider); }
            if (bokehVal) bokehVal.textContent = `${Math.round(bkh)}%`;
            if (scaleSlider) { scaleSlider.value = String(scl); syncSliderFill(scaleSlider); }
            if (scaleVal) scaleVal.textContent = `${scl.toFixed(1)}x`;
            if (opacitySlider) { opacitySlider.value = String(opc); syncSliderFill(opacitySlider); }
            if (opacityVal) opacityVal.textContent = `${Math.round(opc)}%`;

            setSwitch(parallaxSw, data.foxenParticleParallax !== false);
            setSwitch(extraSw, data.foxenParticleExtra !== false);
            setSwitch(interactiveSw, data.foxenParticleInteractive !== false);
        };

        hydrateValues({ ...st, foxenParticlePreset: curPreset, foxenParticleIntensity: curIntensity, foxenParticleStyle: curStyle });

        if (!enabledEl.dataset.fxnBound) {
            enabledEl.dataset.fxnBound = '1';
            const handleToggle = () => {
                const en = getSwitch(enabledEl);
                controlsEl.style.display = en ? 'flex' : 'none';
                storage.set({ foxenParticleEnabled: en });
            };
            enabledEl.addEventListener('change', handleToggle);
            enabledEl.addEventListener('click', () => setTimeout(handleToggle, 20));
        }

        if (presetSel && !presetSel.dataset.fxnBound) {
            presetSel.dataset.fxnBound = '1';
            presetSel.addEventListener('change', () => {
                const mk = PARTICLE_MODES[presetSel.value] ? presetSel.value : 'snow';
                const cfg = PARTICLE_MODES[mk];
                const defKey = cfg.defaultPreset;
                const p = cfg.presets[defKey];
                const defaultStyle = cfg.styles?.[0]?.id || 'warm';
                const next = {
                    foxenParticlePreset: mk,
                    foxenParticleIntensity: defKey,
                    foxenParticleStyle: defaultStyle,
                    foxenParticleCount: p.density,
                    foxenParticleWind: p.wind,
                    foxenParticleSpeed: p.speed,
                    foxenParticleBokeh: p.bokeh
                };
                updateModeMeta(mk, defKey, defaultStyle);
                if (countSlider) { countSlider.value = String(p.density); syncSliderFill(countSlider); }
                if (countVal) countVal.textContent = String(p.density);
                if (windSlider) { windSlider.value = String(p.wind); syncSliderFill(windSlider); }
                if (windVal) windVal.textContent = Number(p.wind).toFixed(1);
                if (speedSlider) { speedSlider.value = String(p.speed); syncSliderFill(speedSlider); }
                if (speedVal) speedVal.textContent = `${Number(p.speed).toFixed(1)}x`;
                if (bokehSlider) { bokehSlider.value = String(p.bokeh); syncSliderFill(bokehSlider); }
                if (bokehVal) bokehVal.textContent = `${p.bokeh}%`;
                storage.set(next);
            });
        }

        const bindSlider = (el, valEl, key, fmt, clearsPreset) => {
            if (!el || el.dataset.fxnBound) return;
            el.dataset.fxnBound = '1';
            el.addEventListener('input', () => {
                const num = Number(el.value);
                if (valEl) valEl.textContent = fmt(num);
                syncSliderFill(el);
                if (clearsPreset) clearActiveIntensity();
                storage.set({ [key]: num });
            });
        };

        bindSlider(countSlider, countVal, 'foxenParticleCount', v => String(Math.round(v)), true);
        bindSlider(windSlider, windVal, 'foxenParticleWind', v => v.toFixed(1), true);
        bindSlider(speedSlider, speedVal, 'foxenParticleSpeed', v => `${v.toFixed(1)}x`, true);
        bindSlider(bokehSlider, bokehVal, 'foxenParticleBokeh', v => `${Math.round(v)}%`, true);
        bindSlider(scaleSlider, scaleVal, 'foxenParticleScale', v => `${v.toFixed(1)}x`, false);
        bindSlider(opacitySlider, opacityVal, 'foxenParticleOpacity', v => `${Math.round(v)}%`, false);

        const bindToggle = (el, key) => {
            if (!el || el.dataset.fxnBound) return;
            el.dataset.fxnBound = '1';
            const sync = () => storage.set({ [key]: getSwitch(el) });
            el.addEventListener('change', sync);
            el.addEventListener('click', () => setTimeout(sync, 20));
        };

        bindToggle(parallaxSw, 'foxenParticleParallax');
        bindToggle(extraSw, 'foxenParticleExtra');
        bindToggle(interactiveSw, 'foxenParticleInteractive');

        if (resetBtn && !resetBtn.dataset.fxnBound) {
            resetBtn.dataset.fxnBound = '1';
            resetBtn.addEventListener('click', () => {
                const mk = PARTICLE_MODES[presetSel?.value] ? presetSel.value : 'snow';
                const cfg = PARTICLE_MODES[mk];
                const defKey = cfg.defaultPreset;
                const p = cfg.presets[defKey];
                const defaultStyle = cfg.styles?.[0]?.id || 'warm';
                const defaults = {
                    foxenParticleEnabled: getSwitch(enabledEl),
                    foxenParticlePreset: mk,
                    foxenParticleIntensity: defKey,
                    foxenParticleStyle: defaultStyle,
                    foxenParticleCount: p.density,
                    foxenParticleWind: p.wind,
                    foxenParticleSpeed: p.speed,
                    foxenParticleBokeh: p.bokeh,
                    foxenParticleScale: 1.0,
                    foxenParticleOpacity: 90,
                    foxenParticleParallax: true,
                    foxenParticleExtra: true,
                    foxenParticleInteractive: true
                };
                hydrateValues(defaults);
                storage.set(defaults);
            });
        }
    }

    window.__foxenParticleModes = PARTICLE_MODES;
    window.setupParticleFxUI = setupParticleFxUI;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.__fptParticlesEngine = new FPTFullPageParticles();
            setupParticleFxUI().catch(() => {});
        });
    } else {
        window.__fptParticlesEngine = new FPTFullPageParticles();
        setupParticleFxUI().catch(() => {});
    }
})();
