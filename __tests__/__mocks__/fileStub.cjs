// Stub de assets (png/jpg) para o Jest: devolve o próprio caminho do arquivo
// para que os testes consigam verificar qual imagem foi mapeada.
const path = require("path");

module.exports = {
  process(_source, filename) {
    return { code: `module.exports = ${JSON.stringify(`${path.basename(path.dirname(filename))}/${path.basename(filename)}`)};` };
  }
};
