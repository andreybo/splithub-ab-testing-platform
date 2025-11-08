#!/bin/bash

# SplitHub Setup Script
# This script helps you set up the SplitHub development environment

set -e

echo "🚀 SplitHub Setup Script"
echo "========================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version must be 18 or higher. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check if pnpm is installed
if ! command -v pnpm &> /dev/null; then
    echo "📦 pnpm not found. Installing pnpm..."
    npm install -g pnpm
else
    echo "✅ pnpm $(pnpm -v) detected"
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
pnpm install

# Create configuration files from examples
echo ""
echo "⚙️  Setting up configuration files..."

# Backend configuration
if [ ! -f "splithub-go/wrangler.toml" ]; then
    cp splithub-go/wrangler.example.toml splithub-go/wrangler.toml
    echo "✅ Created splithub-go/wrangler.toml from example"
else
    echo "⚠️  splithub-go/wrangler.toml already exists, skipping..."
fi

# Frontend configuration
if [ ! -f "splithub-ui/.env" ]; then
    cp splithub-ui/.env.example splithub-ui/.env
    echo "✅ Created splithub-ui/.env from example"
else
    echo "⚠️  splithub-ui/.env already exists, skipping..."
fi

echo ""
echo "✨ Setup complete! Next steps:"
echo ""
echo "1. Configure your environment:"
echo "   - Edit splithub-go/wrangler.toml with your Cloudflare settings"
echo "   - Edit splithub-ui/.env with your API URLs and keys"
echo ""
echo "2. Set up Cloudflare Workers:"
echo "   - Install Wrangler CLI: npm install -g wrangler"
echo "   - Login to Cloudflare: wrangler login"
echo "   - Create D1 database: wrangler d1 create splithub-db"
echo "   - Create KV namespace: wrangler kv:namespace create exredis"
echo "   - Create R2 bucket: wrangler r2 bucket create splithub-logs"
echo ""
echo "3. Run database migrations:"
echo "   - cd splithub-go"
echo "   - pnpm run db:migrate"
echo ""
echo "4. Start development:"
echo "   - pnpm run dev          # Start all services"
echo "   - pnpm run dev:ui       # Start UI only (port 3000)"
echo "   - pnpm run dev:api      # Start API only (port 8787)"
echo ""
echo "📚 For more information, see README.md"
echo ""
