# Contributing to SplitHub

Thank you for your interest in contributing to SplitHub! We welcome contributions from the community and are grateful for your support.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Code Style Guidelines](#code-style-guidelines)
- [Commit Message Guidelines](#commit-message-guidelines)
- [Pull Request Process](#pull-request-process)
- [Reporting Bugs](#reporting-bugs)
- [Suggesting Features](#suggesting-features)

## Code of Conduct

This project adheres to a Code of Conduct that all contributors are expected to follow. Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before contributing.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check the existing issues to avoid duplicates. When creating a bug report, include as many details as possible:

- **Use a clear and descriptive title**
- **Describe the exact steps to reproduce the problem**
- **Provide specific examples** (code snippets, screenshots, etc.)
- **Describe the behavior you observed and what you expected**
- **Include your environment details** (OS, Node version, browser, etc.)

### Suggesting Features

Feature suggestions are welcome! Please:

- **Use a clear and descriptive title**
- **Provide a detailed description** of the proposed feature
- **Explain why this feature would be useful** to most users
- **Include examples** of how the feature would work

### Contributing Code

We love pull requests! Here's how to contribute code:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Write/update tests if applicable
5. Update documentation
6. Submit a pull request

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0
- Cloudflare account (free tier works)
- Wrangler CLI

### Setup Development Environment

1. **Fork and clone the repository**

```bash
git clone https://github.com/YOUR_USERNAME/splithub-ab-testing-platform.git
cd splithub-ab-testing-platform
```

2. **Run the setup script**

```bash
chmod +x setup.sh
./setup.sh
```

3. **Configure your environment**

Edit `splithub-go/wrangler.toml` and `splithub-ui/.env` with your development settings.

4. **Start development servers**

```bash
pnpm run dev
```

This starts:
- Frontend UI: http://localhost:3000
- API backend: http://localhost:8787
- Drizzle Studio: http://localhost:4984

## Development Workflow

### Project Structure

```
splithub-ab-testing-platform/
├── splithub-ui/          # React frontend
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── views/        # Page components
│   │   ├── hooks/        # Custom React hooks
│   │   ├── contexts/     # React contexts
│   │   └── utils/        # Utility functions
├── splithub-go/          # Cloudflare Workers backend
│   ├── src/
│   │   ├── services/     # Business logic
│   │   ├── routes/       # API endpoints
│   │   ├── middleware/   # Request middleware
│   │   └── schema.ts     # Database schema
└── splithub-clientjs/    # Client-side library
```

### Available Commands

**Development**
```bash
pnpm run dev              # Start all services
pnpm run dev:ui           # Start UI only
pnpm run dev:api          # Start API only
pnpm run studio           # Start Drizzle Studio
```

**Testing & Quality**
```bash
pnpm run lint             # Run ESLint
pnpm run typecheck        # Run TypeScript checks
pnpm run test             # Run tests
```

**Building**
```bash
pnpm run build            # Build all packages
pnpm run build:ui         # Build UI only
pnpm run build:api        # Build API only
```

### Making Changes

1. **Create a feature branch** from `main`

```bash
git checkout -b feature/your-feature-name
```

2. **Make your changes** following the code style guidelines

3. **Test your changes** thoroughly

```bash
pnpm run lint
pnpm run typecheck
pnpm run test
```

4. **Commit your changes** with a clear commit message

```bash
git add .
git commit -m "feat: add amazing new feature"
```

## Code Style Guidelines

### TypeScript/JavaScript

- Use **TypeScript** with strict type checking
- Use **functional components** with hooks in React
- Prefer **arrow functions** for component definitions
- Use **async/await** over promises when possible
- Add **JSDoc comments** for complex functions

### Naming Conventions

- **Components**: PascalCase (e.g., `TestCard.jsx`)
- **Files**: camelCase or kebab-case (e.g., `userService.ts`, `test-card.jsx`)
- **Functions**: camelCase (e.g., `getUserData`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `API_BASE_URL`)
- **Types/Interfaces**: PascalCase (e.g., `UserProfile`)

### Code Formatting

We use Prettier and ESLint for code formatting:

```bash
pnpm run lint              # Check for issues
pnpm run lint --fix        # Auto-fix issues
```

### Best Practices

- **DRY (Don't Repeat Yourself)**: Extract reusable logic into functions/hooks
- **SOLID principles**: Write modular, maintainable code
- **Error handling**: Always handle errors gracefully
- **Security**: Never commit secrets, sanitize user inputs
- **Performance**: Optimize database queries, use caching when appropriate
- **Accessibility**: Follow WCAG guidelines for UI components

## Commit Message Guidelines

We follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- **feat**: New feature
- **fix**: Bug fix
- **docs**: Documentation changes
- **style**: Code style changes (formatting, no logic changes)
- **refactor**: Code refactoring
- **perf**: Performance improvements
- **test**: Adding or updating tests
- **chore**: Build process or auxiliary tool changes

### Examples

```bash
feat(ui): add export functionality to test results
fix(api): resolve race condition in cache warming
docs(readme): update installation instructions
refactor(services): simplify aggregation logic
```

## Pull Request Process

1. **Update documentation** if you're changing functionality

2. **Ensure all tests pass** and code follows style guidelines

```bash
pnpm run lint
pnpm run typecheck
pnpm run build
```

3. **Update the README.md** if needed with details of changes

4. **Create a pull request** with a clear title and description

   - Reference any related issues (e.g., "Fixes #123")
   - Describe what changed and why
   - Include screenshots for UI changes
   - List any breaking changes

5. **Wait for review** from maintainers

   - Address any feedback or requested changes
   - Keep the PR focused on a single feature/fix
   - Rebase if needed to resolve conflicts

6. **Celebrate!** Your contribution will be merged 🎉

### PR Checklist

Before submitting, ensure:

- [ ] Code follows the style guidelines
- [ ] Self-review of code completed
- [ ] Comments added for complex logic
- [ ] Documentation updated
- [ ] No new warnings or errors
- [ ] Tests added/updated if applicable
- [ ] All tests passing
- [ ] Commit messages follow guidelines

## Reporting Security Issues

**DO NOT** report security vulnerabilities through public GitHub issues.

Please refer to our [Security Policy](SECURITY.md) for responsible disclosure.

## Questions?

- **Documentation**: Check the [README](README.md)
- **Issues**: Search [existing issues](https://github.com/andreybo/splithub-ab-testing-platform/issues)
- **Discussions**: Join [GitHub Discussions](https://github.com/andreybo/splithub-ab-testing-platform/discussions)

## License

By contributing to SplitHub, you agree that your contributions will be licensed under the [MIT License](LICENSE).

---

Thank you for contributing to SplitHub! Your efforts help make A/B testing more accessible to everyone. 🚀
