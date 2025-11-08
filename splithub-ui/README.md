# SplitHub UI

This is the React frontend dashboard for SplitHub A/B Testing Platform.

## Tech Stack

- React 18 + TypeScript
- Vite for build tooling
- Tailwind CSS + Flowbite components
- React Query for state management
- ApexCharts & Recharts for data visualization

## Development

### Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0

### Getting Started

```bash
# Install dependencies
pnpm install

# Start development server
pnpm run dev
```

The development server will start at http://localhost:3000

### Available Scripts

- `pnpm run dev` - Start development server
- `pnpm run build` - Build for production
- `pnpm run build:staging` - Build for staging
- `pnpm run preview` - Preview production build
- `pnpm run lint` - Run ESLint
- `pnpm run typecheck` - Run TypeScript type checking

### Environment Variables

Copy `.env.example` to `.env` and configure:

```env
VITE_API_URL=http://localhost:8787
```

## Project Structure

```
src/
├── components/    # Reusable React components
├── views/         # Page components
├── hooks/         # Custom React hooks
├── services/      # API services
├── utils/         # Utility functions
├── contexts/      # React contexts
└── api/          # API client configuration
```

## Building for Production

```bash
# Build the project
pnpm run build

# The build output will be in the dist/ folder
```

## Deployment

The UI can be deployed to:
- Cloudflare Pages
- Vercel
- Netlify
- Any static hosting service

For Cloudflare Pages deployment:

```bash
pnpm run build
wrangler pages deploy dist
```

## Documentation

For full documentation, see the [main README](../README.md) in the repository root.

## License

MIT - see [LICENSE](../LICENSE) for details.
