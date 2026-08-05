import { Injectable, Logger } from '@nestjs/common';
import { WarehouseState, Position } from '../models/warehouse.model';
import { WarehouseStatus } from '../enums/warehouse-status.enum';
import { CellType } from '../enums/cell-type.enum';

@Injectable()
export class WarehouseService {
  private gridSize = 10;
  private battery = 100;
  private amrPos: Position = { x: 0, y: 0 };
  private targetPos: Position | null = null;
  private holdingPallet = false; // Is it carrying a pallet?
  
  private logger: Logger = new Logger(WarehouseService.name);
  
  // The Grid (0=Empty, 1=Wall, 2=RackEmpty, 3=RackFull, 4=Charger, 5=Output)
  private grid: CellType[][] = [];
  
  constructor() {
    this.initGrid();
    // Fast simulation
    setInterval(() => this.tick(), 200);
  }
  
  // --- MAP INITIALIZATION (Wall in the middle, holes, racks) ---
  private initGrid() {
    for (let y = 0; y < this.gridSize; y++) {
      const row: CellType[] = [];
      for (let x = 0; x < this.gridSize; x++) {
        // Charger at 0,0
        if (x === 0 && y === 0) { row.push(CellType.CHARGER); continue; }
        // Output at 9,9
        if (x === 9 && y === 9) { row.push(CellType.OUTPUT); continue; }
        
        // WALL at X=5, except holes at Y=2 and Y=7
        if (x === 5 && y !== 2 && y !== 7) {
          row.push(CellType.WALL);
        } 
        // Racks scattered (except central path)
        else if ((x === 2 || x === 7) && y % 2 !== 0) {
          // 50% chance to have a pallet at start
          row.push(Math.random() > 0.5 ? CellType.RACK_FULL : CellType.RACK_EMPTY);
        } 
        else {
          row.push(CellType.EMPTY);
        }
      }
      this.grid.push(row);
    }
  }
  
  /**
   * Retrieve the Warehouse actual state
   * @returns WarehouseState
   */
  getWarehouseState(): WarehouseState {
    // Flatten the grid for the frontend or send as is
    // Here we return the complete state
    return {
      amrPosition: this.amrPos,
      targetPosition: this.targetPos,
      status: this.resolveStatus(),
      battery: this.battery,
      holdingPallet: this.holdingPallet,
      grid: this.grid.flat(), // Send a flat array for GraphQL (simpler)
    };
  }
  
  /**
   * Get the status of the Warehouse resolved
   * @returns WarehouseState
   */
  private resolveStatus(): WarehouseStatus {
    const isAtCharger = this.amrPos.x === 0 && this.amrPos.y === 0;
    
    if (this.battery <= 10 && !isAtCharger) return WarehouseStatus.ERROR;
    
    if (isAtCharger && this.battery < 99) return WarehouseStatus.CHARGING;
    
    if (this.holdingPallet) return WarehouseStatus.DELIVERING;
    
    if (this.targetPos) return WarehouseStatus.MOVING;
    
    return WarehouseStatus.IDLE;
  }
  
  // Called by the Front button: "Find me a pallet and bring it to Output"
  startMission() {
    // 1. Find the closest pallet (Naive approach)
    let closest: Position | null = null;
    let minDist = 999;
    
    for(let y=0; y<10; y++) {
      for(let x=0; x<10; x++) {
        if (this.grid[y][x] === CellType.RACK_FULL) {
          const dist = Math.abs(this.amrPos.x - x) + Math.abs(this.amrPos.y - y);
          if (dist < minDist) {
            minDist = dist;
            closest = {x, y};
          }
        }
      }
    }
    
    if (closest) {
      this.targetPos = closest;
      this.logger.log(`Mission: Go pick pallet at [${closest.x}, ${closest.y}]`);
    }
  }
  
  /**
  * Replenishment
  */
  private manageSupplies() {
    let fullCount = 0;
    const emptyRacks: Position[] = [];
    
    // 1. Count existing pallets
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (this.grid[y][x] === CellType.RACK_FULL) {
          fullCount++;
        } else if (this.grid[y][x] === CellType.RACK_EMPTY) {
          // Avoid spawning a pallet under the robot
          if (x !== this.amrPos.x || y !== this.amrPos.y) {
            emptyRacks.push({ x, y });
          }
        }
      }
    }
    
    // 2. Trigger: If we fall below 2 pallets
    if (fullCount < 2) {
      
      // 3. Decide how many we want IN TOTAL (Between 3 and 8)
      // Formula: Math.floor(Math.random() * (max - min + 1)) + min
      const targetTotal = Math.floor(Math.random() * (8 - 3 + 1)) + 3;
      
      // How many do we need to add to reach this total?
      let countToAdd = targetTotal - fullCount;
      
      // Safety: do not add more than available empty spots
      countToAdd = Math.min(countToAdd, emptyRacks.length);
      
      if (countToAdd > 0) {
        console.log(`🔄 WMS: Low stock (${fullCount}). Spawning ${countToAdd} new pallets (Target: ${targetTotal}).`);
        
        // Shuffle empty spots
        emptyRacks.sort(() => Math.random() - 0.5);
        
        // Add the exact number needed
        for (let i = 0; i < countToAdd; i++) {
          const pos = emptyRacks[i];
          this.grid[pos.y][pos.x] = CellType.RACK_FULL;
        }
      }
    }
  }

  /**
  * ? Helper: Checks if a cell is walkable
  * @param x 
  * @param y 
  * @returns True or false
  */
  private isWalkable(x: number, y: number): boolean {
    if (x < 0 || x >= 10 || y < 0 || y >= 10) return false; // Out of map
    const cell = this.grid[y][x];
    
    if (cell === CellType.WALL) return false;
    
    // If it's a rack, can only step on it if we want to interact
    // (Simplification: Consider Rack Full as obstacle unless it's our target)
    if (cell === CellType.RACK_FULL) {
      return !!this.targetPos && this.targetPos.x === x && this.targetPos.y === y;
    }
    return true;
  }
  
  // ==============================================================
  // CANDIDATE EXERCISE ZONE
  // ==============================================================
  
  /**
   * TODO :
   * This is the robot's "Brain". Called every 200ms.
   * * AVAILABLE DATA:
   * - this.amrPos (Current X,Y)
   * - this.targetPos (Goal X,Y)
   * - Helper: this.isWalkable(x, y) -> Returns true if cell is free (no wall, no obstacle)
   * * YOUR OBJECTIVES:
   * * 1. NAVIGATION: Move the robot towards the target.
   *    WARNING: There is a WALL at X=5! You must pass through holes at Y=2 or Y=7.
   * * 2. INTERACTION (State Machine):
   * - On RACK_FULL (if empty hands): Pick up pallet (holdingPallet = true) -> New target = OUTPUT (9,9).
   * - On OUTPUT (if holding pallet): Drop pallet (holdingPallet = false) -> Mission finished (target = null).
   * * 3. SURVIVAL (Bonus):
   * - Monitor this.battery. If critical, force return to CHARGER (0,0) and wait to charge is complete.
   */
  private tick() {
    // --- 0. Replenishment (DO NOT TOUCH) ---
    this.manageSupplies();

    // --- 1. WORLD PHYSICS (DO NOT TOUCH) ---
    // This part automatically manages the battery for you.
    const isAtCharger = this.amrPos.x === 0 && this.amrPos.y === 0;
    
    if (isAtCharger) {
      // RECHARGE: We want 10% every ~3 seconds
      if (this.battery < 100) {
        this.battery = Math.min(this.battery + 0.7, 100);
      }
    } else if (this.targetPos) {
      // DISCHARGE: It drops quickly (1% per tick) to test your reflexes!
      this.battery = Math.max(this.battery - 1.0, 0);
    }
    
    // Safety: If no mission, do nothing more (robot sleeps)
    if (!this.targetPos) return;
    
    
    // --- 2. YOUR ARTIFICIAL INTELLIGENCE (YOUR CODE HERE) ---
    // You have access to: this.amrPos, this.targetPos, this.grid
    // You can use the helper: this.isWalkable(x, y)
    // --------------------------------------------------------

    if (this.battery === 0) {
      return;
    }

    if (this.battery <= 15 && !isAtCharger) {
      this.targetPos = { x: 0, y: 0 };
    }

    const cell = this.grid[this.amrPos.y][this.amrPos.x];

    if (this.targetPos && this.amrPos.x === this.targetPos.x && this.amrPos.y === this.targetPos.y) {
      if (cell === CellType.RACK_FULL && !this.holdingPallet) {
        this.holdingPallet = true;
        this.grid[this.amrPos.y][this.amrPos.x] = CellType.RACK_EMPTY;
        this.targetPos = { x: 9, y: 9 };
        return;
      } else if (cell === CellType.OUTPUT && this.holdingPallet) {
        this.holdingPallet = false; 
        this.startMission();
        return;
      } else if (cell === CellType.CHARGER) {
        if (this.battery >= 99) {
          if (this.holdingPallet) {
            this.targetPos = { x: 9, y: 9 };
          } else {
            this.startMission();
          }
        }
        return;
      }
    }

    var leftCell = this.grid[this.amrPos.y][this.amrPos.x - 1];
    var rightCell = this.grid[this.amrPos.y][this.amrPos.x + 1];    
    if ((leftCell === CellType.WALL || (leftCell === CellType.RACK_FULL && this.holdingPallet)) && (this.targetPos.x < this.amrPos.x)) {
      var leftUpCellExists = this.amrPos.y - 1 >= 0;
      var leftDownCellExists = this.amrPos.y + 1 < this.gridSize;
      if (leftUpCellExists && leftDownCellExists) {
        var leftUpCell = this.grid[this.amrPos.y - 1][this.amrPos.x - 1];
        var leftDownCell = this.grid[this.amrPos.y + 1][this.amrPos.x - 1];

        if (leftUpCell === CellType.EMPTY) {
          this.amrPos.y -= 1;
          return;
        } else if (leftDownCell === CellType.EMPTY) {
          this.amrPos.y += 1;
          return;
        }
      }
      var isUpWalkable = this.isWalkable(this.amrPos.x, this.amrPos.y - 1);
      var isDownWalkable = this.isWalkable(this.amrPos.x, this.amrPos.y + 1);

      if (isUpWalkable) {
          this.amrPos.y -= 1;
          return;
        }
        else if (isDownWalkable) {
          this.amrPos.y += 1;
          return;
        }
      }


    if ((rightCell === CellType.WALL || (rightCell === CellType.RACK_FULL && this.holdingPallet)) && (this.targetPos.x > this.amrPos.x)) {
      var rightUpCellExists = this.amrPos.y - 1 >= 0;
      var rightDownCellExists = this.amrPos.y + 1 < this.gridSize;
      if (rightUpCellExists && rightDownCellExists) {
        var rightUpCell = this.grid[this.amrPos.y - 1][this.amrPos.x + 1];
        var rightDownCell = this.grid[this.amrPos.y + 1][this.amrPos.x + 1];
        
        if (rightDownCell === CellType.EMPTY) {
          this.amrPos.y += 1;
          return;
        } else if (rightUpCell === CellType.EMPTY) {
          this.amrPos.y -= 1;
          return;
        }
      }
      
      var isUpWalkable = this.isWalkable(this.amrPos.x, this.amrPos.y - 1);
      var isDownWalkable = this.isWalkable(this.amrPos.x, this.amrPos.y + 1);

      if (isUpWalkable) {
        this.amrPos.y -= 1;
        return;
      } else if (isDownWalkable) {
        this.amrPos.y += 1;
        return;
      }
    }
   
    // on se deplace vers la target en privilegiant l'axe X
    if (this.targetPos.x > this.amrPos.x && this.isWalkable(this.amrPos.x + 1, this.amrPos.y)) {
      this.amrPos.x += 1;
    } else if (this.targetPos.x < this.amrPos.x && this.isWalkable(this.amrPos.x - 1, this.amrPos.y)) {
      this.amrPos.x -= 1;
    } else if (this.targetPos.y > this.amrPos.y && this.isWalkable(this.amrPos.x, this.amrPos.y + 1)) {
      this.amrPos.y += 1;
    } else if (this.targetPos.y < this.amrPos.y && this.isWalkable(this.amrPos.x, this.amrPos.y - 1)) {
      this.amrPos.y -= 1;
    }

  }
}