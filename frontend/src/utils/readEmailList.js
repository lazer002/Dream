// Turns an uploaded file (Excel .xlsx, .csv, .txt) or pasted text into a list of email addresses.
// It does not matter which column the emails are in, or whether there is a header row: every
// address found in any cell is taken. Duplicates are dropped; the server checks them again.
//
// An .xlsx file is a zip of XML files. We only need the text inside, so we unzip it with the browser's
// built-in DecompressionStream and pull the addresses out of the sheet text (no spreadsheet library).

const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

export const extractEmails = (text) => {
  const seen = new Set();
  const out = [];

  for (const match of String(text || "").matchAll(EMAIL)) {
    const e = match[0].toLowerCase().replace(/[.,;]+$/, "");
    if (!seen.has(e)) {
      seen.add(e);
      out.push(e);
    }
  }

  return out;
};

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_UNZIPPED_BYTES = 40 * 1024 * 1024; // a spreadsheet of text never needs more; stops zip bombs

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    total += value.length;
    if (total > MAX_UNZIPPED_BYTES) {
      await reader.cancel();
      throw new Error("That spreadsheet is too large to read.");
    }
    chunks.push(value);
  }

  return new Blob(chunks).text();
}

/** Text of the sheets inside an .xlsx (shared strings + every worksheet). */
async function xlsxText(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // End of central directory record (the last 22+ bytes)
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("That doesn't look like an .xlsx file.");

  const entries = view.getUint16(eocd + 10, true);
  let pos = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const parts = [];

  for (let n = 0; n < entries; n += 1) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;

    const method = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLength = view.getUint16(pos + 28, true);
    const extraLength = view.getUint16(pos + 30, true);
    const commentLength = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    pos += 46 + nameLength + extraLength + commentLength;

    if (!/^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name)) continue;

    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    const raw = bytes.subarray(dataStart, dataStart + compressedSize);

    if (method === 0) parts.push(decoder.decode(raw));
    else if (method === 8) parts.push(await inflate(raw));
  }

  return parts.join("\n");
}

/** @returns {Promise<string[]>} */
export async function readEmailFile(file) {
  if (!file) return [];
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is too big (max 5 MB).");

  const name = file.name.toLowerCase();

  if (name.endsWith(".xlsx")) {
    if (typeof DecompressionStream === "undefined") throw new Error("This browser can't open .xlsx files. Save it as .csv and upload again.");
    return extractEmails(await xlsxText(await file.arrayBuffer()));
  }

  if (name.endsWith(".xls")) {
    throw new Error("Old .xls files aren't supported. Save it as .xlsx or .csv and upload again.");
  }

  return extractEmails(await file.text());
}
