// Elements
const toggleBtn = document.getElementById('chatbot-toggle');
const chatbotWindow = document.getElementById('chatbot-window');
const closeBtn = document.querySelector('.chatbot-close');
const sendBtn = document.getElementById('chatbot-send');
const input = document.getElementById('chatbot-input');
const messages = document.getElementById('chatbot-messages');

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

  // Typing animation
  const typingDiv = document.createElement('div');
  typingDiv.className = 'bot-message typing';
  typingDiv.innerHTML = `<span></span><span></span><span></span>`;
  messages.appendChild(typingDiv);
  messages.scrollTop = messages.scrollHeight;

  try {
    // ✅ Send JSON in FastAPI format
    const res = await fetch(HF_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: message })
    });

    const data = await res.json();
    messages.removeChild(typingDiv);

    // ✅ Handle FastAPI response
    if (data && data.response) {
      appendMessage('bot', data.response);
    } else {
      appendMessage('bot', "⚠️ Unexpected response format. Please try again.");
      console.log(data);
    }
  } catch (err) {
    messages.removeChild(typingDiv);
    appendMessage('bot', "⚠️ Error connecting to the AI service. Please try again.");
    console.error(err);
  }
}

// Event listeners
sendBtn.addEventListener('click', sendMessage);
input.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});
