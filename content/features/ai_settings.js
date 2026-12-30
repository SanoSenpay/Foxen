// content/features/ai_settings.js
// Handles the "AI Provider / API Key" settings page

async function initializeAISettings() {
    const page = document.querySelector('.foxen-page-content[data-page="ai_settings"]');
    if (!page || page.dataset.initialized) return;
    page.dataset.initialized = 'true';

    const storage = typeof browser !== 'undefined' ? browser : chrome;

    // Elements
    const providerBtns  = page.querySelectorAll('.fxn-ai-provider-btn');
    const apiKeyInput   = page.getElementById ? page.getElementById('fxnAIApiKey') : document.getElementById('fxnAIApiKey');
    const modelInput    = document.getElementById('fxnAIModel');
    const toggleKeyBtn  = document.getElementById('fxnAIToggleKey');
    const testBtn       = document.getElementById('fxnAITestBtn');
    const testStatus    = document.getElementById('fxnAITestStatus');
    const clearBtn      = document.getElementById('fxnAIClearBtn');
    const modelHint     = document.getElementById('fxnAIModelHint');
    const activeLabel   = document.getElementById('fxnAIActiveLabel');

    // Default models per provider
    const DEFAULT_MODELS = {
        gemini:     'gemini-helium',
        openai:     'gpt-4o-mini',
        openrouter: 'google/gemini-2.0-flash-exp:free'
    };

    const MODEL_HINTS = {
        gemini:     '⚡ Умный каскад бесплатных моделей: при лимите (429/RPM) Foxen мгновенно переключится на следующую (Helium → 4 Hydrogen → 3.8 Flash → 3.6 Flash → 3.5 Flash-Lite → 3.1 Flash-Lite → Gemma 4 31B/26B).',
        openai:     'Дешевле: gpt-4o-mini · Качественнее: gpt-4o (при лимитах пробует gpt-4o-mini)',
        openrouter: 'Бесплатные модели с авто-каскадом: google/gemini-2.0-flash-exp:free · meta-llama/llama-3.3-70b-instruct:free · deepseek/deepseek-chat:free'
    };

    let currentProvider = '';

    // Load saved settings
    const { foxenAIProvider = {} } = await storage.storage.local.get('foxenAIProvider');
    currentProvider = foxenAIProvider.provider || '';
    if (apiKeyInput)  apiKeyInput.value  = foxenAIProvider.apiKey  || '';
    if (modelInput)   modelInput.value   = foxenAIProvider.model   || '';

    // Highlight active provider button
    function selectProvider(p) {
        currentProvider = p;
        providerBtns.forEach(b => {
            b.classList.toggle('fxn-ai-provider-btn--active', b.dataset.provider === p);
        });
        if (modelHint) {
            modelHint.textContent = MODEL_HINTS[p] || '';
        }
        if (modelInput && !modelInput.value) {
            modelInput.placeholder = DEFAULT_MODELS[p] || '';
        }
        updateActiveLabel();
    }

    providerBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            selectProvider(btn.dataset.provider);
            save();
        });
    });

    if (currentProvider) selectProvider(currentProvider);

    // Show/hide key
    if (toggleKeyBtn && apiKeyInput) {
        toggleKeyBtn.addEventListener('click', () => {
            const isHidden = apiKeyInput.type === 'password';
            apiKeyInput.type = isHidden ? 'text' : 'password';
            const icon = toggleKeyBtn.querySelector('#fxnAIToggleKeyIcon, .material-symbols-rounded, .material-icons');
            if (icon) {
                icon.textContent = isHidden ? 'visibility_off' : 'visibility';
            }
            toggleKeyBtn.title = isHidden ? 'Скрыть ключ' : 'Показать ключ';
            const eyeOpen = toggleKeyBtn.querySelector('.eye-open');
            const eyeClosed = toggleKeyBtn.querySelector('.eye-closed');
            if (eyeOpen) eyeOpen.style.setProperty('display', isHidden ? 'none' : 'inline-flex', 'important');
            if (eyeClosed) eyeClosed.style.setProperty('display', isHidden ? 'inline-flex' : 'none', 'important');
        });
    }

    // Auto-save on any change
    function save() {
        storage.storage.local.set({
            foxenAIProvider: {
                provider: currentProvider,
                apiKey:   apiKeyInput  ? apiKeyInput.value.trim()  : '',
                model:    modelInput   ? modelInput.value.trim()   : ''
            }
        });
        updateActiveLabel();
    }

    if (apiKeyInput) apiKeyInput.addEventListener('input', save);
    if (modelInput)  modelInput.addEventListener('input',  save);

    // Clear button
    if (clearBtn) {
        clearBtn.addEventListener('click', async () => {
            currentProvider = '';
            if (apiKeyInput) apiKeyInput.value = '';
            if (modelInput)  modelInput.value  = '';
            providerBtns.forEach(b => b.classList.remove('fxn-ai-provider-btn--active'));
            if (modelHint) modelHint.textContent = '';
            await storage.storage.local.set({ foxenAIProvider: {} });
            updateActiveLabel();
            if (testStatus) { testStatus.textContent = ''; testStatus.className = 'fxn-ai-test-status'; }
        });
    }

    // Test button
    if (testBtn) {
        testBtn.addEventListener('click', async () => {
            const key   = apiKeyInput ? apiKeyInput.value.trim()  : '';
            const model = modelInput  ? modelInput.value.trim()   : '';
            if (!currentProvider || !key) {
                setStatus('⚠️ Выберите провайдера и введите ключ', 'warn');
                return;
            }
            testBtn.disabled = true;
            setStatus('Проверяю...', 'loading');
            const resp = await chrome.runtime.sendMessage({
                action: 'testAIProviderKey',
                provider: currentProvider,
                apiKey: key,
                model: model
            });
            testBtn.disabled = false;
            if (resp && resp.success) {
                const modelInfo = resp.model ? ` (модель: ${resp.model})` : '';
                setStatus(`✓ Ключ работает!${modelInfo}`, 'ok');
            } else {
                setStatus('✗ ' + (resp?.error || 'Ошибка подключения'), 'err');
            }
        });
    }

    function setStatus(msg, type) {
        if (!testStatus) return;
        testStatus.textContent = msg;
        testStatus.className = 'fxn-ai-test-status fxn-ai-test-status--' + type;
    }

    function updateActiveLabel() {
        if (!activeLabel) return;
        if (currentProvider && apiKeyInput && apiKeyInput.value.trim()) {
            const names = { gemini: 'Gemini', openai: 'OpenAI', openrouter: 'OpenRouter' };
            activeLabel.textContent = '⚡ Активен: ' + (names[currentProvider] || currentProvider);
            activeLabel.style.display = 'inline-block';
        } else {
            activeLabel.textContent = '🦊 Foxen сервер (резерв)';
            activeLabel.style.display = 'inline-block';
        }
    }

    updateActiveLabel();
}
