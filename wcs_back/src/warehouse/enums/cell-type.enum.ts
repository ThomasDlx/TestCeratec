import { registerEnumType } from "@nestjs/graphql";

export enum CellType {
  EMPTY = 0,
  WALL = 1,
  RACK_EMPTY = 2,
  RACK_FULL = 3,
  CHARGER = 4,
  OUTPUT = 5
}

registerEnumType(CellType, { name: 'CellType' });