#!/bin/bash
echo "Starting EISS Profile Backend..."
python setup_database.py
exec python run.py