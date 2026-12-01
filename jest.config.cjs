module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts?(x)"],
  transform: {
    "^.+\.(png|jpe?g)$": "<rootDir>/__tests__/__mocks__/fileStub.cjs"
  }
};
