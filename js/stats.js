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
