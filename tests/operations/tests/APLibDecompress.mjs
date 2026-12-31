/**
 * aPLib Decompress tests
 *
 * The valid streams were packed by apultra (https://github.com/emmanuel-marty/apultra)
 * from text written for these tests and from a DOS header built by a script, or assembled
 * by hand where noted. Two samples were packed by aPLib 1.1.1 itself. AP32 headers were
 * built by a script. The valid samples also decompress with aPLib 1.1.1 and with Binary
 * Refinery, except where those do not accept the sample's header.
 *
 * @author Leon Zandman [leon@wirwar.com]
 * @copyright Crown Copyright 2026
 * @license Apache-2.0
 */

import TestRegister from "../../lib/TestRegister.mjs";

const PARAGRAPH =
    "A packer shrinks a program and puts a small unpacker in front of it. When the program " +
    "starts, the unpacker restores the program in memory and jumps to it. An analyst who " +
    "wants to read the program has to undo that step first: find the packed data, find out " +
    "which packer made it, and unpack the data. That is step 1 of 3, step 2 of 3 and step 3 " +
    "of 3.";

// PARAGRAPH packed by apultra
const PACKED_BY_APULTRA = "4101207061636b6572dc7368e869796eede3f622f26f7367ee6ddf14d864187574a313a7ee8e6c3dbe296e2cb75236664aea74edd3be18ec2ee857376865248d0a1c3b73fbd7be72552c141d36cba62e686f0b2a7b7597fdcb2a2e796f3d6a75b77041fa568d416e299bf0799ac17768ba267bd0e21c6f914a64447bdf4a349b7582ae31fbcf14ff6570a2196972743ab60fb15d8ce8dcc6b740252c21166f75475aa7633914046e6db2d9f72c49fb1dee04695034903654b73c52735e2931fc0a332c0d44323451361d7b86602e00";

// PARAGRAPH packed by aPLib 1.1.1 (aP_pack)
const PACKED_BY_APLIB = "4101207061636b6572dc7368e869796eedfff622fa6f7c67ee6ddf14d864187574a313a7efae6c3f7e296e2cb752c6664afc74f3d3be18ec2efa5737686524ed0a1c3b73fbd7d672552c141d36cbe62e686f0b2a7b7597fddf2a2e796f3e6a75b77041fa568d416e299bf0796cf97768ba266f1a351c6f864a64447bdf4a18b3d264ae31fbef14ff6570a2196972103a940f6e2ed0869b16ee40f22ca416286f755af463e7220490e63b6465f72c348c64b8503b34409054a05b6973a45e5231fc14332c0d88326836a210f70c2ec000";

// The end of the error message for a failed header check
const HEADER_HINT = "Use 'Ignore header sizes and checksums' to skip the header checks.";

// The bytes 00 to ff as hex
const ALL_BYTES = Array.from({length: 256}, (_, i) => i.toString(16).padStart(2, "0")).join("");

/**
 * Returns a test that decompresses hex input.
 *
 * @param {string} name
 * @param {string} input - hex
 * @param {string} expectedOutput - the decompressed text, or the error message
 * @param {boolean} [ignoreHeaderChecks=false]
 * @returns {Object}
 */
function test(name, input, expectedOutput, ignoreHeaderChecks = false) {
    return {
        name: `aPLib Decompress: ${name}`,
        input: input,
        expectedOutput: expectedOutput,
        recipeConfig: [
            { op: "From Hex", args: ["None"] },
            { op: "aPLib Decompress", args: [ignoreHeaderChecks] }
        ]
    };
}

/**
 * Returns a test that decompresses hex input and compares the output as hex.
 *
 * @param {string} name
 * @param {string} input - hex
 * @param {string} expectedOutput - hex
 * @returns {Object}
 */
function testHex(name, input, expectedOutput) {
    const t = test(name, input, expectedOutput);
    t.recipeConfig.push({ op: "To Hex", args: ["None", 0] });
    return t;
}

/**
 * Returns a test that Magic suggests the operation for hex input.
 *
 * @param {string} name
 * @param {string} input - hex
 * @returns {Object}
 */
function testMagic(name, input) {
    return {
        name: `aPLib Decompress: Magic, ${name}`,
        input: input,
        expectedMatch: /aPLib_Decompress\(false\)/,
        recipeConfig: [
            { op: "From Hex", args: ["None"] },
            { op: "Magic", args: [3, false, false] }
        ]
    };
}

TestRegister.addTests([

    // ---- Streams packed by apultra from text written for these tests ----

    // The smallest stream: the first literal and the end marker
    test("one byte", "61c000", "a"),

    // Literals only
    test("literals", "610c504c696200", "aPLib"),

    // Literals only: the bytes 00 to ff in order
    testHex("all bytes", "0000010203040506070800090a0b0c0d0e0f1000111213141516171800191a1b1c1d1e1f2000212223242526272800292a2b2c2d2e2f3000313233343536373800393a3b3c3d3e3f4000414243444546474800494a4b4c4d4e4f5000515253545556575800595a5b5c5d5e5f6000616263646566676800696a6b6c6d6e6f7000717273747576777800797a7b7c7d7e7f8000818283848586878800898a8b8c8d8e8f9000919293949596979800999a9b9c9d9e9fa000a1a2a3a4a5a6a7a800a9aaabacadaeafb000b1b2b3b4b5b6b7b800b9babbbcbdbebfc000c1c2c3c4c5c6c7c800c9cacbcccdcecfd000d1d2d3d4d5d6d7d800d9dadbdcdddedfe000e1e2e3e4e5e6e7e800e9eaebecedeeeff000f1f2f3f4f5f6f7f801f9fafbfcfdfeff8000", ALL_BYTES),

    // Short match of length 2
    test("short match 2", "6136622d0600", "ab-ab"),

    // Short match of length 3, overlapping its own output
    test("short match 3", "6236616e0500", "banana"),

    // Long match with an offset below 128 (length = gamma value + 2)
    test("long match near", "75006e7061636b2074681d69732ca90d6c00", "unpack this, unpack this"),

    // Long match with offset 1 that overlaps its own output (a run)
    test("long match overlap", "7aa501db0000", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"),

    // Long match with offset 127 (length = gamma value + 2)
    test("long match offset 127", "75006e7061636b2074681569732e01ead07fb600", "unpack this" + ".".repeat(116) + "unpack this"),

    // Long match with offset 128 (length = gamma value + 0)
    test("long match offset 128", "75006e7061636b2074681569732e01eb9080f600", "unpack this" + ".".repeat(117) + "unpack this"),

    // Long match with offset 1279 (length = gamma value + 0)
    test("long match offset 1279", "75006e7061636b2074681469732e01bfead63dff8000", "unpack this" + ".".repeat(1268) + "unpack this"),

    // Long match with offset 1280 (length = gamma value + 1)
    test("long match offset 1280", "75006e7061636b2074681469732e01bfeb9739008000", "unpack this" + ".".repeat(1269) + "unpack this"),

    // Long match with offset 31999 (length = gamma value + 1)
    test("long match offset 31999", "75006e7061636b2074681569732e01febfead7fe39ff8000", "unpack this" + ".".repeat(31988) + "unpack this"),

    // Long match with offset 32000 (length = gamma value + 2)
    test("long match offset 32000", "75006e7061636b2074681569732e01febfeb97ff2d008000", "unpack this" + ".".repeat(31989) + "unpack this"),

    // Long match directly after a match (offset high part = gamma value - 2)
    test("long match after match", "6100626364656667682d003132333435363738f3591219118000", "abcdefgh-12345678-abcdefgh12345678"),

    // Repeat match: a match, a literal, then a match with the same offset
    test("repeat match", "6838656c8e6f20776e72c7642c7a0d44572600", "hello world, hello World"),

    // Zero bytes: 'aPLib' in UTF-16LE
    testHex("zero byte", "61e050e04ce069e062e18000", "610050004c0069006200"),

    // One-byte copy from offset 4
    test("one byte copy", "611d6263643000", "abcda"),

    // A paragraph of text: all command types but the zero byte
    test("paragraph", PACKED_BY_APULTRA, PARAGRAPH),

    // Sample 'literals' followed by 4 bytes that are not part of the stream
    test("trailing data", "610c504c696200deadbeef", "aPLib"),

    // The 64-byte DOS header of a PE file (built by a script from its field values). The packed
    // stream starts with 'M8Z', the pattern Magic uses for a raw packed PE file
    testHex("pe header", "4d385a9038036602040971ff81b8c2910140c23da324b000", "4d5a90000300000004000000ffff0000b80000000000000040000000000000000000000000000000000000000000000000000000000000000000000040000000"),

    // ---- Streams assembled by hand ----

    // A short match (offset 3), a one-byte copy (offset 1), then a repeat match: it uses offset
    // 3, not 1
    test("repeat match after one byte copy", "6137626306183000", "abcabbab"),

    // The end marker with byte 01 in place of 00 (aPLib ends on both; apultra -d rejects it),
    // then 2 bytes of trailing data
    test("end marker 01", "616062015566", "ab"),

    // ---- The paragraph packed by apultra, with an AP32 header built by a script ----

    // Sample 'paragraph' with an AP32 header (built by a script)
    test("header", "4150333218000000cf0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, PARAGRAPH),

    // As 'header', with a header size of 32: 8 extra zero bytes before the stream
    test("header size 32", "4150333220000000cf0000001b2459225c01000091f6d1b60000000000000000" + PACKED_BY_APULTRA, PARAGRAPH),

    // As 'header', with a header size of 200: 176 extra zero bytes before the stream (aPLib has
    // no upper limit; Binary Refinery reads this as a raw stream)
    test("header size 200", "41503332c8000000cf0000001b2459225c01000091f6d1b6" + "00".repeat(176) + PACKED_BY_APULTRA, PARAGRAPH),

    // As 'header', followed by 4 bytes beyond the packed size
    test("header trailing data", "4150333218000000cf0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA + "deadbeef", PARAGRAPH),

    // As 'header' with both sizes and both CRCs wrong; decodes with the option to ignore them
    test("header all wrong ignored", "4150333218000000ffffff7f000000000100000000000000" + PACKED_BY_APULTRA, PARAGRAPH, true),

    // ---- The paragraph packed by aPLib 1.1.1 itself ----

    // The paragraph, packed by aPLib 1.1.1 (aP_pack)
    test("aplib raw", PACKED_BY_APLIB, PARAGRAPH),

    // The paragraph, packed by aPLib 1.1.1 with its AP32 header (aPsafe_pack)
    test("aplib header", "4150333218000000d00000003c28fae35c01000091f6d1b6" + PACKED_BY_APLIB, PARAGRAPH),

    // ---- Invalid streams, assembled by hand ----

    // Empty input
    test("empty", "", "aPLib: truncated input (first byte expected)"),

    // Ends after the first literal, where a tag byte is read
    test("truncated tag", "61", "aPLib: truncated input (tag byte expected)"),

    // Ends where a literal byte is read
    test("truncated literal", "6100", "aPLib: truncated input (literal byte expected)"),

    // Ends inside the gamma value of a long match offset (a new tag byte is needed)
    test("truncated offset gamma", "6102626364656667", "aPLib: truncated input (tag byte expected)"),

    // Ends where the offset byte of a long match is read
    test("truncated offset byte", "61a0", "aPLib: truncated input (offset byte expected)"),

    // Ends inside the gamma value of a long match length
    test("truncated length gamma", "61a501d5", "aPLib: truncated input (tag byte expected)"),

    // Ends inside the gamma value of a repeat match length
    test("truncated repeat length", "61c802625d", "aPLib: truncated input (tag byte expected)"),

    // Ends where the byte of a short match is read
    test("truncated short match", "61c0", "aPLib: truncated input (short match byte expected)"),

    // Ends inside the four bits of a one-byte copy (a new tag byte is needed)
    test("truncated one byte copy", "61076263646566", "aPLib: truncated input (tag byte expected)"),

    // Sample 'paragraph' without its last byte (the 00 of the end marker)
    test("no end marker", PACKED_BY_APULTRA.slice(0, -2), "aPLib: truncated input (short match byte expected)"),

    // Short match with offset 2 when 1 byte is written
    test("offset short before start", "61d80400", "aPLib: match offset 2 out of range (output length 1)"),

    // Long match with offset 300 when 2 bytes are written
    test("offset long before start", "6148622c6000", "aPLib: match offset 300 out of range (output length 2)"),

    // One-byte copy with offset 2 when 1 byte is written
    test("offset one byte before start", "61e58000", "aPLib: match offset 2 out of range (output length 1)"),

    // Long match with offset 0 (possible directly after a match: gamma value 2, offset byte 0)
    test("offset long zero", "61d002006000", "aPLib: match offset 0 out of range (output length 3)"),

    // Repeat match before any match
    test("repeat match first", "61830000", "aPLib: repeat match before any match"),

    // Repeat match after only a one-byte copy, which sets no offset
    test("repeat match after one byte copy only", "61e30600", "aPLib: repeat match before any match"),

    // Valid stream of 13 bytes: 'a', then a match with offset 1 and length 2^25 + 2 (32 MiB + 3
    // bytes of output)
    test("limit match length", "61a5015555555555530000", "aPLib: output exceeds the limit of 32 MiB"),

    // Length gamma value that never ends: 16 tag bytes ff
    test("limit length gamma", "61af01ffffffffffffffffffffffffffffffff", "aPLib: output exceeds the limit of 32 MiB"),

    // Offset gamma value that never ends: 16 tag bytes ff
    test("limit offset gamma", "61bfffffffffffffffffffffffffffffffff", "aPLib: match offset too large"),

    // ---- Invalid AP32 headers ----

    // Sample 'header' with packed size + 1: more than the input holds
    test("header packed size too large", "4150333218000000d00000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header: packed size 208 exceeds the 207 bytes after the header. " + HEADER_HINT),

    // The same, with the option to ignore the header checks
    test("header packed size too large, ignored", "4150333218000000d00000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, PARAGRAPH, true),

    // Sample 'header' with packed size - 1
    test("header packed size too small", "4150333218000000ce0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header: CRC32 of the packed data is 5458d290, expected 2259241b. " + HEADER_HINT),

    // The same, with the option to ignore the header checks
    test("header packed size too small, ignored", "4150333218000000ce0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, PARAGRAPH, true),

    // Sample 'header' with a wrong CRC32 of the packed data
    test("header packed crc", "4150333218000000cf0000001a2459225c01000091f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header: CRC32 of the packed data is 2259241b, expected 2259241a. " + HEADER_HINT),

    // The same, with the option to ignore the header checks
    test("header packed crc, ignored", "4150333218000000cf0000001a2459225c01000091f6d1b6" + PACKED_BY_APULTRA, PARAGRAPH, true),

    // Sample 'header' with original size + 1
    test("header original size", "4150333218000000cf0000001b2459225d01000091f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header: decompressed size is 348, expected 349. " + HEADER_HINT),

    // The same, with the option to ignore the header checks
    test("header original size, ignored", "4150333218000000cf0000001b2459225d01000091f6d1b6" + PACKED_BY_APULTRA, PARAGRAPH, true),

    // Sample 'header' with a wrong CRC32 of the original data
    test("header original crc", "4150333218000000cf0000001b2459225c01000090f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header: CRC32 of the decompressed data is b6d1f691, expected b6d1f690. " + HEADER_HINT),

    // The same, with the option to ignore the header checks
    test("header original crc, ignored", "4150333218000000cf0000001b2459225c01000090f6d1b6" + PACKED_BY_APULTRA, PARAGRAPH, true),

    // Sample 'header' without its last byte, with the option to ignore the header checks: the
    // stream error remains
    test("header bad stream ignored", "4150333218000000cf0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA.slice(0, -2), "aPLib: truncated input (short match byte expected)", true),

    // Sample 'header' with header size 23: below the 24 bytes of the header
    test("header size 23", "4150333217000000cf0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header size 23 is invalid (minimum 24, input length 231)"),

    // A 24-byte header with header size 28 and nothing after it
    test("header size beyond input", "415033321c00000000000000000000000000000000000000", "aPLib: AP32 header size 28 is invalid (minimum 24, input length 24)"),

    // The first 23 bytes of sample 'header': too short for a header
    test("header short", "4150333218000000cf0000001b2459225c01000091f6d1", "aPLib: AP32 header is truncated (input length 23, header length 24)"),

    // As 'header-size-23', with the option to ignore the header checks: still an error
    test("header size 23 ignored", "4150333217000000cf0000001b2459225c01000091f6d1b6" + PACKED_BY_APULTRA, "aPLib: AP32 header size 23 is invalid (minimum 24, input length 231)", true),

    // ---- Magic ----

    // Magic finds a stream with an AP32 header
    testMagic("AP32 header", "4150333218000000d00000003c28fae35c01000091f6d1b6" + PACKED_BY_APLIB),

    // Magic finds a raw stream of a packed PE file: sample 'pe header', which starts with 'M8Z'
    testMagic("raw packed PE file", "4d385a9038036602040971ff81b8c2910140c23da324b000")

]);
