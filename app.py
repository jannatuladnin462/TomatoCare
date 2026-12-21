
from flask import Flask, render_template, request, jsonify
import tensorflow as tf
import numpy as np
import pandas as pd
from PIL import Image, ImageOps
from pathlib import Path
import json
from chatbot import get_chatbot_response
from database import (
    init_db,
    save_record,
    get_history,
    delete_record,
    save_multiple_records
)
from datetime import datetime
import math
from flask import send_file
from report_generator import generate_prediction_report
from io import BytesIO

app = Flask(__name__)
init_db()
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"
RESULT_DIR = BASE_DIR / "results"
# Load tomato disease knowledge base
KNOWLEDGE_FILE = BASE_DIR / "tomato_knowledge.json"

with open(KNOWLEDGE_FILE, "r", encoding="utf-8") as file:
    DISEASE_KNOWLEDGE = json.load(file)

# Disease classes
CLASS_NAMES = [
    "Early Blight",
    "Healthy",
    "Late Blight",
    "Leaf Mold",
    "Yellow Leaf Curl Virus"
]

# Available CNN models
MODEL_FILES = {
    "ResNet50": "ResNet50_best.keras",
    "MobileNetV2": "MobileNetV2_best.keras",
    "EfficientNetB0": "EfficientNetB0_best.keras"
}

# Store loaded models
loaded_models = {}


# ======================================
# LOAD MODEL
# ======================================

def get_model(model_name):

    if model_name not in MODEL_FILES:
        raise ValueError("Invalid model selection")

    if model_name not in loaded_models:

        model_path = MODEL_DIR / MODEL_FILES[model_name]

        loaded_models[model_name] = (
            tf.keras.models.load_model(
                model_path,
                compile=False
            )
        )

    return loaded_models[model_name]


# ======================================
# IMAGE PREPROCESSING
# ======================================

def preprocess_image(image_file):

    image = Image.open(image_file)
    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")

    image = image.resize(
        (224, 224),
        Image.Resampling.BILINEAR
    )

    image_array = np.array(
        image,
        dtype=np.float32
    )

    image_array = np.expand_dims(
        image_array,
        axis=0
    )

    return image_array


# ======================================
# MODEL PREDICTION FUNCTION
# ======================================

def run_prediction(model_name, image_array):

    model = get_model(model_name)

    predictions = model.predict(
        image_array,
        verbose=0
    )[0]

    predicted_index = int(
        np.argmax(predictions)
    )

    predicted_class = CLASS_NAMES[predicted_index]

    confidence = float(
        predictions[predicted_index] * 100
    )

    probabilities = {
        CLASS_NAMES[i]: round(
            float(predictions[i] * 100), 2
        )
        for i in range(len(CLASS_NAMES))
    }

    return {
        "model": model_name,
        "disease": predicted_class,
        "confidence": round(confidence, 2),
        "probabilities": probabilities,
        "disease_info": DISEASE_KNOWLEDGE.get(
            CLASS_NAMES[predicted_index], {}
        )
    }



# ======================================
# HOMEPAGE
# ======================================

@app.route("/")
def home():

    return render_template("index.html")


# ======================================
# BACKEND HEALTH CHECK
# ======================================

@app.route("/health")
def health():

    return jsonify({
        "status": "success",
        "message": "TomatoCare backend is running!"
    })


# ======================================
# INDIVIDUAL MODEL PREDICTION
# ======================================

@app.route("/predict", methods=["POST"])
def predict():

    if "image" not in request.files:
        return jsonify({
            "error": "No image uploaded"
        }), 400

    image_file = request.files["image"]

    model_name = request.form.get(
        "model",
        "EfficientNetB0"
    )

    if image_file.filename == "":
        return jsonify({
            "error": "Please select an image"
        }), 400

    if model_name not in MODEL_FILES:
        return jsonify({
            "error": "Invalid model selection"
        }), 400

    try:
        image_array = preprocess_image(image_file)

    except Exception:
        return jsonify({
            "error": "Invalid image file"
        }), 400

    try:

        result = run_prediction(
            model_name,
            image_array
        )

        return jsonify(result)

    except Exception:

        app.logger.exception("Prediction failed")

        return jsonify({
            "error": "Prediction failed. Check PyCharm terminal."
        }), 500


# ======================================
# MULTI-MODEL PREDICTION
# ======================================

@app.route("/predict-all", methods=["GET", "POST"])
def predict_all():

    # Check whether API is available
    if request.method == "GET":

        return jsonify({
            "status": "success",
            "message": "Multi-model API is ready!",
            "models": list(MODEL_FILES.keys())
        })

    if "image" not in request.files:

        return jsonify({
            "error": "No image uploaded"
        }), 400

    image_file = request.files["image"]

    if image_file.filename == "":

        return jsonify({
            "error": "Please select an image"
        }), 400

    try:

        image_array = preprocess_image(image_file)

    except Exception:

        return jsonify({
            "error": "Invalid image file"
        }), 400

    try:

        results = []

        for model_name in MODEL_FILES:

            result = run_prediction(
                model_name,
                image_array
            )

            results.append(result)

        # Sort according to confidence
        results.sort(
            key=lambda x: x["confidence"],
            reverse=True
        )

        return jsonify({
            "status": "success",
            "total_models": len(results),
            "results": results
        })

    except Exception:

        app.logger.exception(
            "Multi-model prediction failed"
        )

        return jsonify({
            "error": "Multi-model prediction failed. Check PyCharm terminal."
        }), 500


# ======================================
# MODEL COMPARISON PAGE
# ======================================


# ======================================
# AGRICULTURAL CHATBOT API
# ======================================

@app.route("/chatbot", methods=["POST"])
def chatbot_api():

    data = request.get_json(silent=True) or {}

    message = data.get("message", "")
    context = data.get("context")

    if not isinstance(message, str) or not message.strip():
        return jsonify({
            "error": "Please enter a question."
        }), 400

    if len(message) > 1000:
        return jsonify({
            "error": "Your question is too long."
        }), 400

    if not isinstance(context, str):
        context = None

    reply = get_chatbot_response(message, context)

    return jsonify({
        "reply": reply
    })


# ======================================
# PLANT HEALTH HISTORY API
# ======================================

# Save detection record
@app.route("/history/save", methods=["POST"])
def save_history_api():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request."
        }), 400

    plant_id = str(data.get("plant_id", "")).strip().upper()
    disease = data.get("disease")
    confidence = data.get("confidence")
    model = data.get("model")

    if not plant_id or len(plant_id) > 50:
        return jsonify({
            "error": "Please enter a valid Plant ID."
        }), 400

    if not isinstance(disease, str) or disease not in DISEASE_KNOWLEDGE:
        return jsonify({
            "error": "Invalid disease classification."
        }), 400

    if not isinstance(model, str) or model not in MODEL_FILES:
        return jsonify({
            "error": "Invalid model."
        }), 400

    try:
        confidence = float(confidence)

        if not math.isfinite(confidence) or not 0 <= confidence <= 100:
            raise ValueError

    except (TypeError, ValueError):
        return jsonify({
            "error": "Invalid confidence score."
        }), 400

    detection_date = datetime.now().strftime(
        "%Y-%m-%d %H:%M:%S"
    )

    record_id = save_record(
        plant_id,
        disease,
        confidence,
        model,
        detection_date
    )

    return jsonify({
        "message": "Detection record saved successfully.",
        "id": record_id
    }), 201


# ======================================
# SAVE MULTI-MODEL DETECTION HISTORY
# ======================================

@app.route("/history/save-all", methods=["POST"])
def save_all_history_api():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request."
        }), 400

    plant_id = data.get("plant_id", "")
    results = data.get("results")

    if not isinstance(plant_id, str):
        return jsonify({
            "error": "Invalid Plant ID."
        }), 400

    plant_id = plant_id.strip().upper()

    if not plant_id or len(plant_id) > 50:
        return jsonify({
            "error": "Please enter a valid Plant ID."
        }), 400

    if not isinstance(results, list) or len(results) != 3:
        return jsonify({
            "error": "Three model predictions are required."
        }), 400

    validated_results = []
    used_models = set()

    for result in results:

        if not isinstance(result, dict):
            return jsonify({
                "error": "Invalid prediction result."
            }), 400

        disease = result.get("disease")
        model = result.get("model")
        confidence = result.get("confidence")

        if not isinstance(disease, str) or disease not in DISEASE_KNOWLEDGE:
            return jsonify({
                "error": "Invalid disease classification."
            }), 400

        if not isinstance(model, str) or model not in MODEL_FILES:
            return jsonify({
                "error": "Invalid model."
            }), 400

        if model in used_models:
            return jsonify({
                "error": "Duplicate model prediction."
            }), 400

        try:

            confidence = float(confidence)

            if not math.isfinite(confidence) or not 0 <= confidence <= 100:
                raise ValueError

        except (TypeError, ValueError):

            return jsonify({
                "error": "Invalid confidence score."
            }), 400

        used_models.add(model)

        validated_results.append({
            "disease": disease,
            "model": model,
            "confidence": confidence
        })

    detection_date = datetime.now().strftime(
        "%Y-%m-%d %H:%M:%S"
    )

    count = save_multiple_records(
        plant_id,
        validated_results,
        detection_date
    )

    return jsonify({
        "message": "All 3 model predictions saved successfully.",
        "saved_records": count
    }), 201

# View and search detection history
@app.route("/history", methods=["GET"])
def get_history_api():

    plant_id = request.args.get(
        "plant_id", ""
    ).strip().upper()

    records = get_history(plant_id or None)

    return jsonify({
        "records": records
    })


# Delete detection record
@app.route("/history/delete/<int:record_id>",
           methods=["DELETE"])
def delete_history_api(record_id):

    deleted = delete_record(record_id)

    if not deleted:
        return jsonify({
            "error": "Record not found."
        }), 404

    return jsonify({
        "message": "Record deleted successfully."
    })
# Generate PDF detection report
@app.route("/report/prediction", methods=["POST"])
def download_prediction_report():

    try:

        results = json.loads(
            request.form.get("results", "[]")
        )

        plant_id = request.form.get(
            "plant_id", ""
        ).strip().upper()

        if not plant_id:
            plant_id = "Not specified"

        if len(plant_id) > 50:
            return jsonify({
                "error": "Invalid Plant ID."
            }), 400

        if isinstance(results, dict):
            results = [results]

        if not isinstance(results, list) or len(results) not in (1, 3):
            return jsonify({
                "error": "Invalid prediction results."
            }), 400

        used_models = set()

        for result in results:

            if not isinstance(result, dict):
                return jsonify({
                    "error": "Invalid prediction result."
                }), 400

            model = result.get("model")
            disease = result.get("disease")

            if not isinstance(model, str) or model not in MODEL_FILES:
                return jsonify({
                    "error": "Invalid model."
                }), 400

            if model in used_models:
                return jsonify({
                    "error": "Duplicate model."
                }), 400

            used_models.add(model)

            if not isinstance(disease, str) or disease not in DISEASE_KNOWLEDGE:
                return jsonify({
                    "error": "Invalid disease."
                }), 400

            confidence = float(result.get("confidence"))

            if not math.isfinite(confidence) or not 0 <= confidence <= 100:
                return jsonify({
                    "error": "Invalid confidence score."
                }), 400

            result["confidence"] = confidence

        # Get submitted leaf image
        image_file = request.files.get("image")

        image_bytes = None

        if image_file and image_file.filename:

            image = Image.open(image_file.stream)

            image = ImageOps.exif_transpose(image)

            image = image.convert("RGB")

            image.thumbnail((1200, 1200))

            image_buffer = BytesIO()

            image.save(image_buffer, format="JPEG")

            image_bytes = image_buffer.getvalue()

        # Generate formal PDF report
        pdf = generate_prediction_report(
            results=results,
            plant_id=plant_id,
            image_bytes=image_bytes
        )

        filename = datetime.now().strftime(
            "TomatoCare_Report_%Y%m%d_%H%M%S.pdf"
        )

        return send_file(
            pdf,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=filename
        )

    except (ValueError, TypeError, OSError):

        return jsonify({
            "error": "Invalid report data or image."
        }), 400

    except Exception:

        app.logger.exception("PDF generation failed")

        return jsonify({
            "error": "Unable to generate PDF report."
        }), 500

@app.route("/comparison")

def comparison():

    comparison_df = pd.read_csv(
        RESULT_DIR / "Complete_CNN_Comparison.csv"
    )

    results = comparison_df.to_dict(
        orient="records"
    )

    return render_template(
        "comparison.html",
        results=results
    )


# ======================================
# API ERROR HANDLING
# ======================================

@app.errorhandler(413)
def file_too_large(error):

    return jsonify({
        "error": "Image file is too large."
    }), 413


# ======================================
# RUN FLASK APPLICATION
# ======================================

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
