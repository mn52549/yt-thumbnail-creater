const form = document.getElementById('swapForm');
const submitBtn = document.getElementById('submitBtn');
const statusEl = document.getElementById('status');
const resultSection = document.getElementById('resultSection');
const resultImage = document.getElementById('resultImage');
const downloadBtn = document.getElementById('downloadBtn');

const thumbnailInput = document.getElementById('thumbnail');
const portraitInput = document.getElementById('portrait');
const thumbnailPreview = document.getElementById('thumbnailPreview');
const portraitPreview = document.getElementById('portraitPreview');

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

function previewImage(input, targetImg) {
  const file = input.files?.[0];
  if (!file) {
    targetImg.classList.add('hidden');
    targetImg.src = '';
    return;
  }

  const previewUrl = URL.createObjectURL(file);
  targetImg.src = previewUrl;
  targetImg.classList.remove('hidden');
}

function attachDropzoneBehavior(dropzone) {
  const targetId = dropzone.dataset.target;
  const input = document.getElementById(targetId);

  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const files = e.dataTransfer?.files;
    if (!files?.length) return;
    input.files = files;
    input.dispatchEvent(new Event('change'));
  });
}

thumbnailInput.addEventListener('change', () => previewImage(thumbnailInput, thumbnailPreview));
portraitInput.addEventListener('change', () => previewImage(portraitInput, portraitPreview));

document.querySelectorAll('.dropzone').forEach(attachDropzoneBehavior);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  resultSection.classList.add('hidden');
  setStatus('Uploading and generating image...');

  const thumbnail = thumbnailInput.files?.[0];
  const portrait = portraitInput.files?.[0];

  if (!thumbnail || !portrait) {
    setStatus('Please upload both required images.', true);
    return;
  }

  const formData = new FormData();
  formData.append('thumbnail', thumbnail);
  formData.append('portrait', portrait);
  formData.append('instructions', document.getElementById('instructions').value.trim());
  formData.append('highRealism', String(document.getElementById('highRealism').checked));

  submitBtn.disabled = true;

  try {
    const response = await fetch('/swap-face', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to generate face swap.');
    }

    const imageUrl = `data:image/png;base64,${data.image}`;
    resultImage.src = imageUrl;
    downloadBtn.href = imageUrl;
    resultSection.classList.remove('hidden');
    setStatus('Face swap generated successfully.');
  } catch (error) {
    setStatus(error.message || 'Unexpected error while swapping face.', true);
  } finally {
    submitBtn.disabled = false;
  }
});
