# OpenWebTrack

A free and open-source website analytics platform.

<img src="./.github/preview.png" alt="OpenWebTrack Preview" width="800" />

### Quick Start

```yml
services:
    app:
        image: ghcr.io/openwebtrack/openwebtrack:latest
        container_name: openwebtrack
        restart: unless-stopped
        ports:
            - 8424:8424
        environment:
            - DATABASE_URL=postgres://postgres:{STRONG_PASSWORD}@db:5432/openwebtrack
            - ORIGIN=http://localhost:8424
            - AUTH_SECRET={STRONG_SECRET}
            - DISABLE_REGISTER=false
            # - AUTH_GOOGLE_CLIENT_ID=
            # - AUTH_GOOGLE_CLIENT_SECRET=
            # - SEARCH_CONSOLE_GOOGLE_CLIENT_ID=
            # - SEARCH_CONSOLE_GOOGLE_CLIENT_SECRET=
            # - CRON_SECRET={String} - For weekly summary emails
            # - SENDER_EMAIL=openwebtrack@yourdomain.com - To enable notifications set your email and preferred email provider
            # - RESEND_API_KEY={String}
            # - MAILEROO_API_KEY={String}
            # - SMTP_HOST=smtp.example.com
            # - SMTP_PORT=587
            # - SMTP_USER={String}
            # - SMTP_PASS={String}
        depends_on:
            - db

    db:
        image: postgres:17-alpine
        container_name: openwebtrack-db
        restart: unless-stopped
        ports:
            - 5432:5432
        environment:
            - POSTGRES_USER=postgres
            - POSTGRES_PASSWORD={STRONG_PASSWORD}
            - POSTGRES_DB=openwebtrack
        volumes:
            - postgres_data:/var/lib/postgresql/data

    # cron: Enable for weekly summary emails
    #     image: alpine:latest
    #     command: >
    #     sh -c "echo '0 9 * * 1 curl -s -H \"Authorization: Bearer ${CRON_SECRET}\" http://app:8424/api/cron/weekly-summary' > /etc/crontabs/root && crond -f -L /dev/stdout"
    #     depends_on:
    #     - app
volumes:
    postgres_data:
```

</details>

## Features

### Analytics & Insights

- **Real-time Traffic Monitoring**: Watch your visitors in real-time.
- **Detailed Pageviews**: Track URLs, titles, and referrers.
- **Entry & Exit Pages**: Identify which pages visitors land on and which pages they leave from.
- **Session Recording**: Monitor session duration and activity.
- **Custom Events**: Track specific user interactions (clicks, signups, etc.).
- **Customer Identification**: Identify and track customers based on payment data.
- **Geolocation Data**: See where your users are coming from (Country, Region, City).
- **Device & Tech Specs**: Analyze Browsers, OS, Device Types, and Screen Sizes.
- **PWA Detection**: Identify visitors using your site as a Progressive Web App.
- **UTM & Channel Tracking**: Measure campaign performance with automatic UTM parameter extraction and channel attribution (organic, paid, social, email, and more).
- **Traffic Spike Alerts**: Get instant notifications when your website experiences unusual traffic spikes.
- **Revenue Tracking**: Track payments and revenue per country, region, city, page, hostname, device, browser, OS, and referrer source with interactive tooltips showing detailed breakdowns.
- **Real-Time Map**: Visualize visitors and movements on an interactive globe.
- **Funnels**: Create custom funnels to analyze user journeys and identify drop-off points.
- **Google Search Console**: Connect your Google account from **Keywords** in a website's traffic sources card to see top search queries and their clicks, impressions, CTR, and average position.
- **Crawler traffic**: View requests from search, AI assistant, and training crawlers using Cloudflare Analytics or server-side tracking.

### Notifications & Alerts

- **Weekly Summary**: Receive automated weekly email reports with key analytics metrics including revenue data.
- **Traffic Spike Detection**: Configure thresholds to get notified when visitor counts exceed expectations.
- **Multi-Provider Support**: Send notifications via Resend, Maileroo, or custom SMTP servers.

### Visitor Intelligence

- **Visitor Profiles**: Track individual visitor journeys.
- **Retention Metrics**: "First seen" and "Last seen" tracking.
- **Auto-generated Identities**: Friendly names and avatars for anonymous visitors.

### Management & Tools

- **Multi-Website Support**: Manage all your projects from a single dashboard.
- **Team Collaboration**: Invite team members to view analytics.
- **Data Export/Import**: Full ownership of your data with easy export options.
- **Filtering**: Deep dive into data with filters (Date, Device, Location, etc.).
- **Traffic Exclusions**: Exclude specific IPs, URL paths, and countries from being tracked to filter out internal traffic and bots.
- **Embeddable Widget**: Embed a customisable real-time visitor counter widget on any webpage or external dashboard.
- **REST API**: Programmatic access to your analytics data using secure API keys.
- **MCP Server**: Connect AI assistants through the Model Context Protocol with one account-scoped key for every website you own or that is shared with you.

## Google Search Console setup

Configure one Google OAuth web application client for your OpenWebTrack deployment. Users connect their own Google accounts from **Keywords** in the traffic sources card and grant read-only access in Google. Their connection and property preferences are saved per OpenWebTrack account, including for websites shared with them.

1. Enable the Search Console API and configure the OAuth consent screen with the `https://www.googleapis.com/auth/webmasters.readonly` scope in Google Cloud. For a public cloud deployment, publish the OAuth app and complete any verification Google requires for the scope. [Google's Search Console authorization guide](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing)
2. Add `<ORIGIN>/api/integrations/search-console/callback` as an authorized redirect URI on the OAuth web client. For example, use `https://cloud.openwebtrack.one/api/integrations/search-console/callback` when that is your deployment's origin. [Google's OAuth web server setup](https://developers.google.com/identity/protocols/oauth2/web-server)
3. Set `SEARCH_CONSOLE_GOOGLE_CLIENT_ID` and `SEARCH_CONSOLE_GOOGLE_CLIENT_SECRET` once in the deployment environment. If both are omitted, OpenWebTrack uses the existing `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` pair. Register the callback on whichever client the deployment uses.
4. Apply the new tables with `npm run db:push` against the deployment database. The Docker entrypoint already runs this command.

## Crawler traffic

Find the **Crawler traffic** report below **Visitors** on the website dashboard. Configure its sources in **Settings → Crawlers**. When both sources are enabled, pick one in the report to avoid counting the same traffic twice. Reports identify known crawlers by their `User-Agent` and show up to 31 days at a time in UTC.

- **Cloudflare** queries live Analytics data for the connected zone. Set the DNS record serving your website to **Proxied** (orange cloud). For a **DNS only** record, use **Server-side tracking** below. Open **Settings → Crawlers → How to connect Cloudflare** for setup. Copy your **Zone ID** from the domain's **Overview → API** section. Create a custom token with **Account Analytics Read** in the **Entire Account** policy, and **Analytics Read** plus **Zone Read** in a **Specified Domains** policy for your domain. Paste the Zone ID and token into OpenWebTrack and select **Connect Cloudflare**. Adaptive sampling can make the counts estimates. [Cloudflare proxy status](https://developers.cloudflare.com/dns/proxy-status/) · [Cloudflare Domains](https://dash.cloudflare.com/?to=/:account/domains/overview) · [Cloudflare API Tokens](https://dash.cloudflare.com/?to=/:account/api-tokens)
- **Server-side tracking** needs a dedicated token created in **Settings → Crawlers**. Install [`@openwebtrack/crawler`](https://github.com/openwebtrack/crawler) and copy the example for your framework from the **Server-side tracking** card. Set `OPENWEBTRACK_CRAWLER_TOKEN` in the website server's environment and deploy. For a direct integration, send a JSON POST to `/api/v1/<websiteId>/crawlers` with `Authorization: Bearer <crawler-token>` and the body `{"url":"https://example.com/page","userAgent":"<original User-Agent>"}`. Schedule the POST in the background when the runtime supports it. OpenWebTrack stores hourly counts beginning with the first observed request and discards the raw URL and User-Agent.

Apply the new database tables with `npm run db:push` before using this feature. The Docker entrypoint applies the schema on startup.

## Contributing

We welcome contributions! Please check our [Contributing Guidelines](CONTRIBUTING.md) for details on how to report bugs, request features, and submit pull requests.

## License

See [LICENSE](LICENSE) for full details.
