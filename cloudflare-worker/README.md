# Link2MP3 Telemetry (Cloudflare Worker + D1, free)

Anonymous, minimal usage telemetry for Link2MP3.

## What it collects
- `install_id` (random UUID generated on the user's machine)
- `event` (`app_opened`, `conversion_started`, `conversion_succeeded`, `conversion_failed`)
- `app_version`, `os`, `arch`
- `error_type` (only for failures)
- timestamp

No YouTube/Spotify links, no filenames, no personal data.

## Setup (free)

1. Install Wrangler and log in:
   ```bash
   npm install -g wrangler
   wrangler login
   ```

2. Create the D1 database:
   ```bash
   cd cloudflare-worker
   wrangler d1 create link2mp3-telemetry
   ```
   Copy the returned `database_id` into `wrangler.toml`.

3. Apply schema:
   ```bash
   wrangler d1 execute link2mp3-telemetry --remote --file=./schema.sql
   ```

4. Set admin token (for `/stats`):
   ```bash
   wrangler secret put ADMIN_TOKEN
   ```

5. Deploy:
   ```bash
   wrangler deploy
   ```

You’ll get a URL like `https://link2mp3-telemetry.<your-subdomain>.workers.dev`.

## Connect the app

Set the telemetry endpoint when running/building Link2MP3:

```bash
export LINK2MP3_TELEMETRY_URL="https://link2mp3-telemetry.<your-subdomain>.workers.dev/event"
link2mp3
```

Or put it in the app environment for packaged builds.

## Check stats

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "https://link2mp3-telemetry.<your-subdomain>.workers.dev/stats?days=30"
```

Returns unique active installs, opens, conversions, OS breakdown, and daily totals.
