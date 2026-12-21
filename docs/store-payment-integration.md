# Store checkout integration notes

## Sepal (payment gateway)

The implementation targets Sepal's current API reference. Keep the merchant API key server-side only (`SEPAL_API_KEY`); never expose it in browser code, logs, or public responses.

- Production base URL: `https://payment.sepal.ir/api/v1`
- Sandbox base URL: `https://payment.sepal.ir/api/v1/sandbox`
- Create a payment server-side with `POST /payment/request/`, sending `apiKey`, integer `amount` in Rial, `callbackUrl`, `invoiceNumber`, and `callbackMethod: "get"`. The documented minimum is 100,000 Rial. A successful response returns `status: true` and `paymentNumber`.
- Redirect the shopper's browser to `GET /payment/{paymentNumber}/`. Sepal requires the browser's `Referer` or `Origin`; do not fetch this redirect endpoint from the application server.
- Sepal sends the shopper back to the merchant callback with `status`, `paymentNumber`, and `invoiceNumber`. `status=1` means the bank flow reported success, **not** confirmed payment.
- The merchant server must then call `POST /payment/verify/` with `apiKey`, `paymentNumber`, and `invoiceNumber`. Only a successful verification whose returned amount exactly matches the order total may mark the order as paid. Verification is idempotent according to Sepal.
- Sandbox accepts any non-empty API key and uses the same API contract; switch to production only after end-to-end sandbox testing and entering the merchant key.

Official sources:

- [Sepal developer docs](https://sepal.ir/docs)
- [Create payment](https://sepal.ir/docs/api-reference/create-payment)
- [Redirect to gateway](https://sepal.ir/docs/api-reference/payment-process)
- [Merchant callback](https://sepal.ir/docs/api-reference/payment-callback)
- [Verify payment](https://sepal.ir/docs/api-reference/verify-payment)
- [Sandbox](https://sepal.ir/docs/sandbox)

## Supabase and Vercel deployment boundary

This repository has a Next.js storefront and a separate NestJS API. Vercel configuration currently builds only `apps/web`; the NestJS API, PostgreSQL and durable image storage must also be reachable for catalog, order, admin, upload, and payment callback flows. Configure the API's `DATABASE_URL` against the selected Supabase Postgres project, and configure a durable media driver before relying on uploads on an ephemeral/serverless runtime. Do not point production traffic at a local Docker volume.
