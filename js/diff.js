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
