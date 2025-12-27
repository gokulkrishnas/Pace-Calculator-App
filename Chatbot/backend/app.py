from fastapi import FastAPI
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from textblob import TextBlob
import torch
import json
import re

# -----------------------------
# Load model & tokenizer
# -----------------------------
MODEL_PATH = "Afzal12345/pace_chatbot_model"

tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH)
model.eval()

# -----------------------------
# Intent labels & responses
# -----------------------------
intent_labels = [
    "about_marathon", "about_website", "basic_help",
    "goodbye", "greeting", "motivation",
    "pace_calculation", "training_tips"
]

with open("responses.json", "r", encoding="utf-8") as f:
    responses_dict = json.load(f)

# -----------------------------
# FastAPI setup
# -----------------------------
app = FastAPI(title="Pace Chatbot API")

class Query(BaseModel):
    text: str

@app.get("/")
def root():
    return {"message": "🚀 Pace Chatbot FastAPI is live!"}

@app.post("/predict")
def predict(query: Query):
    user_msg = query.text.strip()
    if not user_msg:
        return {"response": "Please type something so I can assist you 🙂"}

    user_msg = user_msg.lower()

    if user_msg == "help":
        return {"response": (
            "I can help you with various running-related topics! Here are some examples:\n\n"
            "📊 Pace & Calculations\n"
            "- Calculate my pace for 5km in 25 minutes\n"
            "- What's my average speed for 10km?\n\n"
            "🏃‍♂️ Training & Tips\n"
            "- How to improve my running pace?\n"
            "- Best training for marathon preparation\n\n"
            "🎯 Marathon Knowledge\n"
            "- What's the distance of a full marathon?\n"
            "- How long should I train for a marathon?\n\n"
            "💪 Motivation & Support\n"
            "- Give me some running motivation\n"
            "- I need encouragement for today's run\n\n"
            "🔍 Website Help\n"
            "- Where can I find the pace calculator?\n"
            "- How do I track my running history?"
        )}

    # Protect numeric tokens
    protected = {}
    pattern = re.compile(r'\b\d+\s?(?:k|km|m|mile|miles)?\b', re.IGNORECASE)
    def replacer(match):
        token = match.group()
        key = f"__NUM{len(protected)}__"
        protected[key] = token
        return key
    temp_msg = pattern.sub(replacer, user_msg)

    corrected = str(TextBlob(temp_msg).correct())
    for key, token in protected.items():
        corrected = corrected.replace(key, token)
    user_msg = corrected

    # Add punctuation if missing
    if user_msg[-1] not in ['.', '?', '!']:
        question_words = ["what","when","where","who","why","how","does","do","is","are","can","could","will","should"]
        if any(user_msg.startswith(word + " ") for word in question_words):
            user_msg += '?'
        else:
            user_msg += '.'

    # Model inference
    inputs = tokenizer(user_msg, return_tensors="pt")
    with torch.no_grad():
        logits = model(**inputs).logits
    probs = torch.softmax(logits, dim=1)
    pred_idx = torch.argmax(probs, dim=1).item()
    intent = intent_labels[pred_idx]
    confidence = probs[0][pred_idx].item()

    # Select response
    if confidence > 0.7:
        reply = responses_dict.get(intent, "I'm not sure about that one. Try asking about pace calculation, training tips, or marathon advice!")
        if intent == "pace_calculation":
            reply += "\n\n👉 [Open Pace Calculator](https://yourwebsite.com/pace-calculator)"
    else:
        reply = (
            "I want to make sure I understand correctly. Could you try rephrasing your question?\n"
            "Here are a few examples:\n"
            "• How to calculate pace?\n"
            "• Marathon preparation tips\n"
            "• Running motivation\n"
            "• How to train for 10k?"
        )

    return {"intent": intent, "confidence": round(confidence, 3), "response": reply}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=7860)
