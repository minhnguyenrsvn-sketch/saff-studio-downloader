/**
 * SAFF Studio Downloader — Frontend Logic
 * Kết nối trực tiếp tới Google Apps Script Web App API
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    PARSER_URL: 'saff_parser_api_url',
    GAS_URL: 'saff_gas_api_url',
    DRIVE_FOLDER: 'saff_drive_folder_url',
    AUTO_SAVE_DRIVE: 'saff_auto_save_drive',
    COBALT_URL: 'saff_cobalt_api_url',
    HISTORY: 'saff_download_history'
  };

  // DOM Elements
  const form = document.getElementById('downloadForm');
  const urlInput = document.getElementById('videoUrlInput');
  const clearBtn = document.getElementById('clearBtn');
  const pasteBtn = document.getElementById('pasteBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const btnIcon = downloadBtn.querySelector('.btn-icon');
  const btnSpinner = downloadBtn.querySelector('.btn-spinner');
  const btnLabel = downloadBtn.querySelector('.btn-label');

  const platformDetected = document.getElementById('platformDetected');
  const setupBanner = document.getElementById('setupBanner');
  const setupBannerBtn = document.getElementById('setupBannerBtn');
  const errorBox = document.getElementById('errorBox');
  const errorText = document.getElementById('errorText');

  const resultSection = document.getElementById('resultSection');
  const driveSaveBanner = document.getElementById('driveSaveBanner');
  const autoSaveDriveCheckbox = document.getElementById('autoSaveDriveCheckbox');
  const openDriveFolderLink = document.getElementById('openDriveFolderLink');
  const resultCover = document.getElementById('resultCover');
  const resultPlatformBadge = document.getElementById('resultPlatformBadge');
  const resultTitle = document.getElementById('resultTitle');
  const resultAuthor = document.getElementById('resultAuthor');
  const resultActions = document.getElementById('resultActions');
  const videoPreviewWrap = document.getElementById('videoPreviewWrap');
  const videoPreview = document.getElementById('videoPreview');

  const historySection = document.getElementById('historySection');
  const historyList = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');

  const apiStatusPill = document.getElementById('apiStatusPill');
  const apiStatusText = apiStatusPill.querySelector('.status-text');
  const openSettingsBtn = document.getElementById('openSettingsBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsModal = document.getElementById('settingsModal');
  const parserUrlInput = document.getElementById('parserUrlInput');
  const gasUrlInput = document.getElementById('gasUrlInput');
  const driveFolderInput = document.getElementById('driveFolderInput');
  const cobaltUrlInput = document.getElementById('cobaltUrlInput');
  const testGasBtn = document.getElementById('testGasBtn');
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  const testResultBox = document.getElementById('testResultBox');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  let firstItemDriveBtn = null;
  const activeDriveSaves = new Set();

  // Helpers
  function getParserUrl() {
    const saved = localStorage.getItem(STORAGE_KEYS.PARSER_URL);
    if (saved && saved.trim()) return saved.trim();
    return (window.SAFF_CONFIG && window.SAFF_CONFIG.PARSER_API_URL) ? window.SAFF_CONFIG.PARSER_API_URL.trim() : '';
  }

  function getGasUrl() {
    const saved = localStorage.getItem(STORAGE_KEYS.GAS_URL);
    if (saved && saved.trim()) return saved.trim();
    return (window.SAFF_CONFIG && window.SAFF_CONFIG.GAS_API_URL) ? window.SAFF_CONFIG.GAS_API_URL.trim() : '';
  }

  function getCobaltUrl() {
    const saved = localStorage.getItem(STORAGE_KEYS.COBALT_URL);
    if (saved && saved.trim()) return saved.trim();
    return (window.SAFF_CONFIG && window.SAFF_CONFIG.COBALT_API_URL) ? window.SAFF_CONFIG.COBALT_API_URL.trim() : '';
  }

  function getDriveFolder() {
    const saved = localStorage.getItem(STORAGE_KEYS.DRIVE_FOLDER);
    if (saved && saved.trim()) return saved.trim();
    return (window.SAFF_CONFIG && window.SAFF_CONFIG.DRIVE_FOLDER_URL)
      ? window.SAFF_CONFIG.DRIVE_FOLDER_URL.trim()
      : 'https://drive.google.com/drive/folders/1XQXY6sN4hHsgt3LLIYXOhTTw5fHDeHmU';
  }

  function getDriveFolderOpenUrl() {
    const raw = getDriveFolder();
    if (raw.startsWith('http')) return raw;
    return 'https://drive.google.com/drive/folders/' + raw;
  }

  function isAutoSaveDriveEnabled() {
    const saved = localStorage.getItem(STORAGE_KEYS.AUTO_SAVE_DRIVE);
    if (saved !== null) return saved === 'true';
    return window.SAFF_CONFIG ? window.SAFF_CONFIG.AUTO_SAVE_DRIVE !== false : true;
  }

  function updateDriveUI() {
    if (autoSaveDriveCheckbox) {
      autoSaveDriveCheckbox.checked = isAutoSaveDriveEnabled();
    }
    if (openDriveFolderLink) {
      openDriveFolderLink.href = getDriveFolderOpenUrl();
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2600);
  }

  function extractUrl(text) {
    if (!text) return '';
    const match = String(text).match(/https?:\/\/[^\s"'<>\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/i);
    if (!match) return '';
    return match[0].replace(/[，。！？、；：）》】\]\)\.,;!?]+$/, '');
  }

  function detectPlatformLabel(url) {
    const u = url.toLowerCase();
    if (u.includes('xiaohongshu.com') || u.includes('xhslink.com') || u.includes('rednote.com')) return 'Xiaohongshu (RedNote)';
    if (u.includes('douyin.com') || u.includes('iesdouyin.com')) return 'Douyin';
    if (u.includes('tiktok.com')) return 'TikTok';
    if (u.includes('instagram.com') || u.includes('instagr.am')) return 'Instagram';
    if (u.includes('youtube.com') || u.includes('youtu.be')) return 'YouTube';
    if (u.includes('facebook.com') || u.includes('fb.watch')) return 'Facebook';
    if (u.includes('bilibili.com') || u.includes('b23.tv')) return 'Bilibili';
    if (u.includes('x.com') || u.includes('twitter.com')) return 'X (Twitter)';
    return '';
  }

  function updateInputUI() {
    const val = urlInput.value.trim();
    clearBtn.classList.toggle('hidden', !val);

    const extracted = extractUrl(val);
    const label = extracted ? detectPlatformLabel(extracted) : '';
    if (label) {
      platformDetected.textContent = 'Đã nhận diện nền tảng: ' + label;
      platformDetected.classList.remove('hidden');
    } else {
      platformDetected.classList.add('hidden');
    }
  }

  function updateConnectionStatus() {
    const gasUrl = getGasUrl();
    if (gasUrl) {
      apiStatusPill.classList.add('status-connected');
      apiStatusText.textContent = 'Đã kết nối GAS';
      setupBanner.classList.add('hidden');
    } else {
      apiStatusPill.classList.remove('status-connected');
      apiStatusText.textContent = 'Chưa kết nối GAS';
      setupBanner.classList.remove('hidden');
    }
  }

  function setLoading(isLoading) {
    downloadBtn.disabled = isLoading;
    btnIcon.classList.toggle('hidden', isLoading);
    btnSpinner.classList.toggle('hidden', !isLoading);
    btnLabel.textContent = isLoading ? 'Đang phân tích link...' : 'Tải xuống';
  }

  function showError(msg) {
    errorText.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function hideError() {
    errorBox.classList.add('hidden');
    errorText.textContent = '';
  }

  // Paste from Clipboard
  async function handlePaste() {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        urlInput.focus();
        showToast('Trình duyệt không hỗ trợ dán tự động, hãy nhấn Ctrl+V.');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        showToast('Bảng tạm đang trống.');
        return;
      }
      const extracted = extractUrl(clipText);
      urlInput.value = extracted || clipText.trim();
      updateInputUI();
      hideError();

      pasteBtn.classList.add('pasted');
      setTimeout(() => pasteBtn.classList.remove('pasted'), 1200);
      showToast(extracted ? 'Đã dán và trích xuất link!' : 'Đã dán từ bảng tạm!');
    } catch (err) {
      urlInput.focus();
      showToast('Vui lòng cấp quyền đọc bảng tạm hoặc nhấn Ctrl+V để dán.');
    }
  }

  // Parse Video via Google Apps Script
  async function parseVideo(rawInput) {
    hideError();

    const parserUrl = getParserUrl();
    const gasUrl = getGasUrl();
    const primaryApi = parserUrl || gasUrl;
    if (!primaryApi) {
      showError('Bạn chưa cấu hình API (Cloudflare Worker hoặc Google Apps Script). Hãy bấm biểu tượng Cài đặt (⚙) để thêm URL.');
      openSettingsModal();
      return;
    }

    const extracted = extractUrl(rawInput);
    if (!extracted) {
      showError('Vui lòng dán một đường link video hợp lệ (Xiaohongshu, Douyin, TikTok...).');
      urlInput.focus();
      return;
    }

    setLoading(true);
    resultSection.classList.add('hidden');
    videoPreviewWrap.classList.add('hidden');
    videoPreview.removeAttribute('src');

    try {
      const params = new URLSearchParams({
        action: 'parse',
        url: extracted
      });
      const cobaltUrl = getCobaltUrl();
      if (cobaltUrl) {
        params.set('cobaltApi', cobaltUrl);
      }

      // Danh sách máy chủ phân tích theo thứ tự ưu tiên (tự động chuyển dự phòng nếu máy chủ 1 bị limit/lỗi)
      const apiQueue = [];
      if (parserUrl) apiQueue.push({ name: 'Cloudflare Worker', url: parserUrl });
      if (gasUrl && gasUrl !== parserUrl) apiQueue.push({ name: 'Google Apps Script', url: gasUrl });

      let data = null;
      let lastError = '';

      for (let i = 0; i < apiQueue.length; i++) {
        const target = apiQueue[i];
        if (i > 0) {
          btnLabel.textContent = 'Đang chuyển máy chủ dự phòng...';
        }
        try {
          const endpoint = target.url + (target.url.includes('?') ? '&' : '?') + params.toString();
          const response = await fetch(endpoint, {
            method: 'GET',
            redirect: 'follow'
          });
          if (!response.ok) {
            lastError = target.name + ' phản hồi lỗi HTTP ' + response.status;
            continue;
          }
          const json = await response.json();
          if (json && json.ok) {
            data = json;
            break;
          }
          lastError = (json && json.error) ? json.error : (target.name + ' không phân tích được link.');
        } catch (err) {
          lastError = err.message || ('Không thể kết nối tới ' + target.name);
        }
      }

      if (!data || !data.ok) {
        throw new Error(lastError || 'Không thể phân tích đường link này.');
      }

      renderResult(data);
      saveHistory({
        title: data.title || extracted,
        platformName: data.platformName || 'Video',
        url: extracted,
        time: Date.now()
      });

      // Tự động lưu tệp đầu tiên (Video Gốc HD / Ảnh chính) vào Google Drive nếu đang bật
      // Truyền trực tiếp nút Drive của item[0] để khóa nút, tránh người dùng bấm trùng tạo 2 file
      if (isAutoSaveDriveEnabled() && data.items && data.items.length > 0) {
        saveItemToDrive(data.items[0].url, data.items[0].filename, firstItemDriveBtn);
      }
    } catch (err) {
      showError(err.message || 'Không thể kết nối tới Google Apps Script. Hãy kiểm tra lại URL Web App.');
    } finally {
      setLoading(false);
    }
  }

  function delayMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function isTransientNetworkError(err) {
    if (!err) return false;
    const msg = String(err.message || err).toLowerCase();
    return (
      err.name === 'TypeError' ||
      msg.includes('load failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('the internet connection appears to be offline') ||
      msg.includes('http 5') ||
      msg.includes('http 429')
    );
  }

  async function requestGasSaveToDrive(gasUrl, payload, preferGet) {
    if (preferGet) {
      const qs = new URLSearchParams({
        action: payload.action,
        mediaUrl: payload.mediaUrl,
        filename: payload.filename,
        folderId: payload.folderId
      });
      const getEndpoint = gasUrl + (gasUrl.includes('?') ? '&' : '?') + qs.toString();
      if (getEndpoint.length <= 1900) {
        const response = await fetch(getEndpoint, {
          method: 'GET',
          redirect: 'follow',
          cache: 'no-store'
        });
        if (!response.ok) {
          throw new Error('Máy chủ Google Script phản hồi lỗi HTTP ' + response.status);
        }
        return await response.json();
      }
    }

    const response = await fetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error('Máy chủ Google Script phản hồi lỗi HTTP ' + response.status);
    }

    return await response.json();
  }

  // Lưu video/ảnh trực tiếp vào Google Drive qua Google Apps Script
  async function saveItemToDrive(mediaUrl, filename, btnEl) {
    const gasUrl = getGasUrl();
    if (!gasUrl) {
      showError('Chưa cấu hình Google Apps Script Web App URL.');
      return;
    }

    const dedupeKey = mediaUrl + '|' + (filename || '');
    if (activeDriveSaves.has(dedupeKey)) {
      showToast('Video này đang được lưu vào Google Drive rồi...');
      return;
    }
    activeDriveSaves.add(dedupeKey);

    const originalText = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Đang lưu...';
    }

    driveSaveBanner.className = 'drive-save-banner saving';
    driveSaveBanner.innerHTML = '<span>Đang lưu tệp gốc vào Google Drive (mất khoảng 5–12 giây cho video HD)...</span>';

    const payload = {
      action: 'saveToDrive',
      mediaUrl: mediaUrl,
      filename: filename || 'SAFF_Video.mp4',
      folderId: getDriveFolder()
    };

    try {
      let res = null;
      let lastErr = null;
      const maxAttempts = 3;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (attempt > 1) {
          driveSaveBanner.className = 'drive-save-banner saving';
          driveSaveBanner.innerHTML =
            '<span>Kết nối tạm gián đoạn, đang kiểm tra / thử lưu lại vào Google Drive (lần ' +
            attempt +
            '/' +
            maxAttempts +
            ')...</span>';
          await delayMs(attempt === 2 ? 1500 : 2500);
        }

        try {
          // Lần 2 ưu tiên GET (nếu URL đủ ngắn) để tránh lỗi Safari rớt kết nối khi redirect 302 từ POST
          const preferGet = attempt === 2;
          res = await requestGasSaveToDrive(gasUrl, payload, preferGet);
          if (res && res.ok) {
            break;
          }
          throw new Error((res && res.error) || 'Không thể lưu tệp vào Google Drive.');
        } catch (err) {
          lastErr = err;
          if (attempt < maxAttempts && isTransientNetworkError(err)) {
            continue;
          }
          throw err;
        }
      }

      if (!res || !res.ok) {
        throw lastErr || new Error('Không thể lưu tệp vào Google Drive.');
      }

      const sizeMb = res.sizeBytes ? (' (' + (res.sizeBytes / (1024 * 1024)).toFixed(1) + ' MB)') : '';
      const statusPrefix = res.alreadyExists ? 'Tệp đã có sẵn trên Google Drive: ' : 'Đã lưu xong vào Google Drive: ';

      driveSaveBanner.className = 'drive-save-banner saved';
      driveSaveBanner.innerHTML = `
        <span>${statusPrefix}<strong>${escapeHtml(res.fileName)}</strong>${sizeMb}</span>
        <span class="drive-save-links">
          <a href="${escapeHtml(res.fileUrl)}" target="_blank" rel="noopener noreferrer">Mở tệp ↗</a>
          <a href="${escapeHtml(res.folderUrl || getDriveFolderOpenUrl())}" target="_blank" rel="noopener noreferrer">Mở thư mục ↗</a>
        </span>
      `;
      if (btnEl) {
        btnEl.textContent = 'Đã lưu Drive ✓';
      }
      showToast(res.alreadyExists ? 'Video đã có sẵn trên Drive (không tạo bản trùng)!' : 'Đã lưu vào Google Drive thành công!');
    } catch (err) {
      driveSaveBanner.className = 'drive-save-banner err';
      driveSaveBanner.textContent = 'Lưu Google Drive thất bại: ' + (err.message || 'Lỗi không xác định.');
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = originalText;
      }
    } finally {
      activeDriveSaves.delete(dedupeKey);
    }
  }

  // Trigger file download (try fetch blob first, fallback to direct link)
  async function triggerDownload(url, filename, btnEl) {
    const originalHtml = btnEl.innerHTML;
    btnEl.disabled = true;
    btnEl.textContent = 'Đang tải tệp...';

    try {
      const resp = await fetch(url, { referrerPolicy: 'no-referrer' });
      if (!resp.ok) throw new Error('Direct CORS blocked');
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename || 'saff_studio_video.mp4';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      showToast('Đã bắt đầu tải xuống!');
    } catch (e) {
      // Fallback: mở link trực tiếp với noreferrer (trình duyệt hoặc IDM sẽ tải/phát ngay)
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.referrerPolicy = 'no-referrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Đã mở liên kết tải trực tiếp trong tab mới!');
    } finally {
      btnEl.disabled = false;
      btnEl.innerHTML = originalHtml;
    }
  }

  // Render Result Card
  function renderResult(data) {
    driveSaveBanner.className = 'drive-save-banner hidden';
    driveSaveBanner.innerHTML = '';
    resultPlatformBadge.textContent = data.platformName || data.platform || 'Phương tiện';
    resultTitle.textContent = data.title || 'Không có tiêu đề';
    resultAuthor.textContent = data.author ? ('Tác giả: ' + data.author) : '';

    if (data.cover) {
      resultCover.src = data.cover;
      resultCover.classList.remove('hidden');
    } else {
      resultCover.src = 'assets/logo.jpg';
    }

    resultActions.innerHTML = '';
    firstItemDriveBtn = null;
    let firstVideoUrl = '';

    (data.items || []).forEach((item, idx) => {
      if (item.type === 'video' && !firstVideoUrl) {
        firstVideoUrl = item.url;
      }

      const row = document.createElement('div');
      row.className = 'media-row';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'media-dl-btn' + (idx > 0 ? ' secondary' : '');
      dlBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        <span>${escapeHtml(item.label || 'Tải xuống')}</span>
      `;
      dlBtn.addEventListener('click', () => triggerDownload(item.url, item.filename, dlBtn));

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'media-copy-btn';
      copyBtn.title = 'Sao chép link trực tiếp';
      copyBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      `;
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(item.url);
          showToast('Đã sao chép đường link tải trực tiếp!');
        } catch (e) {
          showToast('Không thể sao chép tự động.');
        }
      });

      const driveBtn = document.createElement('button');
      driveBtn.type = 'button';
      driveBtn.className = 'media-drive-btn';
      driveBtn.textContent = 'Lưu Drive';
      driveBtn.title = 'Lưu tệp này vào thư mục Google Drive';
      driveBtn.addEventListener('click', () => saveItemToDrive(item.url, item.filename, driveBtn));
      if (idx === 0) {
        firstItemDriveBtn = driveBtn;
      }

      row.appendChild(dlBtn);
      row.appendChild(driveBtn);
      row.appendChild(copyBtn);
      resultActions.appendChild(row);
    });

    if (firstVideoUrl) {
      videoPreview.src = firstVideoUrl;
      videoPreviewWrap.classList.remove('hidden');
    } else {
      videoPreviewWrap.classList.add('hidden');
    }

    resultSection.classList.remove('hidden');
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // History Management
  function getHistory() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveHistory(entry) {
    const list = getHistory().filter((item) => item.url !== entry.url);
    list.unshift(entry);
    const trimmed = list.slice(0, 6);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(trimmed));
    renderHistory();
  }

  function renderHistory() {
    const list = getHistory();
    if (!list.length) {
      historySection.classList.add('hidden');
      return;
    }

    historyList.innerHTML = '';
    list.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.innerHTML = `
        <div class="history-item-info">
          <div class="history-item-title">${escapeHtml(item.title)}</div>
          <div class="history-item-sub">${escapeHtml(item.platformName)} · ${escapeHtml(item.url)}</div>
        </div>
      `;
      li.addEventListener('click', () => {
        urlInput.value = item.url;
        updateInputUI();
        parseVideo(item.url);
      });
      historyList.appendChild(li);
    });

    historySection.classList.remove('hidden');
  }

  // Settings Modal
  function openSettingsModal() {
    if (parserUrlInput) parserUrlInput.value = getParserUrl();
    gasUrlInput.value = getGasUrl();
    if (driveFolderInput) driveFolderInput.value = getDriveFolder();
    cobaltUrlInput.value = getCobaltUrl();
    testResultBox.classList.add('hidden');
    settingsModal.classList.remove('hidden');
  }

  function closeSettingsModal() {
    settingsModal.classList.add('hidden');
  }

  async function testGasConnection() {
    const url = gasUrlInput.value.trim();
    if (!url) {
      testResultBox.textContent = 'Vui lòng nhập Google Apps Script Web App URL trước.';
      testResultBox.className = 'test-result err';
      return;
    }

    testGasBtn.disabled = true;
    testGasBtn.textContent = 'Đang kiểm tra...';
    testResultBox.classList.add('hidden');

    try {
      const endpoint = url + (url.includes('?') ? '&' : '?') + 'action=health';
      const resp = await fetch(endpoint, { method: 'GET', redirect: 'follow' });
      const data = await resp.json();
      if (data && data.ok) {
        testResultBox.textContent = 'Kết nối thành công tới ' + (data.service || 'Google Apps Script') + '!';
        testResultBox.className = 'test-result ok';
      } else {
        throw new Error('Phản hồi không hợp lệ từ Google Script.');
      }
    } catch (err) {
      testResultBox.textContent = 'Kết nối thất bại: ' + (err.message || 'Kiểm tra lại quyền truy cập "Bất kỳ ai" (Anyone) trên Google Script.');
      testResultBox.className = 'test-result err';
    } finally {
      testGasBtn.disabled = false;
      testGasBtn.textContent = 'Kiểm tra kết nối';
    }
  }

  function saveSettings() {
    const parserUrl = parserUrlInput ? parserUrlInput.value.trim() : '';
    const gasUrl = gasUrlInput.value.trim();
    const driveFolder = driveFolderInput ? driveFolderInput.value.trim() : '';
    const cobaltUrl = cobaltUrlInput.value.trim();

    if (parserUrl) {
      localStorage.setItem(STORAGE_KEYS.PARSER_URL, parserUrl);
    } else {
      localStorage.removeItem(STORAGE_KEYS.PARSER_URL);
    }

    if (gasUrl) {
      localStorage.setItem(STORAGE_KEYS.GAS_URL, gasUrl);
    } else {
      localStorage.removeItem(STORAGE_KEYS.GAS_URL);
    }

    if (driveFolder) {
      localStorage.setItem(STORAGE_KEYS.DRIVE_FOLDER, driveFolder);
    } else {
      localStorage.removeItem(STORAGE_KEYS.DRIVE_FOLDER);
    }

    if (cobaltUrl) {
      localStorage.setItem(STORAGE_KEYS.COBALT_URL, cobaltUrl);
    } else {
      localStorage.removeItem(STORAGE_KEYS.COBALT_URL);
    }

    updateConnectionStatus();
    updateDriveUI();
    closeSettingsModal();
    showToast('Đã lưu cài đặt!');
  }

  // Event Listeners
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    parseVideo(urlInput.value);
  });

  urlInput.addEventListener('input', () => {
    updateInputUI();
    hideError();
  });

  clearBtn.addEventListener('click', () => {
    urlInput.value = '';
    updateInputUI();
    hideError();
    urlInput.focus();
  });

  pasteBtn.addEventListener('click', handlePaste);
  openSettingsBtn.addEventListener('click', openSettingsModal);
  setupBannerBtn.addEventListener('click', openSettingsModal);
  closeSettingsBtn.addEventListener('click', closeSettingsModal);
  testGasBtn.addEventListener('click', testGasConnection);
  saveSettingsBtn.addEventListener('click', saveSettings);

  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !settingsModal.classList.contains('hidden')) {
      closeSettingsModal();
    }
  });

  clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    renderHistory();
    showToast('Đã xóa lịch sử tải xuống.');
  });

  if (autoSaveDriveCheckbox) {
    autoSaveDriveCheckbox.addEventListener('change', () => {
      localStorage.setItem(STORAGE_KEYS.AUTO_SAVE_DRIVE, String(autoSaveDriveCheckbox.checked));
      showToast(autoSaveDriveCheckbox.checked ? 'Đã bật tự động lưu vào Google Drive' : 'Đã tắt tự động lưu vào Google Drive');
    });
  }

  // Init
  updateConnectionStatus();
  updateDriveUI();
  updateInputUI();
  renderHistory();
})();
