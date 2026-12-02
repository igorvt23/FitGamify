/// <reference types="expo/types" />

// Declarações de assets estáticos importados via `import x from "./img.png"`.
// O Metro resolve esses imports para um id numérico de asset.
declare module "*.png" {
  const value: import("react-native").ImageSourcePropType;
  export default value;
}

declare module "*.jpg" {
  const value: import("react-native").ImageSourcePropType;
  export default value;
}
