from PIL import Image
import matplotlib.pyplot as plt

original = Image.open("sample_leaf.jpg")

processed = original.convert("RGB")
processed = processed.resize((224, 224))

plt.figure(figsize=(8, 4))

plt.subplot(1, 2, 1)
plt.imshow(original)
plt.title(f"Before\n{original.size}")
plt.axis("off")

plt.subplot(1, 2, 2)
plt.imshow(processed)
plt.title("After\n224 x 224 pixels")
plt.axis("off")

plt.tight_layout()
plt.savefig("preprocessing_result.png", dpi=300)
plt.show()