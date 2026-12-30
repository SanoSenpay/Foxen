// content/features/feature_registry.js
// =============================================================================
// FPT FEATURE REGISTRY - каталог ФОРС-ЭЛЕМЕНТОВ, которые расширение само внедряет
// на страницы FunPay. Каждый selector и каждый preview сверены с реальным кодом
// модулей в content/features/* и их CSS в css/*.
//
// ПРАВИЛА:
//   1. Только то, что расширение реально вставляет в DOM и что иначе никак не
//      отключить. Никаких выдуманных функций.
//   2. НЕ включаем то, у чего уже есть свой переключатель в других вкладках
//      (тема, авто-поднятие, копилки, авто-ответы, эффекты курсора, метка рядом
//      с ником, значки заказов и т.п.).
//   3. preview - ЧЕСТНАЯ мини-копия реального элемента: тот же текст, та же
//      иконка, те же цвета/форма, что и в живом элементе.
//
// preview.html может содержать токен {{MAGIC_ICON}} - он будет заменён на
// реальный путь к иконке icons/magic.png (как в живой кнопке ИИ в чате).
//
// Отключённые элементы хранятся в foxenDisabledFeatures: string[].
// =============================================================================

const FPT_FEATURE_REGISTRY = [
    // ───────────── Шапка сайта ─────────────
    {
        id: 'rmthub_seller_search',
        label: 'Поиск продавца на RMTHub',
        desc: 'Поле в верхней панели сайта (плейсхолдер «Продавец») с кнопкой-иконкой пользователя - ищет профиль продавца по точному нику на RMTHub.',
        group: 'Шапка сайта',
        selector: '#fp-rmthub-form, .fp-rmthub-form, #header .navbar-form.fp-rmthub-form, .fxn-nav-search-popover #fp-rmthub-form, #fp-rmthub-drop',
        preview: { kind: 'html', html: '<div class="fxn-pv-rmthub"><span>Продавец</span> <span class="fxn-pv-rmthub-ico">👤</span></div>' }
    },
    // ───────────── Профиль пользователя ─────────────
    {
        id: 'rmthub_profile_banner',
        label: 'Баннер RMT Hub в профиле',
        desc: 'Красивая кнопка под аватаркой в чужих профилях, открывающая развернутую статистику по продавцу (выручка, отзывы, топ игр).',
        group: 'Профиль продавца',
        selector: '.fxn-rmth-banner',
        preview: { kind: 'html', html: '<div class="fxn-pv-rmthub" style="justify-content:center; width:100%;"><span>📊 Статистика RMT Hub</span></div>' }
    },
    {
        id: 'profile_descriptions',
        label: 'Кастомный профиль и баннер',
        desc: 'Перестройка дизайна профиля (кастомный баннер, карточка, описание и рейтинг). При отключении возвращает стандартный вид профиля FunPay.',
        group: 'Профиль продавца',
        selector: '.fxn-pd',
        preview: { kind: 'html', html: '<div class="fxn-pv-rmthub" style="justify-content:center; width:100%;"><span>📝 Кастомный профиль</span></div>' }
    },
    {
        id: 'profile_raise_all',
        label: 'Кнопка «Поднять все лоты»',
        desc: 'Кнопка на странице собственного профиля, позволяющая автоматически поднять лоты во всех активных разделах.',
        group: 'Профиль продавца',
        selector: '#fxn-raise-all-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-rmthub" style="justify-content:center; width:100%;"><span style="color:#22c55e;">⬆ Поднять все (15)</span></div>' }
    },

    // ───────────── Чат: поле ввода ─────────────
    {
        id: 'chat_custom_attach',
        label: 'Своя кнопка прикрепления фото',
        desc: 'Заменяет нативную скрепку FunPay в чате на кнопку с Material-иконкой. Позволяет выбрать сразу несколько фото и показывает альбом-превью по центру экрана с полем «Сообщение...» (фото отправляются первыми, текст - после).',
        group: 'Чат: поле ввода',
        selector: '.fxn-attach-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-aibtn"><span class="material-symbols-rounded" style="font-size:22px;color:#e9a8ff">attach_file</span></div>' }
    },
    {
        id: 'chat_ai_rewrite_btn',
        label: 'Кнопка ИИ-режима в чате',
        desc: 'Круглая кнопка с фиолетовой иконкой-«волшебством» рядом с кнопкой отправки в чате - включает ИИ-режим (переписывает/генерирует ответ по Enter).',
        group: 'Чат: поле ввода',
        selector: '#aiModeToggleBtn',
        preview: { kind: 'html', html: '<div class="fxn-pv-aibtn"><img src="{{MAGIC_ICON}}" alt="AI"></div>' }
    },
    {
        id: 'chat_reply',
        label: 'Ответы на сообщения',
        desc: 'При наведении на сообщение появляются иконки «перевести» и «ответить». Ответ показывается над полем ввода (как в Telegram), а у пользователей с расширением цитата отображается красивой кликабельной плашкой с переходом к исходному сообщению.',
        group: 'Чат: поле ввода',
        selector: '.fxn-msg-tools, .fxn-reply-bar, .fxn-reply-card',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu"><a>↩ Ответить · 🌐 Перевести</a></div>' }
    },
    {
        id: 'chat_char_counter',
        label: 'Счётчик символов в чате',
        desc: 'Маленькое число в углу поля ввода сообщения - показывает количество введённых символов (становится оранжевым/красным при больших значениях).',
        group: 'Чат: поле ввода',
        selector: '#fp-chat-char-count',
        preview: { kind: 'html', html: '<div class="fxn-pv-charcount-field"><span>сообщение…</span><span class="fxn-pv-charcount">128</span></div>' }
    },
    {
        id: 'profanity_warning',
        label: 'Предупреждение о грубости',
        desc: 'Красная полоса над полем ввода в чате: «Обнаружена грубость! Хотите это исправить с помощью AI?…». Появляется при наличии мата.',
        group: 'Чат: поле ввода',
        selector: '#foxenProfanityWarning',
        preview: { kind: 'html', html: '<div class="fxn-pv-profanity">Обнаружена грубость! Хотите это исправить с помощью AI? Нажмите сюда, чтобы включить AI-режим.</div>' }
    },

    // ───────────── Чат: шапка диалога ─────────────
    {
        id: 'chat_read_all_btn',
        label: 'Кнопка «Прочитать все»',
        desc: 'Круглая кнопка-иконка (галочки) в шапке открытого диалога - помечает все непрочитанные чаты как прочитанные.',
        group: 'Чат: шапка диалога',
        selector: '#foxen-read-all-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-readall" title="Прочитать все"><span class="material-icons">done_all</span></div>' }
    },
    {
        id: 'chat_filter_marked_btn',
        label: 'Переключатель «Только помеченные»',
        desc: 'Тумблер-ползунок в шапке открытого диалога (иконка-ярлык) - оставляет в списке только помеченные чаты. Зелёный во включённом состоянии.',
        group: 'Чат: шапка диалога',
        selector: '#foxen-filter-marked-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-toggle"><span class="fxn-pv-toggle-track"><span class="material-icons">label</span></span></div>' }
    },
    {
        id: 'chat_order_badge',
        label: 'Плашка заказа в боковой панели чата',
        desc: 'Отображает в боковой панели (.chat-detail-list) статус активного заказа, сумму, количество товаров, прямую ссылку на заказ и имя персонажа с кнопкой копирования в 1 клик.',
        group: 'Чат: шапка диалога',
        selector: '.fxn-order-badge-panel',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu" style="border-radius:8px;padding:6px 10px;background:rgba(124,92,255,0.1);border:1px solid rgba(124,92,255,0.3);"><span>📦 #ABC12345 · <span style="color:#22c55e;font-weight:bold;">Оплачен</span></span></div>' }
    },
    {
        id: 'chat_folders',
        label: 'Панель папок чатов слева',
        desc: 'Вертикальная панель папок слева от списка диалогов на странице чата (перетаскивание, ПКМ и кнопка «+»). При отключении панель полностью скрывается и возвращается стандартная ширина чата.',
        group: 'Чат: шапка диалога',
        selector: '#fxnChatFoldersRail, #fxnCfContextMenu, #fxnCfEditorOverlay',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu" style="display:flex;gap:8px;align-items:center;padding:6px 10px;border-radius:8px;"><span>≡ Все</span><span>◷ Заказы</span><span>+</span></div>' }
    },

    // ───────────── Чат: выпадающее меню «⋮» ─────────────
    {
        id: 'chat_menu_buyer_history',
        label: 'Пункт меню «История покупок»',
        desc: 'Пункт в выпадающем меню диалога (⋮) - открывает историю заказов этого покупателя.',
        group: 'Чат: меню диалога',
        selector: '#fp-buyer-hist-menu-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu"><a>📦 История покупок</a></div>' }
    },
    {
        id: 'chat_menu_translate',
        label: 'Пункт меню «Включить перевод»',
        desc: 'Пункт в выпадающем меню диалога (⋮) - включает перевод сообщений в реальном времени.',
        group: 'Чат: меню диалога',
        selector: '#fp-translate-menu-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu"><a>🌐 Включить перевод</a></div>' }
    },
    {
        id: 'chat_menu_export',
        label: 'Пункт меню «Экспортировать чат»',
        desc: 'Пункт в выпадающем меню диалога (⋮) - выгружает переписку в текстовый файл.',
        group: 'Чат: меню диалога',
        selector: '#fp-export-chat-menu-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu"><a>💾 Экспортировать чат</a></div>' }
    },
    {
        id: 'chat_menu_blacklist',
        label: 'Пункт меню «Добавить в ЧС»',
        desc: 'Красный пункт в выпадающем меню диалога (⋮) - добавляет собеседника в чёрный список.',
        group: 'Чат: меню диалога',
        selector: '#fp-blacklist-menu-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu"><a class="fxn-pv-menu-danger">🚫 Добавить в ЧС</a></div>' }
    },

    // ───────────── Редактор лота ─────────────
    {
        id: 'chat_image_generator_btn',
        label: 'Кнопка «Сгенерировать» картинку лота',
        desc: 'Серая кнопка «Сгенерировать» возле поля картинок на странице добавления/редактирования лота - открывает генератор изображения-превью для лота.',
        group: 'Редактор лота',
        selector: '#foxenGenerateImageBtn, .generate-btn-container',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Сгенерировать</div>' }
    },
    {
        id: 'lot_ai_gen_btn',
        label: 'Кнопка «ИИ-генерация» лота',
        desc: 'Кнопка с иконкой-блёстками «ИИ-генерация» рядом с заголовком страницы редактирования лота - открывает ИИ-генератор описания лота.',
        group: 'Редактор лота',
        selector: '#foxen-ai-gen-btn-wrapper',
        preview: { kind: 'html', html: '<div class="fxn-pv-aigen"><svg height="18" viewBox="0 -960 960 960" width="18" fill="currentColor"><path d="m176-120-56-56 301-302-181-45 198-123-17-234 179 151 216-88-87 217 151 178-234-16-124 198-45-181-301 301Zm24-520-80-80 80-80 80 80-80 80Zm520 743-80-80 80-80 80 80-80 80Z"/></svg><span>ИИ-генерация</span></div>' }
    },
    {
        id: 'lot_font_controls',
        label: 'Шрифты и спецсимволы в лоте',
        desc: 'Блок «Шрифт» с выпадающим списком стилизованных шрифтов и кнопкой «Клавиатура» на странице редактирования лота.',
        group: 'Редактор лота',
        selector: '.foxen-font-controls, .foxen-symbols-panel',
        preview: { kind: 'html', html: '<div class="fxn-pv-fontblock"><label>Шрифт</label><select class="fxn-pv-fpselect"><option>Стандартный</option></select><span class="fxn-pv-fpbtn"><i class="fa fa-keyboard-o"></i> Клавиатура</span></div>' }
    },
    {
        id: 'lot_keyboard_btn',
        label: 'Кнопка «Клавиатура» спецсимволов',
        desc: 'Отдельная кнопка «Клавиатура» (иконка клавиатуры) в блоке шрифтов редактора лота - открывает панель спецсимволов.',
        group: 'Редактор лота',
        selector: '#foxenKeyboardToggleBtn',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn"><i class="fa fa-keyboard-o"></i> Клавиатура</div>' }
    },
    {
        id: 'lot_translate_btn',
        label: 'Кнопка «Перевод» в лоте',
        desc: 'Кнопка «Перевод» рядом с вкладкой английского языка в мультиязычном редакторе лота - переводит текст лота через ИИ.',
        group: 'Редактор лота',
        selector: '#foxen-translate-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-translatebtn">Перевод</div>' }
    },
    {
        id: 'lot_exact_price_btn',
        label: 'Точный расчёт цены',
        desc: 'Серая ссылка с пунктирным подчёркиванием «Рассчитать, чтобы получить эту сумму» под полем цены - считает цену так, чтобы получить нужную сумму на руки.',
        group: 'Редактор лота',
        selector: '.set-exact-price',
        preview: { kind: 'html', html: '<div class="fxn-pv-exactprice">Рассчитать, чтобы получить эту сумму</div>' }
    },
    {
        id: 'lot_paste_bar',
        label: 'Панель «Вставить данные лота»',
        desc: 'Полоса под заголовком редактора лота: «Найдены скопированные данные лота. Вставить их в форму?» с кнопками «Вставить» и «×». Появляется после копирования лота.',
        group: 'Редактор лота',
        selector: '#foxen-paste-bar',
        preview: { kind: 'html', html: '<div class="fxn-pv-pastebar"><span>📋</span><span class="fxn-pv-pastebar-text">Найдены скопированные данные лота. Вставить их в форму?</span><span class="fxn-pv-fpbtn fxn-pv-fpbtn-primary">Вставить</span></div>' }
    },
    {
        id: 'lot_clone_btn',
        label: 'Кнопка «Копировать» (свой лот)',
        desc: 'Серая кнопка «Копировать» вверху страницы редактирования вашего лота - клонирует лот (полностью или со сменой категории).',
        group: 'Редактор лота',
        selector: '.foxen-clone-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Копировать</div>' }
    },
    {
        id: 'lot_import_btn',
        label: 'Кнопка «Импорт» (свой лот)',
        desc: 'Серая кнопка «Импорт» вверху страницы редактирования вашего лота - импортирует данные лота из файла/другого лота.',
        group: 'Редактор лота',
        selector: '.foxen-import-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Импорт</div>' }
    },
    {
        id: 'lot_category_peek',
        label: 'Кнопка «Свежее в категории»',
        desc: 'Серая кнопка «Свежее в категории» вверху страницы создания/редактирования лота - открывает боковую панель с 10 свежими лотами из той же категории (видно 4, остальное скроллом) и сообщениями из чата категории (если он есть).',
        group: 'Редактор лота',
        selector: '#fxn-peek-toggle, .fxn-peek-panel',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Свежее в категории</div>' }
    },

    // ───────────── Чужие лоты ─────────────
    {
        id: 'lot_public_clone_btn',
        label: 'Кнопка «Копировать лот» (чужой лот)',
        desc: 'Серая кнопка «Копировать лот» рядом с кнопкой «Купить» на публичной странице чужого лота. Открывает мастер серверного копирования: читает лот, подбирает параметры категории на вашем аккаунте, даёт отредактировать тексты/цену и заменить текст, после чего создаёт лот на сервере одним нажатием.',
        group: 'Чужие лоты',
        selector: '#foxen-public-clone-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-buyrow"><span class="fxn-pv-fpbtn">Копировать лот</span><span class="fxn-pv-buybtn">Купить</span></div>' }
    },
    {
        id: 'multi_clone_foreign',
        label: 'Экспорт лотов на чужом профиле',
        desc: 'На странице чужого профиля появляется кнопка «Выбрать» (как на своём): отмечаешь несколько лотов галочками и жмёшь «Экспорт (JSON)» для сохранения лотов в файл.',
        group: 'Чужие лоты',
        selector: '.actions .export-lots',
        preview: { kind: 'html', html: '<div class="fxn-pv-buyrow"><span class="fxn-pv-fpbtn" style="background:#2563eb;color:#fff;">Экспорт (JSON)</span></div>' }
    },

    // ───────────── Заметки ─────────────
    {
        id: 'lot_notes_chat_btn',
        label: 'Кнопка «Заметка» в чате',
        desc: 'Тонкая кнопка «📝 Заметка» под панелью «Покупатель смотрит» в чате — показывается, если у просматриваемого лота есть твоя личная заметка. Клик открывает заметку.',
        group: 'Заметки',
        selector: '.fxn-chat-note-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn" style="color:#7c5cff;border-color:#7c5cff;">📝 Заметка</div>' }
    },

    // ───────────── Свои лоты ─────────────
    {
        id: 'lot_delete_btn',
        label: 'Красная кнопка удаления лота',
        desc: 'На странице своего лота кнопка «Редактировать предложение» становится компактной, а рядом появляется маленькая красная кнопка с мусоркой для быстрого удаления лота.',
        group: 'Список лотов и профиль',
        selector: '.fxn-lot-del-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-buyrow"><span class="fxn-pv-fpbtn">Редактировать</span><span class="fxn-pv-buybtn" style="background:#ef4444;">🗑</span></div>' }
    },


    // ───────────── Список лотов / профиль ─────────────
    {
        id: 'lot_banners',
        label: 'Баннеры предложений',
        desc: 'Стилизованные графические баннеры на строках предложений в таблицах FunPay (с градиентным затемнением текста и поддержкой пресетов).',
        group: 'Список лотов и профиль',
        selector: '.fxn-lot-banner-layer',
        preview: { kind: 'html', html: '<div class="fxn-lot-banner-preview-box" style="margin-top:0; height:36px; background:linear-gradient(90deg,#0a0e1c,#1f1a3a,#0a0e1c);"><div class="fxn-pv-content"><span>💜 【TG PREMIUM】</span><span style="color:#22c55e;font-weight:700;">313 ₽</span></div></div>' }
    },
    {
        id: 'lot_search_bar',
        label: 'Строка поиска по лотам',
        desc: 'Белое поле «Поиск по лотам…» над списком ваших лотов на странице предложений - фильтрует лоты без перезагрузки.',
        group: 'Список лотов и профиль',
        selector: '#fp-lot-search-bar',
        preview: { kind: 'html', html: '<div class="fxn-pv-lotsearch"><input type="text" class="fxn-pv-fpinput" placeholder="Поиск по лотам…" readonly></div>' }
    },
    {
        id: 'lot_select_btn',
        label: 'Кнопка «Выбрать» лоты',
        desc: 'Кнопка «Выбрать» возле списка лотов - включает режим выделения нескольких лотов (для массовых действий).',
        group: 'Список лотов и профиль',
        selector: '#foxen-select-lots-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Выбрать</div>' }
    },
    {
        id: 'lot_reactivate_btn',
        label: 'Кнопка «Включить лоты»',
        desc: 'Кнопка «Включить лоты» возле списка лотов - массово активирует выбранные/деактивированные лоты.',
        group: 'Список лотов и профиль',
        selector: '#foxen-reactivate-lots-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Включить лоты</div>' }
    },
    {
        id: 'lot_pinned_container',
        label: 'Блок «Закрепленные лоты»',
        desc: 'Дополнительный блок «Закрепленные лоты» на странице профиля/продаж (с кнопкой ✏️ для выбора закреплённых).',
        group: 'Список лотов и профиль',
        selector: '#foxen-pinned-lots-container',
        preview: { kind: 'html', html: '<div class="fxn-pv-pinned"><span class="fxn-pv-pinned-title">Закрепленные лоты</span><span class="fxn-pv-fpbtn fxn-pv-fpbtn-xs">✏️</span></div>' }
    },
    {
        id: 'market_analytics_btn',
        label: 'Кнопка «Аналитика рынка»',
        desc: 'Серая кнопка «Аналитика рынка» на странице категории - открывает аналитику цен и продавцов.',
        group: 'Список лотов и профиль',
        selector: '#fpTools-market-analytics-btn-wrapper',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">Аналитика рынка</div>' }
    },
    {
        id: 'sales_stats_expand',
        label: 'Кнопка «Показать ещё» в статистике',
        desc: 'Строка «Показать ещё ▾» в блоке статистики Foxen на странице продаж - разворачивает дополнительную статистику.',
        group: 'Список лотов и профиль',
        selector: '#fpTools-stats-extra, #fpTools-stats-expand-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-expandrow"><span>Показать ещё</span><span>▾</span></div>' }
    },

    // ───────────── Меню профиля ─────────────
    {
        id: 'notes_add_status_btn',
        label: 'Пункт «Добавить новую метку»',
        desc: 'Пункт «+ Добавить новую метку» в меню статусов/меток собеседника (заметки о пользователях).',
        group: 'Меню профиля',
        selector: '#foxen-add-status-btn',
        preview: { kind: 'html', html: '<div class="fxn-pv-menu"><a>+ Добавить новую метку</a></div>' }
    }
    ,

    // ───────────── Инструменты и скриншоты ─────────────
    {
        id: 'custom_screenshot',
        label: 'Кастомные скриншоты (Alt + Shift + S)',
        desc: 'Студия оформления скриншотов FunPay: стилизованные рамки (macOS, iPhone, Windows 11, Terminal), тени, скругления, палитры градиента и экспорт.',
        group: 'Инструменты и скриншоты',
        selector: '.fxn-dock-item[data-section="custom_screenshot"], .fxn-ss-scrim, #fxn-screenshot-modal',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">📸 Alt + Shift + S</div>' }
    },
    {
        id: 'custom_screenshot_paste',
        label: 'Подхват скриншота из буфера (Ctrl + V)',
        desc: 'Отдельный тумблер: автоматически открывает студию оформления при вставке картинки из буфера обмена (Win + Shift + S). При отключении вызов по Alt + Shift + S и кнопка в Dockbar продолжают работать.',
        group: 'Инструменты и скриншоты',
        preview: { kind: 'html', html: '<div class="fxn-pv-fpbtn">📋 Ctrl + V</div>' }
    }
];

// expose globally for non-module content scripts
if (typeof window !== 'undefined') {
    window.FPT_FEATURE_REGISTRY = FPT_FEATURE_REGISTRY;
}
