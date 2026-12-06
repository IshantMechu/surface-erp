export type RoomShape = 'rectangle' | 'l_shape' | 'triangle' | 'circle';

export interface Dimensions {
  lengthFeet?: number;
  lengthInches?: number;
  widthFeet?: number;
  widthInches?: number;
  
  // For L-Shape
  lengthAFeet?: number;
  lengthAInches?: number;
  widthAFeet?: number;
  widthAInches?: number;
  lengthBFeet?: number;
  lengthBInches?: number;
  widthBFeet?: number;
  widthBInches?: number;

  // For Triangle
  baseFeet?: number;
  baseInches?: number;
  heightFeet?: number;
  heightInches?: number;

  // For Circle
  radiusFeet?: number;
  radiusInches?: number;
}

export interface Room {
  id: string;
  name: string;
  type: string; // 'bedroom' | 'living' | 'kitchen' | 'bathroom' | 'hallway' | 'office' | 'outdoor' | 'other'
  shape: RoomShape;
  dimensions: Dimensions;
  areaSqFt: number;
  materialId?: string;
  customPricePerSqFt?: number;
}

export interface Material {
  id: string;
  name: string;
  pricePerSqFt: number;
  wasteMargin: number; // e.g. 0.10 (10%)
}

export interface Project {
  id: string;
  name: string;
  rooms: Room[];
  createdAt: number;
}

// Convert feet and inches to decimal feet
export function toDecimalFeet(feet: number = 0, inches: number = 0): number {
  const f = Math.max(0, feet);
  const i = Math.max(0, inches);
  return f + i / 12;
}

// Format feet and inches to a nice string (e.g., 12' 6")
export function formatFeetInches(feet: number = 0, inches: number = 0): string {
  return `${feet}' ${inches}"`;
}

// Calculate area in square feet based on shape and dimensions
export function calculateArea(shape: RoomShape, dimensions: Dimensions): number {
  switch (shape) {
    case 'rectangle': {
      const l = toDecimalFeet(dimensions.lengthFeet, dimensions.lengthInches);
      const w = toDecimalFeet(dimensions.widthFeet, dimensions.widthInches);
      return l * w;
    }
    case 'l_shape': {
      const la = toDecimalFeet(dimensions.lengthAFeet, dimensions.lengthAInches);
      const wa = toDecimalFeet(dimensions.widthAFeet, dimensions.widthAInches);
      const lb = toDecimalFeet(dimensions.lengthBFeet, dimensions.lengthBInches);
      const wb = toDecimalFeet(dimensions.widthBFeet, dimensions.widthBInches);
      return (la * wa) + (lb * wb);
    }
    case 'triangle': {
      const b = toDecimalFeet(dimensions.baseFeet, dimensions.baseInches);
      const h = toDecimalFeet(dimensions.heightFeet, dimensions.heightInches);
      return 0.5 * b * h;
    }
    case 'circle': {
      const r = toDecimalFeet(dimensions.radiusFeet, dimensions.radiusInches);
      return Math.PI * r * r;
    }
    default:
      return 0;
  }
}

// Format square footage nicely
export function formatSqFt(area: number): string {
  return `${area.toFixed(2)} sqft`;
}

// Get display label and icon key for room types
export const ROOM_TYPES = [
  { id: 'living', label: 'Living Room', icon: 'home-outline' },
  { id: 'bedroom', label: 'Bedroom', icon: 'bed-outline' },
  { id: 'kitchen', label: 'Kitchen', icon: 'restaurant-outline' },
  { id: 'bathroom', label: 'Bathroom', icon: 'water-outline' },
  { id: 'hallway', label: 'Hallway', icon: 'git-commit-outline' },
  { id: 'office', label: 'Office', icon: 'briefcase-outline' },
  { id: 'outdoor', label: 'Outdoor/Patio', icon: 'leaf-outline' },
  { id: 'other', label: 'Other', icon: 'cube-outline' },
];

export function getRoomTypeIcon(typeId: string): string {
  const type = ROOM_TYPES.find(t => t.id === typeId);
  return type ? type.icon : 'cube-outline';
}

export function getRoomTypeLabel(typeId: string): string {
  const type = ROOM_TYPES.find(t => t.id === typeId);
  return type ? type.label : 'Room';
}

// Default materials list
export const DEFAULT_MATERIALS: Material[] = [
  { id: 'hardwood', name: 'Hardwood Flooring', pricePerSqFt: 8.50, wasteMargin: 0.10 },
  { id: 'carpet', name: 'Carpet', pricePerSqFt: 4.25, wasteMargin: 0.10 },
  { id: 'tiles', name: 'Ceramic Tiles', pricePerSqFt: 6.00, wasteMargin: 0.15 },
  { id: 'paint', name: 'Wall Paint (2 coats)', pricePerSqFt: 1.50, wasteMargin: 0.05 },
  { id: 'vinyl', name: 'LVP (Luxury Vinyl Planks)', pricePerSqFt: 4.50, wasteMargin: 0.08 },
  { id: 'none', name: 'No Material (Just Area)', pricePerSqFt: 0, wasteMargin: 0 },
];
