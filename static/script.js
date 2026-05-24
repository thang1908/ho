/**
 * VieNeu TTS — Frontend Application Logic
 * Handles text input, file upload, voice cloning, API calls, and audio playback.
 */

(function () {
    'use strict';

    const $ = (sel) => document.querySelector(sel);

    // --- DOM ---
    const statusBadge = $('#statusBadge');
    const tabText = $('#tabText');
    const tabFile = $('#tabFile');
    const tabClone = $('#tabClone');
    const panelText = $('#panelText');
    const panelFile = $('#panelFile');
    const panelClone = $('#panelClone');

    // Voice dropdowns
    const voiceSelectText = $('#voiceSelectText');
    const voiceSelectFile = $('#voiceSelectFile');

    // Text panel
    const textInput = $('#textInput');
    const charCount = $('#charCount');
    const btnClear = $('#btnClear');
    const btnSynthesize = $('#btnSynthesize');

    // File panel
    const dropzone = $('#dropzone');
    const fileInput = $('#fileInput');
    const filePreview = $('#filePreview');
    const fileName = $('#fileName');
    const fileSize = $('#fileSize');
    const fileContent = $('#fileContent');
    const btnRemoveFile = $('#btnRemoveFile');
    const btnSynthesizeFile = $('#btnSynthesizeFile');

    // Clone panel
    const refDropzone = $('#refDropzone');
    const refFileInput = $('#refFileInput');
    const refPreview = $('#refPreview');
    const refFileName = $('#refFileName');
    const refFileSize = $('#refFileSize');
    const btnRemoveRef = $('#btnRemoveRef');
    const refAudioPreview = $('#refAudioPreview');
    const cloneTextInput = $('#cloneTextInput');
    const cloneCharCount = $('#cloneCharCount');
    const btnClone = $('#btnClone');

    // Result
    const resultPanel = $('#resultPanel');
    const audioPlayer = $('#audioPlayer');
    const waveformCanvas = $('#waveformCanvas');
    const resultTime = $('#resultTime');
    const btnDownload = $('#btnDownload');
    const toastContainer = $('#toastContainer');

    // --- State ---
    let currentFile = null;
    let currentRefFile = null;
    let currentAudioUrl = null;
    let currentRefAudioUrl = null;
    let currentAudioFilename = 'output.wav';
    let audioContext = null;
    let isProcessing = false;

    // --- Init ---
    function init() {
        checkHealth();
        loadVoices();
        setupTabs();
        setupTextInput();
        setupFileUpload();
        setupVoiceClone();
        setupButtons();
    }

    // --- Health Check ---
    async function checkHealth() {
        try {
            const res = await fetch('/api/health');
            const data = await res.json();
            if (data.status === 'ok') {
                statusBadge.className = 'header__status header__status--online';
                statusBadge.querySelector('.header__status-text').textContent = 'Model sẵn sàng';
            } else {
                statusBadge.className = 'header__status header__status--error';
                statusBadge.querySelector('.header__status-text').textContent = 'Model chưa tải';
            }
        } catch {
            statusBadge.className = 'header__status header__status--error';
            statusBadge.querySelector('.header__status-text').textContent = 'Không kết nối được';
        }
    }

    // --- Load Voices ---
    async function loadVoices() {
        try {
            const res = await fetch('/api/voices');
            const data = await res.json();
            if (data.voices) {
                const optionsHTML = data.voices.map(v => 
                    `<option value="${escapeHtml(v.id)}" ${v.is_default ? 'selected' : ''}>${escapeHtml(v.name)}</option>`
                ).join('');
                if (voiceSelectText) voiceSelectText.innerHTML = optionsHTML;
                if (voiceSelectFile) voiceSelectFile.innerHTML = optionsHTML;
            }
        } catch (err) {
            console.error('Failed to load preset voices:', err);
            if (voiceSelectText) voiceSelectText.innerHTML = '<option value="">Lỗi tải danh sách</option>';
            if (voiceSelectFile) voiceSelectFile.innerHTML = '<option value="">Lỗi tải danh sách</option>';
        }
    }

    // --- Tab Switching ---
    function setupTabs() {
        tabText.addEventListener('click', () => switchTab('text'));
        tabFile.addEventListener('click', () => switchTab('file'));
        tabClone.addEventListener('click', () => switchTab('clone'));
    }

    function switchTab(tab) {
        if (isProcessing) return;
        tabText.classList.toggle('tabs__btn--active', tab === 'text');
        tabFile.classList.toggle('tabs__btn--active', tab === 'file');
        tabClone.classList.toggle('tabs__btn--active', tab === 'clone');
        panelText.classList.toggle('panel--active', tab === 'text');
        panelFile.classList.toggle('panel--active', tab === 'file');
        panelClone.classList.toggle('panel--active', tab === 'clone');
    }

    // --- Text Input ---
    function setupTextInput() {
        textInput.addEventListener('input', () => updateCharCount(textInput, charCount));
        btnClear.addEventListener('click', () => {
            textInput.value = '';
            updateCharCount(textInput, charCount);
            textInput.focus();
        });
    }

    function updateCharCount(input, counter) {
        const len = input.value.length;
        counter.textContent = `${len.toLocaleString()} / 5,000`;
        counter.className = 'textarea__count';
        if (len > 4500) counter.classList.add('textarea__count--danger');
        else if (len > 3750) counter.classList.add('textarea__count--warning');
    }

    // --- File Upload ---
    function setupFileUpload() {
        dropzone.addEventListener('click', () => fileInput.click());
        dropzone.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
        });
        dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dropzone--active'); });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dropzone--active'));
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault(); dropzone.classList.remove('dropzone--active');
            if (e.dataTransfer.files.length > 0) handleTextFile(e.dataTransfer.files[0]);
        });
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) handleTextFile(fileInput.files[0]);
        });
        btnRemoveFile.addEventListener('click', removeTextFile);
    }

    function handleTextFile(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['txt', 'text', 'md'].includes(ext)) {
            showToast(`File không hợp lệ (.${ext}). Hỗ trợ: .txt, .text, .md`, 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target.result;
            if (content.length > 5000) {
                showToast(`Nội dung vượt quá 5,000 ký tự (${content.length.toLocaleString()}).`, 'error');
                return;
            }
            currentFile = file;
            fileName.textContent = file.name;
            fileSize.textContent = formatSize(file.size);
            fileContent.textContent = content.substring(0, 500) + (content.length > 500 ? '...' : '');
            dropzone.style.display = 'none';
            filePreview.style.display = 'block';
            btnSynthesizeFile.disabled = false;
        };
        reader.readAsText(file, 'UTF-8');
    }

    function removeTextFile() {
        currentFile = null;
        fileInput.value = '';
        dropzone.style.display = '';
        filePreview.style.display = 'none';
        btnSynthesizeFile.disabled = true;
    }

    // --- Voice Clone ---
    function setupVoiceClone() {
        refDropzone.addEventListener('click', () => refFileInput.click());
        refDropzone.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); refFileInput.click(); }
        });
        refDropzone.addEventListener('dragover', (e) => { e.preventDefault(); refDropzone.classList.add('dropzone--active'); });
        refDropzone.addEventListener('dragleave', () => refDropzone.classList.remove('dropzone--active'));
        refDropzone.addEventListener('drop', (e) => {
            e.preventDefault(); refDropzone.classList.remove('dropzone--active');
            if (e.dataTransfer.files.length > 0) handleRefFile(e.dataTransfer.files[0]);
        });
        refFileInput.addEventListener('change', () => {
            if (refFileInput.files.length > 0) handleRefFile(refFileInput.files[0]);
        });
        btnRemoveRef.addEventListener('click', removeRefFile);

        cloneTextInput.addEventListener('input', () => {
            updateCharCount(cloneTextInput, cloneCharCount);
            updateCloneBtn();
        });
    }

    function handleRefFile(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['wav', 'mp3', 'flac', 'ogg', 'm4a'].includes(ext)) {
            showToast(`Định dạng không hợp lệ (.${ext}). Hỗ trợ: WAV, MP3, FLAC, OGG, M4A`, 'error');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showToast('File âm thanh quá lớn (tối đa 10MB).', 'error');
            return;
        }
        currentRefFile = file;
        refFileName.textContent = file.name;
        refFileSize.textContent = formatSize(file.size);

        if (currentRefAudioUrl) URL.revokeObjectURL(currentRefAudioUrl);
        currentRefAudioUrl = URL.createObjectURL(file);
        refAudioPreview.src = currentRefAudioUrl;

        refDropzone.style.display = 'none';
        refPreview.style.display = 'block';
        updateCloneBtn();
    }

    function removeRefFile() {
        currentRefFile = null;
        refFileInput.value = '';
        if (currentRefAudioUrl) { URL.revokeObjectURL(currentRefAudioUrl); currentRefAudioUrl = null; }
        refDropzone.style.display = '';
        refPreview.style.display = 'none';
        updateCloneBtn();
    }

    function updateCloneBtn() {
        btnClone.disabled = !(currentRefFile && cloneTextInput.value.trim());
    }

    // --- Buttons ---
    function setupButtons() {
        btnSynthesize.addEventListener('click', synthesizeText);
        btnSynthesizeFile.addEventListener('click', synthesizeFile);
        btnClone.addEventListener('click', cloneVoice);
        btnDownload.addEventListener('click', downloadAudio);
    }

    // --- API Calls ---
    async function synthesizeText() {
        const text = textInput.value.trim();
        if (!text) { showToast('Vui lòng nhập văn bản.', 'error'); textInput.focus(); return; }
        setLoading(btnSynthesize, true);
        isProcessing = true;
        try {
            const startTime = performance.now();
            const voiceId = voiceSelectText ? voiceSelectText.value : '';
            const formData = new FormData();
            formData.append('text', text);
            if (voiceId) {
                formData.append('voice_id', voiceId);
            }
            const res = await fetch('/api/synthesize', { method: 'POST', body: formData });
            if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.detail || `Lỗi server (${res.status})`); }
            const blob = await res.blob();
            const elapsed = ((performance.now() - startTime) / 1000).toFixed(1);
            showResult(blob, `${elapsed}s`, 'output.wav');
            showToast('Tổng hợp giọng nói thành công! 🎉', 'success');
        } catch (err) { showToast(err.message, 'error'); }
        finally { setLoading(btnSynthesize, false); isProcessing = false; }
    }

    async function synthesizeFile() {
        if (!currentFile) { showToast('Vui lòng chọn file.', 'error'); return; }
        setLoading(btnSynthesizeFile, true);
        isProcessing = true;
        try {
            const startTime = performance.now();
            const voiceId = voiceSelectFile ? voiceSelectFile.value : '';
            const formData = new FormData();
            formData.append('file', currentFile);
            if (voiceId) {
                formData.append('voice_id', voiceId);
            }
            const res = await fetch('/api/synthesize-file', { method: 'POST', body: formData });
            if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.detail || `Lỗi server (${res.status})`); }
            const blob = await res.blob();
            const elapsed = ((performance.now() - startTime) / 1000).toFixed(1);
            const stem = currentFile.name.replace(/\.[^.]+$/, '');
            showResult(blob, `${elapsed}s`, `${stem}_audio.wav`);
            showToast('Tổng hợp giọng nói thành công! 🎉', 'success');
        } catch (err) { showToast(err.message, 'error'); }
        finally { setLoading(btnSynthesizeFile, false); isProcessing = false; }
    }

    async function cloneVoice() {
        const text = cloneTextInput.value.trim();
        if (!text) { showToast('Vui lòng nhập văn bản.', 'error'); cloneTextInput.focus(); return; }
        if (!currentRefFile) { showToast('Vui lòng tải lên file âm thanh mẫu.', 'error'); return; }
        setLoading(btnClone, true);
        isProcessing = true;
        try {
            const startTime = performance.now();
            const formData = new FormData();
            formData.append('text', text);
            formData.append('reference', currentRefFile);
            const res = await fetch('/api/clone-voice', { method: 'POST', body: formData });
            if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.detail || `Lỗi server (${res.status})`); }
            const blob = await res.blob();
            const elapsed = ((performance.now() - startTime) / 1000).toFixed(1);
            showResult(blob, `${elapsed}s`, 'cloned_voice.wav');
            showToast('Clone giọng nói thành công! 🎉', 'success');
        } catch (err) { showToast(err.message, 'error'); }
        finally { setLoading(btnClone, false); isProcessing = false; }
    }

    // --- Result Display ---
    function showResult(blob, elapsed, downloadName) {
        if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = URL.createObjectURL(blob);
        currentAudioFilename = downloadName;
        audioPlayer.src = currentAudioUrl;
        resultTime.textContent = elapsed;
        resultPanel.style.display = '';
        resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        drawWaveform(blob);
    }

    // --- Waveform ---
    async function drawWaveform(blob) {
        try {
            if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const arrayBuffer = await blob.arrayBuffer();
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            const rawData = audioBuffer.getChannelData(0);
            const canvas = waveformCanvas;
            const ctx = canvas.getContext('2d');
            const dpr = window.devicePixelRatio || 1;
            canvas.width = canvas.clientWidth * dpr;
            canvas.height = canvas.clientHeight * dpr;
            ctx.scale(dpr, dpr);
            const width = canvas.clientWidth;
            const height = canvas.clientHeight;
            const mid = height / 2;
            ctx.clearRect(0, 0, width, height);
            const step = Math.ceil(rawData.length / width);
            const samples = [];
            for (let i = 0; i < width; i++) {
                let sum = 0;
                for (let j = 0; j < step; j++) {
                    const idx = i * step + j;
                    if (idx < rawData.length) sum += Math.abs(rawData[idx]);
                }
                samples.push(sum / step);
            }
            const maxSample = Math.max(...samples, 0.01);
            const gradient = ctx.createLinearGradient(0, 0, width, 0);
            gradient.addColorStop(0, '#818cf8');
            gradient.addColorStop(0.5, '#c084fc');
            gradient.addColorStop(1, '#f472b6');
            const barWidth = 2, barGap = 1, barStep = barWidth + barGap;
            for (let i = 0; i < width; i += barStep) {
                const sampleIdx = Math.floor(i);
                if (sampleIdx >= samples.length) break;
                const amp = (samples[sampleIdx] / maxSample) * (mid - 4);
                const barHeight = Math.max(amp, 1);
                ctx.fillStyle = gradient;
                ctx.globalAlpha = 0.6 + (samples[sampleIdx] / maxSample) * 0.4;
                ctx.beginPath();
                ctx.roundRect(i, mid - barHeight, barWidth, barHeight, 1);
                ctx.fill();
                ctx.globalAlpha *= 0.5;
                ctx.beginPath();
                ctx.roundRect(i, mid, barWidth, barHeight, 1);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        } catch (err) { console.warn('Waveform error:', err); }
    }

    // --- Download ---
    function downloadAudio() {
        if (!currentAudioUrl) return;
        const a = document.createElement('a');
        a.href = currentAudioUrl;
        a.download = currentAudioFilename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    // --- Loading ---
    function setLoading(btn, loading) {
        const content = btn.querySelector('.btn-primary__content');
        const loadingEl = btn.querySelector('.btn-primary__loading');
        if (loading) {
            content.style.display = 'none';
            loadingEl.style.display = 'flex';
            btn.disabled = true;
        } else {
            content.style.display = 'flex';
            loadingEl.style.display = 'none';
            btn.disabled = false;
        }
    }

    // --- Toast ---
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast--${type}`;
        const icon = type === 'error'
            ? '<svg class="toast__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
            : '<svg class="toast__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
        toast.innerHTML = `${icon}<span>${escapeHtml(message)}</span>`;
        toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('toast--removing');
            toast.addEventListener('animationend', () => toast.remove());
        }, 5000);
    }

    function escapeHtml(str) {
        const d = document.createElement('div');
        d.textContent = str;
        return d.innerHTML;
    }

    function formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    init();
})();
