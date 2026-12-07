#!/usr/bin/env node
/**
 * Извлекает дизайн-токены из Figma-файла `.fig` без внешних зависимостей.
 *
 * Формат `.fig` (экспорт 2024+):
 *   ZIP → canvas.fig, meta.json, thumbnail.png, images/*
 *   canvas.fig = "fig-kiwi" + u32(version) + u32(schemaLen) + raw-deflate(schema)
 *              + u32(dataLen)    + zstd(kiwi-Message)
 *
 * Схема и данные кодируются kiwi (https://github.com/evanw/kiwi, MIT):
 * здесь реализуется ровно та раскладка, что в `kiwi-schema::decodeBinarySchema`.
 *
 * Запуск:  node tools/fig/extract.mjs [путь-к-.fig]
 * Выход:   tools/fig/design-tokens.json — цвета, типографика, тени, сетки, иконки
 *          tools/fig/tree.txt           — карта слоёв (для сверки глазами)
 *
 * Сам `.fig` в git не попадает (см. .gitignore), коммитятся только артефакты.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateRawSync, zstdDecompressSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const INPUT = process.argv[2] ? resolve(process.argv[2]) : resolve(ROOT, 'import/наследие сайт (1).fig');

const BUILTIN_TYPES = ['bool', 'byte', 'int', 'uint', 'float', 'string', 'int64', 'uint64'];
const DEFINITION_KINDS = ['ENUM', 'STRUCT', 'MESSAGE'];

/** Минимальный читатель ZIP: хватает для stored (0) и deflate (8). */
function openZip(buf) {
  const EOCD = 0x06054b50;
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i -= 1) {
    if (buf.readUInt32LE(i) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('ZIP: не найден End of Central Directory');

  const total = buf.readUInt16LE(eocd + 10);
  let ptr = buf.readUInt32LE(eocd + 16);
  const index = new Map();

  for (let n = 0; n < total; n += 1) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) throw new Error('ZIP: битый central directory');
    const method = buf.readUInt16LE(ptr + 10);
    const compressed = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const local = buf.readUInt32LE(ptr + 42);
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    index.set(name, { method, compressed, local });
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  return (name) => {
    const entry = index.get(name);
    if (!entry) throw new Error(`ZIP: нет записи «${name}»`);
    const localNameLen = buf.readUInt16LE(entry.local + 26);
    const localExtraLen = buf.readUInt16LE(entry.local + 28);
    const start = entry.local + 30 + localNameLen + localExtraLen;
    const raw = buf.subarray(start, start + entry.compressed);
    if (entry.method === 0) return raw;
    if (entry.method === 8) return inflateRawSync(raw);
    throw new Error(`ZIP: неподдерживаемый метод сжатия ${entry.method} у «${name}»`);
  };
}

/** Читатель примитивов kiwi: varint, varfloat, UTF-8 строка с NUL-терминатором. */
class KiwiReader {
  constructor(bytes) {
    this.bytes = bytes;
    this.index = 0;
  }

  byte() {
    if (this.index + 1 > this.bytes.length) throw new Error('kiwi: чтение за границей данных');
    return this.bytes[this.index++];
  }

  varuint() {
    let value = 0;
    let shift = 0;
    let current;
    do {
      current = this.byte();
      value |= (current & 0x7f) << shift;
      shift += 7;
    } while (current & 0x80 && shift < 35);
    return value >>> 0;
  }

  varint() {
    const value = this.varuint() | 0;
    return value & 1 ? ~(value >>> 1) : value >>> 1;
  }

  varuint64() {
    let value = 0n;
    let shift = 0n;
    for (;;) {
      const current = this.byte();
      // kiwi-schema дочитывает байт, даже когда сдвиг уже переполнен,
      // и добавляет его целиком. Отклонение ломает выравнивание потока.
      if ((current & 0x80) === 0 || shift >= 56n) {
        return value | (BigInt(current) << shift);
      }
      value |= BigInt(current & 0x7f) << shift;
      shift += 7n;
    }
  }

  varint64() {
    const value = this.varuint64();
    const negative = value & 1n;
    const shifted = value >> 1n;
    return negative ? ~shifted : shifted;
  }

  /** kiwi пишет float как u32 с циклическим сдвигом на 23 бита. */
  varfloat() {
    const bytes = this.bytes;
    const at = this.index;
    if (bytes[at] === 0) {
      this.index = at + 1;
      return 0;
    }
    if (at + 4 > bytes.length) throw new Error('kiwi: чтение за границей данных');
    const raw = (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
    this.index = at + 4;
    const bits = ((raw << 23) | (raw >>> 9)) >>> 0;
    const view = new DataView(new ArrayBuffer(4));
    view.setUint32(0, bits, true);
    return view.getFloat32(0, true);
  }

  string() {
    let result = '';
    for (;;) {
      const a = this.byte();
      let codePoint;
      if (a < 192) {
        codePoint = a;
      } else {
        const b = this.byte();
        if (a < 224) {
          codePoint = ((a & 31) << 6) | (b & 63);
        } else {
          const c = this.byte();
          if (a < 240) {
            codePoint = ((a & 15) << 12) | ((b & 63) << 6) | (c & 63);
          } else {
            const d = this.byte();
            codePoint = ((a & 7) << 18) | ((b & 63) << 12) | ((c & 63) << 6) | (d & 63);
          }
        }
      }
      if (codePoint === 0) return result;
      result += String.fromCodePoint(codePoint);
    }
  }

  bytesOf(length) {
    if (this.index + length > this.bytes.length) throw new Error('kiwi: чтение за границей данных');
    const slice = this.bytes.subarray(this.index, this.index + length);
    this.index += length;
    return slice;
  }
}

/** Читает бинарную схему kiwi: определения, виды, поля. */
function decodeSchema(bytes) {
  const reader = new KiwiReader(bytes);
  const count = reader.varuint();
  const definitions = [];

  for (let i = 0; i < count; i += 1) {
    const name = reader.string();
    const kindIndex = reader.byte();
    const kind = DEFINITION_KINDS[kindIndex];
    if (!kind) throw new Error(`kiwi: неизвестный вид определения «${name}» (${kindIndex})`);
    const fieldCount = reader.varuint();
    const fields = [];
    for (let j = 0; j < fieldCount; j += 1) {
      const fieldName = reader.string();
      const type = reader.varint();
      const isArray = Boolean(reader.byte() & 1);
      const value = reader.varuint();
      fields.push({ name: fieldName, type, isArray, value });
    }
    definitions.push({ name, kind, fields });
  }

  for (const definition of definitions) {
    for (const field of definition.fields) {
      if (definition.kind === 'ENUM') {
        field.type = null;
      } else if (field.type < 0) {
        field.type = BUILTIN_TYPES[~field.type];
        if (!field.type) throw new Error(`kiwi: неизвестный встроенный тип ${~field.type}`);
      } else if (field.type >= definitions.length) {
        throw new Error(`kiwi: тип ${field.type} вне диапазона определений`);
      } else {
        field.type = definitions[field.type].name;
      }
    }
  }

  return definitions;
}

/**
 * Собирает универсальный декодер сообщений по схеме.
 * MESSAGE кодируется как поток пар (id поля → значение) до id = 0;
 * STRUCT — как последовательность всех полей.
 */
function makeDecoder(definitions) {
  const byName = new Map(definitions.map((definition) => [definition.name, definition]));

  const readValue = (field, reader) => {
    switch (field.type) {
      case 'bool':
        return Boolean(reader.byte());
      case 'byte':
        return reader.byte();
      case 'int':
        return reader.varint();
      case 'uint':
        return reader.varuint();
      case 'float':
        return reader.varfloat();
      case 'string':
        return reader.string();
      case 'int64':
        return reader.varint64();
      case 'uint64':
        return reader.varuint64();
      default:
        break;
    }
    const definition = byName.get(field.type);
    if (!definition) throw new Error(`kiwi: неизвестный тип поля «${field.type}»`);
    if (definition.kind === 'ENUM') {
      const ordinal = reader.varuint();
      const variant = definition.fields.find((item) => item.value === ordinal);
      return variant ? variant.name : ordinal;
    }
    return decodeDefinition(definition, reader);
  };

  const readField = (field, reader) => {
    if (!field.isArray) return readValue(field, reader);
    if (field.type === 'byte') return reader.bytesOf(reader.varuint());
    const length = reader.varuint();
    const values = new Array(length);
    for (let i = 0; i < length; i += 1) values[i] = readValue(field, reader);
    return values;
  };

  const decodeDefinition = (definition, reader) => {
    const result = {};
    if (definition.kind === 'STRUCT') {
      for (const field of definition.fields) result[field.name] = readField(field, reader);
      return result;
    }
    const byId = new Map(definition.fields.map((field) => [field.value, field]));
    for (;;) {
      const id = reader.varuint();
      if (id === 0) return result;
      const field = byId.get(id);
      if (!field) throw new Error(`kiwi: поле ${id} не описано в «${definition.name}»`);
      result[field.name] = readField(field, reader);
    }
  };

  return (definitionName, bytes) => {
    const definition = byName.get(definitionName);
    if (!definition) throw new Error(`kiwi: нет определения «${definitionName}»`);
    return decodeDefinition(definition, new KiwiReader(bytes));
  };
}

const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

const channel = (value) =>
  Math.round(Math.min(1, Math.max(0, Number(value) || 0)) * 255)
    .toString(16)
    .padStart(2, '0');

/** Color {r,g,b,a} из kiwi → #rrggbb (альфа хранится отдельно, если не 1). */
const colorToHex = (color) => `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;

/** В файле встречается «Danger\D_Red» — нормализуем разделители. */
const normalizeLayerName = (name) =>
  String(name ?? '')
    .replace(/\\/g, '/')
    .replace(/\s*\/\s*/g, '/')
    .trim();

const keyOf = (node) => `${node.guid.sessionID}:${node.guid.localID}`;

const parentKeyOf = (node) =>
  node.parentIndex?.guid ? `${node.parentIndex.guid.sessionID}:${node.parentIndex.guid.localID}` : null;

const childrenOf = (nodes, parent) => {
  const key = keyOf(parent);
  return nodes.filter((node) => parentKeyOf(node) === key);
};

const frameByName = (nodes, pattern) => nodes.find((node) => pattern.test(String(node.name ?? '')));

const COLOR_GROUP = /^(Neutral|Primary|Success|Warning|Danger|Foundation)\b/;
const ICON_LAYER = /^(\d+)\/(Arrows|User Interface)\//;

/** Свотчи цвета: группа → токен → hex. */
function collectColors(nodes) {
  const groups = new Map();
  for (const node of nodes) {
    const paints = (node.fillPaints ?? []).filter((paint) => paint.color);
    if (!paints.length) continue;
    const name = normalizeLayerName(node.name);
    if (!COLOR_GROUP.test(name)) continue;
    const parts = name.split('/');
    const group = parts.length > 2 ? `${parts[0]}/${parts[1]}` : parts[0];
    const token = parts.length > 2 ? parts.slice(2).join('/') : parts.slice(1).join('/');
    if (!token) continue;
    const hexes = paints.map((paint) => colorToHex(paint.color));
    if (!groups.has(group)) groups.set(group, new Map());
    const bucket = groups.get(group);
    if (!bucket.has(token)) bucket.set(token, hexes.length > 1 ? hexes : hexes[0]);
  }
  return Object.fromEntries(
    [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([group, tokens]) => [
        group,
        Object.fromEntries([...tokens.entries()].sort(([a], [b]) => a.localeCompare(b))),
      ])
  );
}

/** Текстовые стили: семейство, начертание, кегль, интерлиньяж, трекинг. */
function collectTypography(nodes) {
  const seen = new Set();
  const styles = [];
  for (const node of nodes) {
    if (node.type !== 'TEXT' || !node.fontName?.family || !node.fontSize) continue;
    const lineHeight = node.lineHeight?.value ?? null;
    const signature = [node.name, node.fontName.family, node.fontName.style, node.fontSize, lineHeight].join('|');
    if (seen.has(signature)) continue;
    seen.add(signature);
    styles.push({
      name: String(node.name ?? ''),
      family: node.fontName.family,
      style: node.fontName.style ?? '',
      size: round(node.fontSize),
      lineHeight: lineHeight === null ? null : round(lineHeight),
      lineHeightUnits: node.lineHeight?.units ?? null,
      letterSpacing: node.letterSpacing ? round(node.letterSpacing.value) : null,
      letterSpacingUnits: node.letterSpacing?.units ?? null,
    });
  }
  styles.sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  return styles;
}

/** Эффекты (тени) вместе с именами слоёв-образцов. */
function collectShadows(nodes) {
  const shadows = [];
  for (const node of nodes) {
    if (!Array.isArray(node.effects) || node.effects.length === 0) continue;
    shadows.push({
      node: String(node.name ?? ''),
      cornerRadius: node.cornerRadius ? round(node.cornerRadius) : null,
      effects: node.effects.map((effect) => ({
        type: effect.type ?? null,
        radius: round(effect.radius),
        spread: round(effect.spread),
        offset: effect.offset ? { x: round(effect.offset.x), y: round(effect.offset.y) } : null,
        color: effect.color ? { hex: colorToHex(effect.color), alpha: round(effect.color.a) } : null,
        visible: effect.visible ?? null,
      })),
    });
  }
  return shadows;
}

/** Разбирает canvas.fig: схема + сообщение. */
function readFig(canvas) {
  if (canvas.subarray(0, 8).toString('utf8') !== 'fig-kiwi') {
    throw new Error('canvas.fig: ожидалась подпись «fig-kiwi»');
  }
  const version = canvas.readUInt32LE(8);
  const schemaLength = canvas.readUInt32LE(12);
  const schemaEnd = 16 + schemaLength;
  const schema = decodeSchema(inflateRawSync(canvas.subarray(16, schemaEnd)));

  const dataLength = canvas.readUInt32LE(schemaEnd);
  const packed = canvas.subarray(schemaEnd + 4, schemaEnd + 4 + dataLength);

  let data;
  try {
    data = zstdDecompressSync(packed);
  } catch {
    // Старые экспорты кладут сюда raw-deflate вместо zstd.
    data = inflateRawSync(packed);
  }

  const decode = makeDecoder(schema);
  return { version, schema, message: decode('Message', data) };
}

/** Скругления: частотная гистограмма по всем узлам. */
function collectRadii(nodes) {
  const counts = new Map();
  for (const node of nodes) {
    const radius = round(node.cornerRadius);
    if (!radius) continue;
    counts.set(radius, (counts.get(radius) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 12)
    .map(([radius, count]) => ({ radius, count }));
}

function collectGrids(nodes) {
  return nodes
    .filter((node) => /^(Modul|Desktop grid|Mobile grid)$/i.test(String(node.name ?? '')))
    .map((node) => ({
      name: String(node.name),
      width: round(node.size?.x),
      height: round(node.size?.y),
      children: childrenOf(nodes, node).map((child) => ({
        name: String(child.name ?? ''),
        width: round(child.size?.x),
        height: round(child.size?.y),
        x: round(child.transform?.m02),
        y: round(child.transform?.m12),
      })),
    }));
}

function collectSpacing(nodes) {
  const frame = frameByName(nodes, /^spacing system$/i);
  if (!frame) return { source: null, steps: [] };
  const steps = childrenOf(nodes, frame)
    .map((child) => ({
      name: String(child.name ?? ''),
      width: round(child.size?.x),
      height: round(child.size?.y),
    }))
    .filter((step) => step.width > 0 || step.height > 0);
  return { source: String(frame.name), steps };
}

function collectIcons(nodes) {
  const names = new Set();
  for (const node of nodes) {
    const name = String(node.name ?? '');
    if (ICON_LAYER.test(name)) names.add(name);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

function collectPages(nodes) {
  return nodes
    .filter((node) => node.type === 'CANVAS')
    .map((page) => ({ name: String(page.name ?? ''), children: childrenOf(nodes, page).length }));
}

/** Текстовая карта слоёв (глубина 4) — для сверки глазами и code review. */
function renderTree(nodes, maxDepth = 4) {
  const lines = [];
  const walk = (node, depth) => {
    const size = node.size ? ` ${round(node.size.x)}×${round(node.size.y)}` : '';
    const visible = node.visible === false ? ' [hidden]' : '';
    lines.push(`${'  '.repeat(depth)}${node.type ?? '?'} «${node.name ?? ''}»${size}${visible}`);
    if (depth >= maxDepth) return;
    for (const child of childrenOf(nodes, node)) walk(child, depth + 1);
  };
  const document = nodes.find((node) => node.type === 'DOCUMENT');
  if (document) walk(document, 0);
  return lines.join('\n');
}

/**
 * Точка входа: читает `.fig`, собирает токены и карту слоёв.
 */
function main() {
  const archive = openZip(readFileSync(INPUT));
  const meta = JSON.parse(archive('meta.json').toString('utf8'));
  const { version, schema, message } = readFig(archive('canvas.fig'));
  const nodes = message.nodeChanges ?? [];

  const typeCounts = {};
  for (const node of nodes) {
    const type = node.type ?? 'UNKNOWN';
    typeCounts[type] = (typeCounts[type] ?? 0) + 1;
  }

  const tokens = {
    source: {
      file: 'import/наследие сайт (1).fig',
      fileName: meta.file_name ?? null,
      exportedAt: meta.exported_at ?? null,
      kiwiVersion: version,
      schemaDefinitions: schema.length,
      nodes: nodes.length,
      blobs: (message.blobs ?? []).length,
    },
    pages: collectPages(nodes),
    nodeTypes: Object.fromEntries(Object.entries(typeCounts).sort(([a], [b]) => a.localeCompare(b))),
    colors: collectColors(nodes),
    typography: collectTypography(nodes),
    shadows: collectShadows(nodes),
    radii: collectRadii(nodes),
    grids: collectGrids(nodes),
    spacing: collectSpacing(nodes),
    icons: collectIcons(nodes),
  };

  writeFileSync(resolve(HERE, 'design-tokens.json'), `${JSON.stringify(tokens, null, 2)}\n`, 'utf8');
  writeFileSync(resolve(HERE, 'tree.txt'), `${renderTree(nodes)}\n`, 'utf8');

  const colorCount = Object.values(tokens.colors).reduce((sum, group) => sum + Object.keys(group).length, 0);
  console.log(`✔ ${INPUT}`);
  console.log(`  kiwi v${version} · ${schema.length} определений · ${nodes.length} узлов`);
  console.log(
    `  цветов: ${colorCount} · текстовых стилей: ${tokens.typography.length} · теней: ${tokens.shadows.length}`
  );
  console.log(
    `  иконок: ${tokens.icons.length} · сеток: ${tokens.grids.length} · шагов отступов: ${tokens.spacing.steps.length}`
  );
  console.log('  → tools/fig/design-tokens.json, tools/fig/tree.txt');
}

export { decodeSchema, makeDecoder, openZip, readFig, KiwiReader };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}


