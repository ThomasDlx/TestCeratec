import { Resolver, Query, Mutation } from '@nestjs/graphql';
import { WarehouseService } from '../services/warehouse.service';
import { WarehouseState } from '../models/warehouse.model';

@Resolver(() => WarehouseState)
export class WarehouseResolver {
  constructor(private readonly warehouseService: WarehouseService) {}

  @Query(() => WarehouseState, { name: 'warehouseState' })
  getWarehouseState(): WarehouseState {
    return this.warehouseService.getWarehouseState();
  }

  @Mutation(() => WarehouseState, { name: 'requestRandomMission' })
  requestRandomMission(): WarehouseState {
    // 1. Find nearest pallet
    this.warehouseService.startMission();
    
    // 2. Update state
    return this.warehouseService.getWarehouseState();
  }
}