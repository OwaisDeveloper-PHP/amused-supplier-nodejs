# Sell With Us — Public Submission API

Public, unauthenticated endpoint that receives submissions from the storefront
"Sell With Us" form and stores them in the `sell_with_us_submissions` table
(the same table the admin console's **Consignment → Sell With Us Entries**
screens read from).

## Endpoint

```
POST /api/sell-with-us
```

- No login/session required — this route sits **before** the `requireAuth`
  middleware in `src/routes/index.ts`.
- No CSRF token required — `/api/*` paths are exempted from CSRF verification
  in `src/app.ts` (CSRF is a browser-session protection; a public JSON API
  authenticates by other means).
- Accepts either `Content-Type: application/json` or
  `application/x-www-form-urlencoded`. (Do **not** use `multipart/form-data` —
  there's no file-upload middleware wired up; photo/video/receipt fields are
  expected to already be hosted URLs, e.g. from Cloudinary.)

## Request body (V5 Payload)

The V5 storefront form posts 31 flat bracket-notation keys (also supports
nested `contact: {...}` via url-encoded forms):

```json
{
  "form_type": "contact",
  "utf8": "✓",
  "contact[Selected_Category]": "Bags",
  "contact[Selected_Brand]": "Chanel",
  "contact[Item_Model]": "Classic Flap",
  "contact[Year_Purchased]": "3–5 years ago",
  "contact[Where_Purchased]": "Department store",
  "contact[Item_Condition]": "Brand New",
  "contact[Visible_Wear]": "Leather wear",
  "contact[Repairs]": "No",
  "contact[Item_Inclusions]": "Original box, Dust bag",
  "contact[Minimum_Price_Accepted]": "25000",
  "contact[Preference]": "A balance of both",
  "contact[Additional]": "Light wear on bottom corners.",
  "contact[Item_Notes]": "Proof of purchase: Yes | Receipt URL: https://res.cloudinary.com/example/image/upload/v1700000000/receipt.jpg | Newsletter opt-in: Yes | Submission ref: AMS-VKK4-132",
  "contact[First_Name]": "Noura",
  "contact[Last_Name]": "Alharbi",
  "contact[Phone_Number]": "+966 55 123 4567",
  "contact[email]": "noura@example.com",
  "contact[Photo_Front_URL]": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_front.jpg",
  "contact[Photo_Back_URL]": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_back.jpg",
  "contact[Photo_Interior_URL]": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_interior.jpg",
  "contact[Photo_Hardware_URL]": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_hardware.jpg",
  "contact[Photo_Serial_Code_URL]": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_serial.jpg",
  "contact[Photo_Wear_Marks_URL]": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_wear.jpg",
  "contact[Photo_Sides_URL]": "",
  "contact[Walkthrough_Video_URL]": "https://res.cloudinary.com/example/video/upload/v1700000000/video.mp4",
  "contact[City]": "",
  "contact[Referral_Source]": "",
  "contact[IBAN]": "",
  "h-captcha-response": ""
}
```

### Optional standalone metadata keys

In addition to parsing ` | `-delimited pairs from `contact[Item_Notes]`, the
endpoint accepts these optional keys either at the top level or inside
`contact[...]` (standalone non-empty values take priority over packed
`Item_Notes`):

- `proof_of_purchase` (`"Yes"` | `"No"`)
- `receipt_url` (HTTP/HTTPS URL to receipt image or PDF)
- `model_unsure` (`boolean` or `"Yes"` | `"No"`)
- `newsletter_opt_in` (`boolean` or `"Yes"` | `"No"`)
- `submission_ref` (client reference, e.g. `"AMS-VKK4-132"`)
- `image_url` (primary display image URL — never a PDF; falls back to `photos[0]` or an image `receipt_url`)

### Required fields

The request is rejected with `422` if any of these are missing/blank:

- `contact[First_Name]`
- `contact[Last_Name]`
- `contact[Selected_Category]`
- `contact[Selected_Brand]`
- At least one of `contact[email]` or `contact[Phone_Number]`

Everything else is optional. Category and brand values are unvalidated strings
(supporting `"Something else"` and custom `"Other"` brand entries).

### Field mapping

| Payload key / source | Column (`sell_with_us_submissions`) |
|---|---|
| `contact[Selected_Category]` | `category` |
| `contact[Selected_Brand]` | `brand` |
| `contact[Item_Condition]` | `condition` |
| `contact[Item_Inclusions]` | `inclusions` |
| `contact[Item_Model]` | `model` |
| `contact[Item_Colour]` *(legacy V4)* | `colour` |
| `contact[Item_Size]` *(legacy V4)* | `size` |
| `contact[Item_Material]` *(legacy V4)* | `material` |
| `contact[Year_Purchased]` | `year_purchased` |
| `contact[Where_Purchased]` | `where_purchased` |
| `contact[Visible_Wear]` | `visible_wear` (JSON array split on `,`) |
| `contact[Repairs]` | `repairs` |
| `contact[Preference]` | `preference` |
| `contact[Additional]` | `additional_info` |
| `contact[Item_Notes]` | `notes` (raw text) + extracts V5 metadata below |
| `proof_of_purchase` / `Item_Notes` | `proof_of_purchase` (`"Yes"` \| `"No"`) |
| `receipt_url` / `Item_Notes` | `receipt_url` |
| `model_unsure` / `Item_Notes` | `model_unsure` (`boolean`) |
| `newsletter_opt_in` / `Item_Notes` | `newsletter_opt_in` (`boolean`) |
| `submission_ref` / `Item_Notes` | `client_reference` |
| `image_url` / fallback photo | `image_url` (non-PDF image URL or `null`) |
| `contact[Minimum_Price_Accepted]` | `minimum_price` (numeric) |
| `contact[Walkthrough_Video_URL]` | `walkthrough_video` |
| `contact[First_Name]` / `Last_Name` | `first_name` / `last_name` |
| `contact[Country_Code]` / `Phone_Number` | `country_code` / `phone` |
| `contact[email]` | `email` |
| `contact[City]` | `city` |
| `contact[IBAN]` | `iban` |
| `contact[Referral_Source]` | `referral_source` |
| `contact[Photo_Front_URL]` … `Photo_Strap_URL` | `photos` (JSON array of `{ url, name }`, blank URLs skipped) |
| `contact[Photo_Extra_URL]` | `extra_photos` (same shape) |

Fields not in this table (`form_type`, `utf8`, `h-captcha-response`) are used
for request handling only and are not stored.

On create, the API also sets:
- `reference` — auto-generated, unique, e.g. `SWU-MS4BEA3X3D098A`
- `status` — always starts as `"pending"`

## Responses

**Success — `201 Created`**
```json
{
  "success": true,
  "message": "Submission received.",
  "reference": "SWU-MS4BEA3X3D098A",
  "id": 9,
  "image_url": "https://res.cloudinary.com/example/image/upload/v1700000000/blob_front.jpg"
}
```

**Validation error — `422 Unprocessable Entity`**
```json
{
  "success": false,
  "message": "Missing required fields.",
  "fields": ["First_Name", "Last_Name", "email or Phone_Number"]
}
```

**hCaptcha failure — `422 Unprocessable Entity`** (only enforced if `HCAPTCHA_SECRET` is set — see below)
```json
{ "success": false, "message": "hCaptcha verification failed." }
```

**Server error — `500 Internal Server Error`**
```json
{ "success": false, "message": "Something went wrong. Please try again." }
```

## hCaptcha verification

The `h-captcha-response` token is verified server-side against hCaptcha's
`siteverify` endpoint **only if** `HCAPTCHA_SECRET` is set in `.env`. If it's
left blank (default in `.env.example`), verification is skipped — useful for
local development and the Postman tests below, where you won't have a real
token. Ensure `HCAPTCHA_SECRET` stays unset while the storefront sends an empty
`h-captcha-response`.

## Testing with Postman

1. **Method / URL**: `POST` → `http://localhost:3000/api/sell-with-us`
   (swap the host for your deployed URL as needed).
2. **Headers**: `Content-Type: application/json`
3. **Body**: select **raw** → **JSON**, and paste the sample payload above
   (or the exact one from your form's `console.log`/network tab).
4. Hit **Send** — expect `201` with `reference`, `id`, and `image_url` back.
5. To test validation, remove `contact[First_Name]` (or similar) from the body
   and resend — expect `422` with a `fields` array listing what's missing.
6. To test the form-urlencoded shape (matches an actual `<form>` submit),
   switch the body type to **x-www-form-urlencoded** and add the same
   `contact[Field]` keys/values as form fields — the server normalizes both
   shapes identically.

A ready-to-import Postman collection is included at
[`docs/postman/sell-with-us.postman_collection.json`](postman/sell-with-us.postman_collection.json)
with pre-built requests covering the V5 payload, standalone metadata fields,
form-urlencoded submission, and missing-fields validation. Import it via
**Postman → Import → File**, then set the collection variable `baseUrl`
(defaults to `http://localhost:3000`).

## Verifying in the database

Submissions land in `sell_with_us_submissions` and immediately show up in the
admin console under **Consignment → Sell With Us Entries**
(`GET /submissions`, requires login), where they can be searched by either
`SWU-...` or `AMS-...` references, approved/rejected, assigned to a supplier,
and emailed.
