<div align="center">

<img src="https://files.splithub.io/sh-logo.png" alt="SplitHub Logo" width="200"/>

# SplitHub - Open Source A/B Testing Platform

![SplitHub](https://img.shields.io/badge/SplitHub-A%2FB%20Testing-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-orange)

**A powerful, developer-friendly A/B testing platform built on Cloudflare Workers edge computing**

[Website](https://splithub.io) • [Documentation](https://docs.splithub.io/) • [Features](#features) • [Quick Start](#quick-start) • [Contributing](#contributing)

---

<img src="https://files.splithub.io/lap.png" alt="SplitHub Dashboard" width="800"/>

</div>

---

## About

SplitHub is a modern, open-source A/B testing platform designed to help businesses optimize conversion rates through data-driven experimentation. Built on Cloudflare Workers for global edge computing performance, it provides a complete solution for creating, deploying, and analyzing split tests.

### 🌐 Hosted Service

**Don't want to self-host?** Try the fully managed version at **[splithub.io](https://splithub.io)**

The hosted version includes:
- ✨ Zero setup - start testing in minutes
- 🔄 Automatic updates and maintenance
- 💪 Enterprise-grade infrastructure
- 📊 Advanced analytics and AI insights
- 🛟 Priority support

Perfect for teams who want to focus on optimization without managing infrastructure.

### 💻 Self-Hosted

This open-source version gives you complete control and can be deployed on Cloudflare's generous free tier. Ideal for developers, startups, and teams who want full ownership of their data and infrastructure.

### Why SplitHub?

- **⚡ Edge Computing**: Deploy tests globally with minimal latency using Cloudflare Workers
- **📊 Real-time Analytics**: Track impressions, conversions, and engagement metrics in real-time
- **🎯 Advanced Targeting**: Configure complex targeting rules based on location, device, browser, and more
- **🔒 Privacy-First**: Anonymous visitor tracking with no PII collection
- **🚀 Easy Integration**: Simple JavaScript snippet integration
- **💰 Cost-Effective**: Run on Cloudflare's free tier for small to medium projects

---

## Features

### Testing Capabilities

- ✅ URL-based split testing with multiple variants
- ✅ Precise traffic allocation control (percentage-based distribution)
- ✅ Scheduled tests with automatic start/end times
- ✅ Impression limits to control test scope
- ✅ Advanced targeting rules (geo, device, browser, OS, referrer, etc.)

### Analytics & Reporting

- 📈 Real-time conversion tracking
- 📊 Statistical significance calculations
- 🌍 Geographic data visualization
- 📱 Device/browser/OS segmentation
- ⏱️ Engagement metrics (time on page, scroll depth)
- 📤 Data export functionality
- 🎨 Beautiful charts and visualizations

### Developer Experience

- 🔧 Simple JavaScript integration
- ⚙️ Non-blocking async script loading
- 🎯 Custom conversion event tracking
- 🔌 REST API for advanced integrations
- 📝 TypeScript support throughout

---

## Architecture

### Tech Stack

**Frontend (splithub-ui)**
- React 18 + TypeScript
- Vite for build tooling
- Tailwind CSS + Flowbite components
- React Query for state management
- ApexCharts & Recharts for visualizations

**Backend (splithub-go)**
- Cloudflare Workers (edge computing)
- Cloudflare D1 (SQLite database)
- Cloudflare R2 (object storage)
- Cloudflare KV (caching)
- Cloudflare Analytics Engine
- Drizzle ORM

**Client Library (splithub-clientjs)**
- Vanilla JavaScript
- Lightweight and non-blocking
- localStorage for visitor tracking

### How It Works

1. **Dashboard**: Web interface for creating and managing tests
2. **API**: Cloudflare Workers-based edge functions processing test data
3. **Client Library**: JavaScript snippet that runs on your website to execute tests

```mermaid
graph LR
    A[Visitor] -->|Visits Website| B[Client Library]
    B -->|Checks Active Tests| C[API Edge Workers]
    C -->|Returns Test Config| B
    B -->|Redirects to Variant| D[Variant Page]
    D -->|Tracks Events| C
    C -->|Stores Data| E[D1 Database]
    C -->|Caches Config| F[KV Store]
    G[Dashboard] -->|Fetches Analytics| C
```

---

## Quick Start

### Prerequisites

- **Node.js** >= 18.0.0
- **pnpm** >= 8.0.0
- **Cloudflare Account** (free tier works)
- **Wrangler CLI** (Cloudflare Workers CLI)

### Installation

1. **Clone the repository**

```bash
git clone https://github.com/andreybo/splithub-ab-testing-platform.git
cd splithub-ab-testing-platform
```

2. **Run the setup script**

```bash
chmod +x setup.sh
./setup.sh
```

This will:
- Install all dependencies
- Create configuration files from templates
- Provide next steps for Cloudflare setup

3. **Configure Cloudflare**

```bash
# Install Wrangler CLI
npm install -g wrangler

# Login to Cloudflare
wrangler login

# Create required resources
wrangler d1 create splithub-db
wrangler kv:namespace create exredis
wrangler r2 bucket create splithub-logs
```

4. **Update configuration files**

Edit `splithub-go/wrangler.toml` with your Cloudflare resource IDs:

```toml
[[d1_databases]]
binding = "DB"
database_name = "splithub-db"
database_id = "your-d1-database-id"

[[kv_namespaces]]
binding = "exredis"
id = "your-kv-namespace-id"

[[r2_buckets]]
binding = "LOGS_BUCKET"
bucket_name = "splithub-logs"
```

Edit `splithub-ui/.env` with your configuration (copy from `.env.example`):

```env
VITE_baseURL=http://localhost:8787
```

5. **Run database migrations**

```bash
cd splithub-go
pnpm run db:migrate
```

6. **Start development servers**

```bash
# From root directory
pnpm run dev
```

This starts:
- Frontend UI: http://localhost:3000
- API backend: http://localhost:8787
- Drizzle Studio: http://localhost:4984

---

## Development

### Monorepo Structure

```
splithub-ab-testing-platform/
├── splithub-ui/          # React frontend
├── splithub-go/          # Cloudflare Workers backend
├── splithub-clientjs/    # Client-side JavaScript library
├── package.json          # Root package configuration
├── pnpm-workspace.yaml   # Workspace configuration
└── setup.sh              # Setup script
```

### Available Commands

**Root Level (all services)**
```bash
pnpm run dev              # Start all services (UI + API + Studio)
pnpm run build            # Build all packages
pnpm run lint             # Lint all packages
pnpm run typecheck        # Type-check all packages
```

**Individual Services**
```bash
pnpm run dev:ui           # Start UI only (port 3000)
pnpm run dev:api          # Start API only (port 8787)
pnpm run studio           # Start Drizzle Studio (port 4984)
```

**Backend (splithub-go)**
```bash
cd splithub-go
pnpm run dev              # Start development server
pnpm run deploy           # Deploy to Cloudflare
pnpm run db:generate      # Generate migrations
pnpm run db:migrate       # Run migrations
pnpm run db:studio        # Open Drizzle Studio
pnpm run typecheck        # TypeScript type checking
pnpm run lint             # ESLint
```

**Frontend (splithub-ui)**
```bash
cd splithub-ui
pnpm run dev              # Start development server
pnpm run build            # Production build
pnpm run preview          # Preview production build
pnpm run lint             # ESLint
pnpm run typecheck        # TypeScript type checking
```

### Database Management

SplitHub uses Drizzle ORM with Cloudflare D1 (SQLite). The schema is defined in `splithub-go/src/schema.ts`.

**Creating migrations:**
```bash
cd splithub-go
pnpm run db:generate
```

**Applying migrations:**
```bash
pnpm run db:migrate       # Local development
wrangler d1 migrations apply splithub-db  # Production
```

**Database GUI:**
```bash
pnpm run db:studio
# Opens at http://localhost:4984
```

---

## Deployment

### Deploy to Cloudflare

1. **Build the project**

```bash
pnpm run build
```

2. **Deploy the backend**

```bash
cd splithub-go
wrangler deploy
```

3. **Deploy the frontend**

Set up a Cloudflare Pages project or deploy to your preferred hosting:

```bash
cd splithub-ui
pnpm run build
# Upload the dist/ folder to your hosting provider
```

### Environment Variables

**Backend (Cloudflare Workers)**

Set secrets using Wrangler:

```bash
wrangler secret put STRIPE_SECRET_KEY
wrangler secret put OPENAI_API_KEY
```

**Frontend**

Create `.env.production`:

```env
VITE_baseURL=https://your-worker.your-subdomain.workers.dev
```

---

## Usage

### Creating Your First A/B Test

1. **Create a project** in the dashboard
2. **Add a website** (domain) to your project
3. **Create a test** with:
   - Original page URL (control)
   - Variant URLs
   - Traffic allocation (e.g., 50/50 split)
   - Optional: targeting rules, schedule, impression limits

4. **Install the snippet** on your website:

```html
<script>
  (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'t.id':i});
  var f=d.getElementsByTagName(s)[0],j=d.createElement(s);
  j.async=true;j.src='https://your-cdn-url/sh-full.min.js';
  f.parentNode.insertBefore(j,f);
  })(window,document,'script','_sh','YOUR_PROJECT_ID');
</script>
```

5. **Activate the test** and monitor results in real-time

### Tracking Conversions

**Automatic tracking** (pageviews and engagement):
- Impressions are tracked automatically
- Time on page and scroll depth are measured

**Custom conversion events**:

```javascript
// Track a conversion
if (window.SplitHub) {
  window.SplitHub.trackConversion();
}
```

### API Integration

Access test configuration and analytics via REST API:

```bash
# Get active tests for a domain
GET /api/ab-test?website_id=YOUR_WEBSITE_ID

# Track an impression
POST /api/impression
{
  "test_id": "test-123",
  "variant_id": "variant-456",
  "website_id": "website-789"
}

# Get analytics
GET /api/analytics/aggregated?test_id=test-123
```

**📚 For complete API documentation and guides, visit [docs.splithub.io](https://docs.splithub.io/)**

---

## Contributing

Contributions are welcome! This project is open source and we appreciate all forms of contributions.

### Ways to Contribute

- 🐛 Report bugs and issues
- 💡 Suggest new features or improvements
- 📝 Improve documentation
- 🔧 Submit pull requests with bug fixes or features
- ⭐ Star the project if you find it useful

### Development Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run linting and type checking (`pnpm run lint && pnpm run typecheck`)
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to your branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

### Code Style

- TypeScript with strict typing
- ESLint + Prettier for code formatting
- Functional React components with hooks
- Comprehensive error handling

---

## Support the Project

SplitHub is created and maintained by [Andrew Bro](https://andrewbro.com).

If you find this project useful, consider supporting its development:

**💖 Sponsor on GitHub**

Visit [github.com/sponsors/andreybo](https://github.com/sponsors/andreybo) to become a sponsor.

Your sponsorship helps:
- 🚀 Keep the project actively maintained
- ✨ Add new features and improvements
- 🐛 Fix bugs quickly
- 📚 Improve documentation
- 💡 Provide community support

### Other Ways to Support

- ⭐ Star the repository
- 📢 Share the project with others
- 🐦 Follow [@andreybo](https://github.com/andreybo) on GitHub
- 💬 Join discussions and help other users

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

```
MIT License

Copyright (c) 2025 Andrew Bro

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction...
```

---

## Acknowledgments

Built with amazing open source technologies:

- [Cloudflare Workers](https://workers.cloudflare.com/) - Edge computing platform
- [React](https://reactjs.org/) - UI framework
- [Vite](https://vitejs.dev/) - Build tool
- [Drizzle ORM](https://orm.drizzle.team/) - TypeScript ORM
- [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS framework
- [ApexCharts](https://apexcharts.com/) - Modern charting library

---

## Links

- **Website**: [splithub.io](https://splithub.io) - Hosted A/B testing service
- **Documentation**: [docs.splithub.io](https://docs.splithub.io/) - Complete guides and API reference
- **Author**: [Andrew Bro](https://andrewbro.com) | [GitHub](https://github.com/andreybo)
- **Sponsor**: [github.com/sponsors/andreybo](https://github.com/sponsors/andreybo)
- **Issues**: [GitHub Issues](https://github.com/andreybo/splithub-ab-testing-platform/issues)
- **Discussions**: [GitHub Discussions](https://github.com/andreybo/splithub-ab-testing-platform/discussions)

---

<div align="center">

**Made with ❤️ by [Andrew Bro](https://andrewbro.com)**

Try the hosted version at [splithub.io](https://splithub.io) or sponsor the project at [github.com/sponsors/andreybo](https://github.com/sponsors/andreybo) ⭐

</div>
