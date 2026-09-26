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
