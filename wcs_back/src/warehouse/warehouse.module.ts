import { Module } from '@nestjs/common';
import { WarehouseService } from './services/warehouse.service';
import { WarehouseResolver } from './resolvers/warehouse.resolver';
import { WarehouseState } from './models/warehouse.model';

@Module({
    providers: [WarehouseService, WarehouseResolver, WarehouseState],
})
export class WarehouseModule {}