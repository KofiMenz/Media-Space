// Seed constants mirrored from the web app (src/data/billboards.js)

export const CITIES = ['Accra', 'Kumasi', 'Tema', 'Takoradi', 'Cape Coast'];

export const AREAS: Record<string, string[]> = {
  Accra: ['Osu', 'Airport Residential', 'Cantonments', 'East Legon', 'Spintex', 'Achimota', 'Labadi', 'Adabraka'],
  Kumasi: ['Adum', 'Asafo', 'Kejetia', 'Ahodwo', 'Kumasi Zongo', 'Tafo'],
  Tema: ['Community 1', 'Tema New Town', 'Adepa', 'Community 8', 'Lashibi'],
  Takoradi: ['Sekondi', 'Market Circle', 'Harbour Area', 'Tanokrom', 'Effia'],
  'Cape Coast': ['Pedu', 'Castle Road', 'Oguaa', 'Good Hope', 'Aqua Park'],
};

export const BOARD_TYPES = [
  { value: 'static', label: 'Static Billboard' },
  { value: 'digital', label: 'Digital / LED' },
  { value: 'mobile', label: 'Mobile Billboard' },
  { value: 'banner', label: 'Banner / Mesh' },
];

export const PERIODS = ['per month', 'per week', 'per campaign (2 weeks)', 'per day'];

// Approximate GPS coordinates [lat, lng] per city|area
export const AREA_COORDS: Record<string, [number, number]> = {
  'Accra|Osu': [5.5550, -0.19],
  'Accra|Airport Residential': [5.605, -0.17],
  'Accra|Cantonments': [5.585, -0.19],
  'Accra|East Legon': [5.65, -0.16],
  'Accra|Spintex': [5.62, -0.07],
  'Accra|Achimota': [5.675, -0.28],
  'Accra|Labadi': [5.54, -0.17],
  'Accra|Adabraka': [5.55, -0.2],
  'Kumasi|Adum': [6.688, -1.62],
  'Kumasi|Asafo': [6.68, -1.63],
  'Kumasi|Kejetia': [6.685, -1.615],
  'Kumasi|Ahodwo': [6.675, -1.635],
  'Kumasi|Kumasi Zongo': [6.69, -1.6],
  'Kumasi|Tafo': [6.74, -1.58],
  'Tema|Community 1': [5.675, -0.02],
  'Tema|Tema New Town': [5.69, -0.03],
  'Tema|Adepa': [5.71, 0.0],
  'Tema|Community 8': [5.7, 0.01],
  'Tema|Lashibi': [5.68, 0.02],
  'Takoradi|Sekondi': [4.93, -1.71],
  'Takoradi|Market Circle': [4.9, -1.75],
  'Takoradi|Harbour Area': [4.88, -1.77],
  'Takoradi|Tanokrom': [4.92, -1.7],
  'Takoradi|Effia': [4.85, -1.69],
  'Cape Coast|Pedu': [5.11, -1.25],
  'Cape Coast|Castle Road': [5.105, -1.245],
  'Cape Coast|Oguaa': [5.1, -1.24],
  'Cape Coast|Good Hope': [5.12, -1.26],
  'Cape Coast|Aqua Park': [5.09, -1.23],
};

// Pool of real photos assigned to boards that have no photo of their own.
export const BOARD_IMAGE_POOL = ['/boards/07.jpg', '/boards/13.jpg'];
