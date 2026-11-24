import { AppError } from "@nghe-ke/shared";

/** Giới hạn kích thước ảnh tải lên qua API: 2 MB (docs/06 mục 5.3 & docs/15 S5-05). */
export const MAX_MEDIA_UPLOAD_BYTES = 2 * 1024 * 1024;
/** Giới hạn cạnh ảnh tối đa chống decompression bomb (px). */
export const MAX_IMAGE_DIMENSION = 8192;

export const MEDIA_IMAGE_PROCESSOR_TOKEN = Symbol("MEDIA_IMAGE_PROCESSOR");
export const MEDIA_STORE_TOKEN = Symbol("MEDIA_STORE");

export type MediaImageFormat = "jpeg" | "png" | "webp";
export type MediaContentType = "image/jpeg" | "image/png" | "image/webp";

export interface ProcessedMediaImage {
  readonly buffer: Buffer;
  readonly format: MediaImageFormat;
  readonly contentType: MediaContentType;
  readonly extension: "jpg" | "png" | "webp";
  readonly sizeBytes: number;
}

/**
 * Giao diện xử lý ảnh có thể thay thế qua DI (VD tiêm `sharp` ở production để re-encode WebP ≤ 1080 px).
 * Mặc định dùng `SafeBinaryMetadataStripper` thuần binary không cần phụ thuộc native.
 */
export interface MediaImageProcessor {
  process(input: Buffer): Promise<ProcessedMediaImage>;
}

export interface StoredMediaObject {
  readonly key: string;
  readonly url: string;
  readonly contentType: string;
  readonly sizeBytes: number;
}

export interface MediaObjectStore {
  putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredMediaObject>;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_CHUNK_TYPE_REGEX = /^[A-Za-z]{4}$/;

// Chỉ giữ lại các chunk thiết yếu để giải mã ảnh PNG; loại bỏ toàn bộ eXIf, tEXt, zTXt, iTXt, tIME...
const ALLOWED_PNG_CHUNKS = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "sRGB"]);

// Chỉ giữ lại các marker frame ảnh thuần, bảng quantization/Huffman và restart interval cho JPEG.
// Mọi đoạn APP0..APP15 (0xE0..0xEF gồm EXIF/GPS/XMP/IPTC) và COM (0xFE) đều bị loại bỏ hoàn toàn.
const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const ALLOWED_JPEG_SEGMENT_MARKERS = new Set([
  ...JPEG_SOF_MARKERS,
  0xc4, // DHT
  0xcc, // DAC
  0xdb, // DQT
  0xdc, // DNL
  0xdd, // DRI
]);

// Chỉ giữ lại các RIFF chunk ảnh WebP tĩnh; loại sạch EXIF, XMP, ICCP, ANIM, ANMF và mọi siêu dữ liệu.
const ALLOWED_WEBP_CHUNKS = new Set(["VP8 ", "VP8L", "VP8X", "ALPH"]);
const WEBP_VP8X_ICCP_FLAG = 0x20;
const WEBP_VP8X_EXIF_FLAG = 0x08;
const WEBP_VP8X_XMP_FLAG = 0x04;
const WEBP_VP8X_ANIM_FLAG = 0x02;
const WEBP_VP8X_STRIPPED_FLAGS =
  WEBP_VP8X_ICCP_FLAG | WEBP_VP8X_EXIF_FLAG | WEBP_VP8X_XMP_FLAG | WEBP_VP8X_ANIM_FLAG;

function assertValidImageDimensions(width: number, height: number, formatLabel: string): void {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width > MAX_IMAGE_DIMENSION ||
    height > MAX_IMAGE_DIMENSION
  ) {
    throw new AppError(
      "VALIDATION_FAILED",
      `Kích thước ảnh ${formatLabel} không hợp lệ (tối đa ${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION} px).`,
    );
  }
}

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let bit = 0; bit < 8; bit += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

/** Tính CRC-32 IEEE 802.3 theo chuẩn đặc tả PNG (ISO/IEC 15948). */
export function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    const byte = data[i] ?? 0;
    const tableEntry = CRC32_TABLE[(crc ^ byte) & 0xff] ?? 0;
    crc = tableEntry ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Nhận diện định dạng ảnh dựa hoàn toàn vào magic bytes thực tế (không tin đuôi tệp hay Content-Type).
 */
export function detectImageFormat(buffer: Buffer): MediaImageFormat | null {
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }
  if (buffer.length >= 24 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return "png";
  }
  if (
    buffer.length >= 16 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

/**
 * Phân tích JPEG ở cấp binary, chỉ giữ SOI + SOF/DQT/DHT/DAC/DRI/DNL + SOS(scan data) + EOI.
 * Loại bỏ hoàn toàn APP0–APP15 (EXIF/GPS/XMP/IPTC), COM và mọi byte nối đuôi sau EOI.
 */
export function stripJpegMetadata(input: Buffer): Buffer {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) {
    throw new AppError("VALIDATION_FAILED", "Tệp JPEG không hợp lệ.");
  }

  const out: Buffer[] = [Buffer.from([0xff, 0xd8])];
  let pos = 2;
  let hasSof = false;
  let hasSos = false;
  let hasEoi = false;

  while (pos < input.length) {
    if (input[pos] !== 0xff) {
      throw new AppError("VALIDATION_FAILED", "Cấu trúc marker JPEG không hợp lệ.");
    }
    while (pos < input.length && input[pos] === 0xff) {
      pos += 1;
    }
    if (pos >= input.length) {
      throw new AppError("VALIDATION_FAILED", "Tệp JPEG bị cắt cụt.");
    }

    const marker = input.readUInt8(pos);
    pos += 1;

    if (marker === 0xd9) {
      // EOI — kết thúc ảnh, bỏ mọi dữ liệu nối đuôi sau EOI.
      out.push(Buffer.from([0xff, 0xd9]));
      hasEoi = true;
      break;
    }

    if (marker === 0xd8) {
      throw new AppError("VALIDATION_FAILED", "Marker SOI lặp bất thường trong tệp JPEG.");
    }

    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      // Standalone markers (TEM / RST0..RST7) không có trường độ dài.
      continue;
    }

    if (pos + 2 > input.length) {
      throw new AppError("VALIDATION_FAILED", "Đoạn marker JPEG bị cắt cụt.");
    }
    const segLen = input.readUInt16BE(pos);
    if (segLen < 2 || pos + segLen > input.length) {
      throw new AppError("VALIDATION_FAILED", "Độ dài đoạn marker JPEG không hợp lệ.");
    }

    if (marker === 0xda) {
      // SOS (Start of Scan): giữ header SOS + toàn bộ dữ liệu nén entropy đến marker kế tiếp.
      hasSos = true;
      const scanStart = pos + segLen;
      let scanPos = scanStart;
      let nextMarkerPos = -1;

      while (scanPos < input.length) {
        if (input[scanPos] !== 0xff) {
          scanPos += 1;
          continue;
        }
        let p = scanPos + 1;
        if (p >= input.length) {
          throw new AppError("VALIDATION_FAILED", "Dữ liệu scan JPEG bị cắt cụt.");
        }
        const nextByte = input.readUInt8(p);
        if (nextByte === 0x00 || (nextByte >= 0xd0 && nextByte <= 0xd7)) {
          // Byte-stuffed 0xFF (0xFF 0x00) hoặc restart marker RST0..RST7 nằm trong luồng scan.
          scanPos = p + 1;
          continue;
        }
        if (nextByte === 0xff) {
          // Fill bytes 0xFF liên tiếp trước marker kế tiếp.
          while (p < input.length && input[p] === 0xff) {
            p += 1;
          }
          if (p >= input.length) {
            throw new AppError("VALIDATION_FAILED", "Dữ liệu scan JPEG bị cắt cụt.");
          }
          const afterFill = input.readUInt8(p);
          if (afterFill >= 0xd0 && afterFill <= 0xd7) {
            scanPos = p + 1;
            continue;
          }
          nextMarkerPos = scanPos;
          break;
        }
        nextMarkerPos = scanPos;
        break;
      }

      if (nextMarkerPos < 0) {
        throw new AppError("VALIDATION_FAILED", "Thiếu marker kết thúc ảnh JPEG (EOI).");
      }

      out.push(Buffer.from([0xff, 0xda]), input.subarray(pos, nextMarkerPos));
      pos = nextMarkerPos;
      continue;
    }

    if (ALLOWED_JPEG_SEGMENT_MARKERS.has(marker)) {
      if (JPEG_SOF_MARKERS.has(marker)) {
        if (segLen < 8) {
          throw new AppError("VALIDATION_FAILED", "Header khung ảnh SOF của tệp JPEG không hợp lệ.");
        }
        const height = input.readUInt16BE(pos + 3);
        const width = input.readUInt16BE(pos + 5);
        assertValidImageDimensions(width, height, "JPEG");
        hasSof = true;
      }
      out.push(Buffer.from([0xff, marker]), input.subarray(pos, pos + segLen));
    }

    // Các marker còn lại (APP0..APP15 gồm EXIF/GPS/XMP/IPTC, COM 0xFE...) bị bỏ qua hoàn toàn.
    pos += segLen;
  }

  if (!hasSof || !hasSos || !hasEoi) {
    throw new AppError("VALIDATION_FAILED", "Tệp JPEG không đầy đủ cấu trúc khung ảnh hợp lệ.");
  }

  return Buffer.concat(out);
}

/**
 * Phân tích PNG từng chunk kèm xác minh chiều dài và CRC-32;
 * CHỈ giữ critical chunks (`IHDR`, `PLTE`, `IDAT`, `IEND`) + `tRNS`/`gAMA`/`sRGB`,
 * loại sạch mọi `eXIf`, `tEXt`, `zTXt`, `iTXt`, `tIME` và byte nối đuôi sau `IEND`.
 */
export function stripPngMetadata(input: Buffer): Buffer {
  if (input.length < 24 || !input.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new AppError("VALIDATION_FAILED", "Tệp PNG không hợp lệ.");
  }

  const out: Buffer[] = [PNG_SIGNATURE];
  let pos = 8;
  let chunkIndex = 0;
  let hasIhdr = false;
  let hasIdat = false;
  let hasIend = false;

  while (pos < input.length) {
    if (pos + 12 > input.length) {
      throw new AppError("VALIDATION_FAILED", "Chunk PNG bị cắt cụt.");
    }

    const length = input.readUInt32BE(pos);
    if (length > 0x7fffffff || pos + 12 + length > input.length) {
      throw new AppError("VALIDATION_FAILED", "Chiều dài chunk PNG không hợp lệ.");
    }

    const typeSlice = input.subarray(pos + 4, pos + 8);
    const type = typeSlice.toString("ascii");
    if (!PNG_CHUNK_TYPE_REGEX.test(type)) {
      throw new AppError("VALIDATION_FAILED", "Mã loại chunk PNG không hợp lệ.");
    }

    const crcInput = input.subarray(pos + 4, pos + 8 + length);
    const expectedCrc = input.readUInt32BE(pos + 8 + length);
    const actualCrc = computeCrc32(crcInput);
    if (actualCrc !== expectedCrc) {
      throw new AppError("VALIDATION_FAILED", `Sai mã kiểm tra CRC của chunk PNG (${type}).`);
    }

    if (chunkIndex === 0 && (type !== "IHDR" || length !== 13)) {
      throw new AppError("VALIDATION_FAILED", "Chunk đầu tiên của PNG bắt buộc là IHDR (13 byte).");
    }

    const chunkTotalBytes = 12 + length;
    if (ALLOWED_PNG_CHUNKS.has(type)) {
      if (type === "IHDR") {
        if (hasIhdr || length !== 13) {
          throw new AppError("VALIDATION_FAILED", "Chunk IHDR của PNG không hợp lệ.");
        }
        const width = input.readUInt32BE(pos + 8);
        const height = input.readUInt32BE(pos + 12);
        assertValidImageDimensions(width, height, "PNG");
        hasIhdr = true;
      }
      if (type === "IDAT") hasIdat = true;
      out.push(input.subarray(pos, pos + chunkTotalBytes));
    }

    pos += chunkTotalBytes;
    chunkIndex += 1;

    if (type === "IEND") {
      if (length !== 0) {
        throw new AppError("VALIDATION_FAILED", "Chunk IEND của PNG phải có độ dài bằng 0.");
      }
      hasIend = true;
      break;
    }
  }

  if (!hasIhdr || !hasIdat || !hasIend) {
    throw new AppError("VALIDATION_FAILED", "Tệp PNG thiếu chunk bắt buộc (IHDR/IDAT/IEND).");
  }

  return Buffer.concat(out);
}

/**
 * Phân tích WebP RIFF từng chunk; CHỈ giữ `VP8 `, `VP8L`, `VP8X` (xóa cờ EXIF & XMP), `ALPH`, `ICCP`,
 * loại bỏ hoàn toàn chunk `EXIF`, `XMP ` và mọi dữ liệu thừa.
 */
export function stripWebpMetadata(input: Buffer): Buffer {
  if (
    input.length < 16 ||
    input.subarray(0, 4).toString("ascii") !== "RIFF" ||
    input.subarray(8, 12).toString("ascii") !== "WEBP"
  ) {
    throw new AppError("VALIDATION_FAILED", "Tệp WebP không hợp lệ.");
  }

  const riffSize = input.readUInt32LE(4);
  if (riffSize < 4 || 8 + riffSize > input.length) {
    throw new AppError("VALIDATION_FAILED", "Kích thước khung RIFF của tệp WebP không hợp lệ.");
  }

  const riffEnd = 8 + riffSize;
  let pos = 12;
  let hasImageBitstream = false;
  const keptChunks: Buffer[] = [];
  let keptTotalBytes = 0;

  while (pos < riffEnd) {
    if (pos + 8 > riffEnd) {
      throw new AppError("VALIDATION_FAILED", "Header chunk WebP bị cắt cụt.");
    }

    const fourCC = input.subarray(pos, pos + 4).toString("ascii");
    const chunkSize = input.readUInt32LE(pos + 4);
    const payloadStart = pos + 8;
    const payloadEnd = payloadStart + chunkSize;
    if (payloadEnd > riffEnd) {
      throw new AppError("VALIDATION_FAILED", "Dữ liệu chunk WebP vượt quá kích thước RIFF.");
    }

    const padByte = chunkSize & 1;
    const nextPos = payloadEnd + padByte;
    if (nextPos > riffEnd && padByte === 1 && payloadEnd < riffEnd) {
      throw new AppError("VALIDATION_FAILED", "Thiếu byte đệm chẵn của chunk WebP.");
    }

    if (ALLOWED_WEBP_CHUNKS.has(fourCC)) {
      if (fourCC === "VP8 " || fourCC === "VP8L") {
        hasImageBitstream = true;
      }

      const header = Buffer.alloc(8);
      header.write(fourCC, 0, 4, "ascii");
      header.writeUInt32LE(chunkSize, 4);

      let payload = input.subarray(payloadStart, payloadEnd);
      if (fourCC === "VP8 ") {
        if (chunkSize < 10) {
          throw new AppError("VALIDATION_FAILED", "Header khung ảnh VP8 của WebP không hợp lệ.");
        }
        const isKeyframe = ((payload[0] ?? 0) & 0x01) === 0;
        const hasStartCode = payload[3] === 0x9d && payload[4] === 0x01 && payload[5] === 0x2a;
        if (!isKeyframe || !hasStartCode) {
          throw new AppError("VALIDATION_FAILED", "Header khung ảnh VP8 của WebP không hợp lệ.");
        }
        const width = payload.readUInt16LE(6) & 0x3fff;
        const height = payload.readUInt16LE(8) & 0x3fff;
        assertValidImageDimensions(width, height, "WebP");
      } else if (fourCC === "VP8L") {
        if (chunkSize < 5 || payload[0] !== 0x2f) {
          throw new AppError("VALIDATION_FAILED", "Header khung ảnh VP8L của WebP không hợp lệ.");
        }
        const bits = payload.readUInt32LE(1);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >>> 14) & 0x3fff) + 1;
        assertValidImageDimensions(width, height, "WebP");
      } else if (fourCC === "VP8X") {
        if (chunkSize !== 10) {
          throw new AppError("VALIDATION_FAILED", "Chunk VP8X của WebP phải dài đúng 10 byte.");
        }
        const width =
          1 + ((payload[4] ?? 0) | ((payload[5] ?? 0) << 8) | ((payload[6] ?? 0) << 16));
        const height =
          1 + ((payload[7] ?? 0) | ((payload[8] ?? 0) << 8) | ((payload[9] ?? 0) << 16));
        assertValidImageDimensions(width, height, "WebP");
        const cleanedVp8x = Buffer.from(payload);
        cleanedVp8x[0] = (cleanedVp8x[0] ?? 0) & ~WEBP_VP8X_STRIPPED_FLAGS;
        payload = cleanedVp8x;
      }

      keptChunks.push(header, payload);
      keptTotalBytes += 8 + chunkSize;
      if (padByte === 1) {
        keptChunks.push(Buffer.from([0x00]));
        keptTotalBytes += 1;
      }
    }

    pos = Math.min(riffEnd, nextPos);
  }

  if (!hasImageBitstream) {
    throw new AppError("VALIDATION_FAILED", "Tệp WebP không chứa dữ liệu khung ảnh (VP8/VP8L).");
  }

  const riffHeader = Buffer.alloc(12);
  riffHeader.write("RIFF", 0, 4, "ascii");
  riffHeader.writeUInt32LE(4 + keptTotalBytes, 4);
  riffHeader.write("WEBP", 8, 4, "ascii");

  return Buffer.concat([riffHeader, ...keptChunks]);
}

/**
 * Bộ tách siêu dữ liệu thuần binary mặc định (AGENTS.md Quy tắc 10 & docs/15 S5-05).
 * Không tin Content-Type hay đuôi tệp; chỉ chấp nhận magic bytes thực tế JPEG/PNG/WebP và xóa sạch EXIF/GPS/XMP/tEXt.
 */
export class SafeBinaryMetadataStripper implements MediaImageProcessor {
  async process(input: Buffer): Promise<ProcessedMediaImage> {
    if (!Buffer.isBuffer(input) || input.length === 0) {
      throw new AppError("VALIDATION_FAILED", "Thiếu dữ liệu ảnh tải lên.");
    }
    if (input.length > MAX_MEDIA_UPLOAD_BYTES) {
      throw new AppError("VALIDATION_FAILED", "Kích thước ảnh vượt quá giới hạn tối đa 2 MB.");
    }

    const format = detectImageFormat(input);
    if (!format) {
      throw new AppError(
        "VALIDATION_FAILED",
        "Định dạng ảnh không hợp lệ. Chỉ chấp nhận tệp JPEG, PNG hoặc WebP thực sự.",
      );
    }

    if (format === "jpeg") {
      const cleaned = stripJpegMetadata(input);
      return {
        buffer: cleaned,
        format: "jpeg",
        contentType: "image/jpeg",
        extension: "jpg",
        sizeBytes: cleaned.length,
      };
    }

    if (format === "png") {
      const cleaned = stripPngMetadata(input);
      return {
        buffer: cleaned,
        format: "png",
        contentType: "image/png",
        extension: "png",
        sizeBytes: cleaned.length,
      };
    }

    const cleaned = stripWebpMetadata(input);
    return {
      buffer: cleaned,
      format: "webp",
      contentType: "image/webp",
      extension: "webp",
      sizeBytes: cleaned.length,
    };
  }
}

export interface InMemoryStoredEntry {
  readonly key: string;
  readonly url: string;
  readonly body: Buffer;
  readonly contentType: string;
}

/**
 * Kho lưu đối tượng mặc định trong bộ nhớ cho môi trường phát triển/kiểm thử;
 * ở production thay bằng adapter Cloudflare R2 thông qua DI token `MEDIA_STORE_TOKEN`.
 */
export class InMemoryMediaObjectStore implements MediaObjectStore {
  private readonly objects = new Map<string, InMemoryStoredEntry>();
  private readonly publicBaseUrl: string;

  constructor(publicBaseUrl?: string) {
    const base = (publicBaseUrl ?? process.env.MEDIA_PUBLIC_BASE_URL ?? "https://cdn.ngheke.vn")
      .trim()
      .replace(/\/+$/, "");
    this.publicBaseUrl = base || "https://cdn.ngheke.vn";
  }

  async putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredMediaObject> {
    const normalizedKey = params.key.replace(/^\/+/, "");
    const url = `${this.publicBaseUrl}/${normalizedKey}`;
    const storedCopy = Buffer.from(params.body);
    this.objects.set(normalizedKey, {
      key: normalizedKey,
      url,
      body: storedCopy,
      contentType: params.contentType,
    });
    return {
      key: normalizedKey,
      url,
      contentType: params.contentType,
      sizeBytes: storedCopy.length,
    };
  }

  getObject(key: string): InMemoryStoredEntry | undefined {
    return this.objects.get(key.replace(/^\/+/, ""));
  }

  getByUrl(url: string): InMemoryStoredEntry | undefined {
    for (const entry of this.objects.values()) {
      if (entry.url === url) return entry;
    }
    return undefined;
  }

  clear(): void {
    this.objects.clear();
  }
}
