# TomatoCare

## Project Title

Tomato Leaf Disease Classification Using Transfer Learning: A Comparative Study of CNN Architecture

Course: CSC649

## Project Overview

TomatoCare is a web-based deep learning application developed to classify tomato leaf diseases using transfer learning. The system compares three CNN architectures: ResNet50, MobileNetV2 and EfficientNetB0.

## Supported Classes

- Healthy
- Early Blight
- Late Blight
- Leaf Mold
- Yellow Leaf Curl Virus

## System Features

- Tomato leaf image upload and preview
- CNN model selection
- Automated disease classification
- Prediction confidence score
- Class probability visualization
- CNN performance comparison
- Computational efficiency comparison
- Performance comparison graphs

## Technologies Used

- Python 3.12
- TensorFlow and Keras
- Flask
- HTML
- CSS
- JavaScript
- Pandas
- NumPy
- Pillow
- Google Colab
- PyCharm

## Model Evaluation Results

| Model | Accuracy | Precision (Macro) | Recall (Macro) | F1-Score (Macro) |
|---|---:|---:|---:|---:|
| ResNet50 | 98.71% | 97.65% | 98.30% | 97.96% |
| MobileNetV2 | 97.48% | 95.96% | 95.92% | 95.91% |
| EfficientNetB0 | 98.03% | 96.71% | 97.44% | 97.05% |

ResNet50 achieved the highest test accuracy, while MobileNetV2 demonstrated the highest computational efficiency in the conducted experiments. EfficientNetB0 was selected as the default model based on its lowest validation loss.

## Installation and Setup

1. Extract the project folder.
2. Open the project using PyCharm.
3. Configure a Python 3.12 virtual environment.
4. Open the terminal.
5. Install the required dependencies:

   `python -m pip install -r requirements.txt`

6. Start the Flask application:

   `python app.py`

7. Open the following address in a web browser:

   http://127.0.0.1:5000

## How to Use

1. Open the TomatoCare website.
2. Navigate to Disease Detection.
3. Upload a tomato leaf image.
4. Select a CNN model.
5. Click Detect Disease.
6. View the predicted class, confidence score and class probabilities.
7. Navigate to Model Comparison to view the experimental results.

## System Testing

Five images were selected from the held-out test dataset and evaluated using all three CNN models through the website. All 15 prediction tests returned the correct class labels.

## Limitations

- The system supports only five tomato leaf classification classes.
- Prediction performance may vary depending on image quality, lighting and background conditions.
- Images outside the supported classes may be incorrectly classified.
- The application currently runs on a local Flask server.
- Predictions are intended for educational purposes and are not a confirmed plant diagnosis.

## Project Year

2026 — TomatoCare | CSC649 Project