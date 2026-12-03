const fs = require("node:fs");
const modern = require("image-size-modern");

// Metro 0.83 passa caminhos de arquivo; image-size 2 recebe apenas bytes.
// Toda análise do formato usa o parser corrigido, inclusive na API antiga.
function imageSize(input, callback) {
  if (typeof callback === "function" && typeof input === "string") {
    fs.readFile(input, (error, bytes) => {
      if (error) { callback(error); return; }
      let dimensions;
      try { dimensions = modern.imageSize(bytes); }
      catch (parseError) { callback(parseError); return; }
      callback(null, dimensions);
    });
    return;
  }
  return modern.imageSize(typeof input === "string" ? fs.readFileSync(input) : input);
}

module.exports = imageSize;
module.exports.default = imageSize;
module.exports.imageSize = imageSize;
module.exports.types = modern.types;
module.exports.disableTypes = modern.disableTypes;
