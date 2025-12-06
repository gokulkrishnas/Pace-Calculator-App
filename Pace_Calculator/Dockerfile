FROM php:8.2-apache

# Enable Apache rewrite + allow .htaccess
RUN a2enmod rewrite \
 && printf "<Directory /var/www/html>\n\tAllowOverride All\n\tRequire all granted\n</Directory>\n" \
    > /etc/apache2/conf-available/allow-override.conf \
 && a2enconf allow-override

# PHP extensions (PDO MySQL, mysqli). Add more here if needed later (gd, zip, intl, etc.)
RUN docker-php-ext-install pdo pdo_mysql mysqli

# Sensible PHP limits (helps CSV/GPX uploads)
RUN { \
  echo "upload_max_filesize=16M"; \
  echo "post_max_size=16M"; \
  echo "max_execution_time=120"; \
  echo "memory_limit=256M"; \
} > /usr/local/etc/php/conf.d/uploads.ini

# (Optional) Enable opcache (faster in prod; safe for dev too)
RUN docker-php-ext-enable opcache || true

WORKDIR /var/www/html
# Keep COPY so the image can run even without a bind mount
COPY . /var/www/html

EXPOSE 80
