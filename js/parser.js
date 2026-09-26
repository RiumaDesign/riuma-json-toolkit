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
