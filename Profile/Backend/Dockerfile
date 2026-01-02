# Dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    postgresql-client \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first (for better caching)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application files (excluding start.sh for now)
COPY app.py run.py setup_database.py database_setup.sql ./
# Create start.sh inside container with proper Unix line endings
RUN echo '#!/bin/bash\n\
echo "Starting EISS Profile Backend..."\n\
python setup_database.py\n\
exec python run.py\n' > /start.sh && chmod +x /start.sh

# Expose port
EXPOSE 5001

# Health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:5001/ || exit 1

# Run the application
CMD ["/start.sh"]
