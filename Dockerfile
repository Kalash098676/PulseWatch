# The backend and the ML in one image, because Node starts Python itself.
# Debian "trixie" comes with Python 3.13, the version used in development.
FROM node:26-trixie-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-venv \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Packages first: Docker reuses these slow steps while only the code changes.
# The backend looks for Python in ml/.venv, the same place as in development.
COPY ml/requirements.txt ml/
RUN python3 -m venv ml/.venv \
  && ml/.venv/bin/pip install --no-cache-dir -r ml/requirements.txt
COPY backend/package.json backend/package-lock.json backend/
RUN npm ci --omit=dev --prefix backend

COPY ml/detector.py ml/models.py ml/
COPY backend/src backend/src

# One maths thread is enough for this small model and saves memory.
ENV NODE_ENV=production OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1

USER node
WORKDIR /app/backend
CMD ["node", "src/server.js"]
