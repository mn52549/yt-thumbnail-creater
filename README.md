# AI Face Swap Web App (Gemini 3 Pro Image Preview)

A full-stack web app where users upload:
- **Base image (thumbnail)**: target image where the face should be swapped.
- **Face image (portrait)**: source face image.
- **Optional instructions**: style/quality guidance.

The backend sends both images and prompt instructions to **Gemini `gemini-3-pro-image-preview`** and returns a generated face-swapped image.

## Features

- Express backend (`POST /swap-face`)
- Multer upload handling with:
  - 5MB size limit
  - JPG/PNG validation
- Temporary file storage in `/uploads`
- Automatic cleanup of uploaded files after request
- Frontend with:
  - Drag & drop uploads
  - Local image previews before submit
  - Optional extra instructions
  - Optional **High realism mode** toggle
  - Loading/error states
  - Download generated result button

## Project Structure

```text
project/
 ├── server.js
 ├── routes/
 │    └── faceSwap.js
 ├── uploads/
 ├── public/
 │    ├── index.html
 │    ├── style.css
 │    └── script.js
 ├── .env
 └── package.json
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables in `.env`:
   ```env
   GEMINI_API_KEY=your_api_key_here
   PORT=3000
   ```

3. Start server:
   ```bash
   npm start
   ```

4. Open in browser:
   ```
   http://localhost:3000
   ```

## API Endpoint

### `POST /swap-face`

**Form-data fields:**
- `thumbnail` (file, required)
- `portrait` (file, required)
- `instructions` (text, optional)
- `highRealism` (`true`/`false`, optional)

**Success response:**
```json
{
  "image": "base64_encoded_output"
}
```

**Common error cases:**
- Missing image files
- Non-image or unsupported file type
- Image larger than 5MB
- Missing or invalid Gemini API key
- Gemini API response without generated image

## Prompt used for generation

The backend builds a prompt equivalent to:

> Swap the face from the second image onto the person in the first image. Ensure realistic blending, matching lighting, skin tone, and perspective. Maintain the original pose and background. Avoid distortions, artifacts, blur, or uncanny results. Add extra user instructions if provided.

## Notes

- Uploaded files are deleted after processing (success or failure).
- Generated result is returned as base64 and rendered directly in browser.
