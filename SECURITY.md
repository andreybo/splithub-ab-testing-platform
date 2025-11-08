# Security Policy

## Supported Versions

We release security updates for the following versions:

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability in SplitHub, please report it responsibly.

### How to Report

**Please DO NOT report security vulnerabilities through public GitHub issues.**

Instead, please email security concerns to: **[Andrew Bro](https://github.com/andreybo)**

Alternatively, you can use GitHub's private vulnerability reporting:
1. Go to the [Security tab](https://github.com/andreybo/splithub-ab-testing-platform/security)
2. Click "Report a vulnerability"
3. Fill out the vulnerability report form

### What to Include

Please include as much of the following information as possible:

- Type of vulnerability (e.g., SQL injection, XSS, authentication bypass)
- Full paths of source file(s) related to the vulnerability
- Location of the affected source code (tag/branch/commit or direct URL)
- Step-by-step instructions to reproduce the issue
- Proof-of-concept or exploit code (if possible)
- Impact of the issue, including how an attacker might exploit it

### Response Timeline

- **Initial Response**: We will acknowledge your report within 48 hours
- **Status Update**: We will provide a detailed response within 7 days, including next steps
- **Fix Timeline**: We will work to release a fix as quickly as possible, typically within 30 days for critical issues

### Disclosure Policy

- Please give us reasonable time to address the vulnerability before any public disclosure
- We will credit you in the security advisory (unless you prefer to remain anonymous)
- Once the vulnerability is fixed, we will publish a security advisory

## Security Best Practices

When deploying SplitHub, please follow these security best practices:

### Secrets Management

- **NEVER** commit `.env` files or `wrangler.toml` with real credentials
- Use `wrangler secret put` for all sensitive values (API keys, secrets, tokens)
- Rotate API keys and secrets regularly
- Use different secrets for development, staging, and production

### Cloudflare Workers

- Enable rate limiting to prevent abuse
- Use Cloudflare's WAF (Web Application Firewall) features
- Implement proper CORS policies
- Use HTTPS only for all endpoints

### Database Security

- Use Cloudflare D1's built-in security features
- Implement proper access controls
- Regularly backup your database
- Monitor for unusual query patterns

### Authentication

- Use strong JWT secrets
- Implement proper session management
- Enable OAuth only from trusted providers
- Implement rate limiting on authentication endpoints

### Client-Side Integration

- Always load the SplitHub client script from a trusted CDN
- Implement Content Security Policy (CSP) headers
- Validate all user inputs
- Use HTTPS for all API communications

## Known Security Considerations

### Privacy

- SplitHub uses anonymous visitor tracking (no PII collection by default)
- Visitor IDs are generated client-side using localStorage
- Consider implementing a cookie consent banner based on your jurisdiction

### Third-Party Services

This project integrates with:
- Stripe (payment processing)
- OpenAI (optional AI features)
- Google OAuth (optional authentication)

Ensure you comply with each service's security requirements and terms of service.

## Security Updates

Security updates will be released as patch versions (e.g., 1.0.1) and announced via:
- GitHub Security Advisories
- Release notes
- Repository README

Subscribe to repository notifications to stay informed about security updates.

## Contact

For security-related questions or concerns, contact:
- Email: Via GitHub profile
- GitHub: [@andreybo](https://github.com/andreybo)

Thank you for helping keep SplitHub and its users safe!
