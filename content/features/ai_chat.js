let lastAIProcessedText = null;
let isAISuggestionActive = false;
const PROFANITY_ROOTS = ['хуй', 'пизд', 'бля', 'еба', 'ёба', 'сука', 'сучар', 'мраз', 'гнид', 'уеб', 'уёб', 'пидр', 'пидор', 'гомо', 'петух', 'залуп', 'мудак', 'манда', 'мудозвон', 'вагин', 'шлюх', 'нахуй', 'похуй', 'охуе', 'ахуе', 'еблан', 'долбоеб', 'долбоёб', 'ебуч', 'ёбуч', 'пиздюк', 'чмо', 'мразь', 'конча', 'дроч'];
const profanityRegex = new RegExp(`(${PROFANITY_ROOTS.join('|')})`, 'i');

// --- ИЗМЕНЕНИЕ: Функционал автоответчика и наблюдателя за чатом полностью отключен по запросу ---
// Функция оставлена пустой, чтобы не вызывать ошибок.
function setupChatObserver() {
    // Наблюдатель за чатом, который запускал автоответчик, УДАЛЕН.
    // Эта функция теперь ничего не делает.
}

function getChatContext() {
    const myUsernameEl = document.querySelector('.user-link-name');
    const myUsername = myUsernameEl ? myUsernameEl.textContent.trim() : "Me";

    const chatContainer = document.querySelector('.chat.chat-float');
    if (!chatContainer) return { context: "[No active chat found]", myUsername };

    const messageNodes = chatContainer.querySelectorAll('.chat-msg-item');
    if (messageNodes.length === 0) return { context: "[Chat is empty]", myUsername };

    let contextLines = [];
    messageNodes.forEach(node => {
        const authorLink = node.querySelector('.chat-msg-author-link');
        let authorName = 'System';
        if (authorLink) {
            authorName = authorLink.textContent.trim();
        } else {
            const authorLabel = node.querySelector('.chat-msg-author-label');
            if (authorLabel) {
                const funpayAuthorEl = node.querySelector('.media-user-name');
                 if (funpayAuthorEl) {
                    authorName = funpayAuthorEl.textContent.replace(authorLabel.textContent, '').trim();
                 }
            }
        }
        
        const textEl = node.querySelector('.chat-msg-text');
        if (textEl) {
            const tempEl = textEl.cloneNode(true);
            tempEl.querySelectorAll('.chat-img').forEach(img => {
                img.outerHTML = '[Изображение]';
            });
            let messageText = tempEl.textContent.trim().replace(/\s+/g, ' ');
            contextLines.push(`${authorName}: ${messageText}`);
        }
    });
    
    const recentContext = contextLines.slice(-20).join('\n');
    return { context: recentContext, myUsername };
}

async function getAIProcessedText(text, type = "rewrite") {
    const chatInput = document.querySelector('.chat-form-input .form-control');
    let shouldManageLoadingState = type === "rewrite";

    const { context, myUsername } = getChatContext();

    if (chatInput && shouldManageLoadingState) {
        chatInput.classList.add('ai-loading-textarea');
        chatInput.disabled = true;
    }
    try {
        const response = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ 
            action: "getAIProcessedText", 
            text: text, 
            context: context, 
            myUsername: myUsername, 
            type: type 
        });

        if (chatInput && shouldManageLoadingState) {
            chatInput.classList.remove('ai-loading-textarea');
            chatInput.disabled = false;
        }
        if (response && response.success) {
            if (type === "rewrite") {
                lastAIProcessedText = response.data;
                isAISuggestionActive = true;
            }
            return response.data;
        } else {
            console.error('AI processing failed:', response ? response.error : 'No response');
            showNotification(`Ошибка обработки AI: ${response ? response.error : 'Нет ответа от AI'}`, true);
            if (type === "rewrite") { lastAIProcessedText = null; isAISuggestionActive = false; }
            return type === "generate" ? `[Ошибка AI: ${text}]` : text;
        }
    } catch (error) {
        if (chatInput && shouldManageLoadingState) {
            chatInput.classList.remove('ai-loading-textarea');
            chatInput.disabled = false;
        }
        console.error('Error sending/processing AI message:', error);
        showNotification(`Ошибка связи с AI модулем: ${error.message}`, true);
        if (type === "rewrite") { lastAIProcessedText = null; isAISuggestionActive = false; }
        return type === "generate" ? `[Ошибка AI: ${text}]` : text;
    }
}

function setupProfanityChecker(chatTextarea, warningDiv) {
    if (!chatTextarea || !warningDiv) return;

    if (!warningDiv._fxnCheckerAttached) {
        warningDiv._fxnCheckerAttached = true;
        warningDiv.addEventListener('click', (e) => {
            if (e.target.closest('#fxn-pw-close-btn') || e.target.closest('.fxn-pw-close-btn')) {
                e.stopPropagation();
                warningDiv.style.display = 'none';
                warningDiv._fxnDismissed = true;
            }
        });
    }

    if (!chatTextarea._fxnProfanityAttached) {
        chatTextarea._fxnProfanityAttached = true;
        chatTextarea.addEventListener('input', () => {
            if (aiModeActive) {
                warningDiv.style.display = 'none';
                return;
            }
            const hasProfanity = profanityRegex.test(chatTextarea.value);
            if (!hasProfanity) {
                warningDiv._fxnDismissed = false;
                warningDiv.style.display = 'none';
            } else if (!warningDiv._fxnDismissed) {
                warningDiv.style.display = 'flex';
            }
        });
    }
}

function setupAIChatFeature() {
    setupChatObserver();

    const chatFormInputDiv = document.querySelector('.chat-form-input');
    const chatTextarea = chatFormInputDiv ? chatFormInputDiv.querySelector('textarea.form-control') : null;
    const chatForm = chatTextarea ? (chatTextarea.closest('form') || chatTextarea.closest('.chat-form')) : null;
    const chatFormAttachDiv = document.querySelector(
        '.chat-form .chat-form-attach:not(.fxn-ai-toggle-cell):not(.fxn-chat-translate-cell):not(.fxn-tpl-popover-cell)'
    );

    if (chatTextarea && !document.getElementById('aiModeToggleBtn')) {
        const cell = createElement('div', { class: 'chat-form-attach fxn-ai-toggle-cell' });
        const aiButton = createElement('button', {
            type: 'button',
            id: 'aiModeToggleBtn',
            class: 'btn btn-default chat-btn-image fxn-ai-toggle-btn'
        }, {}, '');
        const _magicImg = document.createElement('img');
        _magicImg.src = chrome.runtime.getURL('icons/magic.png');
        _magicImg.className = 'ai-magic-icon';
        _magicImg.alt = 'AI';
        aiButton.appendChild(_magicImg);
        cell.appendChild(aiButton);

        // Порядок кнопок: Скрепка -> AI Режим -> Переводчик -> Отправить
        const translateCell = chatForm ? (chatForm.querySelector('.fxn-chat-translate-cell') || document.getElementById('fxn-chat-translate-btn')?.closest('.chat-form-attach, .fxn-chat-translate-cell')) : document.querySelector('.fxn-chat-translate-cell');
        const sendBtn = chatForm ? chatForm.querySelector('.chat-form-btn') : document.querySelector('.chat-form-btn');

        if (translateCell && translateCell.parentNode) {
            translateCell.parentNode.insertBefore(cell, translateCell);
        } else if (chatFormAttachDiv && chatFormAttachDiv.parentNode) {
            chatFormAttachDiv.parentNode.insertBefore(cell, chatFormAttachDiv.nextSibling);
        } else if (sendBtn && sendBtn.parentNode) {
            sendBtn.parentNode.insertBefore(cell, sendBtn);
        } else if (chatForm) {
            chatForm.appendChild(cell);
        }

        aiButton.classList.toggle('active', aiModeActive);
        aiButton.title = aiModeActive ? 'AI Режим АКТИВЕН (Enter для генерации/отправки)' : 'AI Режим (Enter для генерации/отправки)';

        aiButton.addEventListener('click', async () => {
            aiModeActive = !aiModeActive;
            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ aiModeActive: aiModeActive });
            aiButton.classList.toggle('active', aiModeActive);
            aiButton.title = aiModeActive ? 'AI Режим АКТИВЕН (Enter для генерации/отправки)' : 'AI Режим (Enter для генерации/отправки)';
            if (aiModeActive) {
                showNotification('AI режим активирован.');
                const warningDiv = document.getElementById('foxenProfanityWarning');
                if (warningDiv) warningDiv.style.display = 'none';
            }
            else {
                showNotification('AI режим отключен.');
                isAISuggestionActive = false;
            }
        });

        chatTextarea.addEventListener('input', () => {
            if (isAISuggestionActive && chatTextarea.value !== lastAIProcessedText) isAISuggestionActive = false;
        });

        chatTextarea.addEventListener('keydown', async (event) => {
            if (event.key === 'Enter' && !event.shiftKey && aiModeActive) {
                event.preventDefault();
                const currentText = chatTextarea.value.trim();
                if (isAISuggestionActive && currentText === lastAIProcessedText && lastAIProcessedText !== null) {
                    if (chatForm) {
                        const submitButton = chatForm.querySelector('button[type="submit"]');
                        if (submitButton) submitButton.click(); else chatForm.submit();
                    }
                    lastAIProcessedText = null; isAISuggestionActive = false;
                } else if (currentText) {
                    const processedText = await getAIProcessedText(currentText, "rewrite");
                    window.__fptProgrammaticInput = true;
                    chatTextarea.value = processedText;
                    chatTextarea.dispatchEvent(new Event('input', { bubbles: true }));
                    chatTextarea.focus();
                    chatTextarea.selectionStart = chatTextarea.selectionEnd = chatTextarea.value.length;
                    window.__fptProgrammaticInput = false;
                }
            }
        });

        let profanityWarning = document.getElementById('foxenProfanityWarning');
        const formEl = chatTextarea.closest('form');
        const chatFormContainer = (formEl && formEl.closest('.chat-form')) || formEl;

        if (!profanityWarning) {
            profanityWarning = createElement('div', {
                id: 'foxenProfanityWarning',
                class: 'foxen-profanity-warning',
                role: 'alert',
                'aria-live': 'polite'
            });
            profanityWarning.innerHTML = `
                <div class="fxn-pw-inner">
                    <div class="fxn-pw-left">
                        <span class="material-icons fxn-pw-icon">warning_amber</span>
                        <div class="fxn-pw-text">
                            <span class="fxn-pw-title">Обнаружена резкость:</span>
                            <span class="fxn-pw-desc">старайтесь общаться вежливо и соблюдать правила площадки</span>
                        </div>
                    </div>
                    <button type="button" class="fxn-pw-close-btn" id="fxn-pw-close-btn" title="Закрыть оповещение" aria-label="Закрыть">
                        <span class="material-icons" style="font-size: 16px;">close</span>
                    </button>
                </div>
            `;

            if (chatFormContainer && chatFormContainer.parentNode) {
                chatFormContainer.parentNode.insertBefore(profanityWarning, chatFormContainer);
            } else if (chatTextarea.parentElement) {
                chatTextarea.parentElement.parentNode.insertBefore(profanityWarning, chatTextarea.parentElement);
            }
        } else {
            if (chatFormContainer && chatFormContainer.parentNode && profanityWarning.nextElementSibling !== chatFormContainer) {
                chatFormContainer.parentNode.insertBefore(profanityWarning, chatFormContainer);
            }
        }

        setupProfanityChecker(chatTextarea, profanityWarning);
    }
}
