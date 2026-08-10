import { adminApi, type BulkResponse } from '@/services/api';
import type { Brand, Category } from '@/services/types';

// exceljs (template WRITE, with dropdowns) and xlsx/SheetJS (file READ) are both
// heavy and only needed on demand, so they are dynamically imported to keep them
// out of the main bundle. SheetJS is used for reading because it tolerates
// real-world files (e.g. ones with pasted images) that make exceljs throw.
const loadExcel = async () => (await import('exceljs')).default;

export const UNIT_OPTIONS = ['kg', 'g', 'mg', 'litre', 'ml', 'piece', 'dozen', 'packet', 'bag'];
export const STATUS_OPTIONS = ['DRAFT', 'ACTIVE', 'ARCHIVED', 'OUT_OF_STOCK'];

// ── Config model ────────────────────────────────────────────

export type FieldType = 'text' | 'number' | 'boolean' | 'enum' | 'ref' | 'image' | 'images';

export interface BulkField {
  key: string;
  header: string;
  type: FieldType;
  required?: boolean;
  options?: string[];              // enum dropdown values
  source?: 'category' | 'brand';   // ref lookup source
  outputKey?: string;              // payload key (defaults to key; ref → e.g. categoryId)
  default?: string;                // enum default / boolean default ('true')
  hideInPreview?: boolean;         // keep long text out of the preview table
}

export interface BulkConfig {
  entity: 'product' | 'category' | 'brand';
  title: string;
  sheetName: string;
  templateFile: string;
  labelField: string;              // field shown as the row's name in preview/results
  fields: BulkField[];
  /** Single backend call that stores every valid row (data + images) in the DB. */
  bulkCreate: (items: Record<string, unknown>[]) => Promise<BulkResponse>;
}

export interface RefData {
  categories: Category[];
  brands: Brand[];
}

// ── Entity configs ──────────────────────────────────────────

export const productConfig: BulkConfig = {
  entity: 'product',
  title: 'Bulk import products',
  sheetName: 'Products',
  templateFile: 'product-import-template.xlsx',
  labelField: 'name',
  bulkCreate: (items) => adminApi.bulkCreateProducts(items),
  fields: [
    { key: 'name', header: 'Name*', type: 'text', required: true },
    { key: 'sku', header: 'SKU*', type: 'text', required: true },
    { key: 'shortDescription', header: 'Short description', type: 'text', hideInPreview: true },
    { key: 'description', header: 'Description', type: 'text', hideInPreview: true },
    { key: 'price', header: 'Price (INR)*', type: 'number', required: true },
    { key: 'salePrice', header: 'Sale price (INR)', type: 'number' },
    { key: 'stock', header: 'Stock quantity', type: 'number' },
    { key: 'unit', header: 'Unit', type: 'enum', options: UNIT_OPTIONS, default: 'kg' },
    { key: 'taxRate', header: 'Tax rate (%)', type: 'number' },
    { key: 'category', header: 'Category*', type: 'ref', source: 'category', outputKey: 'categoryId', required: true },
    { key: 'brand', header: 'Brand', type: 'ref', source: 'brand', outputKey: 'brandId' },
    { key: 'status', header: 'Status', type: 'enum', options: STATUS_OPTIONS, default: 'ACTIVE' },
    { key: 'images', header: 'Image URLs (separate with | )', type: 'images', outputKey: 'images' },
  ],
};

export const categoryConfig: BulkConfig = {
  entity: 'category',
  title: 'Bulk import categories',
  sheetName: 'Categories',
  templateFile: 'category-import-template.xlsx',
  labelField: 'name',
  bulkCreate: (items) => adminApi.bulkCreateCategories(items),
  fields: [
    { key: 'name', header: 'Name*', type: 'text', required: true },
    { key: 'description', header: 'Description', type: 'text', hideInPreview: true },
    { key: 'image', header: 'Image URL', type: 'image', outputKey: 'imageUrl' },
    { key: 'isActive', header: 'Active', type: 'boolean', default: 'true' },
    { key: 'position', header: 'Position', type: 'number' },
  ],
};

export const brandConfig: BulkConfig = {
  entity: 'brand',
  title: 'Bulk import brands',
  sheetName: 'Brands',
  templateFile: 'brand-import-template.xlsx',
  labelField: 'name',
  bulkCreate: (items) => adminApi.bulkCreateBrands(items),
  fields: [
    { key: 'name', header: 'Name*', type: 'text', required: true },
    { key: 'description', header: 'Description', type: 'text', hideInPreview: true },
    { key: 'logo', header: 'Logo URL', type: 'image', outputKey: 'logoUrl' },
    { key: 'isActive', header: 'Active', type: 'boolean', default: 'true' },
  ],
};

// ── Template generation ─────────────────────────────────────

const colLetter = (i: number) => String.fromCharCode(65 + i);

/** Build and download an .xlsx template for the given entity, with dropdowns. */
export async function downloadTemplate(config: BulkConfig, data: RefData) {
  const Excel = await loadExcel();
  const wb = new Excel.Workbook();
  wb.creator = 'Good & Green Admin';
  const ws = wb.addWorksheet(config.sheetName);

  ws.columns = config.fields.map((f) => ({ header: f.header, key: f.key, width: Math.max(16, f.header.length + 2) }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00509D' } };
  head.height = 22;

  // Reference lists (categories/brands) on a hidden sheet, one column per source.
  const refSources = [...new Set(config.fields.filter((f) => f.type === 'ref').map((f) => f.source!))];
  const rangeBySource: Record<string, string> = {};
  if (refSources.length) {
    const lists = wb.addWorksheet('Lists');
    refSources.forEach((src, i) => {
      const names = (src === 'category' ? data.categories : data.brands).map((x) => x.name);
      lists.getColumn(i + 1).values = [src, ...names];
      rangeBySource[src] = `Lists!$${colLetter(i)}$2:$${colLetter(i)}$${names.length + 1}`;
    });
    lists.state = 'veryHidden';
  }

  const ROWS = 500;
  config.fields.forEach((f, ci) => {
    const letter = colLetter(ci);
    for (let r = 2; r <= ROWS + 1; r++) {
      const cell = ws.getCell(`${letter}${r}`);
      if (f.type === 'boolean') cell.dataValidation = { type: 'list', allowBlank: true, formulae: ['"Yes,No"'] };
      else if (f.type === 'enum' && f.options) cell.dataValidation = { type: 'list', allowBlank: true, formulae: [`"${f.options.join(',')}"`] };
      else if (f.type === 'ref' && f.source && rangeBySource[f.source]) {
        cell.dataValidation = { type: 'list', allowBlank: !f.required, formulae: [rangeBySource[f.source]] };
      }
    }
  });

  // Example row (delete before importing).
  const example: Record<string, string> = {};
  for (const f of config.fields) {
    if (f.type === 'number') example[f.key] = '100';
    else if (f.type === 'boolean') example[f.key] = 'Yes';
    else if (f.type === 'enum') example[f.key] = f.default ?? f.options?.[0] ?? '';
    else if (f.type === 'ref') example[f.key] = (f.source === 'category' ? data.categories : data.brands)[0]?.name ?? '';
    else if (f.type === 'image') example[f.key] = 'https://example.com/photo.jpg';
    else if (f.type === 'images') example[f.key] = 'https://example.com/a.jpg | https://example.com/b.jpg';
    else example[f.key] = f.key === config.labelField ? 'Sample — delete this row' : 'Example';
  }
  ws.addRow(example);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    config.templateFile,
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ── Parsing ─────────────────────────────────────────────────

/** Read an uploaded .xlsx or .csv into a matrix of strings (including the header row). */
export async function parseFile(file: File, sheetName?: string): Promise<string[][]> {
  if (file.name.toLowerCase().endsWith('.csv')) {
    return parseCsv(await file.text());
  }
  // SheetJS reads real-world .xlsx robustly and simply ignores embedded pictures
  // (exceljs throws "reading 'anchors'" on files that contain pasted images).
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const name =
    (sheetName && wb.SheetNames.includes(sheetName) ? sheetName : undefined) ??
    wb.SheetNames.find((n) => n !== 'Lists') ??
    wb.SheetNames[0];
  const ws = wb.Sheets[name];
  if (!ws) return [];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', blankrows: false, raw: false });
  return matrix
    .map((r) => (Array.isArray(r) ? r.map((c) => (c == null ? '' : String(c)).trim()) : []))
    .filter((r) => r.some((c) => c !== ''));
}

/** Minimal RFC-ish CSV parser (handles quoted fields with commas/newlines). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { cur.push(field); field = ''; }
    else if (ch === '\r') { /* skip */ }
    else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else field += ch;
  }
  if (field.length || cur.length) { cur.push(field); rows.push(cur); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

// ── Validation → preview ────────────────────────────────────

export interface PreviewRow {
  line: number;
  label: string;
  values: Record<string, string>;
  images: string[];
  droppedImages: number;
  errors: string[];
  ok: boolean;
  payload?: Record<string, unknown>;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const isUrl = (s: string) => /^https?:\/\//i.test(s.trim());
const truthy = (s: string) => /^(yes|true|1|y|active)$/i.test(s.trim());

/** Validate parsed rows against the config, mapping ref names → ids. */
export function buildPreview(config: BulkConfig, rows: string[][], data: RefData): PreviewRow[] {
  if (!rows.length) return [];
  const header = rows[0];

  const colIndex: Record<string, number> = {};
  for (const f of config.fields) {
    const key = norm(f.key);
    const target = norm(f.header);
    const idx = header.findIndex((h) => {
      const n = norm(h);
      return n === target || n === key || (key.length > 3 && n.startsWith(key));
    });
    if (idx >= 0) colIndex[f.key] = idx;
  }

  const catByName = new Map(data.categories.map((c) => [norm(c.name), c] as const));
  const brandByName = new Map(data.brands.map((b) => [norm(b.name), b] as const));

  const get = (row: string[], key: string) => {
    const i = colIndex[key];
    return i === undefined ? '' : (row[i] ?? '').toString().trim();
  };

  const out: PreviewRow[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const errors: string[] = [];
    const values: Record<string, string> = {};
    const payload: Record<string, unknown> = {};
    let images: string[] = [];
    let droppedImages = 0;

    for (const f of config.fields) {
      const raw = get(row, f.key);
      values[f.key] = raw;
      const outKey = f.outputKey ?? f.key;

      switch (f.type) {
        case 'text': {
          if (f.required && !raw) errors.push(`${f.header.replace('*', '')} is required`);
          if (raw) payload[outKey] = raw;
          break;
        }
        case 'number': {
          if (f.required && !raw) errors.push(`${f.header.replace('*', '')} is required`);
          else if (raw && Number.isNaN(Number(raw))) errors.push(`${f.header.replace('*', '')} must be a number`);
          else if (raw) payload[outKey] = Number(raw);
          break;
        }
        case 'boolean': {
          payload[outKey] = raw ? truthy(raw) : f.default === 'true';
          break;
        }
        case 'enum': {
          const match = f.options?.find((o) => norm(o) === norm(raw));
          if (f.required && !raw) errors.push(`${f.header.replace('*', '')} is required`);
          payload[outKey] = match ?? f.default ?? f.options?.[0];
          break;
        }
        case 'ref': {
          const map = f.source === 'category' ? catByName : brandByName;
          const hit = raw ? map.get(norm(raw)) : undefined;
          if (f.required && !raw) errors.push(`${f.header.replace('*', '')} is required`);
          else if (raw && !hit) errors.push(`Unknown ${f.source} "${raw}"`);
          else if (hit) payload[outKey] = hit.id;
          break;
        }
        case 'image': {
          if (raw && !isUrl(raw)) errors.push(`${f.header} must be a URL (upload to get one)`);
          else if (raw) payload[outKey] = raw;
          break;
        }
        case 'images': {
          const parts = raw.split(/[|\n]/).map((s) => s.trim()).filter(Boolean);
          images = parts.filter(isUrl);
          droppedImages = parts.length - images.length;
          payload[outKey] = images.map((url, position) => ({ url, position, isPrimary: position === 0 }));
          break;
        }
      }
    }

    const ok = errors.length === 0;
    out.push({
      line: r + 1,
      label: get(row, config.labelField) || '—',
      values,
      images,
      droppedImages,
      errors,
      ok,
      payload: ok ? payload : undefined,
    });
  }
  return out;
}
