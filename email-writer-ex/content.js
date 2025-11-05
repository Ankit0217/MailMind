console.log("Email Writer Content Script Loaded");

function getEmailContent() {
    // Only capture the latest visible email text, not the quoted thread
    const body = document.querySelector('.a3s.aiL:not(.gmail_quote)');
    if (!body) return '';

    const clone = body.cloneNode(true);
    clone.querySelectorAll('.gmail_quote, blockquote').forEach(e => e.remove());
    return clone.innerText.trim();
}

function findComposeToolbar() {
    const selectors = [
        '.btC',
        '.aDh',
        '[role="toolbar"]',
        '.gU.Up'
    ];
    for (const selector of selectors) {
        const toolbar = document.querySelector(selector);
        if (toolbar) return toolbar;
    }
    return null;
}

function createAIButton() {
    const button = document.createElement('div');
    button.className = 'T-I J-J5-Ji aoO v7 T-I-atl L3 ai-reply-button';
    button.style.marginRight = '8px';
    button.innerHTML = 'AI Reply';
    button.setAttribute('role', 'button');
    button.setAttribute('data-tooltip', 'Generate AI Reply');
    return button;
}

async function injectButton() {
    const existingButton = document.querySelector('.ai-reply-button');
    if (existingButton) existingButton.remove();

    const toolbar = findComposeToolbar();
    if (!toolbar) {
        console.log("Compose toolbar not found.");
        return;
    }

    console.log("Compose toolbar found");
    const button = createAIButton();

    button.addEventListener('click', async () => {
        try {
            button.innerHTML = 'Generating...';
            button.disabled = true;

            const emailContent = getEmailContent();
            const response = await fetch('http://localhost:8080/api/email/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    emailContent,
                    tone: "professional"
                })
            });

            if (!response.ok) {
                throw new Error('API request failed with status ' + response.status);
            }

            const generatedReply = await response.text();
            const composeBox = document.querySelector('[role="textbox"][g_editable="true"]');
            if (composeBox) {
                composeBox.focus();

                // Clean subject line if present and replace instead of appending
                const cleanReply = generatedReply
                    .replace(/^Subject:.*\n*/gi, '')
                    .trim();

                composeBox.innerText = cleanReply;
            }

        } catch (error) {
            console.error("AI Reply generation failed:", error);
        } finally {
            button.innerHTML = 'AI Reply';
            button.disabled = false;
        }
    });

    toolbar.insertBefore(button, toolbar.firstChild);
}

let injectTimeout;
const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
        const addedNodes = Array.from(mutation.addedNodes);
        const hasComposeElement = addedNodes.some(node =>
            node.nodeType === Node.ELEMENT_NODE &&
            (node.matches('.aDh, .btC, [role="toolbar"]') ||
             node.querySelector('.aDh, .btC, [role="toolbar"]'))
        );
        if (hasComposeElement) {
            console.log("Compose window detected!");
            clearTimeout(injectTimeout);
            injectTimeout = setTimeout(injectButton, 500);
        }
    }
});

observer.observe(document.body, { childList: true, subtree: true });
