# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "oidn==0.2.1", "opencv-python-headless==5.1.0.95"]
# ///
"""Reads a noisy PNG from stdin and saves a clean WebP to the given path."""

import sys

import cv2
import numpy as np
import oidn

WEBP_QUALITY = 84

encoded = np.frombuffer(sys.stdin.buffer.read(), np.uint8)
noisy = cv2.cvtColor(cv2.imdecode(encoded, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
noisy = np.ascontiguousarray(noisy, np.float32) / 255
clean = np.zeros_like(noisy)
height, width, _ = noisy.shape

device = oidn.NewDevice()
oidn.CommitDevice(device)
denoiser = oidn.NewFilter(device, "RT")
oidn.SetSharedFilterImage(
    denoiser, "color", noisy, oidn.FORMAT_FLOAT3, width, height
)
oidn.SetSharedFilterImage(
    denoiser, "output", clean, oidn.FORMAT_FLOAT3, width, height
)
oidn.CommitFilter(denoiser)
oidn.ExecuteFilter(denoiser)

image = cv2.cvtColor((clean.clip(0, 1) * 255).round().astype(np.uint8), cv2.COLOR_RGB2BGR)
if not cv2.imwrite(sys.argv[1], image, [cv2.IMWRITE_WEBP_QUALITY, WEBP_QUALITY]):
    sys.exit(f"Could not write {sys.argv[1]}")
