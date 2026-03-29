const express = require('express');
const multer = require('multer');
const fs = require('fs/promises');
const path = require('path');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${file.fieldname}-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safeName);
  }
});

const fileFilter = (_req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png'];
  if (!allowedMimeTypes.includes(file.mimetype)) {
    return cb(new Error('Only JPG and PNG files are allowed.'));
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  }
});

function buildPrompt(extraInstruction = '', highRealism = false) {
  const realismLine = highRealism
    ? 'Use high realism mode with advanced detail preservation, natural pores, and accurate shadow transitions.'
    : 'Use standard realism mode while preserving visual quality.';

  return [
    'Swap the face from the second image onto the person in the first image.',
    'Ensure realistic blending, matching lighting, skin tone, and perspective.',
    'Maintain the original pose and background.',
    'Avoid distortions, artifacts, blur, or uncanny results.',
    realismLine,
    extraInstruction?.trim() || 'No extra instruction from user.'
  ].join('\n');
}

async function toInlineData(filePath, mimeType) {
  const fileBuffer = await fs.readFile(filePath);
  return {
    mimeType,
    data: fileBuffer.toString('base64')
  };
}

function extractBase64Image(apiResponse) {
  const parts = apiResponse?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((part) => part.inlineData?.data);
  return imagePart?.inlineData?.data || null;
}

async function cleanupFiles(files = []) {
  await Promise.allSettled(
    files
      .filter(Boolean)
      .map((file) => fs.unlink(file.path))
  );
}

router.post(
  '/swap-face',
  upload.fields([
    { name: 'thumbnail', maxCount: 1 },
    { name: 'portrait', maxCount: 1 }
  ]),
  async (req, res) => {
    const thumbnail = req.files?.thumbnail?.[0];
    const portrait = req.files?.portrait?.[0];

    if (!thumbnail || !portrait) {
      await cleanupFiles([thumbnail, portrait]);
      return res.status(400).json({ error: 'Both thumbnail and portrait images are required.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      await cleanupFiles([thumbnail, portrait]);
      return res.status(500).json({ error: 'GEMINI_API_KEY is missing in environment variables.' });
    }

    try {
      const [thumbnailInlineData, portraitInlineData] = await Promise.all([
        toInlineData(thumbnail.path, thumbnail.mimetype),
        toInlineData(portrait.path, portrait.mimetype)
      ]);

      const extraInstruction = req.body.instructions || '';
      const highRealism = String(req.body.highRealism || '').toLowerCase() === 'true';

      const requestBody = {
        contents: [
          {
            role: 'user',
            parts: [
              { text: buildPrompt(extraInstruction, highRealism) },
              { inlineData: thumbnailInlineData },
              { inlineData: portraitInlineData }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE']
        }
      };

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image-preview:generateContent?key=${process.env.GEMINI_API_KEY}`;

      const apiRes = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      const apiJson = await apiRes.json();

      if (!apiRes.ok) {
        console.error('Gemini API error:', apiJson);
        return res.status(apiRes.status).json({
          error: apiJson?.error?.message || 'Gemini API request failed.'
        });
      }

      const imageBase64 = extractBase64Image(apiJson);
      if (!imageBase64) {
        return res.status(502).json({ error: 'Gemini did not return an image output.' });
      }

      return res.json({ image: imageBase64 });
    } catch (error) {
      console.error('Face swap error:', error);
      return res.status(500).json({ error: 'Failed to process face swap.' });
    } finally {
      await cleanupFiles([thumbnail, portrait]);
    }
  }
);

router.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Each file must be 5MB or less.' });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err) {
    return res.status(400).json({ error: err.message || 'Upload error.' });
  }

  return res.status(500).json({ error: 'Unknown upload error.' });
});

module.exports = router;
