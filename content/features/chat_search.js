// content/features/chat_search.js
// =============================================================================
// FPT - ПОИСК СООБЩЕНИЙ В ЧАТЕ (телеграм-стиль)
//
// Кнопка-лупа в шапке диалога рядом с «Включены оповещения». По клику включает
// строку поиска ПО ТЕКУЩЕМУ ЧАТУ: подсвечивает совпадения в ленте, показывает
// счётчик «3 / 12», стрелки вверх/вниз для перехода между совпадениями.
//
// Поиск идёт ТОЛЬКО по уже загруженным сообщениям текущего чата (надёжно,
// без обращений к серверу). Всё клиентское, с дебаунсом ввода.
// =============================================================================

(function () {
    'use strict';

    let inChatActive = false;
    let inChatMatches = [];
    let inChatIndex = -1;

    // ───────────────────────── утилиты ─────────────────────────

    function debounce(fn, ms) {
        let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
    }
    function norm(s) { return (s || '').toLowerCase().replace(/\u0451/g, '\u0435'); } // ё→е

    function getMessageNodes() {
        const list = document.querySelector('.chat-message-list');
        if (!list) return [];
        return Array.from(list.querySelectorAll('.chat-msg-item'));
    }
    function messageText(item) {
        const t = item.querySelector('.chat-msg-text');
        if (!t) return '';
        // только текст, без картинок
        return t.textContent.replace(/[\u200b-\u200d\uFEFF]/g, '').trim();
    }

    // ───────────────────────── 1. ПОИСК В ШАПКЕ ─────────────────────────

    function installHeaderButton() {
        const controls = document.querySelector('.chat-header-controls');
        if (!controls) return;
        if (controls.closest('.chat-promo')) return;
        if (controls.querySelector('.fxn-search-toggle')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-info-icon btn-info-sm btn-gray fxn-search-toggle';
        btn.title = 'Поиск по чату';
        btn.innerHTML = '<span class="material-symbols-rounded">search</span>';
        btn.addEventListener('click', toggleInChatSearch);

        // вставляем перед контейнером оповещений (слева от него)
        const notice = controls.querySelector('.notice-button-container');
        if (notice) controls.insertBefore(btn, notice);
        else controls.insertBefore(btn, controls.firstChild);

    }

    function toggleInChatSearch() {
        if (inChatActive) { closeInChatSearch(); return; }
        const header = document.querySelector('.chat-header');
        if (!header) return;
        inChatActive = true;

        const bar = document.createElement('div');
        bar.className = 'fxn-inchat-search';
        bar.innerHTML = `
            <span class="material-symbols-rounded fxn-ics-ico">search</span>
            <input type="text" class="fxn-ics-input" placeholder="Поиск по этому чату...">
            <span class="fxn-ics-count"></span>
            <button class="fxn-ics-nav" data-d="-1" title="Предыдущее"><span class="material-symbols-rounded">keyboard_arrow_up</span></button>
            <button class="fxn-ics-nav" data-d="1" title="Следующее"><span class="material-symbols-rounded">keyboard_arrow_down</span></button>
            <button class="fxn-ics-close" title="Закрыть"><span class="material-symbols-rounded">close</span></button>`;
        header.insertAdjacentElement('afterend', bar);
        requestAnimationFrame(() => bar.classList.add('open'));

        const input = bar.querySelector('.fxn-ics-input');
        input.addEventListener('input', debounce(() => runInChatSearch(input.value), 160));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); stepMatch(e.shiftKey ? -1 : 1); }
            if (e.key === 'Escape') closeInChatSearch();
        });
        bar.querySelectorAll('.fxn-ics-nav').forEach(b =>
            b.addEventListener('click', () => stepMatch(+b.dataset.d)));
        bar.querySelector('.fxn-ics-close').addEventListener('click', closeInChatSearch);
        input.focus();
        document.querySelector('.fxn-search-toggle')?.classList.add('active');
    }

    function runInChatSearch(q) {
        clearInChatHighlights();
        inChatMatches = []; inChatIndex = -1;
        const query = norm(q.trim());
        const bar = document.querySelector('.fxn-inchat-search');
        const countEl = bar && bar.querySelector('.fxn-ics-count');
        if (!query) { if (countEl) countEl.textContent = ''; return; }

        getMessageNodes().forEach(item => {
            const txt = messageText(item);
            if (txt && norm(txt).includes(query)) {
                item.classList.add('fxn-ics-hit');
                inChatMatches.push(item);
            }
        });
        if (countEl) countEl.textContent = inChatMatches.length ? `1 / ${inChatMatches.length}` : 'нет';
        if (inChatMatches.length) { inChatIndex = 0; focusMatch(); }
    }

    function stepMatch(dir) {
        if (!inChatMatches.length) return;
        inChatIndex = (inChatIndex + dir + inChatMatches.length) % inChatMatches.length;
        focusMatch();
    }
    function focusMatch() {
        const bar = document.querySelector('.fxn-inchat-search');
        const countEl = bar && bar.querySelector('.fxn-ics-count');
        inChatMatches.forEach(m => m.classList.remove('fxn-ics-current'));
        const cur = inChatMatches[inChatIndex];
        if (!cur) return;
        cur.classList.add('fxn-ics-current');
        cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (countEl) countEl.textContent = `${inChatIndex + 1} / ${inChatMatches.length}`;
    }
    function clearInChatHighlights() {
        document.querySelectorAll('.fxn-ics-hit,.fxn-ics-current')
            .forEach(m => m.classList.remove('fxn-ics-hit', 'fxn-ics-current'));
    }
    function closeInChatSearch() {
        inChatActive = false;
        clearInChatHighlights();
        const bar = document.querySelector('.fxn-inchat-search');
        if (bar) { bar.classList.remove('open'); setTimeout(() => bar.remove(), 160); }
        document.querySelector('.fxn-search-toggle')?.classList.remove('active');
    }

    // ───────────────────────── init ─────────────────────────

    function normalizeNoticeButton() {
        const notices = document.querySelectorAll('.chat-header-controls .notice-button-container');
        notices.forEach(notice => {
            const brs = notice.querySelectorAll('br');
            if (brs.length) {
                brs.forEach(br => br.replaceWith(document.createTextNode(' ')));
            }
            const text = (notice.textContent || '').replace(/\s+/g, ' ').trim();
            if (text) {
                notice.setAttribute('data-fp-tooltip', text);
                notice.title = text;
                notice.classList.add('fp-tooltip-host');
                const btn = notice.querySelector('button, .btn');
                if (btn) {
                    btn.title = text;
                    btn.setAttribute('data-fp-tooltip', text);
                }
            }
            if (!notice._fxnBound) {
                notice._fxnBound = true;
                notice.addEventListener('click', () => {
                    setTimeout(normalizeNoticeButton, 200);
                });
            }
        });
    }

    function tick() {
        installHeaderButton();
        normalizeNoticeButton();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
    else tick();

    const root = document.querySelector('.js-main-chat') || document.body;
    new MutationObserver(debounce(tick, 120)).observe(root, { childList: true, subtree: true });

})();
