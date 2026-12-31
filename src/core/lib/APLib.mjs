/**
 * aPLib decompression.
 *
 * aPLib format by Jørgen Ibsen (https://ibsensoftware.com/). Written with
 * the decoder of apultra (src/expand.c, © 2019 Emmanuel Marty, zlib
 * licence) as reference.
 *
 * @author Leon Zandman [leon@wirwar.com]
 * @copyright Crown Copyright 2026
 * @license Apache-2.0
 */

import OperationError from "../errors/OperationError.mjs";

/** Maximum size of the decompressed data. */
const MAX_OUTPUT = 32 * 1024 * 1024;

/** Size of the fixed part of an AP32 header. */
const HEADER_SIZE = 24;

const HEADER_HINT = "Use 'Ignore header sizes and checksums' to skip the header checks.";

/**
 * Output of a Lempel-Ziv decoder: a byte buffer that grows up to a limit
 * and can copy from its own earlier content.
 */
class OutputBuffer {

    /**
     * @param {string} format - name of the format, for error messages
     * @param {number} limit - maximum number of bytes
     */
    constructor(format, limit) {
        this.format = format;
        this.limit = limit;
        this.bytes = new Uint8Array(Math.min(limit, 4096));
        this.length = 0;
    }

    /**
     * Makes room for more bytes.
     *
     * @param {number} count
     */
    reserve(count) {
        const needed = this.length + count;
        if (needed > this.limit)
            throw new OperationError(`${this.format}: output exceeds the limit of ${this.limit / (1024 * 1024)} MiB`);
        if (needed <= this.bytes.length) return;

        let size = this.bytes.length;
        while (size < needed) size *= 2;
        const grown = new Uint8Array(Math.min(size, this.limit));
        grown.set(this.bytes.subarray(0, this.length));
        this.bytes = grown;
    }

    /**
     * Appends one byte.
     *
     * @param {number} byte
     */
    push(byte) {
        this.reserve(1);
        this.bytes[this.length++] = byte;
    }

    /**
     * Appends a copy of bytes written earlier. The copy goes byte by byte,
     * so it may overlap the bytes it writes.
     *
     * @param {number} offset - distance back from the end of the output
     * @param {number} count
     */
    copy(offset, count) {
        if (offset < 1 || offset > this.length)
            throw new OperationError(`${this.format}: match offset ${offset} out of range (output length ${this.length})`);
        this.reserve(count);

        const bytes = this.bytes;
        let to = this.length;
        let from = to - offset;
        const end = to + count;
        while (to < end) bytes[to++] = bytes[from++];
        this.length = end;
    }

    /**
     * @returns {Uint8Array} the bytes written, in a buffer of their own
     */
    toUint8Array() {
        return this.bytes.slice(0, this.length);
    }

}

/**
 * Decompresses a raw aPLib stream.
 *
 * The first byte is a literal. Commands follow, read bit by bit from tag
 * bytes, most significant bit first. A tag byte is taken from the stream
 * when the previous one is used up; data bytes come from the same stream,
 * between the tag bytes.
 *
 *   0    literal: the next byte
 *   10   long match: an offset (gamma value and a byte) and a length (gamma
 *        value), or a repeat match: the last offset and a length
 *   110  short match: a byte with a 7-bit offset and a 1-bit length. Offset
 *        0 ends the stream
 *   111  four bits: 0 is a zero byte, 1 to 15 copies one byte from that
 *        offset
 *
 * Data after the end of the stream is ignored.
 *
 * @param {Uint8Array} input
 * @returns {Uint8Array}
 */
function decompressStream(input) {
    const out = new OutputBuffer("aPLib", MAX_OUTPUT);
    const inputLength = input.length;
    let pos = 0;
    let tag = 0;
    let bitsLeft = 0;

    /**
     * @param {string} what - the kind of byte, for the error message
     * @returns {number} the next byte of the input
     */
    function readByte(what) {
        if (pos >= inputLength)
            throw new OperationError(`aPLib: truncated input (${what} expected)`);
        return input[pos++];
    }

    /**
     * @returns {number} the next command bit
     */
    function readBit() {
        if (bitsLeft === 0) {
            tag = readByte("tag byte");
            bitsLeft = 8;
        }
        bitsLeft--;
        return (tag >>> bitsLeft) & 1;
    }

    /**
     * Reads a variable-length number of 2 or more: each of its bits below
     * the leading 1 is followed by a bit that says whether another follows.
     *
     * @param {string} tooLarge - the error message for a value that could
     *     never be valid. Stopping there bounds the loop and keeps the value
     *     within 32 bits.
     * @returns {number}
     */
    function readGamma(tooLarge) {
        let value = 1;
        do {
            value = (value << 1) | readBit();
            if (value > MAX_OUTPUT)
                throw new OperationError(tooLarge);
        } while (readBit());
        return value;
    }

    const LENGTH_TOO_LARGE = `aPLib: output exceeds the limit of ${MAX_OUTPUT / (1024 * 1024)} MiB`;

    out.push(readByte("first byte"));

    let lastOffset = 0;      // 0: no match yet
    let afterMatch = false;  // the previous command was a long or short match

    for (;;) {
        if (readBit() === 0) {
            // 0: literal
            out.push(readByte("literal byte"));
            afterMatch = false;
            continue;
        }

        if (readBit() === 0) {
            // 10: long match or repeat match. A repeat match cannot follow a
            // match, so there the lowest offset value is not reserved for it.
            const high = readGamma("aPLib: match offset too large") - (afterMatch ? 2 : 3);
            if (high < 0) {
                if (lastOffset === 0)
                    throw new OperationError("aPLib: repeat match before any match");
                out.copy(lastOffset, readGamma(LENGTH_TOO_LARGE));
            } else {
                const offset = high * 256 + readByte("offset byte");
                let length = readGamma(LENGTH_TOO_LARGE);
                // Short lengths are left out where a match would not pay off
                if (offset < 128 || offset >= 32000) {
                    length += 2;
                } else if (offset >= 1280) {
                    length += 1;
                }
                out.copy(offset, length);
                lastOffset = offset;
            }
            afterMatch = true;
            continue;
        }

        if (readBit() === 0) {
            // 110: short match or end of stream
            const byte = readByte("short match byte");
            const offset = byte >>> 1;
            if (offset === 0) break;
            out.copy(offset, 2 + (byte & 1));
            lastOffset = offset;
            afterMatch = true;
            continue;
        }

        // 111: zero byte or one-byte copy
        let offset = 0;
        for (let i = 0; i < 4; i++)
            offset = (offset << 1) | readBit();
        if (offset === 0) {
            out.push(0);
        } else {
            out.copy(offset, 1);
        }
        afterMatch = false;
    }

    return out.toUint8Array();
}

let crcTable = null;

/**
 * @param {Uint8Array} data
 * @returns {number} the CRC-32 of the data (as used by zlib), unsigned
 */
function crc32(data) {
    if (crcTable === null) {
        crcTable = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++)
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            crcTable[n] = c;
        }
    }

    let crc = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++)
        crc = crcTable[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * @param {number} value
 * @returns {string} the value as 8 hex digits
 */
function hex32(value) {
    return value.toString(16).padStart(8, "0");
}

/**
 * Decompresses aPLib data: a raw stream, or a stream behind an AP32 header.
 *
 * Input that starts with "AP32" is read as a header (a raw stream cannot
 * start with these bytes). The header has six little-endian 32-bit fields:
 * the tag, the header size, the packed size, the CRC-32 of the packed data,
 * the original size and the CRC-32 of the original data. The stream starts
 * at the header size.
 *
 * @param {Uint8Array} input
 * @param {boolean} [ignoreHeaderChecks=false] - with a header: decompress
 *     all data after it and do not check its sizes and checksums
 * @returns {Uint8Array}
 */
export function decompress(input, ignoreHeaderChecks = false) {
    const hasHeader = input.length >= 4 &&
        input[0] === 0x41 && input[1] === 0x50 && input[2] === 0x33 && input[3] === 0x32;
    if (!hasHeader)
        return decompressStream(input);

    if (input.length < HEADER_SIZE)
        throw new OperationError(`aPLib: AP32 header is truncated (input length ${input.length}, header length ${HEADER_SIZE})`);

    const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
    const headerSize = view.getUint32(4, true);
    const packedSize = view.getUint32(8, true);
    const packedCrc = view.getUint32(12, true);
    const originalSize = view.getUint32(16, true);
    const originalCrc = view.getUint32(20, true);

    if (headerSize < HEADER_SIZE || headerSize > input.length)
        throw new OperationError(`aPLib: AP32 header size ${headerSize} is invalid (minimum ${HEADER_SIZE}, input length ${input.length})`);

    let packed = input.subarray(headerSize);
    if (ignoreHeaderChecks)
        return decompressStream(packed);

    if (packedSize > packed.length)
        throw new OperationError(`aPLib: AP32 header: packed size ${packedSize} exceeds the ${packed.length} bytes after the header. ${HEADER_HINT}`);
    packed = packed.subarray(0, packedSize);

    const actualPackedCrc = crc32(packed);
    if (actualPackedCrc !== packedCrc)
        throw new OperationError(`aPLib: AP32 header: CRC32 of the packed data is ${hex32(actualPackedCrc)}, expected ${hex32(packedCrc)}. ${HEADER_HINT}`);

    const output = decompressStream(packed);

    if (output.length !== originalSize)
        throw new OperationError(`aPLib: AP32 header: decompressed size is ${output.length}, expected ${originalSize}. ${HEADER_HINT}`);

    const actualOriginalCrc = crc32(output);
    if (actualOriginalCrc !== originalCrc)
        throw new OperationError(`aPLib: AP32 header: CRC32 of the decompressed data is ${hex32(actualOriginalCrc)}, expected ${hex32(originalCrc)}. ${HEADER_HINT}`);

    return output;
}
