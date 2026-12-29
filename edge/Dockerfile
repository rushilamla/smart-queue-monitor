FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir --only-binary=:all: numpy==1.26.4 opencv-python-headless==4.11.0.86
COPY web-model/yolox_nano.onnx web-model/YOLOX-LICENSE.txt web-model/credits.txt ./web-model/
COPY edge/agent.py ./edge/
USER 65532:65532
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD python -c "import time,os; assert time.time()-os.stat('/tmp/queueiq-last').st_mtime<65"
CMD ["python","-B","edge/agent.py"]
