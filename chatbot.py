
import json
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


# Load knowledge base
BASE_DIR = Path(__file__).resolve().parent

with open(
    BASE_DIR / "tomato_knowledge.json",
    "r",
    encoding="utf-8"
) as file:
    knowledge = json.load(file)


# Question categories
INTENTS = {
    "description": [
        "what is this disease",
        "tell me about this disease",
        "explain this condition",
        "what does this prediction mean"
    ],
    "symptoms": [
        "what are the symptoms",
        "signs of disease",
        "how to identify this disease",
        "what does it look like"
    ],
    "causes": [
        "what causes this disease",
        "why is my plant infected",
        "how does this disease spread",
        "cause of infection"
    ],
    "prevention": [
        "how to prevent this disease",
        "how can I protect my plants",
        "how to avoid infection",
        "disease prevention"
    ],
    "recommendations": [
        "how to treat this disease",
        "what should I do",
        "how to manage this disease",
        "plant care recommendations",
        "how to help my plant recover"
    ]
}


# Prepare training questions
questions = []
labels = []

for intent, examples in INTENTS.items():
    for example in examples:
        questions.append(example)
        labels.append(intent)


# TF-IDF vectorization
vectorizer = TfidfVectorizer(
    stop_words=None,
    ngram_range=(1, 2)
)

question_vectors = vectorizer.fit_transform(
    questions
)


# Generate chatbot response
def get_chatbot_response(message, context=None):

    message = message.strip().lower()

    if not message:
        return "Please enter a question."

    if message in ["hi", "hello", "hey"]:

        return (
            "Hello! I am your TomatoCare assistant. "
            "Ask me about tomato disease symptoms, "
            "causes, prevention or plant care."
        )

    # Identify disease mentioned by user
    selected_disease = None

    for disease in knowledge:

        if disease.lower() in message:
            selected_disease = disease
            break

    # Use current prediction as context
    if selected_disease is None:

        if context in knowledge:
            selected_disease = context

    if selected_disease is None:

        return (
            "Please perform a leaf detection first "
            "or specify a tomato disease, such as "
            "Early Blight, Late Blight, Leaf Mold "
            "or Yellow Leaf Curl Virus."
        )

    # Convert user question into TF-IDF vector
    user_vector = vectorizer.transform(
        [message]
    )

    # Calculate similarity
    scores = cosine_similarity(
        user_vector,
        question_vectors
    )[0]

    best_index = scores.argmax()
    best_score = scores[best_index]

    # Handle unrelated questions
    if best_score < 0.15:

        return (
            "I am not sure how to answer that question. "
            "Please ask about symptoms, causes, "
            "prevention or recommended actions for "
            + selected_disease + "."
        )

    # Identify question category
    intent = labels[best_index]

    disease_info = knowledge[selected_disease]

    answer = disease_info.get(intent)

    # Format list response
    if isinstance(answer, list):

        formatted_answer = "\n".join(
            "- " + item for item in answer
        )

    else:

        formatted_answer = str(answer)

    heading = intent.replace("_", " ").title()

    return (
        selected_disease + " - " + heading
        + "\n\n" + formatted_answer
    )
