import { ImageSourcePropType } from "react-native";

import fatLevel01 from "../img/fat/level_01.png";
import fatLevel02 from "../img/fat/level_02.png";
import fatLevel03 from "../img/fat/level_03.png";
import fatLevel04 from "../img/fat/level_04.png";
import skinnyLevel01 from "../img/skinny/level_01.png";
import skinnyLevel02 from "../img/skinny/level_02.png";
import skinnyLevel03 from "../img/skinny/level_03.png";
import skinnyLevel04 from "../img/skinny/level_04.png";
import skinnyLevel05 from "../img/skinny/level_05.png";
import skinnyLevel06 from "../img/skinny/level_06.png";
import skinnyLevel07 from "../img/skinny/level_07.png";
import skinnyLevel08 from "../img/skinny/level_08.png";
import skinnyLevel09 from "../img/skinny/level_09.png";
import skinnyLevel10 from "../img/skinny/level_10.png";
import skinnyLevel11 from "../img/skinny/level_11.png";
import inShapeLevel01 from "../img/in_shape/level_01.png";
import inShapeLevel02 from "../img/in_shape/level_02.png";
import inShapeLevel03 from "../img/in_shape/level_03.png";
import inShapeLevel04 from "../img/in_shape/level_04.png";

/**
 * Registro estático das imagens do mascote por nível.
 *
 * O Metro só empacota imagens referenciadas por import/require literal, então cada
 * arquivo usado em `OFFENSIVE_LEVEL_IMAGE_HREFS_BY_GOAL` precisa estar aqui.
 * As chaves são exatamente os hrefs usados em `offensiveLevels.ts`.
 * O teste `offensiveImageSources.test.ts` garante que nenhum href fique sem imagem.
 */
export const OFFENSIVE_LOCAL_IMAGE_SOURCES: Record<string, ImageSourcePropType> = {
  "../img/fat/level_01.png": fatLevel01,
  "../img/fat/level_02.png": fatLevel02,
  "../img/fat/level_03.png": fatLevel03,
  "../img/fat/level_04.png": fatLevel04,

  "../img/skinny/level_01.png": skinnyLevel01,
  "../img/skinny/level_02.png": skinnyLevel02,
  "../img/skinny/level_03.png": skinnyLevel03,
  "../img/skinny/level_04.png": skinnyLevel04,
  "../img/skinny/level_05.png": skinnyLevel05,
  "../img/skinny/level_06.png": skinnyLevel06,
  "../img/skinny/level_07.png": skinnyLevel07,
  "../img/skinny/level_08.png": skinnyLevel08,
  "../img/skinny/level_09.png": skinnyLevel09,
  "../img/skinny/level_10.png": skinnyLevel10,
  "../img/skinny/level_11.png": skinnyLevel11,

  "../img/in_shape/level_01.png": inShapeLevel01,
  "../img/in_shape/level_02.png": inShapeLevel02,
  "../img/in_shape/level_03.png": inShapeLevel03,
  "../img/in_shape/level_04.png": inShapeLevel04
};
