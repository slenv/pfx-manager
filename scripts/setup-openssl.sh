#!/bin/bash

# Create bin directory if not exists
mkdir -p bin

# Check if openssl exists in system
if command -v openssl &> /dev/null
then
    echo "Copying system openssl to bin/openssl..."
    cp $(command -v openssl) bin/openssl
    chmod +x bin/openssl
    echo "Done. Note: For distribution, you should replace this with a static build."
else
    echo "Warning: System openssl not found. Please place a compatible openssl binary in bin/openssl manually."
fi
