# URL Shortener Microservice + React Frontend

## Backend (single microservice)
- Port: 4002
- Endpoints:
  - POST `/shorturls` body `{ url: string, validity?: number (minutes), shortcode?: string }`
    - 201 `{ shortLink: string, expiry: ISO8601 }`
  - GET `/shorturls/:shortcode`
    - 200 `{ shortcode, originalUrl, createdAt, expiresAt, totalClicks, clicks: [{ timestamp, source, location, ip, userAgent }] }`
  - GET `/:shortcode` -> 302 redirect (410 if expired, 404 if not found)

## Run
```bash
# in one terminal
cd services/url-service
npm run dev

# in another terminal
cd frontend
npm start
```

## Frontend
- Runs at http://localhost:3000
- Pages:
  - Shortener: up to 5 concurrent URLs, optional validity (minutes) and shortcode
  - Stats: query by shortcode and view analytics

## Notes
- Default validity is 30 minutes when not provided.
- Mandatory logging via custom logger in both backend and frontend.
