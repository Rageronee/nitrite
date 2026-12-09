# Hugging Face Spaces (Docker, CPU Basic, port 7860)
# IMPORTANT: Never copy experimental BRIN data (data/) into the Docker image.
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

RUN useradd -m -u 1000 user
WORKDIR /app

# Copy dependency manifests first for layer caching
COPY pyproject.toml uv.lock ./
COPY src ./src
COPY api ./api

RUN uv sync --frozen --no-dev --no-editable \
    && chown -R user:user /app

USER user

ENV PATH="/app/.venv/bin:$PATH"
ENV MPLBACKEND="Agg"
ENV PORT="7860"

EXPOSE 7860

CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "7860"]

