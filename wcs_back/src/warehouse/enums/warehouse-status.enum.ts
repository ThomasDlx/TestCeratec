import { registerEnumType } from '@nestjs/graphql';

export enum WarehouseStatus {
  IDLE = 'IDLE',
  MOVING = 'MOVING_TO_TARGET',
  DELIVERING = 'DELIVERING',
  ERROR = 'ERROR',
  CHARGING = 'CHARGING',
}

registerEnumType(WarehouseStatus, {
  name: 'WarehouseStatus',
});