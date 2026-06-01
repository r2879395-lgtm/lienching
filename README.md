# Lian Ching Store

Bilingual storefront + live inventory admin for 聯慶商店免洗餐具.

## Run

```bash
node server.js
```

Then open:
- http://localhost:3000/
- http://localhost:3000/admin.html

## Inventory API

- `GET /api/inventory`
- `PUT /api/inventory/:id`

Optional:
- `PORT=3000`
- `ADMIN_TOKEN=your-token`

If `ADMIN_TOKEN` is set, send it as `x-admin-token` from the admin page before saving.
