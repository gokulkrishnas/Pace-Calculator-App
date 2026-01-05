// Elements
const toggleBtn = document.getElementById('chatbot-toggle');
const chatbotWindow = document.getElementById('chatbot-window');
const closeBtn = document.querySelector('.chatbot-close');
const sendBtn = document.getElementById('chatbot-send');
const input = document.getElementById('chatbot-input');
const messages = document.getElementById('chatbot-messages');
const loaderOverlay = document.getElementById('chatbot-loader');


// ✅ Hugging Face FastAPI endpoint
const HF_API = "https://afzal12345-pace-chatbot.hf.space/predict";

// Toggle chatbot
toggleBtn.addEventListener('click', () => {
  chatbotWindow.style.display = 'block';
  toggleBtn.style.display = 'none';
});

closeBtn.addEventListener('click', () => {
  chatbotWindow.style.display = 'none';
  toggleBtn.style.display = 'block';
});

// Append message to chat
function appendMessage(sender, text) {
  const div = document.createElement('div');
  div.className = sender === 'user' ? 'user-message' : 'bot-message';
  div.innerHTML = text.replace(/^\d+\)/gm, "•").replace(/\n/g, "<br>");
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

// Send message to Hugging Face Space
async function sendMessage() {
  const message = input.value.trim();
  if (!message) return;

  appendMessage('user', message);
  input.value = '';

  // typing dots (short wait)
  const typingDiv = document.createElement('div');
  typingDiv.className = 'bot-message typing';
  typingDiv.innerHTML = `<span></span><span></span><span></span>`;
  messages.appendChild(typingDiv);
  messages.scrollTop = messages.scrollHeight;

  let loaderShown = false;

  // show overlay only if slow (>5s)
  const loaderTimer = setTimeout(() => {
    loaderOverlay.classList.remove('hidden');
    loaderShown = true;
  }, 5000);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    const res = await fetch(HF_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: message }),
      signal: controller.signal
    });

    clearTimeout(timeout);
    clearTimeout(loaderTimer);

    const data = await res.json();

    if (typingDiv.parentNode) messages.removeChild(typingDiv);
    loaderOverlay.classList.add('hidden');

    if (data?.response) {
      appendMessage('bot', data.response);
    } else {
      appendMessage('bot', "⚠️ Unexpected response from AI.");
    }

  } catch (err) {
    clearTimeout(loaderTimer);
    loaderOverlay.classList.add('hidden');

    if (typingDiv.parentNode) messages.removeChild(typingDiv);

    if (err.name === "AbortError") {
      appendMessage(
        'bot',
        "⚠️ The AI is taking too long to respond. Please try again shortly."
      );
    } else {
      appendMessage(
        'bot',
        "⚠️ Unable to connect to the AI service."
      );
    }
  }
}

// Event listeners
sendBtn.addEventListener('click', sendMessage);
input.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});
