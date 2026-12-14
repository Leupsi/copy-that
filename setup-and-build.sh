#!/bin/bash
# Copy That – Setup & Build Script
# Run this on macOS or Windows (WSL/Git Bash)

set -e
echo "📦 Installing dependencies..."
npm install

echo ""
echo "🔨 Building frontend..."
npm run build

echo ""
echo "🖥  Building Electron app..."
if [[ "$OSTYPE" == "darwin"* ]]; then
  echo "→ macOS: building .dmg..."
  npx electron-builder --mac
  echo "✅ Done! Find your .dmg in dist-electron/"
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" || "$OS" == "Windows_NT" ]]; then
  echo "→ Windows: building .exe..."
  npx electron-builder --win
  echo "✅ Done! Find your installer in dist-electron/"
else
  echo "→ Building for both platforms..."
  npx electron-builder
fi
