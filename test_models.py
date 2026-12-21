# Step 107: Test trained CNN models

import tensorflow as tf
import numpy as np
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"

model_names = [
    "ResNet50",
    "MobileNetV2",
    "EfficientNetB0"
]

successful = 0

for model_name in model_names:

    print("\nTesting:", model_name)

    model_path = MODEL_DIR / f"{model_name}_best.keras"

    try:
        tf.keras.backend.clear_session()

        model = tf.keras.models.load_model(
            model_path,
            compile=False
        )

        print("Model loaded successfully!")
        print("Input shape:", model.input_shape)
        print("Output shape:", model.output_shape)

        # Test using a dummy image
        dummy_image = np.zeros(
            (1, 224, 224, 3),
            dtype=np.float32
        )

        prediction = model.predict(
            dummy_image,
            verbose=0
        )

        assert prediction.shape == (1, 5)
        assert np.isfinite(prediction).all()
        assert np.allclose(prediction.sum(axis=1), 1.0)

        print("Prediction shape:", prediction.shape)
        print("Prediction test: PASSED")

        successful += 1

        del model

    except Exception as e:
        print("ERROR:", e)

print("\n==============================")
print(f"Models passed: {successful}/3")

if successful == 3:
    print("All models ready for website integration!")
else:
    print("Some models require troubleshooting.")