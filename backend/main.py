from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pydantic import BaseModel
from datetime import datetime
import sqlite3, os, csv, threading

load_dotenv()

app = FastAPI(title="SentimentIQ API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Database setup ──
def init_db():
    conn = sqlite3.connect("sentimentiq.db")
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS predictions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT, source TEXT, label INTEGER,
        confidence REAL, category TEXT, created_at TEXT)''')
    conn.commit()
    conn.close()

init_db()

# ── Load real Kaggle predictions ──
def load_real_data():
    if not os.path.exists("real_product_predictions.csv"):
        print("No real predictions CSV found")
        return
    conn = sqlite3.connect("sentimentiq.db")
    count = conn.execute("SELECT COUNT(*) FROM predictions WHERE source='amazon'").fetchone()[0]
    if count > 0:
        print(f"Database already has {count} predictions")
        conn.close()
        return
    with open("real_product_predictions.csv", "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            conn.execute(
                "INSERT INTO predictions (text, source, label, confidence, category, created_at) VALUES (?,?,?,?,?,?)",
                (row["clean"], row["source"], int(row["predicted_label"]),
                 float(row["confidence"]), row["category"], row["created_at"])
            )
    conn.commit()
    conn.close()
    print("Real Kaggle predictions loaded successfully")

load_real_data()

# ── Load sentiment model in background ──
from transformers import pipeline as hf_pipeline

sentiment_model = None

def load_model():
    global sentiment_model
    print("Loading sentiment model...")
    sentiment_model = hf_pipeline(
        "text-classification",
        model="distilbert-base-uncased-finetuned-sst-2-english",
        device=-1
    )
    print("Sentiment model ready")

threading.Thread(target=load_model, daemon=True).start()

# ── Models ──
class PredictRequest(BaseModel):
    text: str
    source: str = "manual"

class ChatRequest(BaseModel):
    message: str

# ── Routes ──
@app.get("/")
def root():
    return {"status": "SentimentIQ API running"}

@app.post("/predict")
def predict(req: PredictRequest):
    if sentiment_model is None:
        positive_words = ["good", "great", "excellent", "love", "amazing", "best", "happy", "perfect", "awesome", "fantastic"]
        negative_words = ["bad", "terrible", "awful", "hate", "worst", "poor", "disappointed", "horrible", "useless", "broken"]
        text_lower = req.text.lower()
        pos_score = sum(1 for w in positive_words if w in text_lower)
        neg_score = sum(1 for w in negative_words if w in text_lower)
        label = 1 if pos_score >= neg_score else 0
        confidence = round(min(0.95, 0.7 + (abs(pos_score - neg_score) * 0.05)), 2)
        model_name = "keyword-fallback"
    else:
        result = sentiment_model(req.text[:512])[0]
        label = 1 if result["label"] == "POSITIVE" else 0
        confidence = round(result["score"], 4)
        model_name = "DistilBERT-SST2"

    conn = sqlite3.connect("sentimentiq.db")
    conn.execute(
        "INSERT INTO predictions (text, source, label, confidence, category, created_at) VALUES (?,?,?,?,?,?)",
        (req.text, "manual", label, confidence, "manual", datetime.now().isoformat())
    )
    conn.commit()
    conn.close()

    return {
        "text": req.text,
        "label": "positive" if label == 1 else "negative",
        "confidence": confidence,
        "model": model_name
    }

@app.get("/trends")
def trends(category: str = "all", days: int = 30):
    conn = sqlite3.connect("sentimentiq.db")
    if category == "all":
        rows = conn.execute("""
            SELECT DATE(created_at) as date,
                SUM(CASE WHEN label = 1 THEN 1 ELSE 0 END) as pos_count,
                SUM(CASE WHEN label = 0 THEN 1 ELSE 0 END) as neg_count,
                COUNT(*) as total
            FROM predictions
            WHERE source = 'amazon'
            GROUP BY DATE(created_at)
            ORDER BY date ASC LIMIT ?
        """, (days,)).fetchall()
    else:
        rows = conn.execute("""
            SELECT DATE(created_at) as date,
                SUM(CASE WHEN label = 1 THEN 1 ELSE 0 END) as pos_count,
                SUM(CASE WHEN label = 0 THEN 1 ELSE 0 END) as neg_count,
                COUNT(*) as total
            FROM predictions
            WHERE source = 'amazon' AND category = ?
            GROUP BY DATE(created_at)
            ORDER BY date ASC LIMIT ?
        """, (category, days)).fetchall()
    conn.close()

    trend_data = []
    for row in rows:
        total = row[3] if row[3] > 0 else 1
        trend_data.append({
            "date": row[0],
            "category": category,
            "positive": round((row[1] / total) * 100, 1),
            "negative": round((row[2] / total) * 100, 1),
            "avg_score": round(row[1] / total, 2)
        })
    return {"category": category, "trends": trend_data}

@app.get("/categories")
def categories():
    conn = sqlite3.connect("sentimentiq.db")
    rows = conn.execute("""
        SELECT category,
            COUNT(*) as total,
            SUM(CASE WHEN label = 1 THEN 1 ELSE 0 END) as positive,
            ROUND(AVG(confidence), 3) as avg_confidence
        FROM predictions
        WHERE source = 'amazon'
        GROUP BY category
        ORDER BY total DESC
    """).fetchall()
    conn.close()
    return {"categories": [
        {
            "name": r[0],
            "total": r[1],
            "positive": r[2],
            "negative": r[1] - r[2],
            "positive_rate": round((r[2] / r[1]) * 100, 1),
            "avg_confidence": r[3]
        } for r in rows
    ]}

@app.get("/opportunities")
def opportunities():
    conn = sqlite3.connect("sentimentiq.db")
    rows = conn.execute("""
        SELECT category,
            COUNT(*) as total,
            SUM(CASE WHEN label = 1 THEN 1 ELSE 0 END) as positive
        FROM predictions
        WHERE source = 'amazon'
        GROUP BY category
        ORDER BY positive DESC
    """).fetchall()
    conn.close()

    result = []
    for r in rows:
        total = r[1]
        positive = r[2]
        pos_rate = round((positive / total) * 100, 1)
        trend = "rising" if pos_rate > 50 else "falling" if pos_rate < 30 else "stable"
        result.append({
            "product": r[0],
            "category": "electronics",
            "score": pos_rate,
            "trend": trend,
            "total_reviews": total
        })
    return {"opportunities": result}

@app.get("/alerts")
def alerts():
    conn = sqlite3.connect("sentimentiq.db")
    rows = conn.execute("""
        SELECT category,
            COUNT(*) as total,
            SUM(CASE WHEN label = 0 THEN 1 ELSE 0 END) as negative,
            ROUND(CAST(SUM(CASE WHEN label = 0 THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*) * 100, 1) as neg_rate
        FROM predictions
        WHERE source = 'amazon'
        GROUP BY category
        HAVING neg_rate > 60
        ORDER BY neg_rate DESC
    """).fetchall()
    conn.close()

    return {"alerts": [
        {
            "product": r[0],
            "spike_score": round(r[3] / 30, 2),
            "type": "negative_spike",
            "negative_rate": r[3],
            "triggered_at": "2026-04-13T10:00:00"
        } for r in rows
    ]}

@app.get("/stats")
def stats():
    conn = sqlite3.connect("sentimentiq.db")
    total = conn.execute("SELECT COUNT(*) FROM predictions WHERE source='amazon'").fetchone()[0]
    positive = conn.execute("SELECT COUNT(*) FROM predictions WHERE source='amazon' AND label=1").fetchone()[0]
    cats = conn.execute("SELECT COUNT(DISTINCT category) FROM predictions WHERE source='amazon'").fetchone()[0]
    conn.close()
    return {
        "total_predictions": total,
        "positive_count": positive,
        "negative_count": total - positive,
        "positive_rate": round((positive / total) * 100, 1) if total > 0 else 0,
        "categories": cats
    }

@app.get("/predictions/history")
def history():
    conn = sqlite3.connect("sentimentiq.db")
    rows = conn.execute(
        "SELECT text, source, label, confidence, category, created_at FROM predictions ORDER BY id DESC LIMIT 20"
    ).fetchall()
    conn.close()
    return {"predictions": [
        {"text": r[0], "source": r[1], "label": "positive" if r[2] == 1 else "negative",
         "confidence": r[3], "category": r[4], "created_at": r[5]} for r in rows
    ]}

@app.post("/chat")
def chat(req: ChatRequest):
    try:
        from groq import Groq

        conn = sqlite3.connect("sentimentiq.db")
        total = conn.execute("SELECT COUNT(*) FROM predictions WHERE source='amazon'").fetchone()[0]
        cat_stats = conn.execute("""
            SELECT category,
                COUNT(*) as total,
                SUM(CASE WHEN label=1 THEN 1 ELSE 0 END) as positive,
                ROUND(CAST(SUM(CASE WHEN label=1 THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*) * 100, 1) as pos_rate
            FROM predictions
            WHERE source='amazon'
            GROUP BY category
            ORDER BY pos_rate DESC
        """).fetchall()
        conn.close()

        category_summary = "\n".join([
            f"- {r[0]}: {r[3]}% positive ({r[1]} reviews analysed)"
            for r in cat_stats
        ])

        best_cat = cat_stats[0] if cat_stats else None
        worst_cat = cat_stats[-1] if cat_stats else None

        client = Groq(api_key=os.getenv("GROQ_API_KEY"))

        context = f"""
        SentimentIQ Real Data (DistilBERT model on Amazon Electronics Reviews):
        Total reviews analysed: {total}

        Sentiment by product category:
        {category_summary}

        Best opportunity: {best_cat[0] if best_cat else 'N/A'} ({best_cat[3] if best_cat else 0}% positive)
        Most negative: {worst_cat[0] if worst_cat else 'N/A'} ({worst_cat[3] if worst_cat else 0}% positive)

        ML Models comparison:
        - Naive Bayes: Twitter F1=0.7352, Amazon F1=0.5269 (cross-domain drop: -20.8%)
        - Logistic Regression: Twitter F1=0.7525, Amazon F1=0.6253 (cross-domain drop: -12.7%)
        - DistilBERT: Twitter F1=0.7657, Amazon F1=0.8109 (cross-domain improvement: +4.5%)

        PySpark Big Data benchmark:
        - 2M records: PySpark 1.6s vs Pandas 4,835s (3,022x faster)
        """

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": f"You are a product intelligence assistant for SentimentIQ, a Big Data sentiment analysis platform for UK e-commerce sellers. Use ONLY the real data provided. Always quote specific numbers and percentages. Give actionable recommendations. Be concise. Data: {context}"},
                {"role": "user", "content": req.message}
            ],
            max_tokens=512
        )
        return {"reply": response.choices[0].message.content}
    except Exception as e:
        return {"reply": f"Chatbot error: {str(e)}"}