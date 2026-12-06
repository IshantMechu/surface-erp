import type { GraniteSlab, HistorySnapshot, TilesState } from './cloudSync';

export const ADMIN_PROFILE_ID = 'admin_user';

export const DUMMY_PROFILE_NAMES = [
  'Admin User',
  'Alex Morgan',
  'Jordan Lee',
  'Sam Rivera',
  'Casey Kim',
  'Taylor Brooks',
];

function formatDateLabel(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  let hours = date.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function makeSlab(id: string, name: string, lengthInches: number, widthInches: number): GraniteSlab {
  const areaSqFt = Math.floor(((lengthInches * widthInches) / 144) * 100) / 100;
  return { id, name, lengthInches, widthInches, areaSqFt };
}

function makeSnapshot(
  profileKey: string,
  suffix: string,
  daysAgo: number,
  hoursOffset: number,
  clientName: string,
  measurementId: string,
  slabs: GraniteSlab[],
  tilesState: TilesState
): HistorySnapshot {
  const dt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - hoursOffset * 60 * 60 * 1000);
  return {
    id: `record_${dt.getTime()}_${profileKey}_${suffix}`,
    granite_slabs: slabs,
    tiles_state: tilesState,
    savedAt: dt.toISOString(),
    formattedDate: formatDateLabel(dt),
    clientName,
    measurementId,
  };
}

export function buildDemoHistoryByProfile(): Record<string, HistorySnapshot[]> {
  return {
    admin_user: [
      makeSnapshot(
        'admin',
        '1',
        0,
        2,
        'Skyline Residences',
        'ERP-1042',
        [
          makeSlab('s1', 'Alaska White', 114, 34),
          makeSlab('s2', 'Alaska White', 98, 28),
          makeSlab('s3', 'Galaxy Black', 84, 30),
        ],
        {
          flooringRooms: [
            { id: 'r1', name: 'Main Lobby', lengthFeet: 22, widthFeet: 18 },
            { id: 'r2', name: 'Conference Suite', lengthFeet: 16, widthFeet: 14 },
          ],
          bathrooms: [{ id: 'b1', name: 'Lobby Washroom', lengthFeet: 8, widthFeet: 6, heightFeet: 9, wastage: true }],
        }
      ),
      makeSnapshot(
        'admin',
        '2',
        12,
        4,
        'Harborview Villas',
        'ERP-1018',
        [
          makeSlab('s4', 'Steel Grey', 108, 32),
          makeSlab('s5', 'Steel Grey', 102, 32),
        ],
        {
          flooringRooms: [{ id: 'r3', name: 'Living Area', lengthFeet: 20, widthFeet: 15 }],
          staircases: [{ id: 'st1', name: 'Main Staircase', stepsCount: 18 }],
        }
      ),
    ],
    alex_morgan: [
      makeSnapshot(
        'alex',
        '1',
        0,
        1,
        'Oakridge Apartments',
        'ERP-1045',
        [
          makeSlab('s6', 'Galaxy Black', 112, 36),
          makeSlab('s7', 'Galaxy Black', 110, 36),
          makeSlab('s8', 'Desert Brown', 78, 26),
        ],
        {
          flooringRooms: [
            { id: 'r4', name: 'Master Suite', lengthFeet: 15, widthFeet: 14 },
            { id: 'r5', name: 'Kitchen Deck', lengthFeet: 12, widthFeet: 10 },
          ],
          kitchens: [{ id: 'k1', name: 'Modular Kitchen', lengthFeet: 12, widthFeet: 10, heightFeet: 4 }],
        }
      ),
      makeSnapshot(
        'alex',
        '2',
        3,
        5,
        'Apex Commercial Tower',
        'ERP-1031',
        [
          makeSlab('s9', 'Statuario Quartz', 120, 42),
          makeSlab('s10', 'Statuario Quartz', 116, 40),
          makeSlab('s11', 'Pearl Black', 90, 28),
        ],
        {
          flooringRooms: [{ id: 'r6', name: 'Reception', lengthFeet: 24, widthFeet: 18 }],
          parkings: [{ id: 'p1', name: 'Front Porch', lengthFeet: 28, widthFeet: 14 }],
        }
      ),
      makeSnapshot(
        'alex',
        '3',
        34,
        2,
        'Cedar Park Bungalow',
        'ERP-0988',
        [
          makeSlab('s12', 'Alaska White', 106, 30),
          makeSlab('s13', 'Rajasthan Black', 88, 26),
        ],
        {
          flooringRooms: [{ id: 'r7', name: 'Dining Hall', lengthFeet: 16, widthFeet: 12 }],
        }
      ),
    ],
    jordan_lee: [
      makeSnapshot(
        'jordan',
        '1',
        1,
        3,
        'Crestline Penthouse',
        'ERP-1039',
        [
          makeSlab('s14', 'Imperial Red', 96, 32),
          makeSlab('s15', 'Imperial Red', 94, 30),
          makeSlab('s16', 'Alaska White', 110, 34),
        ],
        {
          flooringRooms: [
            { id: 'r8', name: 'Lounge', lengthFeet: 18, widthFeet: 16 },
            { id: 'r9', name: 'Foyer', lengthFeet: 10, widthFeet: 8 },
          ],
          bathrooms: [
            { id: 'b2', name: 'Guest Bath', lengthFeet: 7, widthFeet: 5, heightFeet: 8, wastage: true },
            { id: 'b3', name: 'Master Bath', lengthFeet: 9, widthFeet: 7, heightFeet: 9, wastage: true },
          ],
        }
      ),
      makeSnapshot(
        'jordan',
        '2',
        38,
        6,
        'Maplewood Clinic',
        'ERP-0975',
        [
          makeSlab('s17', 'Steel Grey', 115, 34),
          makeSlab('s18', 'Steel Grey', 112, 34),
        ],
        {
          flooringRooms: [{ id: 'r10', name: 'Waiting Bay', lengthFeet: 20, widthFeet: 14 }],
        }
      ),
    ],
    sam_rivera: [
      makeSnapshot(
        'sam',
        '1',
        2,
        4,
        'Horizon Studio',
        'ERP-1034',
        [
          makeSlab('s19', 'Statuario Quartz', 118, 38),
          makeSlab('s20', 'Desert Brown', 86, 28),
        ],
        {
          flooringRooms: [{ id: 'r11', name: 'Gallery Floor', lengthFeet: 26, widthFeet: 20 }],
          claddings: [{ id: 'c1', name: 'Facade Wall', lengthFeet: 18, heightFeet: 12 }],
        }
      ),
      makeSnapshot(
        'sam',
        '2',
        65,
        2,
        'Lakeside Resort',
        'ERP-0912',
        [
          makeSlab('s21', 'Galaxy Black', 120, 36),
          makeSlab('s22', 'Rajasthan Black', 100, 32),
          makeSlab('s23', 'Pearl Black', 94, 28),
        ],
        {
          flooringRooms: [{ id: 'r12', name: 'Pool Deck', lengthFeet: 30, widthFeet: 18 }],
        }
      ),
    ],
    casey_kim: [
      makeSnapshot(
        'casey',
        '1',
        4,
        1,
        'Greenfield Homes',
        'ERP-1027',
        [
          makeSlab('s24', 'Desert Brown', 102, 30),
          makeSlab('s25', 'Alaska White', 90, 28),
        ],
        {
          flooringRooms: [{ id: 'r13', name: 'Bedroom 1', lengthFeet: 14, widthFeet: 12 }],
          kitchens: [{ id: 'k2', name: 'Pantry', lengthFeet: 10, widthFeet: 8, heightFeet: 4 }],
        }
      ),
    ],
    taylor_brooks: [
      makeSnapshot(
        'taylor',
        '1',
        0,
        3,
        'Summit Corporate Park',
        'ERP-1044',
        [
          makeSlab('s26', 'Steel Grey', 116, 36),
          makeSlab('s27', 'Imperial Red', 84, 28),
        ],
        {
          flooringRooms: [{ id: 'r14', name: 'Atrium', lengthFeet: 25, widthFeet: 22 }],
          staircases: [{ id: 'st2', name: 'Atrium Stairs', stepsCount: 22 }],
        }
      ),
    ],
  };
}
