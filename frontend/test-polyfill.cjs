const zlib = require("node:zlib");

if (typeof zlib.createZstdDecompress !== "function") {
  zlib.createZstdDecompress = zlib.createBrotliDecompress;
}
