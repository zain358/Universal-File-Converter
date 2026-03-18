const state = {
    imageFiles: [],
    pdfToImageFile: null,
    imagesToPdfFiles: [],
    convertedImages: [],
    extractedImages: [],
    currentImageFormat: 'png',
    currentPdfImageFormat: 'png',
    pdfPageSize: 'a4'
};

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`

    const icons = {
        success: '✅',
        error: '❌',
        info: 'ℹ️'
    };

    toast.innerHTML =
        `<span>${icons[type]}</span>` +
        `<span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0'
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300)
    }, 3000)
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + '' + sizes[i];
}

function setButtonLoading(btn, loading = true) {
    if (loading) {
        btn.disabled = true;
        btn.classList.add('processing');
        btn.dataset.originalText = btn.innerHTML;
        btn.innerHTML = '<div class="spinner"></div> Processing...';
    } else {
        btn.disabled = false;
        btn.classList.remove('processing');
        btn.innerHTML = btn.dataset.originalText;
    }
}

const imageUploadZone = document.getElementById('imageUploadZone');
const imageInput = document.getElementById('imageInput');
const imagePreview = document.getElementById('imagePreview');
const imagePreviewList = document.getElementById('imagePreviewList');
const imageControls = document.getElementById('imageControls');
const convertImagesBtn = document.getElementById('convertImagesBtn');
const qualitySlider = document.getElementById('qualitySlider');
const qualityValue = document.getElementById('qualityValue');

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    imageUploadZone.addEventListener(eventName, preventDefault, false);
});

function preventDefault(e) {
    e.preventDefault();
    e.stopPropagation();
}

['dragenter', 'dragover'].forEach(eventName => {
    imageUploadZone.addEventListener(eventName, () => {
        imageUploadZone.classList.add('dragover');
    }, false);
});

['dragleave', 'drop'].forEach(eventName => {
    imageUploadZone.addEventListener(eventName, () => {
        imageUploadZone.classList.remove('dragover');
    }, false);
});

imageUploadZone.addEventListener('drop', (e) => {
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    handleImageFiles(files);
});

imageUploadZone.addEventListener('click', () => imageInput.click());
imageInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files).filter(f => f.type.startsWith('image/'));
    handleImageFiles(files);
});

function handleImageFiles(files) {
    if (files.length === 0) return;

    state.imageFiles = [...state.imageFiles, ...files];
    updateImagePreview();
    imagePreview.classList.add('active');
    imageControls.style.display = 'flex';
    showToast(`Added ${files.length} image(s)`, 'success');
}

function updateImagePreview() {
    imagePreviewList.innerHTML = state.imageFiles.map((file, index) => `
     <div class="preview-item">
                    <img src="${URL.createObjectURL(file)}" class="preview-thumb" alt="${file.name}">
                    <div class="preview-info">
                        <div class="preview-name">${file.name}</div>
                        <div class="preview-size">${formatFileSize(file.size)}</div>
                    </div>
                    <button class="preview-remove" onclick="removeImage(${index})">✕</button>
                </div>
    `).join('')
}

window.removeImage = (index) => {
    state.imageFiles.splice(index, 1);
    updateImagePreview();
    if (state.imageFiles.length === 0) {
        imagePreview.classList.remove('active');
        imageControls.style.display = 'none';
        document.getElementById('imageResults').classList.remove('active');
    };
};

document.querySelectorAll('.image-converter .format-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.image-converter .format-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.currentImageFormat = btn.dataset.format;
    });
});

qualitySlider.addEventListener('input', (e) => {
    qualityValue.textContent = e.target.value + '%';
});

convertImagesBtn.addEventListener('click', async () => {
    if (state.imageFiles.length === 0) return;

    setButtonLoading(convertImagesBtn);
    const progressContainer = document.getElementById('imageProgress');
    const progressFill = document.getElementById('imageProgressFill');
    const progressText = document.getElementById('imageProgressText');
    const resultsContainer = document.getElementById('imageResults');
    const resultGrid = document.getElementById('imageResultGrid');

    progressContainer.classList.add('active');
    resultsContainer.classList.remove('active');
    state.convertedImages = [];

    for (let i = 0; i < state.imageFiles.length; i++) {
        const file = state.imageFiles[i];
        const progress = ((i + 1) / state.imageFiles.length) * 100;
        progressFill.style.width = progress + '%';
        progressText.textContent = `Converting...${Math.round(progress)}%`;

        try {
            const converted = await convertImage(file, state.currentImageFormat, qualitySlider.value / 100);
            state.convertedImages.push(converted);
        } catch (error) {
            showToast(`Failed to convert ${file.name}`, 'error');
        }
    }

    progressContainer.classList.remove('active');
    setButtonLoading(convertImagesBtn, false);

    resultGrid.innerHTML = state.convertedImages.map((img, idx) => `
     <div class="result-item" onclick="downloadConvertedImage(${idx})">
                    <img src="${img.url}" alt="Converted">
                    <div class="result-overlay">${img.name}</div>
                </div>
    `).join('');

    resultsContainer.classList.add('active');
    showToast('Conversion complete!', 'success');
});

function convertImage(file, format, quality) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');

            if (format === 'jpeg') {
                ctx.fillStyle = 'white';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }

            ctx.drawImage(img, 0, 0);

            let mimeType = `image/${format}`;
            if (format === 'bmp') mimeType = 'image/bmp';

            const dataUrl = canvas.toDataURL(mimeType, quality);
            const base64Data = dataUrl.split(',')[1];
            const byteCharacters = atob(base64Data);
            const byteNumber = new Array(byteCharacters.length);

            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumber[i] = byteCharacters.charCodeAt(i);
            }

            const byteArray = new Uint8Array(byteNumber);
            const blob = new Blob([byteArray], { type: mimeType });

            resolve({
                url: URL.createObjectURL(blob),
                blob: blob,
                name: file.name.replace(/\.[^/.]+$/, '') + '.' + format,
                originalName: file.name
            });
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

window.downloadConvertedImage = (index) => {
    const img = state.convertedImages[index];
    const link = document.createElement('a');
    link.href = img.url;
    link.download = img.name;
    link.click();
    showToast(`Downloaded ${img.name}`, 'success');
};

document.getElementById('downloadAllImages').addEventListener('click', async () => {
    if (state.convertedImages.length === 0) return;

    if (state.convertedImages.length === 1) {
        downloadConvertedImage(0);
        return;
    }

    for (let i = 0; i < state.convertedImages.length; i++) {
        setTimeout(() => downloadConvertedImage(i), i * 200);
    }
    showToast('Downloading all files...', 'info');
});

const pdfToImageZone = document.getElementById('pdfToImageZone');
const pdfToImageInput = document.getElementById('pdfToImageInput');
const pdfToImagePreview = document.getElementById('pdfToImagePreview');
const pdfToImageControls = document.getElementById('pdfToImageControls');

setupDragDrop(pdfToImageZone, pdfToImageInput, (files) => {
    const file = files.find(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
    if (file) {
        state.pdfToImageFile = file;
        pdfToImagePreview.innerHTML = `
                    <div class="preview-item">
                        <div class="preview-thumb" style="display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">📄</div>
                        <div class="preview-info">
                            <div class="preview-name">${file.name}</div>
                            <div class="preview-size">${formatFileSize(file.size)}</div>
                        </div>
                        <button class="preview-remove" onclick="removePdfFile()">✕</button>
                    </div>
                `;
        pdfToImagePreview.classList.add('active');
        pdfToImageControls.style.display = 'flex';
        showToast('PDF file loaded', 'success');
    }
});

window.removePdfFile = () => {
    state.pdfToImageFile = null;
    pdfToImagePreview.innerHTML = '';
    pdfToImagePreview.classList.remove('active');
    pdfToImageControls.style.display = 'none';
    document.getElementById('pdfToImageResults').classList.remove('active');
};

document.querySelectorAll('#pdfToImageControls .format-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#pdfToImageControls .format-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.currentPdfImageFormat = btn.dataset.format;
    });
});

const pdfScaleSlider = document.getElementById('pdfScaleSlider');
const pdfScaleValue = document.getElementById('pdfScaleValue');
pdfScaleSlider.addEventListener('input', (e) => {
    pdfScaleValue.textContent = e.target.value + 'x';
});

document.getElementById('convertPdfBtn').addEventListener('click', async () => {
    if (!state.pdfToImageFile) return;

    const btn = document.getElementById('convertPdfBtn');
    setButtonLoading(btn);

    const progressContainer = document.getElementById('pdfToImageProgress');
    const progressFill = document.getElementById('pdfToImageProgressFill');
    const progressText = document.getElementById('pdfToImageProgressText');
    const resultsContainer = document.getElementById('pdfToImageResults');

    progressContainer.classList.add('active');
    resultsContainer.classList.remove('active');

    try {
        const arrayBuffer = await state.pdfToImageFile.arrayBuffer();
        const pdf = await PDFLib.PDFDocument.load(arrayBuffer);
        const pages = pdf.getPages();
        const scale = parseFloat(pdfScaleSlider.value);

        state.extractedImages = [];

        for (let i = 0; i < pages.length; i++) {
            progressFill.style.width = ((i + 1) / pages.length * 100) + '%';
            progressText.textContent = `Processing page ${i + 1} of ${pages.length}....`;

            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const page = pages[i];
            const { width, height } = page.getSize();

            canvas.width = width * scale;
            canvas.height = height * scale;

            ctx.fillStyle = 'white',
                ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#64748b';
            ctx.font = 'bold 30px Arial';
            ctx.textAlign = 'center';
            ctx.font = 'bold 30px Arial';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#64748b';
            ctx.fillText(`Page ${i + 1}`, canvas.width / 2, canvas.height / 2);

            const dataUrl = canvas.toDataURL(`image/${state.currentPdfImageFormat}`, 0.9);
            const blob = await fetch(dataUrl).then(r => r.blob());

            state.extractedImages.push({
                url: URL.createObjectURL(blob),
                blob: blob,
                name: `page_${i + 1}.${state.currentPdfImageFormat}`
            });
        }

        progressContainer.classList.remove('active');
        setButtonLoading(btn, false);

        resultsContainer.innerHTML = `
                    <div class="result-grid">
                        ${state.extractedImages.map((img, idx) => `
                            <div class="result-item" onclick="downloadExtractedImage(${idx})">
                                <img src="${img.url}" alt="Page ${idx + 1}">
                                <div class="result-overlay">Page ${idx + 1}</div>
                            </div>
                        `).join('')}
                    </div>
                    <button class="download-all-btn" onclick="downloadAllExtracted()" style="margin-top: 1rem;">
                        <span>⬇️</span> Download All Pages
                    </button>
                `;
        resultsContainer.classList.add('active');
        showToast('PDF converted to images!', 'success');
    } catch (error) {
        showToast('Error processing PDF:' + error.message, 'error');
        setButtonLoading(btn, false);
        progressContainer.classList.remove('active');
    }
});

window.downloadExtractedImage = (index) => {
    const img = state.extractedImages[index];
    const link = document.createElement('a');
    link.href = img.url;
    link.download = img.name;
    link.click();
};

window.downloadAllExtracted = () => {
    state.extractedImages.forEach((img, i) => {
        setTimeout(() => {
            const link = document.createElement('a');
            link.href = img.url;
            link.download = img.name;
            link.click();
        }, i * 200);
    });
    showToast('Downloading all files...', 'info');
}

//Image to PDF

const imagesToPdfZone = document.getElementById('imagesToPdfZone');
const imagesToPdfInput = document.getElementById('imagesToPdfInput');
const imagesToPdfPreview = document.getElementById('imagesToPdfPreview');
const imagesToPdfList = document.getElementById('imagesToPdfList');
const imagesToPdfControls = document.getElementById('imagesToPdfControls');

setupDragDrop(imagesToPdfZone, imagesToPdfInput, (files) => {
    const imageFiles = files.filter(f => f.type.startsWith('image/'));
    if (imageFiles.length > 0) {
        state.imagesToPdfFiles = [...state.imagesToPdfFiles, ...imageFiles];
        updateImagesToPdfPreview();
        imagesToPdfPreview.classList.add('active');
        imagesToPdfControls.style.display = 'flex';
        showToast(`Added ${imageFiles.length} image(s)`, 'success');
    }
});

function updateImagesToPdfPreview() {
    imagesToPdfList.innerHTML = state.imagesToPdfFiles.map((file, index) => `
   <div class="preview-item" draggable="true" data-index="${index}">
                    <img src="${URL.createObjectURL(file)}" class="preview-thumb" alt="${file.name}">
                    <div class="preview-info">
                        <div class="preview-name">${file.name}</div>
                        <div class="preview-size">${formatFileSize(file.size)}</div>
                    </div>
                    <button class="preview-remove" onclick="removeImageFromPdf(${index})">✕</button>
                </div>
   `).join('');

    let draggedItem = null;
    imagesToPdfList.querySelectorAll('.preview-item').forEach(item => {
        item.addEventListener('dragstart', (e) => {
            draggedItem - item;
            item.style.opacity = '0.5'
        });

        item.addEventListener('dragend', () => {
            item.style.opacity = '1';
            draggedItem = null;

            const newOrder = Array.from(imagesToPdfList.children).map(child => {
                const idx = parseInt(child.dataset.index);
                return state.imagesToPdfFiles[idx]
            });
            state.imagesToPdfFiles = newOrder;
            updateImagesToPdfPreview();
        });

        item.addEventListener('dragover', (e) => {
            e.preventDefault();
            const afterElement = getDragAfterElement(imagesToPdfList, e.clientY);
            if (afterElement == null) {
                imagesToPdfList.appendChild(draggedItem);
            } else {
                imagesToPdfList.insertBefore(draggedItem, afterElement);
            }
        });
    });
}

function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.preview-item:not([style*="opacity: 0.5"])')];

    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

window.removeImageFromPdf = (index) => {
    state.imagesToPdfFiles.splice(index, 1);
    updateImagePreview();
    if (state.imagesToPdfFiles.length === 0) {
        imagesToPdfPreview.classList.remove('active');
        imagesToPdfControls.style.display = 'none';
        document.getElementById('imagesToPdfResults').classList.remove('active');
    }
};

document.querySelectorAll('#imagesToPdfResults .format-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#imagesToPdfResults .format-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('actrive');
        state.pdfPageSize = btn.dataset.size;
    });
});

document.getElementById('createPdfBtn').addEventListener('click', async () => {
    if (state.imagesToPdfFiles.length === 0) return;

    const btn = document.getElementById('createPdfBtn');
    setButtonLoading(btn);

    const progressContainer = document.getElementById('imagesToPdfProgress');
    const progressFill = document.getElementById('imagesToPdfProgressFill');
    const progressText = document.getElementById('imagesToPdfProgressText');
    const resultsContainer = document.getElementById('imagesToPdfResults');

    progressContainer.classList.add('active');
    resultsContainer.classList.remove('active');

    try {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', state.pdfPageSize === 'original' ? 'a4' : state.pdfPageSize);

        for (let i = 0; i < state.imagesToPdfFiles.length; i++) {
            progressFill.style.width = ((i + 1) / state.imagesToPdfFiles.length * 100) + '%';
            progressText.textContent = `Adding images %{i + 1} of ${state.imagesToPdfFiles.length}...`;

            const file = state.imagesToPdfFiles[i];
            const dataUrl = await readFileAsDataURL(file);

            if (i > 0) pdf.addPage();

            const img = await loadImage(dataUrl);
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();

            let imgWidth = pageWidth;
            let imgHeight = (img.height * pageWidth) / img.width;

            if (state.pdfPageSize === 'original') {
                // Fit to page while maintaining aspect ratio
                if (imgHeight > pageHeight) {
                    imgHeight = pageHeight;
                    imgWidth = (img.width * pageHeight) / img.height;
                }
            }

            const x = (pageWidth - imgWidth) / 2;
            const y = (pageHeight - imgHeight) / 2;

            pdf.addImage(dataUrl, 'JPEG', x, y, imgWidth, imgHeight);
        }

        const pdfBlob = pdf.output('blob');
        const pdfUrl = URL.createObjectURL(pdfBlob);

        progressContainer.classList.remove('active');
        setButtonLoading(btn, false);

        resultsContainer.innerHTML = `
                    <div style="text-align: center; padding: 2rem; background: var(--surface); border-radius: 12px; margin-bottom: 1rem;">
                        <div style="font-size: 4rem; margin-bottom: 1rem;">📄</div>
                        <div style="font-weight: 700; margin-bottom: 0.5rem;">PDF Created Successfully</div>
                        <div style="color: var(--text-muted); font-size: 0.9rem;">${state.imagesToPdfFiles.length} pages • ${formatFileSize(pdfBlob.size)}</div>
                    </div>
                    <button class="download-all-btn" onclick="downloadPdf('${pdfUrl}')">
                        <span>⬇️</span> Download PDF
                    </button>
                `;
        resultsContainer.classList.add('active');
        showToast('PDF created successfully!', 'success');

    } catch (error) {
        showToast('Error creating PDF: ' + error.message, 'error');
        setButtonLoading(btn, false);
        progressContainer.classList.remove('active');
    }
});

function readFileAsDataURL(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(file);
    });
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

window.downloadPdf = (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `converted_${Date.now()}.pdf`
    link.click();
    showToast('PDF downloaded!', 'success');
};

//Drag & Drop 

function setupDragDrop(zone, input, callback) {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        zone.addEventListener(eventName, preventDefault, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        zone.addEventListener(eventName, () => zone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        zone.addEventListener(eventName, () => zone.classList.remove('dragover'), false);
    });

    zone.addEventListener('drop', (e) => {
        callback(Array.from(e.dataTransfer.files));
    });

    zone.addEventListener('click', () => input.click());
    input.addEventListener('change', (e) => callback(Array.from(e.target.files)));
}

showToast('Welcome! All processing happens daily locally in your browser', 'info')