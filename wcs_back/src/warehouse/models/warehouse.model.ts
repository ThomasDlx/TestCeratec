import { Field, Int, ObjectType } from '@nestjs/graphql';
import { WarehouseStatus } from '../enums/warehouse-status.enum';

@ObjectType()
export class Position {
  @Field(() => Int) x: number;
  @Field(() => Int) y: number;
}

@ObjectType()
export class WarehouseState {
  @Field(() => Position) amrPosition: Position;
  @Field(() => Position, { nullable: true }) targetPosition: Position | null;
  @Field(() => WarehouseStatus) status: WarehouseStatus;
  @Field(() => Int) battery: number;
  @Field() holdingPallet: boolean;
  @Field(() => [Int]) grid: number[];
}