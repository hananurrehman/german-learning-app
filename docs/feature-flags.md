# Feature flags

Optional app experiences are registered at build time from `config/features.js`.

## Quick Scrum

Quick Scrum is hidden by default. To enable it in a local personal build, create
an untracked `.env.local` file:

```dotenv
EXPO_PUBLIC_ENABLE_QUICK_SCRUM=true
```

Restart Expo after changing the value so the JavaScript bundle is rebuilt.

For an EAS build, configure the same variable in the intended EAS environment
instead of committing a personal `.env.local` file.

This is a visibility flag, not an authorization boundary. The feature source
remains available in this public repository and the value is embedded in the
built app.
