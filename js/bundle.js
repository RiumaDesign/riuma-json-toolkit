/**
 * Riuma JSON Parser & Formatter Module
 * Provides high-precision syntax validation, line/column detection,
 * error snippet extraction, formatting, minification, and auto-repair.
 */

const JsonParser = (() => {

  /**
   * Parse JSON string and return parsed object with metadata or detailed error.
   * @param {string} rawText 
   * @returns {{ success: boolean, data?: any, error?: { message: string, line: number, column: number, snippet: string } }}
   */
  function parse(rawText) {
    if (!rawText || rawText.trim() === '') {
      return {
        success: false,
        error: {
          message: 'Empty input',
          line: 1,
          column: 1,
          snippet: ''
        }
      };
    }

    try {
      const data = JSON.parse(rawText);
      return { success: true, data };
    } catch (err) {
      const errInfo = extractErrorInfo(rawText, err);
      return { success: false, error: errInfo };
    }
  }

  /**
   * Format JSON with specified indentation
   * @param {any|string} input 
   * @param {string|number} indent 
   */
  function format(input, indent = 2) {
    let parsed = input;
    if (typeof input === 'string') {
      parsed = JSON.parse(input);
    }
    const indentVal = indent === '\\t' ? '\t' : Number(indent) || 2;
    return JSON.stringify(parsed, null, indentVal);
  }

  /**
   * Minify JSON to a single compact line
   * @param {any|string} input 
   */
  function minify(input) {
    let parsed = input;
    if (typeof input === 'string') {
      parsed = JSON.parse(input);
    }
    return JSON.stringify(parsed);
  }

  /**
   * Extract line, column, and preview snippet from JSON.parse error
   */
  function extractErrorInfo(rawText, error) {
    let line = 1;
    let column = 1;
    let message = error.message;

    // Check if error message provides line and column (e.g. Chrome / V8 / Firefox)
    // Examples: "Unexpected token at line 4, column 12", "at position 45", "line 3 column 5 of the JSON data"
    const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    const posMatch = message.match(/position\s+(\d+)/i);

    if (lineColMatch) {
      line = parseInt(lineColMatch[1], 10);
      column = parseInt(lineColMatch[2], 10);
    } else if (posMatch) {
      const charPos = parseInt(posMatch[1], 10);
      const coords = getLineAndColFromPos(rawText, charPos);
      line = coords.line;
      column = coords.column;
    } else {
      // Fallback: analyze error position by incremental token scanning
      const approx = findApproximateErrorLocation(rawText);
      line = approx.line;
      column = approx.column;
    }

    // Build context snippet
    const lines = rawText.split('\n');
    const targetLine = lines[line - 1] || '';
    const pointer = ' '.repeat(Math.max(0, column - 1)) + '^';
    const snippet = `${targetLine}\n${pointer}`;

    return {
      message: cleanErrorMessage(message),
      line,
      column,
      snippet
    };
  }

  /**
   * Convert character index to line & column
   */
  function getLineAndColFromPos(text, pos) {
    const safePos = Math.min(pos, text.length);
    const textBefore = text.slice(0, safePos);
    const lines = textBefore.split('\n');
    const line = lines.length;
    const column = lines[lines.length - 1].length + 1;
    return { line, column };
  }

  /**
   * Cleans native JSON error strings to be more developer-friendly
   */
  function cleanErrorMessage(msg) {
    return msg
      .replace(/^JSON\.parse:\s*/i, '')
      .replace(/\s+in\s+JSON\s+at\s+position\s+\d+/i, '')
      .replace(/\s+at\s+line\s+\d+\s+column\s+\d+/i, '');
  }

  /**
   * Fallback scanner to pinpoint syntax errors
   */
  function findApproximateErrorLocation(text) {
    // Incrementally test prefixes using a binary search to pinpoint failure index
    let low = 0;
    let high = text.length;
    let errPos = text.length;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const chunk = text.slice(0, mid);
      try {
        JSON.parse(chunk);
        // If it parses, the error is further ahead
        low = mid + 1;
      } catch (e) {
        // Test if this error is an unexpected token or just unclosed bracket
        if (!e.message.includes('Unexpected end of JSON')) {
          errPos = mid;
          high = mid - 1;
        } else {
          low = mid + 1;
        }
      }
    }

    return getLineAndColFromPos(text, errPos);
  }

  /**
   * Auto-repair common JSON mistakes:
   * 1. Single quotes replaced with double quotes (outside of strings)
   * 2. Unquoted object keys ({ key: "val" } -> { "key": "val" })
   * 3. Trailing commas in arrays [1, 2,] or objects { "a": 1, }
   * 4. Python booleans/None (True, False, None) -> (true, false, null)
   */
  function repair(rawText) {
    let fixed = rawText;

    // Replace Python constants
    fixed = fixed.replace(/\bTrue\b/g, 'true');
    fixed = fixed.replace(/\bFalse\b/g, 'false');
    fixed = fixed.replace(/\bNone\b/g, 'null');

    // Remove single line comments // ... and multi-line /* ... */
    fixed = fixed.replace(/\/\/.*$/gm, '');
    fixed = fixed.replace(/\/\*[\s\S]*?\*\//g, '');

    // Replace single quotes with double quotes
    fixed = fixed.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"');

    // Quote unquoted keys: e.g. { name: "val", _id: 12 }
    fixed = fixed.replace(/([{,]\s*)([a-zA-Z0-9_$]+)\s*:/g, '$1"$2":');

    // Remove trailing commas before } or ]
    fixed = fixed.replace(/,\s*([\]}])/g, '$1');

    return fixed;
  }

  return {
    parse,
    format,
    minify,
    repair
  };
})();

// Export for browser
window.JsonParser = JsonParser;
/**
 * Riuma JSON Stats Module
 * Calculates comprehensive JSON metrics, structural depth,
 * memory footprint, and primitive distribution.
 */

const JsonStats = (() => {

  /**
   * Analyze parsed JSON data and calculate metrics
   * @param {any} data - Parsed JSON object/array
   * @param {string} rawString - Original text string
   */
  function analyze(data, rawString = '') {
    const stats = {
      objects: 0,
      arrays: 0,
      keys: 0,
      values: 0,
      maxDepth: 0,
      types: {
        string: 0,
        number: 0,
        boolean: 0,
        null: 0
      },
      rawBytes: 0,
      minifiedBytes: 0,
      savingsPct: 0
    };

    // Calculate bytes
    const encoder = new TextEncoder();
    stats.rawBytes = encoder.encode(rawString).length;

    try {
      const minified = JSON.stringify(data);
      stats.minifiedBytes = encoder.encode(minified).length;
      if (stats.rawBytes > 0 && stats.rawBytes > stats.minifiedBytes) {
        stats.savingsPct = Math.round(((stats.rawBytes - stats.minifiedBytes) / stats.rawBytes) * 100);
      }
    } catch {
      stats.minifiedBytes = stats.rawBytes;
    }

    // Traverse recursively
    function traverse(node, depth) {
      if (depth > stats.maxDepth) {
        stats.maxDepth = depth;
      }

      if (node === null) {
        stats.values++;
        stats.types.null++;
        return;
      }

      const type = typeof node;

      if (type === 'string') {
        stats.values++;
        stats.types.string++;
      } else if (type === 'number') {
        stats.values++;
        stats.types.number++;
      } else if (type === 'boolean') {
        stats.values++;
        stats.types.boolean++;
      } else if (Array.isArray(node)) {
        stats.arrays++;
        for (let i = 0; i < node.length; i++) {
          traverse(node[i], depth + 1);
        }
      } else if (type === 'object') {
        stats.objects++;
        const keys = Object.keys(node);
        stats.keys += keys.length;
        for (let i = 0; i < keys.length; i++) {
          traverse(node[keys[i]], depth + 1);
        }
      }
    }

    traverse(data, 1);
    return stats;
  }

  /**
   * Format byte size nicely
   */
  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  return {
    analyze,
    formatBytes
  };
})();

window.JsonStats = JsonStats;
/**
 * Riuma JSON Tree View Module
 * Renders nested interactive tree, handles collapse/expand,
 * search filtering, path resolution, and node selection.
 */

const JsonTreeView = (() => {
  let containerEl = null;
  let currentData = null;
  let selectedNode = null;
  let onSelectCallback = null;
  let totalNodeCount = 0;

  /**
   * Initialize Tree View
   */
  function init(container, onSelect) {
    containerEl = container;
    onSelectCallback = onSelect;
  }

  /**
   * Render JSON data into the tree container
   * @param {any} data 
   */
  function render(data) {
    if (!containerEl) return;
    currentData = data;
    totalNodeCount = 0;
    containerEl.innerHTML = '';

    if (data === undefined || data === null && typeof data !== 'object') {
      return;
    }

    const rootNode = createNodeElement('', data, '$', 0, true);
    containerEl.appendChild(rootNode);

    // Update node count badge if element exists
    const badge = document.getElementById('nodeCountBadge');
    if (badge) {
      badge.textContent = `${totalNodeCount} nodes`;
    }
  }

  /**
   * Recursively create DOM element for a tree node
   */
  function createNodeElement(key, value, path, depth, isRoot = false) {
    totalNodeCount++;
    const isObject = value !== null && typeof value === 'object';
    const isArray = Array.isArray(value);

    const nodeEl = document.createElement('div');
    nodeEl.className = 'tree-node' + (depth > 0 ? ' nested' : '');
    nodeEl.dataset.path = path;

    // Header row
    const rowEl = document.createElement('div');
    rowEl.className = 'tree-row';
    rowEl.dataset.path = path;

    // Toggle button for object/array
    if (isObject) {
      const toggle = document.createElement('span');
      toggle.className = 'tree-toggle';
      toggle.innerHTML = '▼';
      toggle.title = 'Click to expand/collapse';
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleNode(nodeEl, toggle);
      });
      rowEl.appendChild(toggle);
    }

    // Key display
    if (key !== '' || isRoot) {
      const keySpan = document.createElement('span');
      keySpan.className = 'tree-key';
      keySpan.textContent = isRoot ? 'root' : key;
      rowEl.appendChild(keySpan);
    }

    // Value display
    if (isObject) {
      const bracketOpen = document.createElement('span');
      bracketOpen.className = 'tree-bracket';
      bracketOpen.textContent = isArray ? '[' : '{';
      rowEl.appendChild(bracketOpen);

      const countBadge = document.createElement('span');
      countBadge.className = 'tree-badge';
      const count = isArray ? value.length : Object.keys(value).length;
      countBadge.textContent = isArray ? `${count} items` : `${count} keys`;
      rowEl.appendChild(countBadge);

      const bracketClose = document.createElement('span');
      bracketClose.className = 'tree-bracket';
      bracketClose.textContent = isArray ? ']' : '}';
      rowEl.appendChild(bracketClose);
    } else {
      const valSpan = document.createElement('span');
      valSpan.className = getValueClassName(value);
      valSpan.textContent = formatPrimitive(value);
      rowEl.appendChild(valSpan);
    }

    // Inline action buttons on hover
    const actionsEl = document.createElement('span');
    actionsEl.className = 'tree-node-actions';

    const copyValBtn = document.createElement('button');
    copyValBtn.className = 'tree-action-icon';
    copyValBtn.title = 'Copy Value';
    copyValBtn.textContent = 'Copy';
    copyValBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const textToCopy = isObject ? JSON.stringify(value, null, 2) : String(value);
      copyToClipboard(textToCopy, 'Value copied!');
    });
    actionsEl.appendChild(copyValBtn);

    const copyPathBtn = document.createElement('button');
    copyPathBtn.className = 'tree-action-icon';
    copyPathBtn.title = 'Copy Path';
    copyPathBtn.textContent = 'Path';
    copyPathBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const dotPath = path.replace(/^\$\.?/, '');
      copyToClipboard(dotPath || 'root', `Path copied: ${dotPath}`);
    });
    actionsEl.appendChild(copyPathBtn);

    rowEl.appendChild(actionsEl);

    // Row click selection
    rowEl.addEventListener('click', (e) => {
      e.stopPropagation();
      selectNode(rowEl, path, value);
    });

    // Right-click context menu handler
    rowEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      selectNode(rowEl, path, value);
      showContextMenu(e.clientX, e.clientY, path, value);
    });

    nodeEl.appendChild(rowEl);

    // Children container if object/array
    if (isObject) {
      const childrenEl = document.createElement('div');
      childrenEl.className = 'node-children';

      if (isArray) {
        for (let i = 0; i < value.length; i++) {
          const itemPath = `${path}[${i}]`;
          childrenEl.appendChild(createNodeElement(`[${i}]`, value[i], itemPath, depth + 1));
        }
      } else {
        const keys = Object.keys(value);
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const itemPath = path === '$' ? `$.${k}` : `${path}.${k}`;
          childrenEl.appendChild(createNodeElement(k, value[k], itemPath, depth + 1));
        }
      }

      nodeEl.appendChild(childrenEl);
    }

    return nodeEl;
  }

  function getValueClassName(val) {
    if (val === null) return 'tree-val-null';
    const t = typeof val;
    if (t === 'string') return 'tree-val-string';
    if (t === 'number') return 'tree-val-number';
    if (t === 'boolean') return 'tree-val-boolean';
    return '';
  }

  function formatPrimitive(val) {
    if (val === null) return 'null';
    if (typeof val === 'string') return `"${val}"`;
    return String(val);
  }

  function toggleNode(nodeEl, toggleIcon) {
    const children = nodeEl.querySelector('.node-children');
    if (!children) return;

    const isCollapsed = children.classList.contains('collapsed');
    if (isCollapsed) {
      children.classList.remove('collapsed');
      toggleIcon.classList.remove('collapsed');
    } else {
      children.classList.add('collapsed');
      toggleIcon.classList.add('collapsed');
    }
  }

  function selectNode(rowEl, path, value) {
    if (selectedNode) {
      selectedNode.classList.remove('selected');
    }
    selectedNode = rowEl;
    rowEl.classList.add('selected');

    if (onSelectCallback) {
      onSelectCallback({ path, value });
    }
  }

  function expandAll() {
    if (!containerEl) return;
    const toggles = containerEl.querySelectorAll('.tree-toggle');
    const childrenList = containerEl.querySelectorAll('.node-children');

    toggles.forEach(t => t.classList.remove('collapsed'));
    childrenList.forEach(c => c.classList.remove('collapsed'));
  }

  function collapseAll() {
    if (!containerEl) return;
    const toggles = containerEl.querySelectorAll('.tree-toggle');
    const childrenList = containerEl.querySelectorAll('.node-children');

    toggles.forEach(t => t.classList.add('collapsed'));
    childrenList.forEach(c => c.classList.add('collapsed'));
  }

  /**
   * Search and filter tree nodes
   * @param {string} query 
   * @returns {number} match count
   */
  function search(query) {
    if (!containerEl) return 0;

    // Reset previous highlights
    const highlighted = containerEl.querySelectorAll('.tree-row.highlighted');
    highlighted.forEach(el => el.classList.remove('highlighted'));

    if (!query || query.trim() === '') {
      return 0;
    }

    const q = query.toLowerCase().trim();
    let matches = 0;

    const allRows = containerEl.querySelectorAll('.tree-row');
    allRows.forEach(row => {
      const keyEl = row.querySelector('.tree-key');
      const valEl = row.querySelector('[class^="tree-val-"]');

      let isMatch = false;
      if (keyEl && keyEl.textContent.toLowerCase().includes(q)) {
        isMatch = true;
      } else if (valEl && valEl.textContent.toLowerCase().includes(q)) {
        isMatch = true;
      }

      if (isMatch) {
        matches++;
        row.classList.add('highlighted');

        // Automatically expand all ancestor nodes so the match is visible
        let parent = row.closest('.tree-node').parentElement;
        while (parent && parent !== containerEl) {
          if (parent.classList.contains('node-children')) {
            parent.classList.remove('collapsed');
            const toggle = parent.previousElementSibling?.querySelector('.tree-toggle');
            if (toggle) toggle.classList.remove('collapsed');
          }
          parent = parent.parentElement;
        }

        // Scroll first match into view
        if (matches === 1) {
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });

    return matches;
  }

  /**
   * Context Menu Handling
   */
  function showContextMenu(x, y, path, value) {
    const menu = document.getElementById('treeContextMenu');
    if (!menu) return;

    menu.style.left = `${Math.min(x, window.innerWidth - 220)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - 200)}px`;
    menu.classList.remove('hidden');

    const cleanDotPath = path.replace(/^\$\.?/, '') || 'root';
    const jsonPath = path;

    // Set actions
    document.getElementById('ctxCopyValue').onclick = () => {
      const valStr = typeof value === 'object' && value !== null ? JSON.stringify(value, null, 2) : String(value);
      copyToClipboard(valStr, 'Value copied');
      menu.classList.add('hidden');
    };

    document.getElementById('ctxCopyPathDot').onclick = () => {
      copyToClipboard(cleanDotPath, `Copied dot-path: ${cleanDotPath}`);
      menu.classList.add('hidden');
    };

    document.getElementById('ctxCopyPathBracket').onclick = () => {
      copyToClipboard(jsonPath, `Copied JSONPath: ${jsonPath}`);
      menu.classList.add('hidden');
    };

    document.getElementById('ctxCopySubtree').onclick = () => {
      copyToClipboard(JSON.stringify(value, null, 2), 'Copied Subtree JSON');
      menu.classList.add('hidden');
    };
  }

  function copyToClipboard(text, message) {
    navigator.clipboard.writeText(text).then(() => {
      if (window.showToast) {
        window.showToast(message, 'success');
      }
    }).catch(() => {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      if (window.showToast) window.showToast(message, 'success');
    });
  }

  // Close context menu on outside click
  document.addEventListener('click', () => {
    const menu = document.getElementById('treeContextMenu');
    if (menu) menu.classList.add('hidden');
  });

  return {
    init,
    render,
    expandAll,
    collapseAll,
    search
  };
})();

window.JsonTreeView = JsonTreeView;
/**
 * Riuma JSON Diff Module
 * Deep comparison of two JSON objects/arrays with path-based changes detection.
 */

const JsonDiff = (() => {

  /**
   * Compare two JSON objects
   * @param {any} objA - Original
   * @param {any} objB - Modified
   * @returns {{ differences: Array<{ type: 'added'|'removed'|'changed', path: string, oldVal?: any, newVal?: any }>, summary: { added: number, removed: number, changed: number } }}
   */
  function compare(objA, objB) {
    const diffs = [];
    const summary = { added: 0, removed: 0, changed: 0 };

    function deepCompare(a, b, path) {
      if (a === b) return;

      const typeA = getType(a);
      const typeB = getType(b);

      // If types differ or one is a primitive
      if (typeA !== typeB || isPrimitive(a) || isPrimitive(b)) {
        diffs.push({
          type: 'changed',
          path: path || 'root',
          oldVal: a,
          newVal: b
        });
        summary.changed++;
        return;
      }

      // Arrays
      if (typeA === 'array') {
        const maxLen = Math.max(a.length, b.length);
        for (let i = 0; i < maxLen; i++) {
          const itemPath = `${path}[${i}]`;
          if (i >= a.length) {
            diffs.push({ type: 'added', path: itemPath, newVal: b[i] });
            summary.added++;
          } else if (i >= b.length) {
            diffs.push({ type: 'removed', path: itemPath, oldVal: a[i] });
            summary.removed++;
          } else {
            deepCompare(a[i], b[i], itemPath);
          }
        }
        return;
      }

      // Objects
      if (typeA === 'object') {
        const keysA = Object.keys(a);
        const keysB = Object.keys(b);
        const allKeys = Array.from(new Set([...keysA, ...keysB]));

        for (const k of allKeys) {
          const keyPath = path ? `${path}.${k}` : k;
          if (!(k in a)) {
            diffs.push({ type: 'added', path: keyPath, newVal: b[k] });
            summary.added++;
          } else if (!(k in b)) {
            diffs.push({ type: 'removed', path: keyPath, oldVal: a[k] });
            summary.removed++;
          } else {
            deepCompare(a[k], b[k], keyPath);
          }
        }
      }
    }

    deepCompare(objA, objB, '');
    return { differences: diffs, summary };
  }

  function isPrimitive(val) {
    return val === null || typeof val !== 'object';
  }

  function getType(val) {
    if (val === null) return 'null';
    if (Array.isArray(val)) return 'array';
    return typeof val;
  }

  /**
   * Render diff items into target DOM element
   */
  function render(diffResult, targetEl) {
    targetEl.innerHTML = '';

    if (diffResult.differences.length === 0) {
      targetEl.innerHTML = `
        <div style="text-align: center; padding: 24px; color: var(--color-success);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: 8px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <h4>No Differences Found</h4>
          <p style="font-size: 12px; color: var(--text-dim); margin-top: 4px;">Both JSON documents are completely identical in structure and values.</p>
        </div>
      `;
      return;
    }

    diffResult.differences.forEach(diff => {
      const item = document.createElement('div');
      item.className = `diff-item diff-${diff.type}`;

      const pathSpan = document.createElement('span');
      pathSpan.className = 'diff-item-path';
      pathSpan.textContent = diff.path;
      item.appendChild(pathSpan);

      const detailsSpan = document.createElement('div');
      detailsSpan.className = 'diff-item-details';

      if (diff.type === 'added') {
        detailsSpan.innerHTML = `<span class="diff-tag diff-tag-added">+ Added</span> <span class="tree-val-string">${formatVal(diff.newVal)}</span>`;
      } else if (diff.type === 'removed') {
        detailsSpan.innerHTML = `<span class="diff-tag diff-tag-removed">- Removed</span> <span class="tree-val-null" style="text-decoration: line-through;">${formatVal(diff.oldVal)}</span>`;
      } else if (diff.type === 'changed') {
        detailsSpan.innerHTML = `
          <span class="diff-tag diff-tag-changed">~ Changed</span> 
          <span style="text-decoration: line-through; opacity: 0.7;">${formatVal(diff.oldVal)}</span> 
          <span style="color: var(--text-dim);">→</span> 
          <span class="tree-val-string">${formatVal(diff.newVal)}</span>
        `;
      }

      item.appendChild(detailsSpan);
      targetEl.appendChild(item);
    });
  }

  function formatVal(val) {
    if (typeof val === 'object' && val !== null) {
      return JSON.stringify(val);
    }
    return String(val);
  }

  return {
    compare,
    render
  };
})();

window.JsonDiff = JsonDiff;
/**
 * Riuma Converter Module
 * High performance client-side converters:
 * - JSON to CSV (tabular flat arrays)
 * - JSON to YAML
 * - YAML to JSON
 * - JSON to XML
 */

const JsonConverter = (() => {

  /**
   * Convert JSON array or object to CSV
   */
  function jsonToCsv(json) {
    let data = json;
    if (typeof json === 'string') {
      data = JSON.parse(json);
    }

    if (!Array.isArray(data)) {
      if (typeof data === 'object' && data !== null) {
        data = [data]; // wrap single object
      } else {
        throw new Error('CSV conversion requires an array of objects or a single object.');
      }
    }

    if (data.length === 0) return '';

    // Collect all unique keys from all rows
    const headerSet = new Set();
    data.forEach(item => {
      if (typeof item === 'object' && item !== null) {
        Object.keys(item).forEach(k => headerSet.add(k));
      }
    });

    const headers = Array.from(headerSet);
    if (headers.length === 0) {
      throw new Error('No structured keys found in dataset.');
    }

    const csvRows = [];
    csvRows.push(headers.map(escapeCsvValue).join(','));

    data.forEach(item => {
      const row = headers.map(header => {
        const val = item ? item[header] : '';
        return escapeCsvValue(val);
      });
      csvRows.push(row.join(','));
    });

    return csvRows.join('\r\n');
  }

  function escapeCsvValue(val) {
    if (val === undefined || val === null) return '""';
    let str = typeof val === 'object' ? JSON.stringify(val) : String(val);
    str = str.replace(/"/g, '""');
    return `"${str}"`;
  }

  /**
   * Convert JSON to YAML format
   */
  function jsonToYaml(json) {
    let data = json;
    if (typeof json === 'string') {
      data = JSON.parse(json);
    }

    function stringifyYaml(obj, depth = 0) {
      const indent = '  '.repeat(depth);
      let output = '';

      if (obj === null) return `${indent}null\n`;
      if (typeof obj !== 'object') {
        return `${indent}${JSON.stringify(obj)}\n`;
      }

      if (Array.isArray(obj)) {
        if (obj.length === 0) return `${indent}[]\n`;
        obj.forEach(item => {
          if (typeof item === 'object' && item !== null) {
            const nested = stringifyYaml(item, depth + 1).trimStart();
            output += `${indent}- ${nested}`;
          } else {
            output += `${indent}- ${JSON.stringify(item)}\n`;
          }
        });
      } else {
        const keys = Object.keys(obj);
        if (keys.length === 0) return `${indent}{}\n`;
        keys.forEach(k => {
          const val = obj[k];
          if (typeof val === 'object' && val !== null) {
            output += `${indent}${k}:\n${stringifyYaml(val, depth + 1)}`;
          } else {
            output += `${indent}${k}: ${JSON.stringify(val)}\n`;
          }
        });
      }

      return output;
    }

    return stringifyYaml(data).trimEnd();
  }

  /**
   * Convert simple YAML to JSON
   */
  function yamlToJson(yamlText) {
    const lines = yamlText.split('\n');
    const root = {};
    const stack = [{ indent: -1, node: root }];

    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;

      const indent = line.search(/\S/);
      const match = trimmed.match(/^([^:]+):\s*(.*)$/);

      if (match) {
        const key = match[1].trim().replace(/^['"]|['"]$/g, '');
        let val = match[2].trim();

        while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
          stack.pop();
        }

        const parent = stack[stack.length - 1].node;

        if (val === '') {
          const newObj = {};
          parent[key] = newObj;
          stack.push({ indent, node: newObj });
        } else {
          // Parse primitive
          let parsedVal = val;
          if (val === 'true') parsedVal = true;
          else if (val === 'false') parsedVal = false;
          else if (val === 'null') parsedVal = null;
          else if (!isNaN(Number(val)) && val !== '') parsedVal = Number(val);
          else if (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'")) {
            parsedVal = val.slice(1, -1);
          }
          parent[key] = parsedVal;
        }
      }
    });

    return JSON.stringify(root, null, 2);
  }

  /**
   * Convert JSON to XML
   */
  function jsonToXml(json, rootTag = 'root') {
    let data = json;
    if (typeof json === 'string') {
      data = JSON.parse(json);
    }

    function buildXml(node, tag) {
      if (node === null || node === undefined) {
        return `<${tag}/>\n`;
      }
      if (typeof node !== 'object') {
        const escaped = String(node)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<${tag}>${escaped}</${tag}>\n`;
      }

      let xml = `<${tag}>\n`;
      if (Array.isArray(node)) {
        node.forEach(item => {
          xml += buildXml(item, 'item');
        });
      } else {
        Object.keys(node).forEach(k => {
          const validTag = k.replace(/[^a-zA-Z0-9_-]/g, '_');
          xml += buildXml(node[k], validTag);
        });
      }
      xml += `</${tag}>\n`;
      return xml;
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n${buildXml(data, rootTag)}`;
  }

  return {
    jsonToCsv,
    jsonToYaml,
    yamlToJson,
    jsonToXml
  };
})();

window.JsonConverter = JsonConverter;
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
