/**
 * Safely decodes MySQL BLOB / Buffer / JSON-serialized Buffer ({ type: 'Buffer', data: [...] })
 * or plain string values into a UTF-8 string, guaranteeing `[object Object]` is never returned.
 */
export const safeDecodeText = (data) => {
  if (data === null || data === undefined) return '';
  if (typeof data === 'string') return data;

  if (typeof Uint8Array !== 'undefined' && data instanceof Uint8Array) {
    try {
      return new TextDecoder('utf-8').decode(data);
    } catch (_) {
      return typeof Buffer !== 'undefined' ? Buffer.from(data).toString('utf-8') : '';
    }
  }

  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(data)) {
    return data.toString('utf-8');
  }

  if (typeof data === 'object') {
    if (data.type === 'Buffer' && Array.isArray(data.data)) {
      try {
        if (typeof TextDecoder !== 'undefined') {
          return new TextDecoder('utf-8').decode(new Uint8Array(data.data));
        }
        return typeof Buffer !== 'undefined' ? Buffer.from(data.data).toString('utf-8') : '';
      } catch (_) {
        return '';
      }
    }
    if (typeof data.html === 'string') return data.html;
    if (typeof data.content === 'string') return data.content;
    if (typeof data.details === 'string') return data.details;
    if (typeof data.text === 'string') return data.text;
    if (typeof data.label === 'string') return data.label;
    if (typeof data.name === 'string') return data.name;
    if (typeof data.title === 'string') return data.title;
    if (typeof data.value === 'string') return data.value;
    return '';
  }

  return String(data);
};

export const safeParseStringArray = (raw) => {
  if (!raw) return [];
  let parsed = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch (_) {
      return [trimmed];
    }
  }
  if (!Array.isArray(parsed)) {
    const single = safeDecodeText(parsed);
    return single ? [single] : [];
  }
  return parsed.map((item) => safeDecodeText(item));
};

export const decodeBlob = (data) => safeDecodeText(data);
