// content/features/chat_image_attach.js
// =============================================================================
// FPT - КАСТОМНАЯ СКРЕПКА + ТЕЛЕГРАМ-СТАЙЛ МЕНЮ ПРИКРЕПЛЕНИЯ
//
// Полностью заменяет нативную скрепку FunPay. Возможности:
//   • мульти-выбор изображений в проводнике;
//   • окно как в Telegram: сетка превью, на каждой карточке ✕ (удалить) и ⋮
//     (заменить / редактировать), снизу подпись «Сообщение...» и кнопки
//     Добавить / Отмена / Отправить;
//   • встроенный мини-редактор: карандаш, ластик, выбор цвета и толщины кисти,
//     обрезка (crop);
//   • моментальная отправка: картинки СРАЗУ появляются в чате с крутящимся
//     индикатором ожидания (как в Telegram), индикатор снимается, когда FunPay
//     реально показал отправленное сообщение;
//   • порядок: СНАЧАЛА ВСЕ ФОТО → ПОТОМ ТЕКСТ-подпись.
//
// Отправка через существующие background-экшены 'fxnSendImage' / 'fxnSendChatText'.
// Стиль - нейтральный тёмный + оранжевый акцент FunPay (никакого фиолетового).
// =============================================================================

(function () {
    'use strict';

    const MAX_FILE_BYTES = 7 * 1024 * 1024;  // FunPay: 7 МБ на файл
    const BTN_ICON = 'attach_file';          // минималистичная скрепка

    let basket = [];        // [{ id, dataUrl, name }]
    let modalEl = null;
    let pendingReplaceId = null; // id карточки, которую заменяем через «заменить»
    let borrowedText = '';       // текст, временно забранный из поля «Написать...»

    // ───────────────────────── утилиты ─────────────────────────

    function uid() { return 'i' + Math.random().toString(36).slice(2, 9); }

    function getChatContext() {
        let chatId = null;
        // 1) явное поле/атрибут node (берём непустое значение)
        const nodeInput = document.querySelector('input[name="node"]');
        if (nodeInput && nodeInput.value) chatId = nodeInput.value;
        if (!chatId) {
            const dn = document.querySelector('[data-node]');
            if (dn) chatId = dn.getAttribute('data-node');
        }
        // 2) из URL - ВЕСЬ токен node (и числовой, и вида users-6402834-16606624)
        if (!chatId) {
            const m = location.href.match(/[?&]node=([^&#\s]+)/);
            if (m) chatId = decodeURIComponent(m[1]);
        }
        // 3) активный чат во float-режиме: .chat[data-id] / .contact-item.active
        if (!chatId) {
            const floatChat = document.querySelector('.chat.chat-float[data-id], .chat[data-id]');
            if (floatChat) chatId = floatChat.getAttribute('data-id');
        }
        if (!chatId) {
            const active = document.querySelector('.contact-item.active[data-id]');
            if (active) chatId = active.getAttribute('data-id');
        }
        const nameEl = document.querySelector('.chat-header .media-user-name, .chat-full-header .media-user-name');
        const chatName = nameEl ? nameEl.textContent.trim() : '';
        return { chatId, chatName };
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = () => reject(r.error);
            r.readAsDataURL(file);
        });
    }

    function notify(text, isError) {
        if (typeof showNotification === 'function') { showNotification(text, !!isError); return; }
        console[isError ? 'error' : 'log']('Foxen: ' + text);
    }

    // Берёт фон/текст у самой страницы, чтобы окно совпадало с темой FunPay
    // (в т.ч. кастомной или светлой). Ищет ближайший непрозрачный фон.
    function pageSurface() {
        const candidates = [
            document.querySelector('.chat-contacts'),
            document.querySelector('.chat'),
            document.querySelector('.content-with-cd-wide'),
            document.body
        ].filter(Boolean);
        let bg = '', color = '';
        for (const el of candidates) {
            const cs = getComputedStyle(el);
            if (!color) color = cs.color;
            const b = cs.backgroundColor;
            if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') { bg = b; break; }
        }
        if (!bg) bg = getComputedStyle(document.body).backgroundColor || '#1e1e1e';
        if (!color) color = getComputedStyle(document.body).color || '#e0e0e0';
        return { bg, color };
    }
    function applyThemeSurface(el) {
        if (!el) return;
        const { bg, color } = pageSurface();
        el.style.backgroundColor = bg;
        el.style.color = color;
    }

    function plural(n) {
        const a = Math.abs(n) % 100, b = a % 10;
        if (a > 10 && a < 20) return 'изображений';
        if (b > 1 && b < 5) return 'изображения';
        if (b === 1) return 'изображение';
        return 'изображений';
    }

    // ───────────── добавление файлов из проводника ─────────────

    async function addFiles(fileList) {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        let skipped = 0;
        const collected = [];
        for (const f of files) {
            if (!f.type.startsWith('image/')) { skipped++; continue; }
            if (f.size > MAX_FILE_BYTES) { skipped++; continue; }
            try {
                const dataUrl = await readFileAsDataUrl(f);
                collected.push({ id: uid(), dataUrl, name: f.name || 'image' });
            } catch { skipped++; }
        }
        if (skipped) notify(`Пропущено файлов: ${skipped} (не изображение или > 7 МБ).`, true);

        if (pendingReplaceId && collected.length) {
            // режим «заменить»: подменяем одну картинку первой выбранной
            const idx = basket.findIndex(b => b.id === pendingReplaceId);
            if (idx !== -1) { basket[idx].dataUrl = collected[0].dataUrl; basket[idx].name = collected[0].name; }
            pendingReplaceId = null;
        } else {
            basket.push(...collected);
        }

        if (basket.length) openModal();
        renderGrid();
    }

    function pickFiles(multiple = true) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = multiple;
        input.style.display = 'none';
        input.addEventListener('change', () => { addFiles(input.files); input.remove(); });
        document.body.appendChild(input);
        input.click();
    }

    // ───────────────────────── модалка ─────────────────────────

    function openModal() {
        if (modalEl) return;
        modalEl = document.createElement('div');
        modalEl.className = 'fxn-tg-overlay';
        modalEl.innerHTML = `
            <div class="fxn-tg-modal" role="dialog" aria-label="Отправка изображений">
                <div class="fxn-tg-head">
                    <span class="fxn-tg-title" id="fxnTgTitle"></span>
                    <button type="button" class="fxn-tg-x" title="Закрыть">
                        <span class="material-symbols-rounded">close</span>
                    </button>
                </div>
                <div class="fxn-tg-grid" id="fxnTgGrid"></div>
                <div class="fxn-tg-caption">
                    <textarea class="fxn-tg-msg" id="fxnTgMsg" rows="1" placeholder="Сообщение..."></textarea>
                </div>
                <div class="fxn-tg-foot">
                    <button type="button" class="fxn-tg-btn fxn-tg-add">Добавить</button>
                    <button type="button" class="fxn-tg-btn fxn-tg-cancel">Отмена</button>
                    <button type="button" class="fxn-tg-btn fxn-tg-send btn btn-gray">Отправить</button>
                </div>
            </div>`;
        document.body.appendChild(modalEl);

        // фон и цвет окна берём от страницы (FunPay/кастомная тема), чтобы
        // элементы не были «чёрными на белом» - поддержка любой темы.
        applyThemeSurface(modalEl.querySelector('.fxn-tg-modal'));

        const msg = modalEl.querySelector('#fxnTgMsg');

        // как в Telegram: то, что уже набрано в поле «Написать...», переносим в подпись
        // и очищаем исходное поле, чтобы не отправилось дважды.
        const nativeInput = document.querySelector('.chat-form-input textarea, .chat-form textarea[name="content"]');
        if (nativeInput && nativeInput.value.trim()) {
            borrowedText = nativeInput.value;
            msg.value = nativeInput.value;
            nativeInput.value = '';
            nativeInput.dispatchEvent(new Event('input', { bubbles: true }));
        }

        const grow = () => { msg.style.height = 'auto'; msg.style.height = Math.min(msg.scrollHeight, 120) + 'px'; };
        msg.addEventListener('input', grow);
        requestAnimationFrame(grow);
        msg.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
        });

        modalEl.querySelector('.fxn-tg-x').addEventListener('click', closeModal);
        modalEl.querySelector('.fxn-tg-cancel').addEventListener('click', closeModal);
        modalEl.querySelector('.fxn-tg-add').addEventListener('click', () => pickFiles(true));
        modalEl.querySelector('.fxn-tg-send').addEventListener('click', doSend);
        modalEl.addEventListener('mousedown', (e) => { if (e.target === modalEl) closeModal(); });
        document.addEventListener('keydown', escClose);

        requestAnimationFrame(() => { modalEl.classList.add('open'); msg.focus(); });
    }

    function escClose(e) {
        // не закрываем модалку, если открыт редактор (у него свой Esc)
        if (e.key === 'Escape' && modalEl && !document.querySelector('.fxn-ed-overlay')) closeModal();
    }

    function closeModal(opts) {
        if (!modalEl) return;
        document.removeEventListener('keydown', escClose);
        // если закрыли БЕЗ отправки - вернём забранный текст обратно в поле «Написать...»
        if (!(opts && opts.sent) && borrowedText) {
            const ni = document.querySelector('.chat-form-input textarea, .chat-form textarea[name="content"]');
            if (ni) { ni.value = borrowedText; ni.dispatchEvent(new Event('input', { bubbles: true })); }
        }
        borrowedText = '';
        // ВСЕГДА очищаем выбранные картинки при закрытии меню, иначе при
        // следующем открытии всплывут старые (баг: «остались 6 картинок»).
        basket = [];
        pendingReplaceId = null;
        const el = modalEl; modalEl = null;
        el.classList.remove('open');
        setTimeout(() => el.remove(), 150);
    }

    function renderGrid() {
        if (!modalEl) return;
        const grid = modalEl.querySelector('#fxnTgGrid');
        const title = modalEl.querySelector('#fxnTgTitle');
        const n = basket.length;
        title.textContent = `Выбрано ${n} ${plural(n)}`;

        grid.innerHTML = '';
        basket.forEach(item => {
            const cell = document.createElement('div');
            cell.className = 'fxn-tg-cell';
            cell.innerHTML = `
                <img src="${item.dataUrl}" alt="">
                <button type="button" class="fxn-tg-cell-x" title="Удалить">
                    <span class="material-symbols-rounded">close</span>
                </button>
                <button type="button" class="fxn-tg-cell-menu" title="Ещё">
                    <span class="material-symbols-rounded">more_vert</span>
                </button>`;
            cell.querySelector('img').addEventListener('click', () => openViewer(item.dataUrl));
            cell.querySelector('.fxn-tg-cell-x').addEventListener('click', (e) => {
                e.stopPropagation();
                basket = basket.filter(b => b.id !== item.id);
                if (!basket.length) { closeModal(); return; }
                renderGrid();
            });
            cell.querySelector('.fxn-tg-cell-menu').addEventListener('click', (e) => {
                e.stopPropagation();
                openCellMenu(e.currentTarget, item.id);
            });
            grid.appendChild(cell);
        });
    }

    // мини-меню карточки: заменить / редактировать
    function openCellMenu(anchor, id) {
        closeCellMenu();
        const m = document.createElement('div');
        m.className = 'fxn-tg-cellmenu';
        m.innerHTML = `
            <button type="button" data-act="edit"><span class="material-symbols-rounded">edit</span>Редактировать</button>
            <button type="button" data-act="replace"><span class="material-symbols-rounded">find_replace</span>Заменить</button>`;
        document.body.appendChild(m);
        m.style.zIndex = '20000050';
        applyThemeSurface(m);
        const r = anchor.getBoundingClientRect();
        let left = r.right - 180;
        if (left < 10) left = Math.max(10, r.left);
        if (left + 190 > window.innerWidth) left = window.innerWidth - 190;
        m.style.left = left + 'px';
        m.style.top = (r.bottom + 6) + 'px';
        m.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]'); if (!b) return;
            const act = b.getAttribute('data-act');
            closeCellMenu();
            if (act === 'replace') { pendingReplaceId = id; pickFiles(false); }
            if (act === 'edit') { openEditor(id); }
        });
        setTimeout(() => document.addEventListener('mousedown', cellMenuOutside), 0);
    }
    function cellMenuOutside(e) {
        const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (!targetEl?.closest?.('.fxn-tg-cellmenu')) closeCellMenu();
    }
    function closeCellMenu() {
        document.removeEventListener('mousedown', cellMenuOutside);
        document.querySelectorAll('.fxn-tg-cellmenu').forEach(el => el.remove());
    }

    // простой просмотр одной картинки
    function openViewer(dataUrl) {
        const v = document.createElement('div');
        v.className = 'fxn-tg-viewer';
        v.innerHTML = `<img src="${dataUrl}" alt="">`;
        v.addEventListener('click', () => { v.classList.remove('open'); setTimeout(() => v.remove(), 150); });
        document.body.appendChild(v);
        requestAnimationFrame(() => v.classList.add('open'));
    }

    // ───────────────────────── редактор (рисование + обрезка) ─────────────────────────

    function openEditor(id) {
        const item = basket.find(b => b.id === id);
        if (!item) return;

        const ov = document.createElement('div');
        ov.className = 'fxn-ed-overlay';
        ov.innerHTML = `
            <div class="fxn-ed">
                <div class="fxn-ed-toolbar">
                    <div class="fxn-ed-tools">
                        <button class="fxn-ed-tool active" data-tool="pen" title="Карандаш"><span class="material-symbols-rounded">edit</span></button>
                        <button class="fxn-ed-tool" data-tool="eraser" title="Ластик"><span class="material-symbols-rounded">ink_eraser</span></button>
                        <button class="fxn-ed-tool" data-tool="crop" title="Обрезка"><span class="material-symbols-rounded">crop</span></button>
                    </div>
                    <div class="fxn-ed-colors" id="fxnEdColors"></div>
                    <div class="fxn-ed-size">
                        <span class="material-symbols-rounded">line_weight</span>
                        <input type="range" id="fxnEdSize" min="2" max="40" value="6">
                    </div>
                    <div class="fxn-ed-actions">
                        <button class="fxn-ed-mini" data-act="undo" title="Отменить"><span class="material-symbols-rounded">undo</span></button>
                        <button class="fxn-ed-apply-crop" data-act="applycrop" style="display:none">Обрезать</button>
                        <button class="fxn-ed-cancel" data-act="cancel">Отмена</button>
                        <button class="fxn-ed-save" data-act="save">Готово</button>
                    </div>
                </div>
                <div class="fxn-ed-stage" id="fxnEdStage">
                    <canvas id="fxnEdCanvas"></canvas>
                    <div class="fxn-ed-crop" id="fxnEdCrop" style="display:none"></div>
                </div>
            </div>`;
        document.body.appendChild(ov);
        applyThemeSurface(ov.querySelector('.fxn-ed'));
        requestAnimationFrame(() => ov.classList.add('open'));

        const canvas = ov.querySelector('#fxnEdCanvas');
        const ctx = canvas.getContext('2d');
        const stage = ov.querySelector('#fxnEdStage');
        const cropBox = ov.querySelector('#fxnEdCrop');
        const PALETTE = ['#ffffff', '#000000', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#bf5af2'];

        let tool = 'pen';
        let color = '#ff3b30';
        let size = 6;
        let drawing = false;
        let lastX = 0, lastY = 0;
        const history = [];

        // палитра
        const colorsWrap = ov.querySelector('#fxnEdColors');
        PALETTE.forEach((c, i) => {
            const sw = document.createElement('button');
            sw.className = 'fxn-ed-color' + (c === color ? ' active' : '');
            sw.style.background = c;
            sw.addEventListener('click', () => {
                color = c;
                colorsWrap.querySelectorAll('.fxn-ed-color').forEach(x => x.classList.remove('active'));
                sw.classList.add('active');
                if (tool === 'eraser') setTool('pen');
            });
            colorsWrap.appendChild(sw);
        });

        // Двухслойная модель, как в Telegram:
        //   baseCanvas  - оригинал (после обрезки), не трогается кистью;
        //   drawCanvas  - прозрачный слой только с пользовательскими штрихами;
        //   canvas      - то, что видно: композит base + draw.
        // Ластик стирает с drawCanvas (destination-out) → проявляется оригинал,
        // а НЕ чёрный/прозрачный провал.
        const baseCanvas = document.createElement('canvas');
        const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
        const drawCanvas = document.createElement('canvas');
        const drawCtx = drawCanvas.getContext('2d', { willReadFrequently: true });

        function composite() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(baseCanvas, 0, 0);
            ctx.drawImage(drawCanvas, 0, 0);
        }

        // загрузка изображения (с ограничением размера для производительности)
        const baseImg = new Image();
        baseImg.onload = () => {
            const maxDim = 1400;
            let w = baseImg.naturalWidth, h = baseImg.naturalHeight;
            const scale = Math.min(1, maxDim / Math.max(w, h));
            w = Math.round(w * scale); h = Math.round(h * scale);
            canvas.width = w; canvas.height = h;
            baseCanvas.width = w; baseCanvas.height = h;
            drawCanvas.width = w; drawCanvas.height = h;
            fitStage();
            baseCtx.drawImage(baseImg, 0, 0, w, h);
            composite();
            pushHistory();
        };
        baseImg.src = item.dataUrl;

        function fitStage() {
            // вписываем канвас в доступную область, сохраняя пропорции
            const availW = stage.clientWidth - 24;
            const availH = stage.clientHeight - 24;
            const r = Math.min(availW / canvas.width, availH / canvas.height, 1);
            canvas.style.width = Math.round(canvas.width * r) + 'px';
            canvas.style.height = Math.round(canvas.height * r) + 'px';
        }
        window.addEventListener('resize', fitStage);

        function pushHistory() {
            try {
                history.push({
                    base: baseCtx.getImageData(0, 0, baseCanvas.width, baseCanvas.height),
                    draw: drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height),
                    w: canvas.width, h: canvas.height
                });
            } catch (e) {}
            if (history.length > 20) history.shift();
        }
        function undo() {
            if (history.length <= 1) return;
            history.pop();
            const s = history[history.length - 1];
            canvas.width = s.w; canvas.height = s.h;
            baseCanvas.width = s.w; baseCanvas.height = s.h;
            drawCanvas.width = s.w; drawCanvas.height = s.h;
            baseCtx.putImageData(s.base, 0, 0);
            drawCtx.putImageData(s.draw, 0, 0);
            composite();
            fitStage();
        }

        // координаты с учётом масштаба отображения
        function pos(e) {
            const rect = canvas.getBoundingClientRect();
            const sx = canvas.width / rect.width;
            const sy = canvas.height / rect.height;
            const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
            const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
            return { x: cx * sx, y: cy * sy };
        }

        function startDraw(e) {
            if (tool === 'crop') return;
            if (e.button !== undefined && e.button !== 0) return; // только ЛКМ
            drawing = true;
            const p = pos(e);
            lastX = p.x; lastY = p.y;
            drawCtx.lineCap = 'round'; drawCtx.lineJoin = 'round';
            e.preventDefault();
        }
        function moveDraw(e) {
            if (!drawing) return;
            const p = pos(e);
            drawCtx.lineWidth = (tool === 'eraser' ? size * 2 : size);
            if (tool === 'eraser') {
                // стираем ТОЛЬКО пользовательские штрихи со слоя draw -
                // под ними проявляется оригинал из baseCanvas (не чёрный!)
                drawCtx.globalCompositeOperation = 'destination-out';
                drawCtx.strokeStyle = 'rgba(0,0,0,1)';
            } else {
                drawCtx.globalCompositeOperation = 'source-over';
                drawCtx.strokeStyle = color;
            }
            drawCtx.beginPath();
            drawCtx.moveTo(lastX, lastY);
            drawCtx.lineTo(p.x, p.y);
            drawCtx.stroke();
            lastX = p.x; lastY = p.y;
            composite();
            e.preventDefault();
        }
        function endDraw() {
            if (!drawing) return;
            drawing = false;
            drawCtx.globalCompositeOperation = 'source-over';
            pushHistory();
        }
        canvas.addEventListener('mousedown', startDraw);
        canvas.addEventListener('mousemove', moveDraw);
        window.addEventListener('mouseup', endDraw);
        canvas.addEventListener('touchstart', startDraw, { passive: false });
        canvas.addEventListener('touchmove', moveDraw, { passive: false });
        canvas.addEventListener('touchend', endDraw);

        // тулы
        function setTool(t) {
            tool = t;
            ov.querySelectorAll('.fxn-ed-tool').forEach(x => x.classList.toggle('active', x.dataset.tool === t));
            const applyCropBtn = ov.querySelector('.fxn-ed-apply-crop');
            if (t === 'crop') { enterCrop(); applyCropBtn.style.display = ''; }
            else { exitCrop(); applyCropBtn.style.display = 'none'; }
        }
        ov.querySelectorAll('.fxn-ed-tool').forEach(b => {
            b.addEventListener('click', () => setTool(b.dataset.tool));
        });
        ov.querySelector('#fxnEdSize').addEventListener('input', (e) => { size = +e.target.value; });

        // ── обрезка (как в мессенджерах: 4 угла + 4 стороны + перенос) ──
        // crop хранится в координатах ОТНОСИТЕЛЬНО canvas (px на экране), а не stage,
        // чтобы рамка всегда лежала ровно поверх картинки.
        let crop = null;          // { x, y, w, h } в экранных px относительно canvas
        let cropDrag = null;

        // геометрия canvas относительно stage (для позиционирования рамки)
        function canvasOffset() {
            const r = canvas.getBoundingClientRect();
            const s = stage.getBoundingClientRect();
            return { left: r.left - s.left, top: r.top - s.top, w: r.width, h: r.height };
        }

        function enterCrop() {
            const o = canvasOffset();
            const w = o.w * 0.8, h = o.h * 0.8;
            crop = { x: (o.w - w) / 2, y: (o.h - h) / 2, w, h };
            drawCrop();
            cropBox.style.display = '';
        }
        function exitCrop() { cropBox.style.display = 'none'; crop = null; }

        function drawCrop() {
            if (!crop) return;
            const o = canvasOffset();
            // позиция рамки = смещение canvas в stage + crop (в координатах canvas)
            cropBox.style.left = (o.left + crop.x) + 'px';
            cropBox.style.top = (o.top + crop.y) + 'px';
            cropBox.style.width = crop.w + 'px';
            cropBox.style.height = crop.h + 'px';
        }

        // ручки: 4 угла + 4 стороны + центральная зона переноса
        cropBox.innerHTML = `
            <span class="fxn-ed-h fxn-ed-h-nw" data-h="nw"></span>
            <span class="fxn-ed-h fxn-ed-h-ne" data-h="ne"></span>
            <span class="fxn-ed-h fxn-ed-h-sw" data-h="sw"></span>
            <span class="fxn-ed-h fxn-ed-h-se" data-h="se"></span>
            <span class="fxn-ed-e fxn-ed-e-n" data-h="n"></span>
            <span class="fxn-ed-e fxn-ed-e-s" data-h="s"></span>
            <span class="fxn-ed-e fxn-ed-e-w" data-h="w"></span>
            <span class="fxn-ed-e fxn-ed-e-e" data-h="e"></span>`;

        cropBox.addEventListener('mousedown', (e) => {
            const mode = e.target.dataset.h || 'move';
            cropDrag = { sx: e.clientX, sy: e.clientY, mode, ox: crop.x, oy: crop.y, ow: crop.w, oh: crop.h };
            e.preventDefault(); e.stopPropagation();
        });

        function cropMove(e) {
            if (!cropDrag) return;
            const o = canvasOffset();
            const MIN = 24;
            let dx = e.clientX - cropDrag.sx, dy = e.clientY - cropDrag.sy;
            let { ox, oy, ow, oh, mode } = cropDrag;

            // правый/нижний край = ox+ow / oy+oh; ограничиваем в пределах canvas [0..o.w/o.h]
            let x = ox, y = oy, w = ow, h = oh;

            if (mode === 'move') {
                x = Math.max(0, Math.min(ox + dx, o.w - ow));
                y = Math.max(0, Math.min(oy + dy, o.h - oh));
            } else {
                const left = mode.includes('w');
                const right = mode.includes('e');
                const top = mode.includes('n');
                const bottom = mode.includes('s');
                if (left)   { x = Math.min(ox + dx, ox + ow - MIN); x = Math.max(0, x); w = ow + (ox - x); }
                if (right)  { w = Math.max(MIN, Math.min(ow + dx, o.w - ox)); }
                if (top)    { y = Math.min(oy + dy, oy + oh - MIN); y = Math.max(0, y); h = oh + (oy - y); }
                if (bottom) { h = Math.max(MIN, Math.min(oh + dy, o.h - oy)); }
            }
            crop = { x, y, w, h };
            drawCrop();
        }
        window.addEventListener('mousemove', cropMove);
        window.addEventListener('mouseup', () => { cropDrag = null; });

        // применяет рамку к картинке. silent=true - не переключать инструмент (для save)
        function applyCrop(silent) {
            if (!crop) return false;
            const o = canvasOffset();
            const relX = crop.x / o.w, relY = crop.y / o.h;
            const relW = crop.w / o.w, relH = crop.h / o.h;
            const sx = Math.max(0, Math.round(relX * canvas.width));
            const sy = Math.max(0, Math.round(relY * canvas.height));
            const sw = Math.max(1, Math.round(relW * canvas.width));
            const sh = Math.max(1, Math.round(relH * canvas.height));
            composite(); // свести base+draw
            const tmp = document.createElement('canvas');
            tmp.width = sw; tmp.height = sh;
            tmp.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            canvas.width = sw; canvas.height = sh;
            baseCanvas.width = sw; baseCanvas.height = sh;
            drawCanvas.width = sw; drawCanvas.height = sh;
            baseCtx.drawImage(tmp, 0, 0);
            drawCtx.clearRect(0, 0, sw, sh);
            composite();
            fitStage();
            pushHistory();
            if (!silent) setTool('pen');
            else exitCrop();
            return true;
        }

        // действия тулбара
        ov.querySelector('.fxn-ed-actions').addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]'); if (!b) return;
            const act = b.getAttribute('data-act');
            if (act === 'undo') undo();
            if (act === 'applycrop') applyCrop(false);
            if (act === 'cancel') closeEditor();
            if (act === 'save') {
                // если активен инструмент обрезки и рамка стоит - применяем её
                if (tool === 'crop' && crop) applyCrop(true);
                composite();
                item.dataUrl = canvas.toDataURL('image/png');
                renderGrid();
                closeEditor();
            }
        });

        function edEsc(ev) { if (ev.key === 'Escape') closeEditor(); }
        document.addEventListener('keydown', edEsc);
        function closeEditor() {
            window.removeEventListener('resize', fitStage);
            window.removeEventListener('mousemove', cropMove);
            document.removeEventListener('keydown', edEsc);
            ov.classList.remove('open');
            setTimeout(() => ov.remove(), 150);
        }
    }

    // ───────────────────────── отправка с оптимистичными пузырями ─────────────────────────

    // имя своего аккаунта (для «родного» вида пузыря)
    function getOwnUser() {
        const el = document.querySelector('.user-link-name');
        return { name: el ? el.textContent.trim() : '' };
    }

    // FIX 2.8.1: надёжная отправка одного сообщения в background с таймаутом и ретраем.
    // В MV3 service worker может «уснуть» (~30 c простоя) ровно между отправкой и
    // ответом - тогда sendMessage зависает и спиннер крутится ВЕЧНО. Здесь мы
    // ограничиваем ожидание, при таймауте/обрыве будим воркер и повторяем.
    function sendMessageWithTimeout(msg, timeoutMs) {
        return new Promise((resolve) => {
            let done = false;
            const timer = setTimeout(() => {
                if (done) return;
                done = true;
                resolve({ ok: false, error: 'timeout', _timeout: true });
            }, timeoutMs);
            try {
                chrome.runtime.sendMessage(msg, (resp) => {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    if (chrome.runtime.lastError) {
                        resolve({ ok: false, error: chrome.runtime.lastError.message || 'port closed', _disconnected: true });
                    } else {
                        resolve(resp || { ok: false, error: 'empty response', _empty: true });
                    }
                });
            } catch (e) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                resolve({ ok: false, error: e.message, _threw: true });
            }
        });
    }

    async function sendImageReliable(payload) {
        // до 3 попыток: первый таймаут часто = спящий воркер, который как раз
        // просыпается от нашего же сообщения, поэтому вторая попытка обычно проходит.
        const TIMEOUTS = [20000, 25000, 30000];
        let last = null;
        for (let attempt = 0; attempt < TIMEOUTS.length; attempt++) {
            const resp = await sendMessageWithTimeout(payload, TIMEOUTS[attempt]);
            last = resp;
            if (resp && resp.ok) return resp;
            // повторяем только при «инфраструктурных» сбоях (воркер уснул/обрыв порта),
            // но НЕ при явной ошибке самого FunPay (там ретрай бессмысленен).
            if (!(resp && (resp._timeout || resp._disconnected || resp._empty))) return resp;
            await new Promise(r => setTimeout(r, 400));
        }
        return last || { ok: false, error: 'не удалось связаться с фоновым процессом' };
    }

    function getPageCsrfToken() {
        try {
            const raw = document.body && document.body.dataset && document.body.dataset.appData;
            if (raw) {
                const p = JSON.parse(raw);
                const d = Array.isArray(p) ? p[0] : p;
                return d && d['csrf-token'] ? d['csrf-token'] : null;
            }
        } catch (_) {}
        return null;
    }

    async function sendChatImageDirect(chatId, dataUrl) {
        const csrfToken = getPageCsrfToken();
        if (!csrfToken) throw new Error('Не найден CSRF-токен');

        const blob = await (await fetch(dataUrl)).blob();
        const fd = new FormData();
        fd.append('file', new File([blob], 'image.png', { type: blob.type || 'image/png' }));
        fd.append('file_id', '0');

        const upRes = await fetch('https://funpay.com/file/addChatImage', {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            body: fd
        });
        if (!upRes.ok) throw new Error(`HTTP ${upRes.status} при загрузке`);
        const upJson = await upRes.json().catch(() => ({}));
        const fileId = upJson.fileId;
        if (!fileId) throw new Error(upJson.msg || 'Не получен ID файла');

        const payload = {
            objects: JSON.stringify([{ type: 'chat_node', id: String(chatId), tag: '00000000', data: { node: String(chatId), last_message: -1, content: '' } }]),
            request: JSON.stringify({ action: 'chat_message', data: { node: String(chatId), last_message: -1, content: '', image_id: fileId } }),
            csrf_token: csrfToken
        };

        const runnerRes = await fetch('https://funpay.com/runner/', {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: new URLSearchParams(payload)
        });

        const runnerJson = await runnerRes.json().catch(() => null);
        if (!runnerRes.ok || runnerJson?.error) {
            throw new Error(runnerJson?.msg || runnerJson?.error || `HTTP ${runnerRes.status}`);
        }
        return { ok: true, fileId };
    }

    async function sendChatTextDirect(chatId, text) {
        const csrfToken = getPageCsrfToken();
        if (!csrfToken) throw new Error('Не найден CSRF-токен');

        const payload = {
            objects: JSON.stringify([{ type: 'chat_node', id: String(chatId), tag: '00000000', data: { node: String(chatId), last_message: -1, content: '' } }]),
            request: JSON.stringify({ action: 'chat_message', data: { node: String(chatId), last_message: -1, content: text } }),
            csrf_token: csrfToken
        };

        const runnerRes = await fetch('https://funpay.com/runner/', {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: new URLSearchParams(payload)
        });

        const runnerJson = await runnerRes.json().catch(() => null);
        if (!runnerRes.ok || runnerJson?.error) {
            throw new Error(runnerJson?.msg || runnerJson?.error || `HTTP ${runnerRes.status}`);
        }
        return { ok: true };
    }

    async function doSend() {
        if (!modalEl) return;
        const text = (modalEl.querySelector('#fxnTgMsg').value || '').trim();
        const imgs = basket.slice();
        if (!imgs.length) { closeModal(); return; }

        const { chatId, chatName } = getChatContext();
        if (!chatId) { notify('Не удалось определить чат для отправки.', true); return; }

        // если подпись пустая - НЕ дублируем то, что уже в поле ввода (его отправит сам пользователь);
        // но если пользователь оставил подпись в модалке - используем её.
        // показываем ОДИН сгруппированный пузырь со всеми картинками + подписью
        const group = addPendingGroup(imgs.map(i => i.dataUrl), text);
        closeModal({ sent: true });
        basket = [];

        try {
            const pageCsrfToken = getPageCsrfToken();
            for (let i = 0; i < imgs.length; i++) {
                let sent = false;
                try {
                    const directRes = await sendChatImageDirect(chatId, imgs[i].dataUrl);
                    if (directRes && directRes.ok) sent = true;
                } catch (dirErr) {
                    console.warn('[Foxen] Прямая отправка скриншота не удалась, пробуем через background:', dirErr.message);
                }

                if (sent) {
                    markTileSent(group, i);
                } else {
                    const resp = await sendImageReliable({
                        action: 'fxnSendImage', chatId, dataUrl: imgs[i].dataUrl, chatName, csrfToken: pageCsrfToken
                    });
                    if (resp && resp.ok) {
                        markTileSent(group, i);
                    } else {
                        markTileError(group, i);
                        notify('Не удалось отправить изображение: ' + ((resp && resp.error) || 'ошибка'), true);
                    }
                }
                await new Promise(r => setTimeout(r, 250));
            }
            if (text) {
                let textSent = false;
                try {
                    const dirTextRes = await sendChatTextDirect(chatId, text);
                    if (dirTextRes && dirTextRes.ok) textSent = true;
                } catch (_) {}
                if (!textSent) {
                    await sendImageReliable({ action: 'fxnSendChatText', chatId, text, csrfToken: pageCsrfToken });
                }
            }
        } catch (e) {
            console.error('Foxen: ошибка отправки', e);
            notify('Ошибка при отправке: ' + e.message, true);
        } finally {
            // FIX 2.8.1: временный пузырь снимаем ВСЕГДА (даже при исключении),
            // чтобы спиннер никогда не «завис» навсегда. FunPay сам дорисует
            // реальные сообщения; уже отправленные не теряются.
            finishPendingGroup(group);
        }
    }

    // создаёт ОДИН сгруппированный пузырь (как родное сообщение FunPay):
    // имя автора + мозаика картинок + подпись. Ширина - как у обычного сообщения.
    function addPendingGroup(dataUrls, caption) {
        const list = document.querySelector('.chat-message-list');
        if (!list) return null;
        const own = getOwnUser();
        const n = dataUrls.length;
        const cols = n === 1 ? 1 : (n === 2 ? 2 : (n <= 4 ? 2 : 3));

        const tiles = dataUrls.map((u, idx) => `
            <span class="fxn-pending-tile" data-i="${idx}">
                <img src="${u}" alt="">
                <span class="fxn-pending-spinner"><span class="fxn-spin"></span></span>
            </span>`).join('');

        const wrap = document.createElement('div');
        wrap.className = 'chat-msg-item chat-msg-with-head fxn-pending-bubble';
        wrap.innerHTML = `
            <div class="chat-message">
                <div class="media-user-name">
                    <span class="chat-msg-author-link">${escapeText(own.name || 'Вы')}</span>
                    <div class="chat-msg-date">отправка…</div>
                </div>
                <div class="chat-msg-body">
                    <div class="chat-msg-text">
                        <span class="fxn-pending-mosaic" style="--cols:${cols}" data-count="${n}">${tiles}</span>
                        ${caption ? `<span class="fxn-pending-caption">${escapeText(caption)}</span>` : ''}
                    </div>
                </div>
            </div>`;
        list.appendChild(wrap);
        list.scrollTop = list.scrollHeight;
        return wrap;
    }
    function escapeText(s) {
        return (s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function markTileSent(group, i) {
        const t = group && group.querySelector(`.fxn-pending-tile[data-i="${i}"] .fxn-pending-spinner`);
        if (t) { t.classList.add('fxn-pending-tile-done'); }
    }
    function markTileError(group, i) {
        const t = group && group.querySelector(`.fxn-pending-tile[data-i="${i}"] .fxn-pending-spinner`);
        if (t) t.innerHTML = '<span class="material-symbols-rounded fxn-pending-err">error</span>';
    }
    function finishPendingGroup(group) {
        // FunPay сам дорисует настоящие сообщения; временный пузырь убираем с фейдом
        if (!group) return;
        group.classList.add('fxn-pending-done');
        setTimeout(() => group.remove(), 500);
    }

    // ───────────── подмена нативной скрепки ─────────────

    function installButton() {
        if (!document.querySelector('.chat-form-input')) return;
        if (document.querySelector('.fxn-attach-btn')) return;
        const nativeAttach = document.querySelector(
            '.chat-form .chat-form-attach:not(.fxn-chat-translate-cell):not(.fxn-ai-toggle-cell):not(.fxn-tpl-popover-cell) .chat-btn-image:not(.fxn-attach-btn):not(.fxn-chat-translate-btn):not(.fxn-ai-toggle-btn):not(#aiModeToggleBtn):not(.fxn-tpl-popover-btn)'
        );
        if (!nativeAttach) return;

        const ourBtn = document.createElement('button');
        ourBtn.type = 'button';
        ourBtn.className = 'btn btn-default chat-btn-image fxn-attach-btn';
        ourBtn.title = 'Прикрепить изображения';
        ourBtn.innerHTML = `<span class="material-symbols-rounded">${BTN_ICON}</span>`;
        ourBtn.addEventListener('click', (e) => { e.preventDefault(); pickFiles(true); });

        nativeAttach.parentNode.insertBefore(ourBtn, nativeAttach);
        nativeAttach.classList.add('fxn-native-attach-hidden');
        nativeAttach.hidden = true;
    }

    function syncNativeVisibility() {
        const our = document.querySelector('.fxn-attach-btn');
        const native = document.querySelector('.chat-form .chat-form-attach:not(.fxn-chat-translate-cell):not(.fxn-ai-toggle-cell):not(.fxn-tpl-popover-cell) .chat-btn-image:not(.fxn-attach-btn):not(.fxn-chat-translate-btn):not(.fxn-ai-toggle-btn):not(#aiModeToggleBtn):not(.fxn-tpl-popover-btn)');
        if (!native) return;
        const ourHidden = our ? getComputedStyle(our).display === 'none' : true;
        native.classList.toggle('fxn-native-attach-hidden', !ourHidden);
        native.hidden = !ourHidden;
    }

    function init() { installButton(); syncNativeVisibility(); installPasteAndDrop(); }

    // ───────────── перехват вставки и перетаскивания изображений ─────────────

    let pasteDropInstalled = false;
    function installPasteAndDrop() {
        if (pasteDropInstalled) return;
        pasteDropInstalled = true;

        // Ctrl+V: ловим картинки из буфера ДО того, как FunPay покажет своё меню.
        document.addEventListener('paste', (e) => {
            // работаем только когда открыт чат (есть поле ввода)
            if (!document.querySelector('.chat-form-input')) return;
            const items = e.clipboardData && e.clipboardData.items;
            if (!items) return;
            const files = [];
            for (const it of items) {
                if (it.kind === 'file' && it.type.startsWith('image/')) {
                    const f = it.getAsFile(); if (f) files.push(f);
                }
            }
            if (files.length) {
                e.preventDefault();
                e.stopPropagation();
                addFiles(files);  // добавит в текущий альбом или откроет меню
            }
        }, true); // capture - раньше обработчиков FunPay

        // Drag&Drop картинок в область чата
        const chatArea = document.querySelector('.chat') || document.body;
        const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
        ['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            if (!document.querySelector('.chat-form-input')) return;
            stop(e);
            document.body.classList.add('fxn-dnd-active');
        }, true));
        document.addEventListener('dragleave', (e) => {
            if (e.relatedTarget === null) document.body.classList.remove('fxn-dnd-active');
        }, true);
        document.addEventListener('drop', (e) => {
            if (!document.querySelector('.chat-form-input')) return;
            const dt = e.dataTransfer;
            if (!dt || !dt.files || !dt.files.length) return;
            const imgs = Array.from(dt.files).filter(f => f.type.startsWith('image/'));
            if (!imgs.length) return;
            stop(e);
            document.body.classList.remove('fxn-dnd-active');
            addFiles(imgs);
        }, true);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    const root = document.querySelector('.js-main-chat') || document.body;
    new MutationObserver(() => {
        if (document.querySelector('.chat-form-input') && !document.querySelector('.fxn-attach-btn')) installButton();
        syncNativeVisibility();
    }).observe(root, { childList: true, subtree: true });

})();
