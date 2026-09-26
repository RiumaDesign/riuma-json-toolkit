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
