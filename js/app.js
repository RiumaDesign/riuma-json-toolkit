/**
 * Riuma JSON Toolkit — Main Application Controller (Hardened & Resilient)
 * Handles application lifecycle, UI event binding, theme switching,
 * sample presets, drag-and-drop file ingestion, and keyboard shortcuts.
 */

// Safe Storage Helper (prevents DOMException on file:// and restricted origins)
const safeStorage = {
  get(key, fallback = null) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const val = window.localStorage.getItem(key);
        return val !== null ? val : fallback;
      }
    } catch (e) {
      console.warn('localStorage read restricted:', e);
    }
    return fallback;
  },
  set(key, val) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, val);
      }
    } catch (e) {
      console.warn('localStorage write restricted:', e);
    }
  }
};

// Main App Initialization
function initApp() {
  // DOM References
  const jsonInput = document.getElementById('jsonInput');
  const lineNumbers = document.getElementById('lineNumbers');
  const validationStatus = document.getElementById('validationStatus');
  const statusIcon = document.getElementById('statusIcon');
  const statusText = document.getElementById('statusText');
  const statusMeta = document.getElementById('statusMeta');
  const fileInfo = document.getElementById('fileInfo');

  // Toolbar Buttons
  const formatBtn = document.getElementById('formatBtn');
  const minifyBtn = document.getElementById('minifyBtn');
  const repairJsonBtn = document.getElementById('repairJsonBtn');
  const copyInputBtn = document.getElementById('copyInputBtn');
  const clearBtn = document.getElementById('clearBtn');
  const indentSelect = document.getElementById('indentSelect');
  const sampleBtn = document.getElementById('sampleBtn');
  const sampleMenu = document.getElementById('sampleMenu');
  const fileInput = document.getElementById('fileInput');

  // Tree View Elements
  const treeContainer = document.getElementById('treeContainer');
  const treeRoot = document.getElementById('treeRoot');
  const treeEmptyState = document.getElementById('treeEmptyState');
  const treeSearchInput = document.getElementById('treeSearchInput');
  const searchMatchCount = document.getElementById('searchMatchCount');
  const searchClearBtn = document.getElementById('searchClearBtn');
  const expandAllBtn = document.getElementById('expandAllBtn');
  const collapseAllBtn = document.getElementById('collapseAllBtn');
  const breadcrumbBar = document.getElementById('breadcrumbBar');
  const pathDisplay = document.getElementById('pathDisplay');
  const copyCurrentPathBtn = document.getElementById('copyCurrentPathBtn');
  const treeSelectionInfo = document.getElementById('treeSelectionInfo');

  // Download Menu
  const downloadMenuBtn = document.getElementById('downloadMenuBtn');
  const downloadMenu = document.getElementById('downloadMenu');
  const downloadFormattedJson = document.getElementById('downloadFormattedJson');
  const downloadMinifiedJson = document.getElementById('downloadMinifiedJson');
  const downloadRawTxt = document.getElementById('downloadRawTxt');

  // Views / Tabs
  const viewTabs = document.getElementById('viewTabs');
  const splitSection = document.getElementById('splitSection');
  const diffSection = document.getElementById('diffSection');
  const convertSection = document.getElementById('convertSection');

  // Diff Elements
  const diffInputA = document.getElementById('diffInputA');
  const diffInputB = document.getElementById('diffInputB');
  const runDiffBtn = document.getElementById('runDiffBtn');
  const swapDiffBtn = document.getElementById('swapDiffBtn');
  const loadDiffSampleBtn = document.getElementById('loadDiffSampleBtn');
  const useInputAsABtn = document.getElementById('useInputAsABtn');
  const clearDiffBBtn = document.getElementById('clearDiffBBtn');
  const diffSummaryBadge = document.getElementById('diffSummaryBadge');
  const diffResultsBody = document.getElementById('diffResultsBody');
  const copyDiffReportBtn = document.getElementById('copyDiffReportBtn');

  // Converter Elements
  const converterInput = document.getElementById('converterInput');
  const converterOutput = document.getElementById('converterOutput');
  const executeConvertBtn = document.getElementById('executeConvertBtn');
  const convertFormatGroup = document.getElementById('convertFormatGroup');
  const converterSyncEditorBtn = document.getElementById('converterSyncEditorBtn');
  const copyConverterOutputBtn = document.getElementById('copyConverterOutputBtn');
  const downloadConverterOutputBtn = document.getElementById('downloadConverterOutputBtn');
  const converterInputLabel = document.getElementById('converterInputLabel');
  const converterOutputLabel = document.getElementById('converterOutputLabel');

  // Statistics Drawer
  const infoToggleBtn = document.getElementById('infoToggleBtn');
  const statsDrawer = document.getElementById('statsDrawer');
  const closeStatsDrawerBtn = document.getElementById('closeStatsDrawerBtn');

  // Drag & drop dropzone
  const editorDropzone = document.getElementById('editorDropzone');
  const dropOverlay = document.getElementById('dropOverlay');

  // Theme
  const themeToggleBtn = document.getElementById('themeToggleBtn');

  // Current State
  let parsedJsonCache = null;
  let selectedPathCache = '$';
  let currentActiveFormat = 'csv';
  let debounceValidateTimer = null;

  // =========================================================================
  // SAMPLE PRESETS
  // =========================================================================
  const SAMPLES = {
    user: {
      user: {
        id: "usr_99812",
        name: "Slamet Riuma",
        role: "Senior Fullstack Engineer",
        verified: true,
        contact: {
          email: "slamet@riuma.dev",
          phone: "+62 821-3456-7890",
          location: "Yogyakarta, Indonesia"
        },
        skills: ["TypeScript", "Python", "Docker", "PostgreSQL", "Cloud Architecture"],
        stats: {
          commits: 1420,
          pullRequests: 215,
          rating: 4.95
        }
      }
    },
    api: {
      status: 200,
      message: "Resource retrieved successfully",
      timestamp: "2026-09-26T12:45:00.000Z",
      pagination: {
        page: 1,
        per_page: 20,
        total_items: 840,
        total_pages: 42
      },
      data: [
        { id: "api_1", method: "GET", endpoint: "/v1/users", latency_ms: 34, cached: true },
        { id: "api_2", method: "POST", endpoint: "/v1/webhooks", latency_ms: 112, cached: false },
        { id: "api_3", method: "PATCH", endpoint: "/v1/settings", latency_ms: 58, cached: false }
      ]
    },
    ecommerce: {
      store: "Riuma Electronics Store",
      currency: "USD",
      cart: {
        cartId: "cart_0918a",
        subtotal: 149.97,
        discountApplied: 15.00,
        tax: 10.50,
        finalTotal: 145.47,
        items: [
          { sku: "KB-MECH-01", name: "Wireless Mechanical Keyboard", qty: 1, unitPrice: 89.99 },
          { sku: "MSE-ERG-02", name: "Ergonomic Optical Mouse", qty: 1, unitPrice: 39.99 },
          { sku: "PAD-DESK-03", name: "Extended Desk Mat", qty: 2, unitPrice: 9.99 }
        ]
      }
    },
    geojson: {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Menoreh Peak", elevation: 1024, region: "Kulon Progo" },
          geometry: { type: "Point", coordinates: [110.1583, -7.6322] }
        },
        {
          type: "Feature",
          properties: { name: "Borobudur Area", elevation: 265, region: "Magelang" },
          geometry: { type: "Point", coordinates: [110.2038, -7.6079] }
        }
      ]
    },
    broken: `{\n  "name": 'Slamet',\n  role: "Developer",\n  "skills": [\n    "PHP",\n    "Python",\n  ]\n}`
  };

  // =========================================================================
  // 1. ATTACH ALL EVENT LISTENERS FIRST (GUARANTEED INTERACTIVITY)
  // =========================================================================

  // Format Button
  if (formatBtn) {
    formatBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const text = jsonInput ? jsonInput.value : '';
      if (!text || !text.trim()) return;

      try {
        const indentVal = indentSelect ? indentSelect.value : 2;
        const formatted = JsonParser.format(text, indentVal);
        if (jsonInput) jsonInput.value = formatted;
        updateLineNumbers();
        validateAndRender();
        showToast('JSON Formatted successfully', 'success');
      } catch (err) {
        showToast('Cannot format invalid JSON. Check syntax or click Repair.', 'danger');
      }
    });
  }

  // Minify Button
  if (minifyBtn) {
    minifyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const text = jsonInput ? jsonInput.value : '';
      if (!text || !text.trim()) return;

      try {
        const minified = JsonParser.minify(text);
        if (jsonInput) jsonInput.value = minified;
        updateLineNumbers();
        validateAndRender();
        showToast('JSON Minified to single line', 'success');
      } catch (err) {
        showToast('Cannot minify invalid JSON', 'danger');
      }
    });
  }

  // Auto Repair Button
  if (repairJsonBtn) {
    repairJsonBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const text = jsonInput ? jsonInput.value : '';
      if (!text || !text.trim()) return;

      const repaired = JsonParser.repair(text);
      if (jsonInput) jsonInput.value = repaired;
      updateLineNumbers();
      validateAndRender();

      const check = JsonParser.parse(repaired);
      if (check.success) {
        showToast('JSON repaired and parsed successfully!', 'success');
      } else {
        showToast('Attempted repairs, but syntax issues remain.', 'warning');
      }
    });
  }

  // Copy Input Button
  if (copyInputBtn) {
    copyInputBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!jsonInput || !jsonInput.value.trim()) return;
      safeCopy(jsonInput.value, 'Raw JSON copied to clipboard');
    });
  }

  // Clear Button
  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (jsonInput) jsonInput.value = '';
      if (fileInfo) fileInfo.textContent = '';
      updateLineNumbers();
      validateAndRender();
      showToast('Editor cleared', 'info');
    });
  }

  // Indent Selector Change
  if (indentSelect) {
    indentSelect.addEventListener('change', () => {
      if (parsedJsonCache && jsonInput) {
        try {
          jsonInput.value = JsonParser.format(parsedJsonCache, indentSelect.value);
          updateLineNumbers();
        } catch (e) {}
      }
    });
  }

  // Sample Dropdown
  if (sampleBtn) {
    sampleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const parent = sampleBtn.closest('.dropdown');
      if (parent) parent.classList.toggle('open');
    });
  }

  // Sample Items
  document.querySelectorAll('#sampleMenu .dropdown-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const type = item.dataset.sample;
      const data = SAMPLES[type];
      if (jsonInput) {
        if (typeof data === 'string') {
          jsonInput.value = data;
        } else {
          jsonInput.value = JSON.stringify(data, null, 2);
        }
      }
      if (fileInfo) fileInfo.textContent = `sample-${type}.json`;
      const parent = item.closest('.dropdown');
      if (parent) parent.classList.remove('open');
      updateLineNumbers();
      validateAndRender();
      showToast(`Loaded sample: ${item.textContent}`, 'info');
    });
  });

  // Mode Switcher Tabs
  if (viewTabs) {
    viewTabs.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        viewTabs.querySelectorAll('.tab-btn').forEach(b => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');

        const mode = btn.dataset.tab;
        switchViewMode(mode);
      });
    });
  }

  function switchViewMode(mode) {
    if (splitSection) {
      splitSection.classList.add('hidden');
      splitSection.classList.remove('tree-focus-mode');
    }
    if (diffSection) diffSection.classList.add('hidden');
    if (convertSection) convertSection.classList.add('hidden');

    if (mode === 'split') {
      if (splitSection) splitSection.classList.remove('hidden');
    } else if (mode === 'tree') {
      if (splitSection) {
        splitSection.classList.remove('hidden');
        splitSection.classList.add('tree-focus-mode');
      }
    } else if (mode === 'diff') {
      if (diffSection) diffSection.classList.remove('hidden');
      if (diffInputA && !diffInputA.value && jsonInput && jsonInput.value) {
        diffInputA.value = jsonInput.value;
      }
    } else if (mode === 'convert') {
      if (convertSection) convertSection.classList.remove('hidden');
      if (converterInput && !converterInput.value && jsonInput && jsonInput.value) {
        converterInput.value = jsonInput.value;
        runConversion();
      }
    }
  }

  // Theme Toggle Button
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      safeStorage.set('riuma_theme', next);
      showToast(`Theme switched to ${next} mode`, 'info');
    });
  }

  // Info / Stats Drawer Toggle Button
  if (infoToggleBtn) {
    infoToggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (statsDrawer) statsDrawer.classList.toggle('open');
    });
  }
  if (closeStatsDrawerBtn) {
    closeStatsDrawerBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (statsDrawer) statsDrawer.classList.remove('open');
    });
  }

  // Tree Controls (Expand, Collapse, Search)
  if (expandAllBtn) {
    expandAllBtn.addEventListener('click', (e) => {
      e.preventDefault();
      JsonTreeView.expandAll();
    });
  }
  if (collapseAllBtn) {
    collapseAllBtn.addEventListener('click', (e) => {
      e.preventDefault();
      JsonTreeView.collapseAll();
    });
  }

  if (treeSearchInput) {
    treeSearchInput.addEventListener('input', () => {
      const q = treeSearchInput.value;
      if (q && q.trim() !== '') {
        if (searchClearBtn) searchClearBtn.classList.remove('hidden');
        const matches = JsonTreeView.search(q);
        if (searchMatchCount) {
          searchMatchCount.textContent = `${matches} ${matches === 1 ? 'match' : 'matches'}`;
          searchMatchCount.classList.remove('hidden');
        }
      } else {
        if (searchClearBtn) searchClearBtn.classList.add('hidden');
        if (searchMatchCount) searchMatchCount.classList.add('hidden');
        JsonTreeView.search('');
      }
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (treeSearchInput) treeSearchInput.value = '';
      searchClearBtn.classList.add('hidden');
      if (searchMatchCount) searchMatchCount.classList.add('hidden');
      JsonTreeView.search('');
    });
  }

  if (copyCurrentPathBtn) {
    copyCurrentPathBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const dotPath = selectedPathCache.replace(/^\$\.?/, '') || 'root';
      safeCopy(dotPath, `Copied path: ${dotPath}`);
    });
  }

  if (pathDisplay) {
    pathDisplay.addEventListener('click', () => {
      safeCopy(selectedPathCache, `Copied JSONPath: ${selectedPathCache}`);
    });
  }

  // Download Menu & Options
  if (downloadMenuBtn) {
    downloadMenuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const parent = downloadMenuBtn.closest('.dropdown');
      if (parent) parent.classList.toggle('open');
    });
  }

  if (downloadFormattedJson) {
    downloadFormattedJson.addEventListener('click', (e) => {
      e.preventDefault();
      if (!parsedJsonCache) return showToast('No valid JSON to download', 'warning');
      const indentVal = indentSelect ? indentSelect.value : 2;
      const content = JsonParser.format(parsedJsonCache, indentVal);
      triggerDownload(content, 'formatted.json', 'application/json');
    });
  }

  if (downloadMinifiedJson) {
    downloadMinifiedJson.addEventListener('click', (e) => {
      e.preventDefault();
      if (!parsedJsonCache) return showToast('No valid JSON to download', 'warning');
      const content = JsonParser.minify(parsedJsonCache);
      triggerDownload(content, 'formatted.min.json', 'application/json');
    });
  }

  if (downloadRawTxt) {
    downloadRawTxt.addEventListener('click', (e) => {
      e.preventDefault();
      if (!jsonInput || !jsonInput.value) return showToast('Editor is empty', 'warning');
      triggerDownload(jsonInput.value, 'data.txt', 'text/plain');
    });
  }

  // Diff Actions
  if (runDiffBtn) runDiffBtn.addEventListener('click', executeDiff);
  if (swapDiffBtn) {
    swapDiffBtn.addEventListener('click', () => {
      if (!diffInputA || !diffInputB) return;
      const temp = diffInputA.value;
      diffInputA.value = diffInputB.value;
      diffInputB.value = temp;
      executeDiff();
    });
  }
  if (useInputAsABtn) {
    useInputAsABtn.addEventListener('click', () => {
      if (diffInputA && jsonInput) {
        diffInputA.value = jsonInput.value;
        showToast('Copied JSON from main editor to A', 'info');
      }
    });
  }
  if (clearDiffBBtn) {
    clearDiffBBtn.addEventListener('click', () => {
      if (diffInputB) diffInputB.value = '';
      if (diffResultsBody) diffResultsBody.innerHTML = '<p class="text-muted">Enter JSON A and JSON B above and click "Compare Diffs".</p>';
      if (diffSummaryBadge) diffSummaryBadge.textContent = 'Ready';
    });
  }
  if (loadDiffSampleBtn) {
    loadDiffSampleBtn.addEventListener('click', () => {
      if (diffInputA) {
        diffInputA.value = JSON.stringify({
          user: {
            name: "Slamet",
            role: "Developer",
            skills: ["PHP", "Python", "Networking"]
          }
        }, null, 2);
      }
      if (diffInputB) {
        diffInputB.value = JSON.stringify({
          user: {
            name: "Slamet",
            role: "Senior Backend Developer",
            age: 26,
            skills: ["Python", "Networking", "Kubernetes"]
          }
        }, null, 2);
      }
      executeDiff();
    });
  }
  if (copyDiffReportBtn) {
    copyDiffReportBtn.addEventListener('click', () => {
      if (!diffResultsBody) return;
      safeCopy(diffResultsBody.innerText, 'Diff report copied to clipboard');
    });
  }

  function executeDiff() {
    if (!diffInputA || !diffInputB) return;
    const textA = diffInputA.value.trim();
    const textB = diffInputB.value.trim();

    if (!textA || !textB) {
      showToast('Please provide both JSON A and JSON B to compare', 'warning');
      return;
    }

    try {
      const objA = JSON.parse(textA);
      const objB = JSON.parse(textB);
      const result = JsonDiff.compare(objA, objB);

      if (diffResultsBody) JsonDiff.render(result, diffResultsBody);
      const { added, removed, changed } = result.summary;
      if (diffSummaryBadge) {
        diffSummaryBadge.textContent = `${added + removed + changed} changes (+${added}, -${removed}, ~${changed})`;
      }
      showToast(`Comparison complete: ${added + removed + changed} difference(s)`, 'info');
    } catch (err) {
      if (diffResultsBody) {
        diffResultsBody.innerHTML = `<div class="text-danger">Syntax error in JSON: ${err.message}</div>`;
      }
      if (diffSummaryBadge) diffSummaryBadge.textContent = 'Syntax Error';
    }
  }

  // Converter Actions
  if (convertFormatGroup) {
    convertFormatGroup.querySelectorAll('.btn').forEach(btn => {
      btn.addEventListener('click', () => {
        convertFormatGroup.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentActiveFormat = btn.dataset.format;

        if (converterInputLabel && converterOutputLabel) {
          if (currentActiveFormat === 'yaml-to-json') {
            converterInputLabel.textContent = 'YAML INPUT';
            converterOutputLabel.textContent = 'JSON OUTPUT';
          } else {
            converterInputLabel.textContent = 'JSON INPUT';
            converterOutputLabel.textContent = `${currentActiveFormat.toUpperCase()} OUTPUT`;
          }
        }

        runConversion();
      });
    });
  }

  if (executeConvertBtn) executeConvertBtn.addEventListener('click', runConversion);
  if (converterSyncEditorBtn) {
    converterSyncEditorBtn.addEventListener('click', () => {
      if (converterInput && jsonInput) {
        converterInput.value = jsonInput.value;
        runConversion();
        showToast('Synced with editor input', 'info');
      }
    });
  }
  if (copyConverterOutputBtn) {
    copyConverterOutputBtn.addEventListener('click', () => {
      if (!converterOutput || !converterOutput.value) return;
      safeCopy(converterOutput.value, 'Converted output copied!');
    });
  }
  if (downloadConverterOutputBtn) {
    downloadConverterOutputBtn.addEventListener('click', () => {
      if (!converterOutput || !converterOutput.value) return;
      const ext = currentActiveFormat === 'csv' ? 'csv' : (currentActiveFormat === 'xml' ? 'xml' : (currentActiveFormat === 'yaml-to-json' ? 'json' : 'yaml'));
      triggerDownload(converterOutput.value, `converted_data.${ext}`, 'text/plain');
    });
  }

  function runConversion() {
    if (!converterInput || !converterOutput) return;
    const input = converterInput.value.trim();
    if (!input) {
      converterOutput.value = '';
      return;
    }

    try {
      let output = '';
      if (currentActiveFormat === 'csv') {
        output = JsonConverter.jsonToCsv(input);
      } else if (currentActiveFormat === 'yaml') {
        output = JsonConverter.jsonToYaml(input);
      } else if (currentActiveFormat === 'yaml-to-json') {
        output = JsonConverter.yamlToJson(input);
      } else if (currentActiveFormat === 'xml') {
        output = JsonConverter.jsonToXml(input);
      }
      converterOutput.value = output;
      showToast('Data converted successfully', 'success');
    } catch (err) {
      converterOutput.value = `Conversion Error:\n${err.message}`;
      showToast(err.message, 'danger');
    }
  }

  // File Upload and Drag & Drop
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      readFile(file);
    });
  }

  if (editorDropzone) {
    editorDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dropOverlay) dropOverlay.classList.add('active');
    });

    editorDropzone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      if (!editorDropzone.contains(e.relatedTarget) && dropOverlay) {
        dropOverlay.classList.remove('active');
      }
    });

    editorDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      if (dropOverlay) dropOverlay.classList.remove('active');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        readFile(e.dataTransfer.files[0]);
      }
    });
  }

  function readFile(file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      if (jsonInput) jsonInput.value = event.target.result;
      if (fileInfo) fileInfo.textContent = `${file.name} (${JsonStats.formatBytes(file.size)})`;
      updateLineNumbers();
      validateAndRender();
      showToast(`Loaded ${file.name}`, 'success');
    };
    reader.onerror = () => {
      showToast('Error reading file', 'danger');
    };
    reader.readAsText(file);
  }

  // Real-time Editor Input
  if (jsonInput) {
    jsonInput.addEventListener('input', () => {
      updateLineNumbers();
      clearTimeout(debounceValidateTimer);
      debounceValidateTimer = setTimeout(() => {
        validateAndRender();
      }, 200);
    });

    jsonInput.addEventListener('scroll', () => {
      if (lineNumbers) lineNumbers.scrollTop = jsonInput.scrollTop;
    });
  }

  function updateLineNumbers() {
    if (!jsonInput || !lineNumbers) return;
    const text = jsonInput.value || '';
    const lines = text.split('\n');
    const count = lines.length;
    let numbers = '';
    for (let i = 1; i <= count; i++) {
      numbers += i + '\n';
    }
    lineNumbers.textContent = numbers;
  }

  // Live Validation & Rendering
  function validateAndRender() {
    if (!jsonInput) return;
    const text = jsonInput.value;

    if (!text || text.trim() === '') {
      if (validationStatus) validationStatus.className = 'validation-status status-empty';
      if (statusIcon) statusIcon.textContent = '⚡';
      if (statusText) statusText.textContent = 'Ready — Enter JSON to validate';
      if (statusMeta) statusMeta.textContent = '';
      if (treeEmptyState) treeEmptyState.classList.remove('hidden');
      if (treeRoot) treeRoot.innerHTML = '';
      parsedJsonCache = null;
      const countBadge = document.getElementById('nodeCountBadge');
      if (countBadge) countBadge.textContent = '0 nodes';
      if (pathDisplay) pathDisplay.textContent = '$';
      if (treeSelectionInfo) treeSelectionInfo.textContent = 'No item selected';
      return;
    }

    const result = JsonParser.parse(text);

    if (result.success) {
      parsedJsonCache = result.data;
      if (validationStatus) validationStatus.className = 'validation-status status-valid';
      if (statusIcon) statusIcon.textContent = '✓';
      if (statusText) statusText.textContent = 'Valid JSON';

      const stats = JsonStats.analyze(result.data, text);
      if (statusMeta) statusMeta.textContent = `${stats.keys} keys | ${JsonStats.formatBytes(stats.rawBytes)}`;

      if (treeEmptyState) treeEmptyState.classList.add('hidden');
      JsonTreeView.render(result.data);
      updateStatsPanel(stats);
    } else {
      parsedJsonCache = null;
      if (validationStatus) validationStatus.className = 'validation-status status-invalid';
      if (statusIcon) statusIcon.textContent = '✕';
      if (statusText) statusText.textContent = `Invalid JSON: ${result.error.message}`;
      if (statusMeta) statusMeta.textContent = `Line ${result.error.line}, Column ${result.error.column}`;
    }
  }

  function updateStatsPanel(stats) {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setVal('statObjects', stats.objects);
    setVal('statArrays', stats.arrays);
    setVal('statKeys', stats.keys);
    setVal('statValues', stats.values);
    setVal('statDepth', stats.maxDepth);
    setVal('statSize', JsonStats.formatBytes(stats.rawBytes));
    setVal('statMinSize', JsonStats.formatBytes(stats.minifiedBytes));
    setVal('statSavings', `${stats.savingsPct}%`);

    const distContainer = document.getElementById('typeDistribution');
    if (!distContainer) return;
    distContainer.innerHTML = '';

    const totalPrimitives = stats.values || 1;
    const types = [
      { name: 'Strings', count: stats.types.string, color: 'var(--syntax-string)' },
      { name: 'Numbers', count: stats.types.number, color: 'var(--syntax-number)' },
      { name: 'Booleans', count: stats.types.boolean, color: 'var(--syntax-boolean)' },
      { name: 'Nulls', count: stats.types.null, color: 'var(--syntax-null)' }
    ];

    types.forEach(t => {
      const pct = Math.round((t.count / totalPrimitives) * 100);
      const item = document.createElement('div');
      item.className = 'dist-bar-item';
      item.innerHTML = `
        <div class="dist-bar-header">
          <span>${t.name} (${t.count})</span>
          <span>${pct}%</span>
        </div>
        <div class="dist-bar-track">
          <div class="dist-bar-fill" style="width: ${pct}%; background: ${t.color};"></div>
        </div>
      `;
      distContainer.appendChild(item);
    });
  }

  function triggerDownload(content, filename, mimeType) {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`, 'success');
    } catch (e) {
      showToast('Download error: ' + e.message, 'danger');
    }
  }

  // Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      if (formatBtn) formatBtn.click();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && document.activeElement !== jsonInput) {
      e.preventDefault();
      if (treeSearchInput) treeSearchInput.focus();
    }
    if (e.key === 'Escape') {
      document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
      if (statsDrawer) statsDrawer.classList.remove('open');
    }
  });

  // Close dropdowns on outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown')) {
      document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
    }
  });

  // =========================================================================
  // 2. SAFE INITIALIZATION OF TREE & SAMPLE DATA
  // =========================================================================
  try {
    const savedTheme = safeStorage.get('riuma_theme', 'dark');
    document.documentElement.setAttribute('data-theme', savedTheme);
  } catch (e) {
    console.warn('Theme init fallback:', e);
  }

  try {
    if (treeRoot) {
      JsonTreeView.init(treeRoot, (selection) => {
        selectedPathCache = selection.path;
        if (pathDisplay) pathDisplay.textContent = selection.path;
        
        const dotPath = selection.path.replace(/^\$\.?/, '') || 'root';
        const valPreview = typeof selection.value === 'object' && selection.value !== null 
          ? (Array.isArray(selection.value) ? `Array [${selection.value.length}]` : `Object {${Object.keys(selection.value).length}}`)
          : String(selection.value);
        
        if (treeSelectionInfo) {
          treeSelectionInfo.textContent = `Selected: ${dotPath} (${valPreview})`;
        }
      });
    }
  } catch (e) {
    console.error('JsonTreeView.init error:', e);
  }

  try {
    if (jsonInput) {
      jsonInput.value = JSON.stringify(SAMPLES.user, null, 2);
      if (fileInfo) fileInfo.textContent = 'sample-user.json';
      updateLineNumbers();
      validateAndRender();
    }
  } catch (e) {
    console.error('initSampleData error:', e);
  }
}

// Resilient Copy Utility with Fallback for file:// URLs
function safeCopy(text, successMessage = 'Copied to clipboard') {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMessage, 'success');
    }).catch(() => {
      fallbackCopy(text, successMessage);
    });
  } else {
    fallbackCopy(text, successMessage);
  }
}

function fallbackCopy(text, successMessage) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMessage, 'success');
  } catch (e) {
    showToast('Failed to copy to clipboard', 'danger');
  }
}

// Toast System
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = '⚡';
  if (type === 'success') icon = '✓';
  if (type === 'danger') icon = '✕';
  if (type === 'warning') icon = '⚠';

  toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 2800);
}

window.showToast = showToast;

// Boot application regardless of readyState (supports file://, fast-cache, and iframe environments)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
