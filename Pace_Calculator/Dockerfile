FROM php:8.2-apache

RUN a2enmod rewrite \
 && printf "<Directory /var/www/html>\n\tAllowOverride All\n\tRequire all granted\n</Directory>\n" \
    > /etc/apache2/conf-available/allow-override.conf \
 && a2enconf allow-override

# System deps for composer + dompdf + ✅ Postgres headers (libpq-dev)
RUN apt-get update && apt-get install -y --no-install-recommends \
    git unzip zip libzip-dev \
    libpng-dev libjpeg62-turbo-dev libfreetype6-dev \
    libpq-dev \
 && docker-php-ext-configure gd --with-freetype --with-jpeg \
 && docker-php-ext-install gd zip \
 && rm -rf /var/lib/apt/lists/*

# ✅ Postgres driver for RDS Postgres
# (pdo is already included in PHP; no need to install pdo explicitly)
RUN docker-php-ext-install pdo_pgsql pgsql

# Optional but ok
RUN docker-php-ext-enable opcache || true

# PHP limits
RUN { \
  echo "upload_max_filesize=16M"; \
  echo "post_max_size=16M"; \
  echo "max_execution_time=120"; \
  echo "memory_limit=256M"; \
} > /usr/local/etc/php/conf.d/uploads.ini

# Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
COPY . /var/www/html


# ✅ Create upload dirs + set permissions for PHP (www-data)
RUN mkdir -p /var/www/html/admin/uploads/gpx \
 && chown -R www-data:www-data /var/www/html/admin/uploads \
 && chmod -R 775 /var/www/html/admin/uploads
 
# Install PHP deps
RUN composer install --no-dev --prefer-dist --no-interaction

EXPOSE 80
