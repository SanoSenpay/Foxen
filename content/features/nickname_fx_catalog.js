// content/features/nickname_fx_catalog.js
// Canonical 100 GPU-compositor nickname effects catalog for Foxen Extension
// Zero Canvas in DOM, Zero rAF loops, Compact v2 format ("01" or "01:rrggbb,rrggbb")
(function () {
    'use strict';

    const CATEGORIES = [
        { id: 'metal', label: 'Металл' },
        { id: 'holo', label: 'Голография' },
        { id: 'fluid', label: 'Жидкость' },
        { id: 'beam', label: 'Лучи' },
        { id: 'neon', label: 'Неон' },
        { id: 'wave', label: 'Волны' },
        { id: 'glitch', label: 'Глитч / VHS' },
        { id: 'halo', label: 'Свет и геометрия' },
        { id: 'editorial', label: 'Люкс' },
        { id: 'mesh', label: 'Меш-градиенты' }
    ];

    const COLOR_SLOT_LABELS = {
        metal: ['Основа', 'Перелив', 'Тень'],
        holo: ['Цвет 1', 'Цвет 2', 'Цвет 3'],
        fluid: ['Основа', 'Поток 1', 'Поток 2'],
        beam: ['Основа', 'Луч 1', 'Луч 2'],
        neon: ['Ядро', 'Свечение'],
        wave: ['Фон', 'Волна 1', 'Волна 2'],
        glitch: ['Текст', 'Канал A', 'Канал B'],
        halo: ['Текст', 'Свет 1', 'Свет 2'],
        editorial: ['Основа', 'Слой 1', 'Акцент'],
        mesh: ['Цвет 1', 'Цвет 2', 'Цвет 3']
    };

    const LEGACY_ID_MAP = {
        liquidGold: '01',
        magneticSheen: '37',
        auroraRibbon: '51',
        smokeVeil: '24',
        plasmaThreads: '56',
        auroraFlow: '52',
        rippleReflection: '76',
        fallingLeaves: '01',
        silverMercury: '08',
        haloRing: '71',
        mercuryChase: '08',
        gravityWells: '75',
        waveInterference: '59',
        chromeSweep: '03',
        typewriterCaret: '31',
        orbitRings: '73',
        oilSlick: '13'
    };

    const EFFECTS = [
  {
    "id": "liquidGold24k",
    "num": "01",
    "name": "Жидкое золото 24K",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Тёплое слитковое золото со скользящим бликом",
    "defaultColors": [
      "#9a6b1f",
      "#f5d77f",
      "#7d5312"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #9a6b1f 0%, #f5d77f 46%, #7d5312 100%)",
      "--spec": "#fffbe6",
      "--tint": "rgba(251,191,36,0.75)",
      "--foil": "rgba(254,243,199,0.55)",
      "--shade": "rgba(85,50,5,0.45)",
      "--dur": "3.0s"
    }
  },
  {
    "id": "brushedTitanium",
    "num": "02",
    "name": "Шлифованный титан",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Холодный авиационный титан и стальной срез",
    "defaultColors": [
      "#64748b",
      "#cbd5e1",
      "#475569"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #64748b 0%, #cbd5e1 48%, #475569 100%)",
      "--spec": "#f8fafc",
      "--tint": "rgba(148,163,184,0.65)",
      "--foil": "rgba(226,232,240,0.4)",
      "--shade": "rgba(15,23,42,0.38)",
      "--dur": "3.8s"
    }
  },
  {
    "id": "mirrorChrome",
    "num": "03",
    "name": "Зеркальный хром",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Контрастный жидкий хром с резким отражением",
    "defaultColors": [
      "#f8fafc",
      "#94a3b8",
      "#1e293b"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #f8fafc 0%, #94a3b8 42%, #1e293b 54%, #e2e8f0 100%)",
      "--spec": "#ffffff",
      "--tint": "rgba(203,213,225,0.8)",
      "--foil": "rgba(255,255,255,0.5)",
      "--shade": "rgba(2,6,23,0.55)",
      "--dur": "2.8s"
    }
  },
  {
    "id": "roseGold",
    "num": "04",
    "name": "Розовое золото",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Пудрово-розовая ювелирная фольга",
    "defaultColors": [
      "#9d505c",
      "#f5c2b8",
      "#7d3a46"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #9d505c 0%, #f5c2b8 46%, #7d3a46 100%)",
      "--spec": "#fff1f2",
      "--tint": "rgba(253,164,175,0.7)",
      "--foil": "rgba(255,228,230,0.48)",
      "--shade": "rgba(76,20,32,0.4)",
      "--dur": "3.4s"
    }
  },
  {
    "id": "moltenCopper",
    "num": "05",
    "name": "Расплавленная медь",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Раскалённый медный сплав с янтарной кромкой",
    "defaultColors": [
      "#7c2d12",
      "#ea580c",
      "#5a1f0a"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #7c2d12 0%, #ea580c 46%, #5a1f0a 100%)",
      "--spec": "#ffedd5",
      "--tint": "rgba(251,146,60,0.78)",
      "--foil": "rgba(254,215,170,0.45)",
      "--shade": "rgba(67,20,7,0.5)",
      "--dur": "3.1s"
    }
  },
  {
    "id": "obsidianSteel",
    "num": "06",
    "name": "Обсидиановая сталь",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Воронёная тёмная сталь с холодным переливом",
    "defaultColors": [
      "#1f2937",
      "#4b5563",
      "#111827"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #1f2937 0%, #4b5563 48%, #111827 100%)",
      "--spec": "#e2e8f0",
      "--tint": "rgba(100,116,139,0.65)",
      "--foil": "rgba(148,163,184,0.38)",
      "--shade": "rgba(0,0,0,0.6)",
      "--dur": "3.5s"
    }
  },
  {
    "id": "platinumSilk",
    "num": "07",
    "name": "Платиновый шёлк",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Мягкая матовая платина с двойным отливом",
    "defaultColors": [
      "#94a3b8",
      "#f1f5f9",
      "#64748b"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #94a3b8 0%, #f1f5f9 50%, #64748b 100%)",
      "--spec": "#ffffff",
      "--tint": "rgba(219,234,254,0.72)",
      "--foil": "rgba(255,255,255,0.46)",
      "--shade": "rgba(30,41,59,0.3)",
      "--dur": "4.0s"
    }
  },
  {
    "id": "liquidMercury",
    "num": "08",
    "name": "Текучая ртуть",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Плотное серебряное зеркало без шума",
    "defaultColors": [
      "#cbd5e1",
      "#475569",
      "#f8fafc"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #cbd5e1 0%, #475569 40%, #f8fafc 60%, #334155 100%)",
      "--spec": "#ffffff",
      "--tint": "rgba(186,230,253,0.68)",
      "--foil": "rgba(255,255,255,0.52)",
      "--shade": "rgba(15,23,42,0.5)",
      "--dur": "2.6s"
    }
  },
  {
    "id": "anodizedCobalt",
    "num": "09",
    "name": "Анодированный кобальт",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Сапфировый анодированный алюминий",
    "defaultColors": [
      "#1d4ed8",
      "#60a5fa",
      "#1e3a8a"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #1d4ed8 0%, #60a5fa 48%, #1e3a8a 100%)",
      "--spec": "#eff6ff",
      "--tint": "rgba(56,189,248,0.78)",
      "--foil": "rgba(191,219,254,0.5)",
      "--shade": "rgba(15,23,60,0.48)",
      "--dur": "3.3s"
    }
  },
  {
    "id": "damascusFlow",
    "num": "10",
    "name": "Дамасский перелив",
    "category": "metal",
    "mechanic": "metal",
    "desc": "Слоёная оружейная сталь с бронзовым отливом",
    "defaultColors": [
      "#334155",
      "#94a3b8",
      "#1f2937"
    ],
    "vars": {
      "--base": "linear-gradient(135deg, #334155 0%, #94a3b8 28%, #1f2937 52%, #b45309 78%, #475569 100%)",
      "--spec": "#fef3c7",
      "--tint": "rgba(217,119,6,0.5)",
      "--foil": "rgba(226,232,240,0.48)",
      "--shade": "rgba(2,6,23,0.55)",
      "--dur": "3.9s"
    }
  },
  {
    "id": "discordHolo",
    "num": "11",
    "name": "Discord Holo",
    "category": "holo",
    "mechanic": "holo",
    "aura": true,
    "desc": "Фирменный голографический шиммер с мягкой аурой",
    "defaultColors": [
      "#60a5fa",
      "#a78bfa",
      "#f472b6"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #60a5fa, #a78bfa, #f472b6, #fde047, #34d399, #60a5fa)",
      "--aura": "linear-gradient(90deg, #60a5fa, #a78bfa, #f472b6)",
      "--grate": "rgba(255,255,255,0.22)",
      "--grate-op": "0.55",
      "--dur": "5.0s"
    }
  },
  {
    "id": "opalPearl",
    "num": "12",
    "name": "Опаловый жемчуг",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Нежный пастельный опал без кричащих цветов",
    "defaultColors": [
      "#e0f2fe",
      "#f5d0fe",
      "#fef9c3"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #e0f2fe, #f5d0fe, #fef9c3, #d1fae5, #e0f2fe)",
      "--grate": "rgba(255,255,255,0.34)",
      "--grate-op": "0.45",
      "--dur": "6.0s"
    }
  },
  {
    "id": "oilSlickHolo",
    "num": "13",
    "name": "Бензиновая плёнка",
    "category": "holo",
    "mechanic": "holo",
    "aura": true,
    "desc": "Тёмная нефтяная радуга с высоким контрастом",
    "defaultColors": [
      "#0ea5e9",
      "#9333ea",
      "#10b981"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #0ea5e9, #9333ea, #10b981, #f59e0b, #0ea5e9)",
      "--aura": "linear-gradient(90deg, #0ea5e9, #9333ea, #10b981)",
      "--grate": "rgba(255,255,255,0.16)",
      "--grate-op": "0.6",
      "--dur": "5.4s"
    }
  },
  {
    "id": "prismCrystal",
    "num": "14",
    "name": "Призматический кристалл",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Чистое преломление белого света через грань",
    "defaultColors": [
      "#f8fafc",
      "#38bdf8",
      "#c084fc"
    ],
    "vars": {
      "--prism": "linear-gradient(105deg, #f8fafc, #38bdf8, #c084fc, #fb7185, #f8fafc, #38bdf8)",
      "--grate": "rgba(255,255,255,0.42)",
      "--grate-op": "0.72",
      "--dur": "4.2s"
    }
  },
  {
    "id": "cdDiffraction",
    "num": "15",
    "name": "Дифракция CD",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Тонкая решётка оптического диска",
    "defaultColors": [
      "#94a3b8",
      "#38bdf8",
      "#f472b6"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #94a3b8, #38bdf8, #f472b6, #fde047, #6ee7b7, #94a3b8)",
      "--grate": "rgba(255,255,255,0.38)",
      "--grate-op": "0.85",
      "--dur": "4.6s"
    }
  },
  {
    "id": "soapRainbow",
    "num": "16",
    "name": "Мыльная радуга",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Прозрачные пастельно-лазурные переливы",
    "defaultColors": [
      "#7dd3fc",
      "#f9a8d4",
      "#6ee7b7"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #7dd3fc, #f9a8d4, #6ee7b7, #c4b5fd, #7dd3fc)",
      "--grate": "rgba(255,255,255,0.22)",
      "--grate-op": "0.4",
      "--dur": "5.8s"
    }
  },
  {
    "id": "cyberFoil",
    "num": "17",
    "name": "Кибер-фольга",
    "category": "holo",
    "mechanic": "holo",
    "aura": true,
    "desc": "Неоновая голограмма в духе коллекционных карт",
    "defaultColors": [
      "#00f5d4",
      "#00bbf9",
      "#9b5de5"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #00f5d4, #00bbf9, #9b5de5, #f15bb5, #fee440, #00f5d4)",
      "--aura": "linear-gradient(90deg, #00bbf9, #f15bb5)",
      "--grate": "rgba(255,255,255,0.28)",
      "--grate-op": "0.78",
      "--dur": "4.0s"
    }
  },
  {
    "id": "arcticGlass",
    "num": "18",
    "name": "Северное стекло",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Ледяной хрусталь с мятным и синим отблеском",
    "defaultColors": [
      "#bae6fd",
      "#34d399",
      "#818cf8"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #bae6fd, #34d399, #818cf8, #e0f2fe, #bae6fd)",
      "--grate": "rgba(255,255,255,0.3)",
      "--grate-op": "0.5",
      "--dur": "5.6s"
    }
  },
  {
    "id": "motherOfPearl",
    "num": "19",
    "name": "Перламутр",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Элегантный розовато-золотой перламутр",
    "defaultColors": [
      "#fef3c7",
      "#fbcfe8",
      "#dbeafe"
    ],
    "vars": {
      "--prism": "linear-gradient(90deg, #fef3c7, #fbcfe8, #dbeafe, #fef3c7)",
      "--grate": "rgba(255,255,255,0.35)",
      "--grate-op": "0.45",
      "--dur": "6.4s"
    }
  },
  {
    "id": "diamondSpectrum",
    "num": "20",
    "name": "Алмазный спектр",
    "category": "holo",
    "mechanic": "holo",
    "desc": "Высокий блеск огранённого бриллианта",
    "defaultColors": [
      "#e2e8f0",
      "#38bdf8",
      "#ffffff"
    ],
    "vars": {
      "--prism": "linear-gradient(110deg, #e2e8f0, #38bdf8, #ffffff, #e879f9, #fef08a, #e2e8f0)",
      "--grate": "rgba(255,255,255,0.52)",
      "--grate-op": "0.8",
      "--dur": "3.7s"
    }
  },
  {
    "id": "magmaCore",
    "num": "21",
    "name": "Ядро магмы",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Текущая вулканическая лава внутри букв",
    "defaultColors": [
      "#2b0704",
      "#ff4d00",
      "#fbbf24"
    ],
    "vars": {
      "--base": "#2b0704",
      "--c1": "#ff4d00",
      "--c2": "#fbbf24",
      "--c3": "#dc2626",
      "--d1": "5.2s",
      "--d2": "6.7s",
      "--d3": "5.9s"
    }
  },
  {
    "id": "oceanCaustics",
    "num": "22",
    "name": "Морская каустика",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Солнечные блики на глубокой морской воде",
    "defaultColors": [
      "#042f3d",
      "#06b6d4",
      "#67e8f9"
    ],
    "vars": {
      "--base": "#042f3d",
      "--c1": "#06b6d4",
      "--c2": "#67e8f9",
      "--c3": "#0284c7",
      "--d1": "6.1s",
      "--d2": "7.4s",
      "--d3": "5.5s"
    }
  },
  {
    "id": "velvetPlasma",
    "num": "23",
    "name": "Бархатная плазма",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Плавные пурпурно-малиновые переливы",
    "defaultColors": [
      "#1e082f",
      "#a855f7",
      "#ec4899"
    ],
    "vars": {
      "--base": "#1e082f",
      "--c1": "#a855f7",
      "--c2": "#ec4899",
      "--c3": "#6366f1",
      "--d1": "5.6s",
      "--d2": "7.1s",
      "--d3": "6.2s"
    }
  },
  {
    "id": "silkVeil",
    "num": "24",
    "name": "Шёлковая вуаль",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Медленные графитово-серебряные облака",
    "defaultColors": [
      "#111827",
      "#f8fafc",
      "#94a3b8"
    ],
    "vars": {
      "--base": "#111827",
      "--c1": "#f8fafc",
      "--c2": "#94a3b8",
      "--c3": "#cbd5e1",
      "--d1": "6.8s",
      "--d2": "8.2s",
      "--d3": "7.0s"
    }
  },
  {
    "id": "emeraldNectar",
    "num": "25",
    "name": "Изумрудный нектар",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Плотный малахитовый поток с лаймовым ядром",
    "defaultColors": [
      "#022c22",
      "#10b981",
      "#a3e635"
    ],
    "vars": {
      "--base": "#022c22",
      "--c1": "#10b981",
      "--c2": "#a3e635",
      "--c3": "#0d9488",
      "--d1": "5.9s",
      "--d2": "7.3s",
      "--d3": "6.4s"
    }
  },
  {
    "id": "amethystStream",
    "num": "26",
    "name": "Аметистовый поток",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Глубокий кристалл аметиста и сирени",
    "defaultColors": [
      "#171033",
      "#8b5cf6",
      "#e879f9"
    ],
    "vars": {
      "--base": "#171033",
      "--c1": "#8b5cf6",
      "--c2": "#e879f9",
      "--c3": "#38bdf8",
      "--d1": "6.2s",
      "--d2": "7.0s",
      "--d3": "5.8s"
    }
  },
  {
    "id": "amberHoney",
    "num": "27",
    "name": "Янтарный мёд",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Тёплая текучая карамель и янтарь",
    "defaultColors": [
      "#3b1d06",
      "#f59e0b",
      "#fde68a"
    ],
    "vars": {
      "--base": "#3b1d06",
      "--c1": "#f59e0b",
      "--c2": "#fde68a",
      "--c3": "#d97706",
      "--d1": "6.6s",
      "--d2": "7.9s",
      "--d3": "6.1s"
    }
  },
  {
    "id": "arcticGlacier",
    "num": "28",
    "name": "Арктический ледник",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Чистый ледниковый лёд в оттенках Noctilun",
    "defaultColors": [
      "#08203a",
      "#38bdf8",
      "#e0f2fe"
    ],
    "vars": {
      "--base": "#08203a",
      "--c1": "#38bdf8",
      "--c2": "#e0f2fe",
      "--c3": "#0071e3",
      "--d1": "5.7s",
      "--d2": "6.9s",
      "--d3": "6.0s"
    }
  },
  {
    "id": "nebulaDrift",
    "num": "29",
    "name": "Дрейф туманности",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Космическое смешение кобальта и фуксии",
    "defaultColors": [
      "#0b1026",
      "#3b82f6",
      "#f43f5e"
    ],
    "vars": {
      "--base": "#0b1026",
      "--c1": "#3b82f6",
      "--c2": "#f43f5e",
      "--c3": "#a855f7",
      "--d1": "6.4s",
      "--d2": "7.6s",
      "--d3": "5.6s"
    }
  },
  {
    "id": "sakuraMist",
    "num": "30",
    "name": "Туман сакуры",
    "category": "fluid",
    "mechanic": "fluid",
    "desc": "Мягкий весенний градиент цвета лепестков",
    "defaultColors": [
      "#3b1224",
      "#f472b6",
      "#fce7f3"
    ],
    "vars": {
      "--base": "#3b1224",
      "--c1": "#f472b6",
      "--c2": "#fce7f3",
      "--c3": "#fb7185",
      "--d1": "6.0s",
      "--d2": "7.5s",
      "--d3": "6.3s"
    }
  },
  {
    "id": "katanaFlash",
    "num": "31",
    "name": "Вспышка катаны",
    "category": "beam",
    "mechanic": "beam",
    "sub": "blade",
    "desc": "Острый косой срез белого света по стали",
    "defaultColors": [
      "#334155",
      "#ffffff",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#334155",
      "--c1": "rgba(226,232,240,0.45)",
      "--c2": "#ffffff",
      "--bw": "24px",
      "--ang": "28deg",
      "--dur": "2.3s"
    }
  },
  {
    "id": "crossBeams",
    "num": "32",
    "name": "Перекрёстные лучи",
    "category": "beam",
    "mechanic": "beam",
    "sub": "cross",
    "desc": "Два встречных прожектора в циане и золоте",
    "defaultColors": [
      "#1e293b",
      "#e0f2fe",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#1e293b",
      "--c1": "rgba(56,189,248,0.35)",
      "--c2": "#e0f2fe",
      "--c3": "rgba(251,191,36,0.9)",
      "--bw": "32px",
      "--bw2": "24px",
      "--ang": "22deg",
      "--ang2": "-24deg",
      "--dur": "2.9s"
    }
  },
  {
    "id": "cyberScanner",
    "num": "33",
    "name": "Кибер-сканер",
    "category": "beam",
    "mechanic": "beam",
    "sub": "scan",
    "desc": "Горизонтальный лазерный скан сверху вниз",
    "defaultColors": [
      "#0c2738",
      "#ecfeff",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#0c2738",
      "--c1": "rgba(34,211,238,0.55)",
      "--c2": "#ecfeff",
      "--bh": "11px",
      "--dur": "2.2s"
    }
  },
  {
    "id": "solarEclipse",
    "num": "34",
    "name": "Солнечное затмение",
    "category": "beam",
    "mechanic": "beam",
    "sub": "pulse",
    "desc": "Расширяющаяся корона золотого затмения",
    "defaultColors": [
      "#291704",
      "#fef9c3",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#291704",
      "--c1": "rgba(245,158,11,0.85)",
      "--c2": "#fef9c3",
      "--dur": "3.0s"
    }
  },
  {
    "id": "diamondFlare",
    "num": "35",
    "name": "Бриллиантовый блик",
    "category": "beam",
    "mechanic": "beam",
    "sub": "blade",
    "desc": "Сверхчистая вспышка по ледяному фону",
    "defaultColors": [
      "#93c5fd",
      "#ffffff",
      "#38bdf8"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #93c5fd, #e0f2fe)",
      "--c1": "rgba(255,255,255,0.45)",
      "--c2": "#ffffff",
      "--bw": "44px",
      "--ang": "18deg",
      "--dur": "2.8s"
    }
  },
  {
    "id": "cinemaSpot",
    "num": "36",
    "name": "Кинопрожектор",
    "category": "beam",
    "mechanic": "beam",
    "sub": "blade",
    "desc": "Широкий тёплый луч софита по матовому нику",
    "defaultColors": [
      "#27272a",
      "#fffbeb",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#27272a",
      "--c1": "rgba(253,230,138,0.45)",
      "--c2": "#fffbeb",
      "--bw": "64px",
      "--ang": "10deg",
      "--dur": "3.3s"
    }
  },
  {
    "id": "laserCut",
    "num": "37",
    "name": "Лазерный срез",
    "category": "beam",
    "mechanic": "beam",
    "sub": "blade",
    "desc": "Алый лазер, пробегающий по обсидиану",
    "defaultColors": [
      "#1f0b10",
      "#ffe4e6",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#1f0b10",
      "--c1": "rgba(244,63,94,0.6)",
      "--c2": "#ffe4e6",
      "--bw": "22px",
      "--ang": "-26deg",
      "--dur": "2.1s"
    }
  },
  {
    "id": "radarSweep",
    "num": "38",
    "name": "Радарный импульс",
    "category": "beam",
    "mechanic": "beam",
    "sub": "radar",
    "desc": "Вращающийся луч тактического радара",
    "defaultColors": [
      "#052e16",
      "#86efac",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#052e16",
      "--c1": "rgba(34,197,94,0.38)",
      "--c2": "#86efac",
      "--dur": "2.8s"
    }
  },
  {
    "id": "prismBlade",
    "num": "39",
    "name": "Призменный клинок",
    "category": "beam",
    "mechanic": "beam",
    "sub": "cross",
    "desc": "Скрещённые фиолетовый и голубой лучи",
    "defaultColors": [
      "#1e1b4b",
      "#faf5ff",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#1e1b4b",
      "--c1": "rgba(192,132,252,0.55)",
      "--c2": "#faf5ff",
      "--c3": "rgba(56,189,248,0.9)",
      "--bw": "30px",
      "--bw2": "28px",
      "--ang": "24deg",
      "--ang2": "-18deg",
      "--dur": "2.7s"
    }
  },
  {
    "id": "moonStrip",
    "num": "40",
    "name": "Лунная полоса",
    "category": "beam",
    "mechanic": "beam",
    "sub": "scan",
    "desc": "Тихий серебристый скан по ночному небу",
    "defaultColors": [
      "#1e293b",
      "#f8fafc",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#1e293b",
      "--c1": "rgba(186,230,253,0.45)",
      "--c2": "#f8fafc",
      "--bh": "18px",
      "--dur": "3.4s"
    }
  },
  {
    "id": "tokyoCyan",
    "num": "41",
    "name": "Токийский циан",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "desc": "Холодное неоновое стекло с плавным дыханием",
    "defaultColors": [
      "#e0faff",
      "#06b6d4"
    ],
    "vars": {
      "--c-core": "#e0faff",
      "--c-glow": "#06b6d4",
      "--dur": "2.6s"
    }
  },
  {
    "id": "arcadeMagenta",
    "num": "42",
    "name": "Аркадная маджента",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "desc": "Сочный ретро-аркадный неоновый контур",
    "defaultColors": [
      "#ffe4f4",
      "#ec4899"
    ],
    "vars": {
      "--c-core": "#ffe4f4",
      "--c-glow": "#ec4899",
      "--dur": "2.4s"
    }
  },
  {
    "id": "voltagePulse",
    "num": "43",
    "name": "Импульс напряжения",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "volt": true,
    "desc": "Разряд белого тока внутри синего неона",
    "defaultColors": [
      "#dbeafe",
      "#3b82f6"
    ],
    "vars": {
      "--c-core": "#dbeafe",
      "--c-glow": "#3b82f6",
      "--dur": "2.2s"
    }
  },
  {
    "id": "signFlicker",
    "num": "44",
    "name": "Мерцание вывески",
    "category": "neon",
    "mechanic": "neon",
    "mode": "flicker",
    "desc": "Реалистичная неоновая лампа ночного города",
    "defaultColors": [
      "#fff1f2",
      "#f43f5e"
    ],
    "vars": {
      "--c-core": "#fff1f2",
      "--c-glow": "#f43f5e",
      "--dur": "3.1s"
    }
  },
  {
    "id": "biolumLime",
    "num": "45",
    "name": "Биолюминесцентный лайм",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "volt": true,
    "desc": "Кибер-кислотное свечение с импульсом",
    "defaultColors": [
      "#f0fdf4",
      "#4ade80"
    ],
    "vars": {
      "--c-core": "#f0fdf4",
      "--c-glow": "#4ade80",
      "--dur": "2.7s"
    }
  },
  {
    "id": "uvTube",
    "num": "46",
    "name": "Ультрафиолетовая лампа",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "desc": "Глубокий UV-свет с мягким ореолом",
    "defaultColors": [
      "#f3e8ff",
      "#a855f7"
    ],
    "vars": {
      "--c-core": "#f3e8ff",
      "--c-glow": "#a855f7",
      "--dur": "2.9s"
    }
  },
  {
    "id": "edisonWarm",
    "num": "47",
    "name": "Тёплая лампа Эдисона",
    "category": "neon",
    "mechanic": "neon",
    "mode": "flicker",
    "desc": "Уютная вольфрамовая нить в тёмной комнате",
    "defaultColors": [
      "#fef3c7",
      "#f59e0b"
    ],
    "vars": {
      "--c-core": "#fef3c7",
      "--c-glow": "#f59e0b",
      "--dur": "3.8s"
    }
  },
  {
    "id": "bloodMoonNeon",
    "num": "48",
    "name": "Кровавая луна",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "volt": true,
    "desc": "Алое ядро с резким белым прострелом",
    "defaultColors": [
      "#fee2e2",
      "#dc2626"
    ],
    "vars": {
      "--c-core": "#fee2e2",
      "--c-glow": "#dc2626",
      "--dur": "2.5s"
    }
  },
  {
    "id": "cryoCore",
    "num": "49",
    "name": "Ледяное ядро",
    "category": "neon",
    "mechanic": "neon",
    "mode": "pulse",
    "desc": "Криогенный голубой в фирменном тоне Noctilun",
    "defaultColors": [
      "#f0f9ff",
      "#38bdf8"
    ],
    "vars": {
      "--c-core": "#f0f9ff",
      "--c-glow": "#38bdf8",
      "--dur": "2.8s"
    }
  },
  {
    "id": "electricIndigo",
    "num": "50",
    "name": "Электрический индиго",
    "category": "neon",
    "mechanic": "neon",
    "mode": "flicker",
    "volt": true,
    "desc": "Дерзкий индиго с живым разрядом",
    "defaultColors": [
      "#eef2ff",
      "#6366f1"
    ],
    "vars": {
      "--c-core": "#eef2ff",
      "--c-glow": "#6366f1",
      "--dur": "2.6s"
    }
  },
  {
    "id": "silkRibbon",
    "num": "51",
    "name": "Шёлковая лента",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Плавные металлические ленты на встречных скоростях",
    "defaultColors": [
      "#1e293b",
      "#e2e8f0",
      "#94a3b8"
    ],
    "vars": {
      "--base": "#1e293b",
      "--d1": "3.8s",
      "--d2": "5.2s"
    },
    "waveSpecs": [
      {
        "type": "waveBand",
        "args": [
          "#e2e8f0",
          24,
          14,
          7,
          0.9
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#94a3b8",
          24,
          12,
          5,
          0.72
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#38bdf8",
          24,
          10,
          3,
          0.85
        ]
      }
    ]
  },
  {
    "id": "northernLights",
    "num": "52",
    "name": "Северное сияние",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Трёхслойные полупрозрачные волны авроры",
    "defaultColors": [
      "#07131f",
      "#34d399",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#07131f",
      "--d1": "4.6s",
      "--d2": "6.0s",
      "--d3": "7.4s"
    },
    "waveSpecs": [
      {
        "type": "waveBand",
        "args": [
          "#34d399",
          26,
          15,
          1,
          0.85,
          true
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#38bdf8",
          22,
          13,
          1,
          0.75,
          true
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#a78bfa",
          30,
          12,
          1,
          0.65,
          true
        ]
      }
    ]
  },
  {
    "id": "oceanTide",
    "num": "53",
    "name": "Океанский прилив",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Бирюзовый накат воды на глубоком индиго",
    "defaultColors": [
      "#082f49",
      "#0ea5e9",
      "#67e8f9"
    ],
    "vars": {
      "--base": "#082f49",
      "--d1": "3.6s",
      "--d2": "5.0s"
    },
    "waveSpecs": [
      {
        "type": "waveBand",
        "args": [
          "#0ea5e9",
          22,
          12,
          1,
          0.85,
          true
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#67e8f9",
          28,
          10,
          1,
          0.8,
          true
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#e0f2fe",
          34,
          8,
          2.5,
          0.85
        ]
      }
    ]
  },
  {
    "id": "topoGold",
    "num": "54",
    "name": "Топографическое золото",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Тонкие золотые контуры карты высот",
    "defaultColors": [
      "#18181b",
      "#f59e0b",
      "#fef08a"
    ],
    "vars": {
      "--base": "#18181b",
      "--d1": "5.5s",
      "--d2": "7.2s"
    },
    "waveSpecs": [
      {
        "type": "topo",
        "args": [
          "#f59e0b",
          0.9
        ]
      },
      {
        "type": "topo",
        "args": [
          "#fef08a",
          0.52
        ]
      }
    ]
  },
  {
    "id": "soundWave",
    "num": "55",
    "name": "Звуковая волна",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Осциллограф звукового сигнала в циане",
    "defaultColors": [
      "#0b1929",
      "#38bdf8",
      "#c084fc"
    ],
    "vars": {
      "--base": "#0b1929",
      "--d1": "2.8s",
      "--d2": "4.4s"
    },
    "waveSpecs": [
      {
        "type": "eqWave",
        "args": [
          "#38bdf8",
          0.95
        ]
      },
      {
        "type": "eqWave",
        "args": [
          "#c084fc",
          0.62
        ]
      }
    ]
  },
  {
    "id": "plasmaCurrent",
    "num": "56",
    "name": "Плазменный ток",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Переплетённые электрические жилы плазмы",
    "defaultColors": [
      "#1e0b2b",
      "#f472b6",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#1e0b2b",
      "--d1": "3.1s",
      "--d2": "4.1s"
    },
    "waveSpecs": [
      {
        "type": "doubleWave",
        "args": [
          "#f472b6",
          18,
          30,
          11,
          3.2,
          0.95
        ]
      },
      {
        "type": "doubleWave",
        "args": [
          "#38bdf8",
          24,
          24,
          15,
          2.4,
          0.85
        ]
      }
    ]
  },
  {
    "id": "marbleVeins",
    "num": "57",
    "name": "Мраморные прожилки",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Светлый мрамор с медленными золотыми жилами",
    "defaultColors": [
      "#334155",
      "#f8fafc",
      "#fbbf24"
    ],
    "vars": {
      "--base": "#334155",
      "--d1": "6.4s",
      "--d2": "8.2s"
    },
    "waveSpecs": [
      {
        "type": "waveBand",
        "args": [
          "#f8fafc",
          22,
          16,
          10,
          0.82
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#fbbf24",
          26,
          14,
          2.2,
          0.9
        ]
      }
    ]
  },
  {
    "id": "desertDunes",
    "num": "58",
    "name": "Песчаные дюны",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Тёплый бархат закатной пустыни",
    "defaultColors": [
      "#451a03",
      "#ea580c",
      "#f59e0b"
    ],
    "vars": {
      "--base": "#451a03",
      "--d1": "5.2s",
      "--d2": "6.8s"
    },
    "waveSpecs": [
      {
        "type": "waveBand",
        "args": [
          "#ea580c",
          20,
          11,
          1,
          0.85,
          true
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#f59e0b",
          27,
          9,
          1,
          0.82,
          true
        ]
      },
      {
        "type": "waveBand",
        "args": [
          "#fde68a",
          34,
          6,
          1,
          0.78,
          true
        ]
      }
    ]
  },
  {
    "id": "hypnoMoire",
    "num": "59",
    "name": "Гипнотический муар",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Наклонные интерференционные штрихи",
    "defaultColors": [
      "#0f172a",
      "#38bdf8",
      "#f8fafc"
    ],
    "vars": {
      "--base": "#0f172a",
      "--d1": "3.4s",
      "--d2": "4.9s"
    },
    "waveSpecs": [
      {
        "type": "moire",
        "args": [
          "#38bdf8",
          0.65
        ]
      },
      {
        "type": "moire",
        "args": [
          "#f8fafc",
          0.35
        ]
      }
    ]
  },
  {
    "id": "energyChannel",
    "num": "60",
    "name": "Энергетический канал",
    "category": "wave",
    "mechanic": "wave",
    "desc": "Направленный поток неоновой энергии",
    "defaultColors": [
      "#052e16",
      "#4ade80",
      "#facc15"
    ],
    "vars": {
      "--base": "#052e16",
      "--d1": "2.9s",
      "--d2": "4.2s"
    },
    "waveSpecs": [
      {
        "type": "doubleWave",
        "args": [
          "#4ade80",
          17,
          31,
          9,
          4.5,
          0.88
        ]
      },
      {
        "type": "doubleWave",
        "args": [
          "#facc15",
          24,
          24,
          14,
          2.2,
          0.8
        ]
      }
    ]
  },
  {
    "id": "rgbSplit",
    "num": "61",
    "name": "RGB-расщепление",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "rgb",
    "desc": "Классический киберпанк-сдвиг циана и мадженты",
    "defaultColors": [
      "#f0f6fc",
      "#00f5ff",
      "#ff2a6d"
    ],
    "vars": {
      "--ca": "#00f5ff",
      "--cb": "#ff2a6d",
      "--dur": "2.4s"
    }
  },
  {
    "id": "vhsTracking",
    "num": "62",
    "name": "VHS-трекинг",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "vhs",
    "bar": true,
    "desc": "Сбой видеокассеты со скользящей строкой",
    "defaultColors": [
      "#f0f6fc",
      "#38bdf8",
      "#f43f5e"
    ],
    "vars": {
      "--ca": "#38bdf8",
      "--cb": "#f43f5e",
      "--bar": "rgba(255,255,255,0.75)",
      "--dur": "2.8s",
      "--bar-dur": "2.4s"
    }
  },
  {
    "id": "cyberSlice",
    "num": "63",
    "name": "Кибер-нарезка",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "vhs",
    "desc": "Резкий горизонтальный сдвиг сегментов",
    "defaultColors": [
      "#f0f6fc",
      "#a855f7",
      "#22d3ee"
    ],
    "vars": {
      "--ca": "#a855f7",
      "--cb": "#22d3ee",
      "--dur": "2.1s"
    }
  },
  {
    "id": "crtScanline",
    "num": "64",
    "name": "CRT-строка",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "jitter",
    "bar": true,
    "desc": "Развёртка старого монитора с тонким лучом",
    "defaultColors": [
      "#f0f6fc",
      "#60a5fa",
      "#e0f2fe"
    ],
    "vars": {
      "--ca": "#60a5fa",
      "--cb": "#e0f2fe",
      "--bar": "rgba(56,189,248,0.85)",
      "--dur": "2.2s",
      "--bar-dur": "1.9s"
    }
  },
  {
    "id": "matrixPhosphor",
    "num": "65",
    "name": "Матричный фосфор",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "rgb",
    "bar": true,
    "desc": "Терминальный зелёный сбой сигнала",
    "defaultColors": [
      "#dcfce7",
      "#22c55e",
      "#a3e635"
    ],
    "vars": {
      "--c-base": "#dcfce7",
      "--ca": "#22c55e",
      "--cb": "#a3e635",
      "--bar": "rgba(134,239,172,0.8)",
      "--dur": "2.6s",
      "--bar-dur": "2.8s"
    }
  },
  {
    "id": "signalDesync",
    "num": "66",
    "name": "Рассинхрон сигнала",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "vhs",
    "desc": "Двойной контур янтарного и ледяного каналов",
    "defaultColors": [
      "#f0f6fc",
      "#fbbf24",
      "#38bdf8"
    ],
    "vars": {
      "--ca": "#fbbf24",
      "--cb": "#38bdf8",
      "--dur": "3.0s"
    }
  },
  {
    "id": "chromaTremor",
    "num": "67",
    "name": "Хроматическая дрожь",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "jitter",
    "desc": "Постоянная микровибрация цветовых слоёв",
    "defaultColors": [
      "#f0f6fc",
      "#f472b6",
      "#38bdf8"
    ],
    "vars": {
      "--ca": "#f472b6",
      "--cb": "#38bdf8",
      "--dur": "1.7s"
    }
  },
  {
    "id": "holoTear",
    "num": "68",
    "name": "Разрыв голограммы",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "rgb",
    "desc": "Футуристичный сбой проекции",
    "defaultColors": [
      "#e0f2fe",
      "#818cf8",
      "#2dd4bf"
    ],
    "vars": {
      "--c-base": "#e0f2fe",
      "--ca": "#818cf8",
      "--cb": "#2dd4bf",
      "--dur": "2.0s"
    }
  },
  {
    "id": "pulseFault",
    "num": "69",
    "name": "Импульсный сбой",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "rgb",
    "bar": true,
    "desc": "Редкий, но выразительный глитч-импульс",
    "defaultColors": [
      "#f0f6fc",
      "#fb7185",
      "#fef08a"
    ],
    "vars": {
      "--ca": "#fb7185",
      "--cb": "#fef08a",
      "--bar": "rgba(255,255,255,0.9)",
      "--dur": "3.4s",
      "--bar-dur": "3.4s"
    }
  },
  {
    "id": "analogNoise",
    "num": "70",
    "name": "Аналоговая помеха",
    "category": "glitch",
    "mechanic": "glitch",
    "mode": "vhs",
    "bar": true,
    "desc": "Мягкая тёплая помеха плёночной камеры",
    "defaultColors": [
      "#f0f6fc",
      "#f59e0b",
      "#e2e8f0"
    ],
    "vars": {
      "--ca": "#f59e0b",
      "--cb": "#e2e8f0",
      "--bar": "rgba(254,243,199,0.72)",
      "--dur": "2.9s",
      "--bar-dur": "2.2s"
    }
  },
  {
    "id": "solarHalo",
    "num": "71",
    "name": "Солнечное гало",
    "category": "halo",
    "mechanic": "halo",
    "sub": "ring",
    "desc": "Объёмное золотое кольцо, обвивающее ник",
    "defaultColors": [
      "#fffbeb",
      "#38bdf8",
      "#fef08a"
    ],
    "vars": {
      "--text-grad": "linear-gradient(180deg, #fffbeb, #fcd34d)",
      "--c1": "rgba(251,191,36,0.2)",
      "--c2": "#fef08a",
      "--tilt": "-7deg",
      "--dur": "4.0s"
    }
  },
  {
    "id": "laserUnderline",
    "num": "72",
    "name": "Лазерное подчёркивание",
    "category": "halo",
    "mechanic": "halo",
    "sub": "rail",
    "desc": "Чёткая световая полоса под текстом",
    "defaultColors": [
      "#e0f2fe",
      "#38bdf8",
      "#ffffff"
    ],
    "vars": {
      "--text-grad": "linear-gradient(90deg, #e0f2fe, #38bdf8)",
      "--c1": "#38bdf8",
      "--c2": "#ffffff",
      "--dur": "2.4s"
    }
  },
  {
    "id": "orbitalArc",
    "num": "73",
    "name": "Орбитальная дуга",
    "category": "halo",
    "mechanic": "halo",
    "sub": "ring",
    "desc": "Ледяное кольцо с быстрым коническим бликом",
    "defaultColors": [
      "#f8fafc",
      "#38bdf8",
      "#e0f2fe"
    ],
    "vars": {
      "--text-grad": "linear-gradient(180deg, #f8fafc, #93c5fd)",
      "--c1": "rgba(56,189,248,0.28)",
      "--c2": "#e0f2fe",
      "--tilt": "8deg",
      "--dur": "3.4s"
    }
  },
  {
    "id": "horizonGlow",
    "num": "74",
    "name": "Свечение горизонта",
    "category": "halo",
    "mechanic": "halo",
    "sub": "horizon",
    "desc": "Рассветное дыхание под линией ника",
    "defaultColors": [
      "#ffffff",
      "#38bdf8",
      "#fda4af"
    ],
    "vars": {
      "--text-grad": "linear-gradient(180deg, #ffffff 30%, #fda4af 100%)",
      "--c1": "rgba(244,63,94,0.85)",
      "--dur": "3.0s"
    }
  },
  {
    "id": "conicAura",
    "num": "75",
    "name": "Коническая аура",
    "category": "halo",
    "mechanic": "halo",
    "sub": "ring",
    "desc": "Неоновая фиолетово-циановая орбита",
    "defaultColors": [
      "#c4b5fd",
      "#38bdf8",
      "#38bdf8"
    ],
    "vars": {
      "--text-grad": "linear-gradient(90deg, #c4b5fd, #67e8f9)",
      "--c1": "rgba(168,85,247,0.55)",
      "--c2": "#38bdf8",
      "--tilt": "0deg",
      "--dur": "4.4s"
    }
  },
  {
    "id": "waterRipple",
    "num": "76",
    "name": "Водная рябь",
    "category": "halo",
    "mechanic": "halo",
    "sub": "ripple",
    "desc": "Зеркальное отражение на воде из 4 полос",
    "defaultColors": [
      "#fef9c3",
      "#38bdf8",
      "#f59e0b"
    ],
    "vars": {
      "--text-grad": "linear-gradient(180deg, #fef9c3, #f59e0b)",
      "--c1": "rgba(251,191,36,0.9)",
      "--dur": "2.5s"
    }
  },
  {
    "id": "twinRails",
    "num": "77",
    "name": "Двойные световые рельсы",
    "category": "halo",
    "mechanic": "halo",
    "sub": "twin",
    "desc": "Встречные световые лучи сверху и снизу",
    "defaultColors": [
      "#f8fafc",
      "#a855f7",
      "#38bdf8"
    ],
    "vars": {
      "--text-grad": "linear-gradient(90deg, #f8fafc, #a78bfa, #f8fafc)",
      "--c1": "#a855f7",
      "--c2": "#38bdf8",
      "--dur": "2.7s"
    }
  },
  {
    "id": "coronaFlare",
    "num": "78",
    "name": "Коронный блик",
    "category": "halo",
    "mechanic": "halo",
    "sub": "horizon",
    "desc": "Сдержанное изумрудное сияние основания",
    "defaultColors": [
      "#ecfdf5",
      "#38bdf8",
      "#34d399"
    ],
    "vars": {
      "--text-grad": "linear-gradient(180deg, #ecfdf5 25%, #34d399 100%)",
      "--c1": "rgba(16,185,129,0.88)",
      "--dur": "2.8s"
    }
  },
  {
    "id": "prismBorder",
    "num": "79",
    "name": "Призменная окантовка",
    "category": "halo",
    "mechanic": "halo",
    "sub": "frame",
    "desc": "Бегущий градиентный контур вокруг ника",
    "defaultColors": [
      "#e2e8f0",
      "#38bdf8",
      "#e879f9"
    ],
    "vars": {
      "--text-grad": "linear-gradient(90deg, #e2e8f0, #f8fafc)",
      "--c1": "#38bdf8",
      "--c2": "#e879f9",
      "--dur": "4.2s"
    }
  },
  {
    "id": "neonRail",
    "num": "80",
    "name": "Неоновый рельс",
    "category": "halo",
    "mechanic": "halo",
    "sub": "rail",
    "desc": "Яркая малиново-золотая дорожка под ником",
    "defaultColors": [
      "#fde68a",
      "#f43f5e",
      "#fde047"
    ],
    "vars": {
      "--text-grad": "linear-gradient(90deg, #fde68a, #f472b6)",
      "--c1": "#f43f5e",
      "--c2": "#fde047",
      "--dur": "2.1s"
    }
  },
  {
    "id": "editorialSplit",
    "num": "81",
    "name": "Редакционный сплит",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "split",
    "desc": "Журнальная диагональная шторка дуотона",
    "defaultColors": [
      "#0f172a",
      "#f8fafc",
      "#38bdf8"
    ],
    "vars": {
      "--base": "#0f172a",
      "--c1": "#f8fafc",
      "--c2": "#38bdf8",
      "--edge": "#ffffff",
      "--dur": "4.2s"
    }
  },
  {
    "id": "conicSpot",
    "num": "82",
    "name": "Конический софит",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "conic",
    "desc": "Вращающийся луч света на графитовом тексте",
    "defaultColors": [
      "#1e293b",
      "#475569",
      "#f8fafc"
    ],
    "vars": {
      "--base": "#1e293b",
      "--c1": "#475569",
      "--c2": "#f8fafc",
      "--dur": "4.8s"
    }
  },
  {
    "id": "vogueEmboss",
    "num": "83",
    "name": "Тиснение Vogue",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "bevel",
    "desc": "Высококонтрастный белый и золотой оттиск",
    "defaultColors": [
      "#d4af37",
      "#f8fafc",
      "#38bdf8"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #d4af37, #fef3c7 50%, #996515)",
      "--c2": "rgba(255,255,255,0.65)",
      "--dur": "3.5s"
    }
  },
  {
    "id": "noirMono",
    "num": "84",
    "name": "Монохром Нуар",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "split",
    "desc": "Кинематографичный черно-белый срез",
    "defaultColors": [
      "#111827",
      "#1f2937",
      "#f9fafb"
    ],
    "vars": {
      "--base": "#111827",
      "--c1": "#1f2937",
      "--c2": "#f9fafb",
      "--edge": "#ffffff",
      "--dur": "4.8s"
    }
  },
  {
    "id": "porcelainGold",
    "num": "85",
    "name": "Фарфор и золото",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "iris",
    "desc": "Молочно-белая основа с золотым раскрытием",
    "defaultColors": [
      "#cbd5e1",
      "#f59e0b",
      "#fffbeb"
    ],
    "vars": {
      "--base": "#cbd5e1",
      "--c1": "#f59e0b",
      "--c2": "#fffbeb",
      "--dur": "4.0s"
    }
  },
  {
    "id": "swissRed",
    "num": "86",
    "name": "Швейцарский красный",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "split",
    "desc": "Графический дуотон алого и чистого белого",
    "defaultColors": [
      "#7f1d1d",
      "#ef4444",
      "#ffffff"
    ],
    "vars": {
      "--base": "#7f1d1d",
      "--c1": "#ef4444",
      "--c2": "#ffffff",
      "--edge": "#fee2e2",
      "--dur": "3.9s"
    }
  },
  {
    "id": "ivoryChrome",
    "num": "87",
    "name": "Слоновая кость и хром",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "conic",
    "desc": "Благородный тёплый кремовый перелив",
    "defaultColors": [
      "#78716c",
      "#a8a29e",
      "#fafaf9"
    ],
    "vars": {
      "--base": "#78716c",
      "--c1": "#a8a29e",
      "--c2": "#fafaf9",
      "--dur": "5.4s"
    }
  },
  {
    "id": "velvetShadow",
    "num": "88",
    "name": "Бархатная тень",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "iris",
    "desc": "Сдержанный слейт с мягким внутренним прожектором",
    "defaultColors": [
      "#1e293b",
      "#6366f1",
      "#e0e7ff"
    ],
    "vars": {
      "--base": "#1e293b",
      "--c1": "#6366f1",
      "--c2": "#e0e7ff",
      "--dur": "4.4s"
    }
  },
  {
    "id": "obsidianIris",
    "num": "89",
    "name": "Обсидиановый ирис",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "iris",
    "desc": "Концентрическое дыхание света в изумруде",
    "defaultColors": [
      "#0f172a",
      "#14b8a6",
      "#f0fdfa"
    ],
    "vars": {
      "--base": "#0f172a",
      "--c1": "#14b8a6",
      "--c2": "#f0fdfa",
      "--dur": "3.6s"
    }
  },
  {
    "id": "champagneGloss",
    "num": "90",
    "name": "Глянец шампанского",
    "category": "editorial",
    "mechanic": "editorial",
    "sub": "bevel",
    "desc": "Аристократичный блик цвета игристого",
    "defaultColors": [
      "#e7e5e4",
      "#f8fafc",
      "#38bdf8"
    ],
    "vars": {
      "--base": "linear-gradient(180deg, #e7e5e4, #d6bc8b 55%, #a88b55)",
      "--c2": "rgba(254,243,199,0.75)",
      "--dur": "3.8s"
    }
  },
  {
    "id": "appleIntelligence",
    "num": "91",
    "name": "Apple Intelligence",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "fwd",
    "desc": "Вращающийся фирменный меш: синий, розовый, янтарь",
    "defaultColors": [
      "#0071e3",
      "#a855f7",
      "#f43f5e"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #0071e3, #a855f7, #f43f5e, #fb923c, #38bdf8, #0071e3)",
      "--dur": "5.2s"
    }
  },
  {
    "id": "siriAura",
    "num": "92",
    "name": "Аура Siri",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "rev",
    "desc": "Глубокий бирюзово-фиолетово-розовый вихрь",
    "defaultColors": [
      "#06b6d4",
      "#6366f1",
      "#ec4899"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 90deg, #06b6d4, #6366f1, #ec4899, #2dd4bf, #06b6d4)",
      "--dur": "5.8s"
    }
  },
  {
    "id": "sunsetVapor",
    "num": "93",
    "name": "Закатный вейпор",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "fwd",
    "desc": "Тёплый закат: коралл, персик, индиго",
    "defaultColors": [
      "#f97316",
      "#ec4899",
      "#8b5cf6"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #f97316, #ec4899, #8b5cf6, #fde047, #f97316)",
      "--dur": "6.4s"
    }
  },
  {
    "id": "midnightGlow",
    "num": "94",
    "name": "Полуночное сияние",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "rev",
    "desc": "Спокойный ночной меш в тонах Noctilun",
    "defaultColors": [
      "#0ea5e9",
      "#1d4ed8",
      "#6366f1"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #0ea5e9, #1d4ed8, #6366f1, #38bdf8, #0ea5e9)",
      "--dur": "6.6s"
    }
  },
  {
    "id": "matchaCream",
    "num": "95",
    "name": "Матча-крем",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "fwd",
    "desc": "Свежий пастельный дуэт мяты, лайма и ванили",
    "defaultColors": [
      "#34d399",
      "#a3e635",
      "#fef9c3"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #34d399, #a3e635, #fef9c3, #2dd4bf, #34d399)",
      "--dur": "6.8s"
    }
  },
  {
    "id": "synthwave84",
    "num": "96",
    "name": "Синтвейв 1984",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "rev",
    "desc": "Классическая неоновая палитра 80-х",
    "defaultColors": [
      "#00f5d4",
      "#3b82f6",
      "#d946ef"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #00f5d4, #3b82f6, #d946ef, #fb7185, #00f5d4)",
      "--dur": "4.8s"
    }
  },
  {
    "id": "sugarCloud",
    "num": "97",
    "name": "Сахарное облако",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "fwd",
    "desc": "Воздушная пастель для светлой и тёмной тем",
    "defaultColors": [
      "#bae6fd",
      "#fbcfe8",
      "#fde68a"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #bae6fd, #fbcfe8, #fde68a, #ddd6fe, #bae6fd)",
      "--dur": "7.2s"
    }
  },
  {
    "id": "emeraldForest",
    "num": "98",
    "name": "Изумрудный лес",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "rev",
    "desc": "Насыщенные оттенки хвои, мха и бирюзы",
    "defaultColors": [
      "#059669",
      "#0d9488",
      "#84cc16"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #059669, #0d9488, #84cc16, #10b981, #059669)",
      "--dur": "6.5s"
    }
  },
  {
    "id": "solarFlareMesh",
    "num": "99",
    "name": "Солнечная вспышка",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "fwd",
    "desc": "Горячее вращение алого, оранжевого и золота",
    "defaultColors": [
      "#dc2626",
      "#f59e0b",
      "#fef08a"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #dc2626, #f59e0b, #fef08a, #ea580c, #dc2626)",
      "--dur": "5.4s"
    }
  },
  {
    "id": "cosmicLatte",
    "num": "100",
    "name": "Космический латте",
    "category": "mesh",
    "mechanic": "mesh",
    "dir": "rev",
    "desc": "Мягкая палитра кофе, бронзы и пудрового золота",
    "defaultColors": [
      "#d6bc8b",
      "#f5ebe0",
      "#a16207"
    ],
    "vars": {
      "--mesh-bg": "conic-gradient(from 0deg, #d6bc8b, #f5ebe0, #a16207, #c4b5fd, #d6bc8b)",
      "--dur": "7.4s"
    }
  }
];

    const BY_NUM = new Map(EFFECTS.map(p => [p.num, p]));
    const BY_ID = new Map(EFFECTS.map(p => [p.id, p]));
    const WAVE_URI_CACHE = new Map();
    const MASK_CACHE = new Map();
    let scratchCanvas = null;
    let scratchCtx = null;

    function svgUri(svg) {
        return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}")`;
    }

    function buildWaveUri(spec, colorOverride) {
        const a = spec.args;
        const color = colorOverride || String(a[0]);
        if (spec.type === 'waveBand') {
            const [, yMid, amp, thickness, opacity = 1, filled = false] = a;
            const w = 200, h = 48;
            const y1 = yMid - amp, y2 = yMid + amp;
            const d = filled
                ? `M0,${yMid} C50,${y1} 50,${y1} 100,${yMid} C150,${y2} 150,${y2} 200,${yMid} L200,${h} L0,${h} Z`
                : `M0,${yMid} C50,${y1} 50,${y1} 100,${yMid} C150,${y2} 150,${y2} 200,${yMid}`;
            const paint = filled
                ? `fill="${color}" fill-opacity="${opacity}" stroke="none"`
                : `fill="none" stroke="${color}" stroke-width="${thickness}" stroke-opacity="${opacity}" stroke-linecap="round"`;
            return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}" ${paint}/></svg>`);
        }
        if (spec.type === 'doubleWave') {
            const [, yA, yB, amp, thickness, opacity = 0.9] = a;
            const d1 = `M0,${yA} C50,${yA - amp} 50,${yA - amp} 100,${yA} C150,${yA + amp} 150,${yA + amp} 200,${yA}`;
            const d2 = `M0,${yB} C50,${yB + amp} 50,${yB + amp} 100,${yB} C150,${yB - amp} 150,${yB - amp} 200,${yB}`;
            return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="48" viewBox="0 0 200 48"><path d="${d1}" fill="none" stroke="${color}" stroke-width="${thickness}" stroke-opacity="${opacity}"/><path d="${d2}" fill="none" stroke="${color}" stroke-width="${thickness * 0.75}" stroke-opacity="${opacity * 0.7}"/></svg>`);
        }
        if (spec.type === 'topo') {
            const [, opacity = 0.75] = a;
            return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="48" viewBox="0 0 200 48"><g fill="none" stroke="${color}" stroke-opacity="${opacity}"><path d="M0,10 C40,2 60,18 100,10 C140,2 160,18 200,10" stroke-width="1.4"/><path d="M0,20 C38,30 62,10 100,20 C138,30 162,10 200,20" stroke-width="1.8"/><path d="M0,30 C44,18 66,40 100,30 C134,18 156,40 200,30" stroke-width="1.4"/><path d="M0,40 C40,34 62,46 100,40 C138,34 160,46 200,40" stroke-width="1.1"/></g></svg>`);
        }
        if (spec.type === 'eqWave') {
            const [, opacity = 0.9] = a;
            return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="48" viewBox="0 0 200 48"><path d="M0,24 L14,24 L20,10 L28,38 L36,14 L44,34 L52,20 L60,28 L72,24 L92,24 L100,6 L110,42 L120,12 L130,36 L140,19 L152,29 L164,24 L200,24" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-opacity="${opacity}"/></svg>`);
        }
        const [, opacity = 0.6] = a;
        let lines = '';
        for (let i = 0; i <= 200; i += 10) {
            lines += `<line x1="${i}" y1="0" x2="${i + 18}" y2="48" stroke="${color}" stroke-width="2" stroke-opacity="${opacity}"/>`;
        }
        return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="48" viewBox="0 0 200 48">${lines}</svg>`);
    }

    function getWaveUriCached(spec, colorOverride) {
        const key = `${spec.type}|${spec.args.join(',')}|o=${colorOverride || ''}`;
        const hit = WAVE_URI_CACHE.get(key);
        if (hit) return hit;
        const uri = buildWaveUri(spec, colorOverride);
        WAVE_URI_CACHE.set(key, uri);
        return uri;
    }

    function normalizeHex(raw) {
        if (!raw || typeof raw !== 'string') return null;
        let c = raw.trim().replace(/^#/, '').toLowerCase();
        if (/^[0-9a-f]{3}$/.test(c)) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
        return /^[0-9a-f]{6}$/.test(c) ? `#${c}` : null;
    }

    function hexToRgba(hex, alpha) {
        const num = parseInt(hex.replace('#', ''), 16) || 0;
        return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
    }

    function resolveNum(idOrNum) {
        if (idOrNum === null || idOrNum === undefined) return null;
        const s = String(idOrNum).trim();
        if (!s || s === 'none' || s === 'standard' || s === 'default') return null;
        if (/^\d{1,3}$/.test(s)) {
            const n = parseInt(s, 10);
            if (n >= 1 && n <= 100) return n < 10 ? `0${n}` : String(n);
            return null;
        }
        const byId = BY_ID.get(s);
        if (byId) return byId.num;
        return LEGACY_ID_MAP[s] || null;
    }

    function parseCompactEffect(raw) {
        if (!raw) return null;
        let val = raw;
        if (typeof val === 'number' && Number.isFinite(val)) {
            val = String(Math.trunc(val));
        }
        if (typeof val === 'string') {
            const t = val.trim();
            if (!t || t === 'null' || t === 'none') return null;
            if (t.startsWith('{') || t.startsWith('"')) {
                try { val = JSON.parse(t); } catch (_) { val = t; }
            } else {
                val = t;
            }
        }
        if (typeof val === 'string') {
            const s = val.trim();
            const ci = s.indexOf(':');
            const head = ci >= 0 ? s.slice(0, ci) : s;
            const tail = ci >= 0 ? s.slice(ci + 1) : '';
            const num = resolveNum(head);
            if (!num) return null;
            const colors = [];
            if (tail) {
                for (const part of tail.split(',')) {
                    const h = normalizeHex(part);
                    if (h) colors.push(h);
                    if (colors.length >= 3) break;
                }
            }
            return { num, colors };
        }
        if (typeof val === 'object' && val !== null) {
            const num = resolveNum(val.num || val.id || val.effect);
            if (!num) return null;
            const colors = [];
            if (Array.isArray(val.colors)) {
                for (const c of val.colors) {
                    const h = normalizeHex(c);
                    if (h) colors.push(h);
                    if (colors.length >= 3) break;
                }
            } else if (val.colors && typeof val.colors === 'object') {
                const list = Array.isArray(val.colors.gradient) && val.colors.gradient.length > 0
                    ? val.colors.gradient
                    : (val.colors.single ? [val.colors.single] : []);
                for (const c of list) {
                    const h = normalizeHex(c);
                    if (h) colors.push(h);
                    if (colors.length >= 3) break;
                }
            }
            return { num, colors };
        }
        return null;
    }

    function encodeCompactEffect(idOrNum, customColors) {
        let num = resolveNum(idOrNum);
        let fallbackColors = [];
        if (!num) {
            const parsed = parseCompactEffect(idOrNum);
            if (!parsed) return null;
            num = parsed.num;
            fallbackColors = parsed.colors || [];
        }
        const preset = BY_NUM.get(num);
        if (!preset) return null;
        const sourceColors = (Array.isArray(customColors) && customColors.length > 0)
            ? customColors
            : fallbackColors;
        const cleaned = (Array.isArray(sourceColors) ? sourceColors : [])
            .map(normalizeHex)
            .filter(Boolean)
            .slice(0, preset.defaultColors.length);
        if (cleaned.length === 0) return num;
        const same = cleaned.length === preset.defaultColors.length &&
            cleaned.every((c, i) => c === preset.defaultColors[i].toLowerCase());
        if (same) return num;
        return `${num}:${cleaned.map(c => c.slice(1)).join(',')}`;
    }

    function formatEffectName(raw) {
        const parsed = parseCompactEffect(raw);
        if (!parsed) return 'Стандарт';
        return BY_NUM.get(parsed.num)?.name || 'Стандарт';
    }

    function getStaticGradient(preset, colors) {
        const [c1, c2 = c1, c3 = c2] = colors;
        if (preset.mechanic === 'neon') return `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`;
        if (preset.mechanic === 'glitch') return `linear-gradient(90deg, ${c2} 0%, ${c1} 45%, ${c3} 100%)`;
        return `linear-gradient(110deg, ${c1} 0%, ${c2} 50%, ${c3} 100%)`;
    }

    function resolveEffectSpec(raw) {
        const parsed = parseCompactEffect(raw);
        if (!parsed) return null;
        const preset = BY_NUM.get(parsed.num);
        if (!preset) return null;

        const defaults = preset.defaultColors;
        const colors = defaults.map((d, i) => parsed.colors[i] || d);
        const hasCustomColors = colors.some((c, i) => c.toLowerCase() !== defaults[i].toLowerCase());
        const vars = Object.assign({}, preset.vars);
        const [c1, c2 = c1, c3 = c2] = colors;

        if (hasCustomColors) {
            if (preset.mechanic === 'metal') {
                vars['--base'] = `linear-gradient(180deg, ${c1} 0%, ${c2} 46%, ${c3} 100%)`;
                vars['--spec'] = '#ffffff';
                vars['--tint'] = hexToRgba(c2, 0.78);
                vars['--foil'] = hexToRgba(c2, 0.45);
                vars['--shade'] = hexToRgba(c3, 0.5);
            } else if (preset.mechanic === 'holo') {
                vars['--prism'] = `linear-gradient(90deg, ${c1}, ${c2}, ${c3}, ${c1})`;
                vars['--aura'] = `linear-gradient(90deg, ${c1}, ${c2}, ${c3})`;
            } else if (preset.mechanic === 'fluid') {
                vars['--base'] = c1;
                vars['--c1'] = c2;
                vars['--c2'] = c3;
                vars['--c3'] = c2;
            } else if (preset.mechanic === 'beam') {
                vars['--base'] = c1;
                vars['--c1'] = hexToRgba(c2, 0.48);
                vars['--c2'] = c2;
                vars['--c3'] = hexToRgba(c3, 0.9);
            } else if (preset.mechanic === 'neon') {
                vars['--c-core'] = c1;
                vars['--c-glow'] = c2;
            } else if (preset.mechanic === 'wave') {
                vars['--base'] = c1;
            } else if (preset.mechanic === 'glitch') {
                vars['--c-base'] = c1;
                vars['--ca'] = c2;
                vars['--cb'] = c3;
            } else if (preset.mechanic === 'halo') {
                vars['--text-grad'] = `linear-gradient(180deg, ${c1}, ${c3})`;
                vars['--c1'] = (preset.sub === 'ring' || preset.sub === 'horizon') ? hexToRgba(c2, 0.72) : c2;
                vars['--c2'] = c3;
            } else if (preset.mechanic === 'editorial') {
                vars['--base'] = preset.sub === 'bevel' ? `linear-gradient(180deg, ${c1}, ${c2} 50%, ${c3})` : c1;
                vars['--c1'] = c2;
                vars['--c2'] = c3;
            } else if (preset.mechanic === 'mesh') {
                vars['--mesh-bg'] = `conic-gradient(from 0deg, ${c1}, ${c2}, ${c3}, ${c1})`;
            }
        }

        let waves = [];
        if (preset.mechanic === 'wave' && preset.waveSpecs) {
            waves = preset.waveSpecs.map((ws, idx) => {
                if (!hasCustomColors) return getWaveUriCached(ws);
                return getWaveUriCached(ws, idx === 0 ? c2 : c3);
            });
        }

        return {
            preset,
            compact: encodeCompactEffect(preset.num, colors) || preset.num,
            colors,
            hasCustomColors,
            vars,
            waves,
            staticGradient: getStaticGradient(preset, colors)
        };
    }

    function acquireTextMask(text, font, width, height, dpr) {
        if (!scratchCanvas) {
            scratchCanvas = document.createElement('canvas');
            scratchCtx = scratchCanvas.getContext('2d', { alpha: true });
        }
        let measured = 0;
        if (scratchCtx) {
            scratchCtx.font = font;
            measured = Math.ceil(scratchCtx.measureText(text).width) + 4;
        }
        const finalW = measured > 0 ? Math.max(measured, 16) : Math.max(width || 0, 16);
        const finalH = Math.max(height || 0, 18);
        const pw = Math.max(2, Math.round(finalW * dpr));
        const ph = Math.max(2, Math.round(finalH * dpr));
        const key = `${text}|${font}|${pw}x${ph}`;
        const hit = MASK_CACHE.get(key);
        if (hit) {
            hit.refs += 1;
            return { key, url: hit.url, width: hit.width || finalW, height: hit.height || finalH };
        }
        scratchCanvas.width = pw;
        scratchCanvas.height = ph;
        if (scratchCtx) {
            scratchCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            scratchCtx.clearRect(0, 0, finalW, finalH);
            scratchCtx.fillStyle = '#000000';
            scratchCtx.font = font;
            scratchCtx.textAlign = 'center';
            scratchCtx.textBaseline = 'middle';
            scratchCtx.fillText(text, finalW / 2, finalH / 2 + 0.5);
        }
        const url = scratchCanvas.toDataURL('image/png');
        scratchCanvas.width = 0;
        scratchCanvas.height = 0;
        MASK_CACHE.set(key, { url, width: finalW, height: finalH, refs: 1 });
        return { key, url, width: finalW, height: finalH };
    }

    function releaseTextMask(key) {
        if (!key) return;
        const entry = MASK_CACHE.get(key);
        if (!entry) return;
        entry.refs -= 1;
        if (entry.refs <= 0) MASK_CACHE.delete(key);
    }

    function needsMask(preset) {
        return !['neon', 'glitch', 'halo'].includes(preset.mechanic) || Boolean(preset.volt);
    }

    function makeEl(tag, cls, txt) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (txt !== undefined) n.textContent = txt;
        return n;
    }

    function makeDecorativeTextEl(cls, text) {
        const el = makeEl('span', cls);
        el.setAttribute('aria-hidden', 'true');
        if (typeof el.attachShadow === 'function') {
            try {
                const sr = el.attachShadow({ mode: 'open' });
                sr.appendChild(document.createTextNode(text));
                return el;
            } catch (_) {}
        }
        el.dataset.text = text;
        return el;
    }

    function buildGpuNicknameNode(text, spec, options = {}) {
        const { hoverOnly = false, font = null, width = 0, height = 0, dpr = 1, staticOnly = false } = options;
        const p = spec.preset;
        const host = makeEl('span', `fxn-gpu-nick fxn-m-${p.mechanic}`);
        if (hoverOnly) host.classList.add('is-hover-only');
        if (staticOnly) {
            host.classList.add('is-static');
            host.style.backgroundImage = spec.staticGradient;
            host.textContent = text;
            return { node: host, maskKey: null };
        }

        for (const [k, v] of Object.entries(spec.vars)) {
            host.style.setProperty(k, v);
        }

        let maskKey = null;
        if (needsMask(p) && font && width > 0 && height > 0) {
            const m = acquireTextMask(text, font, width, height, Math.min(dpr || 1, 2));
            maskKey = m.key;
            const mw = m.width || width;
            const mh = m.height || height;
            host.style.setProperty('--fxn-mask', `url("${m.url}")`);
            host.style.setProperty('--fxn-w', `${mw}px`);
            host.style.setProperty('--fxn-h', `${mh}px`);
            host.style.width = `${mw}px`;
            host.style.height = `${mh}px`;
        }

        const makeMaskStage = () => makeEl('span', 'fxn-mask-stage');

        if (p.mechanic === 'metal') {
            const st = makeMaskStage();
            st.append(makeEl('span', 'fxn-metal-ridge fxn-anim'), makeEl('span', 'fxn-metal-counter fxn-anim'));
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else if (p.mechanic === 'holo') {
            if (p.aura) host.appendChild(makeEl('span', 'fxn-holo-aura fxn-anim'));
            const st = makeMaskStage();
            st.append(makeEl('span', 'fxn-holo-sheet fxn-anim'), makeEl('span', 'fxn-holo-grating fxn-anim'));
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else if (p.mechanic === 'fluid') {
            const st = makeMaskStage();
            for (let i = 1; i <= 3; i++) {
                const bx = makeEl('span', `fxn-blob-x bx${i} fxn-anim`);
                const by = makeEl('span', `fxn-blob-y by${i} fxn-anim`);
                by.appendChild(makeEl('span', `fxn-blob b${i}`));
                bx.appendChild(by);
                st.appendChild(bx);
            }
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else if (p.mechanic === 'beam') {
            const st = makeMaskStage();
            if (p.sub === 'cross') {
                st.append(makeEl('span', 'fxn-beam-blade b1 fxn-anim'), makeEl('span', 'fxn-beam-blade b2 fxn-anim'));
            } else if (p.sub === 'scan') {
                st.appendChild(makeEl('span', 'fxn-beam-scanline fxn-anim'));
            } else if (p.sub === 'radar') {
                st.appendChild(makeEl('span', 'fxn-beam-radar fxn-anim'));
            } else if (p.sub === 'pulse') {
                st.appendChild(makeEl('span', 'fxn-beam-pulse fxn-anim'));
            } else {
                st.appendChild(makeEl('span', 'fxn-beam-blade b1 fxn-anim'));
            }
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else if (p.mechanic === 'neon') {
            const modeCls = p.mode === 'flicker' ? 'mode-flicker' : 'mode-pulse';
            const g1 = makeDecorativeTextEl(`fxn-neon-glow g-wide ${modeCls} fxn-anim`, text);
            const g2 = makeDecorativeTextEl(`fxn-neon-glow g-tight ${modeCls} fxn-anim`, text);
            host.append(g1, g2, makeEl('span', 'fxn-neon-core', text));
            if (p.volt) {
                const st = makeMaskStage();
                st.appendChild(makeEl('span', 'fxn-neon-voltage fxn-anim'));
                host.appendChild(st);
            }
        } else if (p.mechanic === 'wave') {
            const st = makeMaskStage();
            spec.waves.forEach((uri, idx) => {
                const l = makeEl('span', `fxn-wave-layer l${idx + 1} fxn-anim`);
                l.style.backgroundImage = uri;
                st.appendChild(l);
            });
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else if (p.mechanic === 'glitch') {
            const modeCls = p.mode === 'vhs' ? 'mode-vhs' : (p.mode === 'jitter' ? 'mode-jitter' : 'mode-rgb');
            const ca = makeDecorativeTextEl(`fxn-glitch-copy ca ${modeCls} fxn-anim`, text);
            const cb = makeDecorativeTextEl(`fxn-glitch-copy cb ${modeCls} fxn-anim`, text);
            host.append(makeEl('span', 'fxn-glitch-base', text), ca, cb);
            if (p.bar) host.appendChild(makeEl('span', 'fxn-glitch-bar fxn-anim'));
        } else if (p.mechanic === 'halo') {
            if (p.sub === 'ripple') host.classList.add('is-ripple');
            const txt = makeEl('span', 'fxn-halo-text', text);
            if (p.sub === 'ring') {
                const back = makeEl('span', 'fxn-halo-ring-tilt');
                back.appendChild(makeEl('span', 'fxn-halo-ring-spin fxn-anim'));
                const frontClip = makeEl('span', 'fxn-halo-arc-clip');
                const front = makeEl('span', 'fxn-halo-ring-tilt');
                front.appendChild(makeEl('span', 'fxn-halo-ring-spin fxn-anim'));
                frontClip.appendChild(front);
                host.append(back, txt, frontClip);
            } else if (p.sub === 'rail') {
                const tr = makeEl('span', 'fxn-rail-track');
                tr.appendChild(makeEl('span', 'fxn-rail-runner fwd fxn-anim'));
                host.append(txt, tr);
            } else if (p.sub === 'twin') {
                const top = makeEl('span', 'fxn-rail-track is-top');
                top.appendChild(makeEl('span', 'fxn-rail-runner rev fxn-anim'));
                const bot = makeEl('span', 'fxn-rail-track');
                bot.appendChild(makeEl('span', 'fxn-rail-runner fwd fxn-anim'));
                host.append(top, txt, bot);
            } else if (p.sub === 'horizon') {
                host.append(makeEl('span', 'fxn-horizon-glow fxn-anim'), txt);
            } else if (p.sub === 'frame') {
                const fr = makeEl('span', 'fxn-halo-frame');
                fr.appendChild(makeEl('span', 'fxn-halo-frame-spin fxn-anim'));
                host.append(fr, txt);
            } else if (p.sub === 'ripple') {
                const wrap = makeEl('span', 'fxn-ripple-wrap');
                wrap.setAttribute('aria-hidden', 'true');
                for (let i = 1; i <= 4; i++) {
                    wrap.appendChild(makeDecorativeTextEl(`fxn-ripple-strip r${i} fxn-anim`, text));
                }
                host.append(wrap, txt);
            } else {
                host.appendChild(txt);
            }
        } else if (p.mechanic === 'editorial') {
            const st = makeMaskStage();
            if (p.sub === 'split') st.appendChild(makeEl('span', 'fxn-ed-split fxn-anim'));
            else if (p.sub === 'conic') st.appendChild(makeEl('span', 'fxn-ed-conic fxn-anim'));
            else if (p.sub === 'iris') st.appendChild(makeEl('span', 'fxn-ed-iris fxn-anim'));
            else st.appendChild(makeEl('span', 'fxn-ed-bevel fxn-anim'));
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else if (p.mechanic === 'mesh') {
            const st = makeMaskStage();
            st.appendChild(makeEl('span', `fxn-mesh-rotor ${p.dir === 'rev' ? 'dir-rev' : 'dir-fwd'} fxn-anim`));
            host.append(st, makeEl('span', 'fxn-real-text', text));
        } else {
            host.textContent = text;
        }

        return { node: host, maskKey };
    }

    window.FOXEN_NICKNAME_FX = {
        CATEGORIES,
        COLOR_SLOT_LABELS,
        LEGACY_ID_MAP,
        EFFECTS,
        BY_NUM,
        BY_ID,
        parseCompactEffect,
        encodeCompactEffect,
        resolveEffectSpec,
        formatEffectName,
        acquireTextMask,
        releaseTextMask,
        needsMask,
        buildGpuNicknameNode
    };

    try {
        const openProfilePopup = document.querySelector('.foxen-popup');
        const gridEl = openProfilePopup?.querySelector('#profile.panel.active #fxnNfxGrid');
        if (gridEl && gridEl.children.length === 0 && typeof window.setupNicknameFxPicker === 'function') {
            window.setupNicknameFxPicker(openProfilePopup);
        }
    } catch (_) {}
})();
