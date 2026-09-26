/**
 * Riuma JSON Toolkit — Main Application Controller
 * Handles application lifecycle, UI event binding, theme switching,
 * sample presets, drag-and-drop file ingestion, and keyboard shortcuts.
 */

document.addEventListener('DOMContentLoaded', () => {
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
  // INITIALIZATION
  // =========================================================================
  initTheme();
  initTreeView();
  initSampleData();

  // =========================================================================
  // TREE VIEW INITIALIZATION & SELECTION
  // =========================================================================
  function initTreeView() {
    JsonTreeView.init(treeRoot, (selection) => {
      selectedPathCache = selection.path;
      pathDisplay.textContent = selection.path;
      
      const dotPath = selection.path.replace(/^\$\.?/, '') || 'root';
      const valPreview = typeof selection.value === 'object' && selection.value !== null 
        ? (Array.isArray(selection.value) ? `Array [${selection.value.length}]` : `Object {${Object.keys(selection.value).length}}`)
        : String(selection.value);
      
      treeSelectionInfo.textContent = `Selected: ${dotPath} (${valPreview})`;
    });
  }

  // =========================================================================
  // REAL-TIME VALIDATION & LINE NUMBERS
  // =========================================================================
  jsonInput.addEventListener('input', () => {
    updateLineNumbers();
    clearTimeout(debounceValidateTimer);
    debounceValidateTimer = setTimeout(() => {
      validateAndRender();
    }, 200);
  });

  jsonInput.addEventListener('scroll', () => {
    lineNumbers.scrollTop = jsonInput.scrollTop;
  });

  function updateLineNumbers() {
    const text = jsonInput.value;
    const lines = text.split('\n');
    const count = lines.length;
    let numbers = '';
    for (let i = 1; i <= count; i++) {
      numbers += i + '\n';
    }
    lineNumbers.textContent = numbers;
  }

  function validateAndRender() {
    const text = jsonInput.value;

    if (!text || text.trim() === '') {
      validationStatus.className = 'validation-status status-empty';
      statusIcon.textContent = '⚡';
      statusText.textContent = 'Ready — Enter JSON to validate';
      statusMeta.textContent = '';
      treeEmptyState.classList.remove('hidden');
      treeRoot.innerHTML = '';
      parsedJsonCache = null;
      document.getElementById('nodeCountBadge').textContent = '0 nodes';
      pathDisplay.textContent = '$';
      treeSelectionInfo.textContent = 'No item selected';
      return;
    }

    const result = JsonParser.parse(text);

    if (result.success) {
      parsedJsonCache = result.data;
      validationStatus.className = 'validation-status status-valid';
      statusIcon.textContent = '✓';
      statusText.textContent = 'Valid JSON';

      const stats = JsonStats.analyze(result.data, text);
      statusMeta.textContent = `${stats.keys} keys | ${JsonStats.formatBytes(stats.rawBytes)}`;

      treeEmptyState.classList.add('hidden');
      JsonTreeView.render(result.data);
      updateStatsPanel(stats);
    } else {
      parsedJsonCache = null;
      validationStatus.className = 'validation-status status-invalid';
      statusIcon.textContent = '✕';
      statusText.textContent = `Invalid JSON: ${result.error.message}`;
      statusMeta.textContent = `Line ${result.error.line}, Column ${result.error.column}`;
    }
  }

  // =========================================================================
  // ACTIONS: FORMAT, MINIFY, REPAIR, COPY, CLEAR
  // =========================================================================
  formatBtn.addEventListener('click', () => {
    const text = jsonInput.value;
    if (!text.trim()) return;

    try {
      const formatted = JsonParser.format(text, indentSelect.value);
      jsonInput.value = formatted;
      updateLineNumbers();
      validateAndRender();
      showToast('JSON Formatted successfully', 'success');
    } catch (e) {
      showToast('Cannot format invalid JSON. Check syntax or try Repair.', 'danger');
    }
  });

  minifyBtn.addEventListener('click', () => {
    const text = jsonInput.value;
    if (!text.trim()) return;

    try {
      const minified = JsonParser.minify(text);
      jsonInput.value = minified;
      updateLineNumbers();
      validateAndRender();
      showToast('JSON Minified to single line', 'success');
    } catch (e) {
      showToast('Cannot minify invalid JSON', 'danger');
    }
  });

  repairJsonBtn.addEventListener('click', () => {
    const text = jsonInput.value;
    if (!text.trim()) return;

    const repaired = JsonParser.repair(text);
    jsonInput.value = repaired;
    updateLineNumbers();
    validateAndRender();

    const check = JsonParser.parse(repaired);
    if (check.success) {
      showToast('JSON repaired and parsed successfully!', 'success');
    } else {
      showToast('Attempted repairs, but syntax issues remain.', 'warning');
    }
  });

  copyInputBtn.addEventListener('click', () => {
    if (!jsonInput.value.trim()) return;
    navigator.clipboard.writeText(jsonInput.value).then(() => {
      showToast('Raw JSON copied to clipboard', 'success');
    });
  });

  clearBtn.addEventListener('click', () => {
    jsonInput.value = '';
    fileInfo.textContent = '';
    updateLineNumbers();
    validateAndRender();
    showToast('Editor cleared', 'info');
  });

  indentSelect.addEventListener('change', () => {
    if (parsedJsonCache) {
      jsonInput.value = JsonParser.format(parsedJsonCache, indentSelect.value);
      updateLineNumbers();
    }
  });

  // =========================================================================
  // TREE VIEW CONTROLS (EXPAND, COLLAPSE, SEARCH)
  // =========================================================================
  expandAllBtn.addEventListener('click', () => JsonTreeView.expandAll());
  collapseAllBtn.addEventListener('click', () => JsonTreeView.collapseAll());

  treeSearchInput.addEventListener('input', () => {
    const q = treeSearchInput.value;
    if (q.trim() !== '') {
      searchClearBtn.classList.remove('hidden');
      const matches = JsonTreeView.search(q);
      searchMatchCount.textContent = `${matches} ${matches === 1 ? 'match' : 'matches'}`;
      searchMatchCount.classList.remove('hidden');
    } else {
      searchClearBtn.classList.add('hidden');
      searchMatchCount.classList.add('hidden');
      JsonTreeView.search('');
    }
  });

  searchClearBtn.addEventListener('click', () => {
    treeSearchInput.value = '';
    searchClearBtn.classList.add('hidden');
    searchMatchCount.classList.add('hidden');
    JsonTreeView.search('');
  });

  copyCurrentPathBtn.addEventListener('click', () => {
    const path = selectedPathCache;
    const dotPath = path.replace(/^\$\.?/, '') || 'root';
    navigator.clipboard.writeText(dotPath).then(() => {
      showToast(`Copied path: ${dotPath}`, 'success');
    });
  });

  pathDisplay.addEventListener('click', () => {
    const path = selectedPathCache;
    navigator.clipboard.writeText(path).then(() => {
      showToast(`Copied JSONPath: ${path}`, 'success');
    });
  });

  // =========================================================================
  // SAMPLES & PRESETS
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

  sampleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sampleBtn.parentElement.classList.toggle('open');
  });

  document.querySelectorAll('#sampleMenu .dropdown-item').forEach(item => {
    item.addEventListener('click', () => {
      const type = item.dataset.sample;
      const data = SAMPLES[type];
      if (typeof data === 'string') {
        jsonInput.value = data;
      } else {
        jsonInput.value = JSON.stringify(data, null, 2);
      }
      fileInfo.textContent = `sample-${type}.json`;
      sampleBtn.parentElement.classList.remove('open');
      updateLineNumbers();
      validateAndRender();
      showToast(`Loaded sample: ${item.textContent}`, 'info');
    });
  });

  function initSampleData() {
    jsonInput.value = JSON.stringify(SAMPLES.user, null, 2);
    fileInfo.textContent = 'sample-user.json';
    updateLineNumbers();
    validateAndRender();
  }

  // =========================================================================
  // FILE UPLOAD & DRAG AND DROP
  // =========================================================================
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    readFile(file);
  });

  editorDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropOverlay.classList.add('active');
  });

  editorDropzone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    if (!editorDropzone.contains(e.relatedTarget)) {
      dropOverlay.classList.remove('active');
    }
  });

  editorDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropOverlay.classList.remove('active');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      readFile(e.dataTransfer.files[0]);
    }
  });

  function readFile(file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      jsonInput.value = event.target.result;
      fileInfo.textContent = `${file.name} (${JsonStats.formatBytes(file.size)})`;
      updateLineNumbers();
      validateAndRender();
      showToast(`Loaded ${file.name}`, 'success');
    };
    reader.onerror = () => {
      showToast('Error reading file', 'danger');
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // DOWNLOAD OPTIONS
  // =========================================================================
  downloadMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    downloadMenu.parentElement.classList.toggle('open');
  });

  downloadFormattedJson.addEventListener('click', () => {
    if (!parsedJsonCache) return showToast('No valid JSON to download', 'warning');
    const content = JsonParser.format(parsedJsonCache, indentSelect.value);
    triggerDownload(content, 'formatted.json', 'application/json');
  });

  downloadMinifiedJson.addEventListener('click', () => {
    if (!parsedJsonCache) return showToast('No valid JSON to download', 'warning');
    const content = JsonParser.minify(parsedJsonCache);
    triggerDownload(content, 'formatted.min.json', 'application/json');
  });

  downloadRawTxt.addEventListener('click', () => {
    triggerDownload(jsonInput.value, 'data.txt', 'text/plain');
  });

  function triggerDownload(content, filename, mimeType) {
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
  }

  // =========================================================================
  // VIEW MODE TABS
  // =========================================================================
  viewTabs.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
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

  function switchViewMode(mode) {
    splitSection.classList.add('hidden');
    diffSection.classList.add('hidden');
    convertSection.classList.add('hidden');
    splitSection.classList.remove('tree-focus-mode');

    if (mode === 'split') {
      splitSection.classList.remove('hidden');
    } else if (mode === 'tree') {
      splitSection.classList.remove('hidden');
      splitSection.classList.add('tree-focus-mode');
    } else if (mode === 'diff') {
      diffSection.classList.remove('hidden');
      if (!diffInputA.value && jsonInput.value) {
        diffInputA.value = jsonInput.value;
      }
    } else if (mode === 'convert') {
      convertSection.classList.remove('hidden');
      if (!converterInput.value && jsonInput.value) {
        converterInput.value = jsonInput.value;
        runConversion();
      }
    }
  }

  // =========================================================================
  // JSON DIFF FEATURE
  // =========================================================================
  runDiffBtn.addEventListener('click', executeDiff);

  function executeDiff() {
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

      JsonDiff.render(result, diffResultsBody);
      const { added, removed, changed } = result.summary;
      diffSummaryBadge.textContent = `${added + removed + changed} changes (+${added}, -${removed}, ~${changed})`;
      showToast(`Comparison complete: ${added + removed + changed} difference(s)`, 'info');
    } catch (err) {
      diffResultsBody.innerHTML = `<div class="text-danger">Syntax error in JSON: ${err.message}</div>`;
      diffSummaryBadge.textContent = 'Syntax Error';
    }
  }

  swapDiffBtn.addEventListener('click', () => {
    const temp = diffInputA.value;
    diffInputA.value = diffInputB.value;
    diffInputB.value = temp;
    executeDiff();
  });

  useInputAsABtn.addEventListener('click', () => {
    diffInputA.value = jsonInput.value;
    showToast('Copied JSON from main editor to A', 'info');
  });

  clearDiffBBtn.addEventListener('click', () => {
    diffInputB.value = '';
    diffResultsBody.innerHTML = '<p class="text-muted">Enter JSON A and JSON B above and click "Compare Diffs".</p>';
    diffSummaryBadge.textContent = 'Ready';
  });

  loadDiffSampleBtn.addEventListener('click', () => {
    diffInputA.value = JSON.stringify({
      user: {
        name: "Slamet",
        role: "Developer",
        skills: ["PHP", "Python", "Networking"]
      }
    }, null, 2);

    diffInputB.value = JSON.stringify({
      user: {
        name: "Slamet",
        role: "Senior Backend Developer",
        age: 26,
        skills: ["Python", "Networking", "Kubernetes"]
      }
    }, null, 2);

    executeDiff();
  });

  copyDiffReportBtn.addEventListener('click', () => {
    const reportText = diffResultsBody.innerText;
    if (!reportText) return;
    navigator.clipboard.writeText(reportText).then(() => {
      showToast('Diff report copied to clipboard', 'success');
    });
  });

  // =========================================================================
  // CONVERTER (JSON -> CSV / YAML / XML)
  // =========================================================================
  convertFormatGroup.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', () => {
      convertFormatGroup.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentActiveFormat = btn.dataset.format;

      if (currentActiveFormat === 'yaml-to-json') {
        converterInputLabel.textContent = 'YAML INPUT';
        converterOutputLabel.textContent = 'JSON OUTPUT';
      } else {
        converterInputLabel.textContent = 'JSON INPUT';
        converterOutputLabel.textContent = `${currentActiveFormat.toUpperCase()} OUTPUT`;
      }

      runConversion();
    });
  });

  executeConvertBtn.addEventListener('click', runConversion);

  converterSyncEditorBtn.addEventListener('click', () => {
    converterInput.value = jsonInput.value;
    runConversion();
    showToast('Synced with editor input', 'info');
  });

  function runConversion() {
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

  copyConverterOutputBtn.addEventListener('click', () => {
    if (!converterOutput.value) return;
    navigator.clipboard.writeText(converterOutput.value).then(() => {
      showToast('Converted output copied!', 'success');
    });
  });

  downloadConverterOutputBtn.addEventListener('click', () => {
    if (!converterOutput.value) return;
    const ext = currentActiveFormat === 'csv' ? 'csv' : (currentActiveFormat === 'xml' ? 'xml' : (currentActiveFormat === 'yaml-to-json' ? 'json' : 'yaml'));
    triggerDownload(converterOutput.value, `converted_data.${ext}`, 'text/plain');
  });

  // =========================================================================
  // STATS DRAWER
  // =========================================================================
  infoToggleBtn.addEventListener('click', () => {
    statsDrawer.classList.toggle('open');
  });
  closeStatsDrawerBtn.addEventListener('click', () => {
    statsDrawer.classList.remove('open');
  });

  function updateStatsPanel(stats) {
    document.getElementById('statObjects').textContent = stats.objects;
    document.getElementById('statArrays').textContent = stats.arrays;
    document.getElementById('statKeys').textContent = stats.keys;
    document.getElementById('statValues').textContent = stats.values;
    document.getElementById('statDepth').textContent = stats.maxDepth;
    document.getElementById('statSize').textContent = JsonStats.formatBytes(stats.rawBytes);
    document.getElementById('statMinSize').textContent = JsonStats.formatBytes(stats.minifiedBytes);
    document.getElementById('statSavings').textContent = `${stats.savingsPct}%`;

    // Type distribution bars
    const distContainer = document.getElementById('typeDistribution');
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

  // =========================================================================
  // THEME MANAGEMENT
  // =========================================================================
  function initTheme() {
    const savedTheme = localStorage.getItem('riuma_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('riuma_theme', next);
    showToast(`Switched to ${next} theme`, 'info');
  });

  // =========================================================================
  // GLOBAL KEYBOARD SHORTCUTS
  // =========================================================================
  document.addEventListener('keydown', (e) => {
    // Alt + F => Format JSON
    if (e.altKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      formatBtn.click();
    }
    // Ctrl + F (when not focused on code editor) => Focus Tree Search
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && document.activeElement !== jsonInput) {
      e.preventDefault();
      treeSearchInput.focus();
    }
    // Escape => Close open dropdowns / drawer
    if (e.key === 'Escape') {
      document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
      statsDrawer.classList.remove('open');
    }
  });

  // Close dropdowns on outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown')) {
      document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
    }
  });

  // =========================================================================
  // TOAST NOTIFICATION UTILITY
  // =========================================================================
  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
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
});
