FROM python:3.12-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

EXPOSE 5000
CMD ["python", "app.py"]

FROM php:8.2-apache

# Enable Apache rewrite (optional but useful)
RUN a2enmod rewrite

# Install system deps needed by dompdf
RUN apt-get update && apt-get install -y \
    git unzip libzip-dev libpng-dev libjpeg-dev libfreetype6-dev \
    && docker-php-ext-install zip \
    && rm -rf /var/lib/apt/lists/*

# Install Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Copy all PDF_converter files (php + composer.json etc.)
COPY . /var/www/html/

# If you have composer.json for dompdf, install vendor/
# (safe even if no composer.json, but will fail if missing)
RUN if [ -f composer.json ]; then composer install --no-interaction --no-dev --prefer-dist; fi

EXPOSE 80
