# @buildtrack/api-client

Isomorphic TypeScript HTTP client for BuildTrack Web and Mobile applications.

## Features

- Fully typed requests and responses using `@buildtrack/shared-types`
- Integrates seamlessly with Supabase JWT authentication
- Exposes high-level methods for Projects, Site Photos, AI Analysis, Baseline Prices (SINAPI/CUB), and BOM management.

## Example

```typescript
import { BuildTrackApiClient } from '@buildtrack/api-client';

const client = new BuildTrackApiClient({
  baseUrl: 'https://api.buildtrack.app',
  getAuthToken: async () => supabase.auth.getSession().then(s => s.data.session?.access_token ?? null)
});

const projects = await client.getProjects();
```
