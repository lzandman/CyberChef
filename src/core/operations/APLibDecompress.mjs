/**
 * @author Leon Zandman [leon@wirwar.com]
 * @copyright Crown Copyright 2026
 * @license Apache-2.0
 */

import Operation from "../Operation.mjs";
import {decompress} from "../lib/APLib.mjs";

/**
 * aPLib Decompress operation
 */
class APLibDecompress extends Operation {

    /**
     * APLibDecompress constructor
     */
    constructor() {
        super();

        this.name = "aPLib Decompress";
        this.module = "Compression";
        this.description = "Decompresses data that was compressed with aPLib, a compression library by Jørgen Ibsen that is common in malware and executable packers.<br><br>The input is a raw aPLib stream, or a stream with an <code>AP32</code> header (as written by <code>aPsafe_pack</code>). The sizes and CRC32 checksums in a header are checked; turn on <i>Ignore header sizes and checksums</i> to decompress data with a damaged header.<br><br>Data after the end of the stream is ignored.";
        this.infoURL = "https://ibsensoftware.com/products_aPLib.html";
        this.inputType = "ArrayBuffer";
        this.outputType = "ArrayBuffer";
        this.args = [
            {
                name: "Ignore header sizes and checksums",
                type: "boolean",
                value: false
            }
        ];
        this.checks = [
            {
                pattern: "^AP32\\x18\\x00\\x00\\x00",
                flags: "",
                args: [false]
            },
            {
                // A raw stream of a packed PE file: "MZ", a byte and a zero byte
                pattern: "^M8Z",
                flags: "",
                args: [false]
            }
        ];
    }

    /**
     * @param {ArrayBuffer} input
     * @param {Object[]} args
     * @returns {ArrayBuffer}
     */
    run(input, args) {
        const [ignoreHeaderChecks] = args;
        return decompress(new Uint8Array(input), ignoreHeaderChecks).buffer;
    }

}

export default APLibDecompress;
