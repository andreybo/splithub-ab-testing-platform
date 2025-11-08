// Map of ISO 3166-1 alpha-2 country codes to full country names
// Used to match country codes in statistics with country names in GeoJSON
export const countryCodeToName = {
  // Special territories and regions that appear in GeoJSON but don't have standard ISO codes
  '-99': 'Clipperton Island',
  XC: 'Clipperton Island',
  XP: 'Spratly Islands',
  XB: 'Bajo Nuevo Bank (Petrel Is.)',
  XA: 'Ashmore and Cartier Islands',
  XM: 'Macao S.A.R',
  XR: 'Scarborough Reef',
  XS: 'Serranilla Bank',
  // Standard ISO codes
  AF: 'Afghanistan',
  AX: 'Åland Islands',
  AL: 'Albania',
  DZ: 'Algeria',
  AS: 'American Samoa',
  AD: 'Andorra',
  AO: 'Angola',
  AI: 'Anguilla',
  AQ: 'Antarctica',
  AG: 'Antigua and Barbuda',
  AR: 'Argentina',
  AM: 'Armenia',
  AW: 'Aruba',
  AU: 'Australia',
  AT: 'Austria',
  AZ: 'Azerbaijan',
  BS: 'Bahamas',
  BH: 'Bahrain',
  BD: 'Bangladesh',
  BB: 'Barbados',
  BY: 'Belarus',
  BE: 'Belgium',
  BZ: 'Belize',
  BJ: 'Benin',
  BM: 'Bermuda',
  BT: 'Bhutan',
  BO: 'Bolivia (Plurinational State of)',
  BQ: 'Bonaire, Sint Eustatius and Saba',
  BA: 'Bosnia and Herzegovina',
  BW: 'Botswana',
  BV: 'Bouvet Island',
  BR: 'Brazil',
  IO: 'British Indian Ocean Territory',
  BN: 'Brunei Darussalam',
  BG: 'Bulgaria',
  BF: 'Burkina Faso',
  BI: 'Burundi',
  CV: 'Cabo Verde',
  KH: 'Cambodia',
  CM: 'Cameroon',
  CA: 'Canada',
  KY: 'Cayman Islands',
  CF: 'Central African Republic',
  TD: 'Chad',
  CL: 'Chile',
  CN: 'China',
  CX: 'Christmas Island',
  CC: 'Cocos (Keeling) Islands',
  CO: 'Colombia',
  KM: 'Comoros',
  CG: 'Congo',
  CD: 'Congo, Democratic Republic of the',
  CK: 'Cook Islands',
  CR: 'Costa Rica',
  CI: "Côte d'Ivoire",
  HR: 'Croatia',
  CU: 'Cuba',
  CW: 'Curaçao',
  CY: 'Cyprus',
  CZ: 'Czechia',
  DK: 'Denmark',
  DJ: 'Djibouti',
  DM: 'Dominica',
  DO: 'Dominican Republic',
  EC: 'Ecuador',
  EG: 'Egypt',
  SV: 'El Salvador',
  GQ: 'Equatorial Guinea',
  ER: 'Eritrea',
  EE: 'Estonia',
  SZ: 'Eswatini',
  ET: 'Ethiopia',
  FK: 'Falkland Islands (Malvinas)',
  FO: 'Faroe Islands',
  FJ: 'Fiji',
  FI: 'Finland',
  FR: 'France',
  GF: 'French Guiana',
  PF: 'French Polynesia',
  TF: 'French Southern Territories',
  GA: 'Gabon',
  GM: 'Gambia',
  GE: 'Georgia',
  DE: 'Germany',
  GH: 'Ghana',
  GI: 'Gibraltar',
  GR: 'Greece',
  GL: 'Greenland',
  GD: 'Grenada',
  GP: 'Guadeloupe',
  GU: 'Guam',
  GT: 'Guatemala',
  GG: 'Guernsey',
  GN: 'Guinea',
  GW: 'Guinea-Bissau',
  GY: 'Guyana',
  HT: 'Haiti',
  HM: 'Heard Island and McDonald Islands',
  VA: 'Holy See',
  HN: 'Honduras',
  HK: 'Hong Kong',
  HU: 'Hungary',
  IS: 'Iceland',
  IN: 'India',
  ID: 'Indonesia',
  IR: 'Iran (Islamic Republic of)',
  IQ: 'Iraq',
  IE: 'Ireland',
  IM: 'Isle of Man',
  IL: 'Israel',
  IT: 'Italy',
  JM: 'Jamaica',
  JP: 'Japan',
  JE: 'Jersey',
  JO: 'Jordan',
  KZ: 'Kazakhstan',
  KE: 'Kenya',
  KI: 'Kiribati',
  KP: "Korea (Democratic People's Republic of)",
  KR: 'Korea, Republic of',
  KW: 'Kuwait',
  KG: 'Kyrgyzstan',
  LA: "Lao People's Democratic Republic",
  LV: 'Latvia',
  LB: 'Lebanon',
  LS: 'Lesotho',
  LR: 'Liberia',
  LY: 'Libya',
  LI: 'Liechtenstein',
  LT: 'Lithuania',
  LU: 'Luxembourg',
  MO: 'Macao',
  MG: 'Madagascar',
  MW: 'Malawi',
  MY: 'Malaysia',
  MV: 'Maldives',
  ML: 'Mali',
  MT: 'Malta',
  MH: 'Marshall Islands',
  MQ: 'Martinique',
  MR: 'Mauritania',
  MU: 'Mauritius',
  YT: 'Mayotte',
  MX: 'Mexico',
  FM: 'Micronesia (Federated States of)',
  MD: 'Moldova, Republic of',
  MC: 'Monaco',
  MN: 'Mongolia',
  ME: 'Montenegro',
  MS: 'Montserrat',
  MA: 'Morocco',
  MZ: 'Mozambique',
  MM: 'Myanmar',
  NA: 'Namibia',
  NR: 'Nauru',
  NP: 'Nepal',
  NL: 'Netherlands',
  NC: 'New Caledonia',
  NZ: 'New Zealand',
  NI: 'Nicaragua',
  NE: 'Niger',
  NG: 'Nigeria',
  NU: 'Niue',
  NF: 'Norfolk Island',
  MK: 'North Macedonia',
  MP: 'Northern Mariana Islands',
  NO: 'Norway',
  OM: 'Oman',
  PK: 'Pakistan',
  PW: 'Palau',
  PS: 'Palestine, State of',
  PA: 'Panama',
  PG: 'Papua New Guinea',
  PY: 'Paraguay',
  PE: 'Peru',
  PH: 'Philippines',
  PN: 'Pitcairn',
  PL: 'Poland',
  PT: 'Portugal',
  PR: 'Puerto Rico',
  QA: 'Qatar',
  RE: 'Réunion',
  RO: 'Romania',
  RU: 'Russian Federation',
  RW: 'Rwanda',
  BL: 'Saint Barthélemy',
  SH: 'Saint Helena, Ascension and Tristan da Cunha',
  KN: 'Saint Kitts and Nevis',
  LC: 'Saint Lucia',
  MF: 'Saint Martin (French part)',
  PM: 'Saint Pierre and Miquelon',
  VC: 'Saint Vincent and the Grenadines',
  WS: 'Samoa',
  SM: 'San Marino',
  ST: 'Sao Tome and Principe',
  SA: 'Saudi Arabia',
  SN: 'Senegal',
  RS: 'Serbia',
  SC: 'Seychelles',
  SL: 'Sierra Leone',
  SG: 'Singapore',
  SX: 'Sint Maarten (Dutch part)',
  SK: 'Slovakia',
  SI: 'Slovenia',
  SB: 'Solomon Islands',
  SO: 'Somalia',
  ZA: 'South Africa',
  GS: 'South Georgia and the South Sandwich Islands',
  SS: 'South Sudan',
  ES: 'Spain',
  LK: 'Sri Lanka',
  SD: 'Sudan',
  SR: 'Suriname',
  SJ: 'Svalbard and Jan Mayen',
  SE: 'Sweden',
  CH: 'Switzerland',
  SY: 'Syrian Arab Republic',
  TW: 'Taiwan, Province of China',
  TJ: 'Tajikistan',
  TZ: 'Tanzania, United Republic of',
  TH: 'Thailand',
  TL: 'Timor-Leste',
  TG: 'Togo',
  TK: 'Tokelau',
  TO: 'Tonga',
  TT: 'Trinidad and Tobago',
  TN: 'Tunisia',
  TR: 'Turkey',
  TM: 'Turkmenistan',
  TC: 'Turks and Caicos Islands',
  TV: 'Tuvalu',
  UG: 'Uganda',
  UA: 'Ukraine',
  AE: 'United Arab Emirates',
  GB: 'United Kingdom of Great Britain and Northern Ireland',
  UM: 'United States Minor Outlying Islands',
  US: 'United States of America',
  UY: 'Uruguay',
  UZ: 'Uzbekistan',
  VU: 'Vanuatu',
  VE: 'Venezuela (Bolivarian Republic of)',
  VN: 'Viet Nam',
  VG: 'Virgin Islands (British)',
  VI: 'Virgin Islands (U.S.)',
  WF: 'Wallis and Futuna',
  EH: 'Western Sahara',
  YE: 'Yemen',
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
};

// Function to get a country name from a country code
export const getCountryName = (countryCode: string): string => {
  // Normalize to uppercase
  const normalizedCode = countryCode.toUpperCase();

  // Return the mapped name or the original code if not found
  return countryCodeToName[normalizedCode] || countryCode;
};

// Map for normalizing country names to match GeoJSON format
// This helps resolve mismatches between country names in our data and GeoJSON
export const normalizeCountryName = (countryName: string): string => {
  if (!countryName) return countryName;

  // Mapping for countries with known format differences
  const countryNameMap: Record<string, string> = {
    // Fix for the specific countries mentioned in the error logs
    'Sri Lanka': 'Sri Lanka',
    Curaçao: 'Curacao', // Remove diacritics
    Aruba: 'Aruba',
    // Add more mappings as needed for other countries with format differences
    "Côte d'Ivoire": 'Ivory Coast',
    'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom',
    'United States of America': 'United States',
    'Russian Federation': 'Russia',
    'Bolivia (Plurinational State of)': 'Bolivia',
    'Venezuela (Bolivarian Republic of)': 'Venezuela',
    'Iran (Islamic Republic of)': 'Iran',
    'Tanzania, United Republic of': 'Tanzania',
    'Congo, Democratic Republic of the': 'Democratic Republic of the Congo',
    'Viet Nam': 'Vietnam',
    'Korea, Republic of': 'South Korea',
    'Taiwan, Province of China': 'Taiwan',
    "Lao People's Democratic Republic": 'Laos',
    'Moldova, Republic of': 'Moldova',
    'Syrian Arab Republic': 'Syria',
    'Brunei Darussalam': 'Brunei',
  };

  return countryNameMap[countryName] || countryName;
};

// Function to get all countries as sorted select options
export const getAllCountryOptions = () => {
  return Object.entries(countryCodeToName)
    .map(([code, name]) => ({
      value: code,
      label: name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
};

// Function to get popular countries for quick selection
export const getPopularCountryOptions = () => {
  const popularCodes = [
    'US',
    'GB',
    'CA',
    'AU',
    'DE',
    'FR',
    'ES',
    'IT',
    'NL',
    'BR',
    'MX',
    'IN',
    'JP',
    'CN',
    'RU',
    'KR',
    'SE',
    'NO',
    'DK',
    'FI',
  ];

  return popularCodes.map(code => ({
    value: code,
    label: countryCodeToName[code] || code,
  }));
};

// Function to get normalized country name for GeoJSON matching
export const getGeoJSONCountryName = (countryName: string): string => {
  return normalizeCountryName(countryName);
};

// Country coordinates (capital cities) for map display
export const countryCoordinates = {
  AF: [34.5553, 69.2075], // Afghanistan - Kabul
  AL: [41.3275, 19.8187], // Albania - Tirana
  DZ: [36.7638, 3.0588], // Algeria - Algiers
  AD: [42.5063, 1.5218], // Andorra - Andorra la Vella
  AO: [-8.8390, 13.2894], // Angola - Luanda
  AR: [-34.6118, -58.3960], // Argentina - Buenos Aires
  AM: [40.1792, 44.4991], // Armenia - Yerevan
  AU: [-35.2809, 149.1300], // Australia - Canberra
  AT: [48.2085, 16.3721], // Austria - Vienna
  AZ: [40.4093, 49.8671], // Azerbaijan - Baku
  BH: [26.0667, 50.5577], // Bahrain - Manama
  BD: [23.8103, 90.4125], // Bangladesh - Dhaka
  BY: [53.9006, 27.5590], // Belarus - Minsk
  BE: [50.8503, 4.3517], // Belgium - Brussels
  BZ: [17.2510, -88.7590], // Belize - Belmopan
  BJ: [6.4969, 2.6128], // Benin - Porto-Novo
  BT: [27.4728, 89.6390], // Bhutan - Thimphu
  BO: [-16.2902, -63.5887], // Bolivia - Sucre
  BA: [43.8563, 18.4131], // Bosnia and Herzegovina - Sarajevo
  BW: [-24.6282, 25.9231], // Botswana - Gaborone
  BR: [-15.8267, -47.9218], // Brazil - Brasília
  BN: [4.9031, 114.9398], // Brunei - Bandar Seri Begawan
  BG: [42.7339, 23.3225], // Bulgaria - Sofia
  BF: [12.2383, -1.5616], // Burkina Faso - Ouagadougou
  BI: [-3.3731, 29.9189], // Burundi - Gitega
  KH: [11.5449, 104.8922], // Cambodia - Phnom Penh
  CM: [3.8480, 11.5021], // Cameroon - Yaoundé
  CA: [45.4215, -75.6919], // Canada - Ottawa
  CF: [4.4061, 18.5581], // Central African Republic - Bangui
  TD: [12.1348, 15.0557], // Chad - N'Djamena
  CL: [-33.4489, -70.6693], // Chile - Santiago
  CN: [39.9042, 116.4074], // China - Beijing
  CO: [4.7110, -74.0721], // Colombia - Bogotá
  KM: [-11.6455, 43.3333], // Comoros - Moroni
  CG: [-4.2634, 15.2429], // Congo - Brazzaville
  CR: [9.7489, -83.7534], // Costa Rica - San José
  HR: [45.1000, 15.2000], // Croatia - Zagreb
  CU: [23.1136, -82.3666], // Cuba - Havana
  CY: [35.1856, 33.3823], // Cyprus - Nicosia
  CZ: [50.0755, 14.4378], // Czech Republic - Prague
  DK: [55.6761, 12.5683], // Denmark - Copenhagen
  DJ: [11.8251, 42.5903], // Djibouti - Djibouti
  DO: [18.4861, -69.9312], // Dominican Republic - Santo Domingo
  EC: [-0.1807, -78.4678], // Ecuador - Quito
  EG: [30.0444, 31.2357], // Egypt - Cairo
  SV: [13.6929, -89.2182], // El Salvador - San Salvador
  GQ: [3.7557, 8.7821], // Equatorial Guinea - Malabo
  ER: [15.3229, 38.9251], // Eritrea - Asmara
  EE: [59.4370, 24.7536], // Estonia - Tallinn
  ET: [9.1450, 40.4897], // Ethiopia - Addis Ababa
  FJ: [-18.1248, 178.4501], // Fiji - Suva
  FI: [60.1699, 24.9384], // Finland - Helsinki
  FR: [48.8566, 2.3522], // France - Paris
  GA: [0.4162, 9.4673], // Gabon - Libreville
  GM: [13.4432, -15.3101], // Gambia - Banjul
  GE: [41.7151, 44.8271], // Georgia - Tbilisi
  DE: [52.5200, 13.4050], // Germany - Berlin
  GH: [5.6037, -0.1870], // Ghana - Accra
  GR: [37.9838, 23.7275], // Greece - Athens
  GT: [14.6349, -90.5069], // Guatemala - Guatemala City
  GN: [9.6412, -13.5784], // Guinea - Conakry
  GW: [11.8037, -15.1804], // Guinea-Bissau - Bissau
  GY: [6.8013, -58.1551], // Guyana - Georgetown
  HT: [18.5944, -72.3074], // Haiti - Port-au-Prince
  HN: [14.0723, -87.1921], // Honduras - Tegucigalpa
  HU: [47.4979, 19.0402], // Hungary - Budapest
  IS: [64.1466, -21.9426], // Iceland - Reykjavik
  IN: [28.6139, 77.2090], // India - New Delhi
  ID: [-6.2088, 106.8456], // Indonesia - Jakarta
  IR: [35.6892, 51.3890], // Iran - Tehran
  IQ: [33.3152, 44.3661], // Iraq - Baghdad
  IE: [53.3498, -6.2603], // Ireland - Dublin
  IL: [31.7683, 35.2137], // Israel - Jerusalem
  IT: [41.9028, 12.4964], // Italy - Rome
  JM: [17.9712, -76.7936], // Jamaica - Kingston
  JP: [35.6762, 139.6503], // Japan - Tokyo
  JO: [31.9454, 35.9284], // Jordan - Amman
  KZ: [51.1694, 71.4491], // Kazakhstan - Nur-Sultan
  KE: [-1.2921, 36.8219], // Kenya - Nairobi
  KI: [-3.3704, -168.7340], // Kiribati - Tarawa
  KW: [29.3117, 47.4818], // Kuwait - Kuwait City
  KG: [42.8746, 74.5698], // Kyrgyzstan - Bishkek
  LA: [17.9757, 102.6331], // Laos - Vientiane
  LV: [56.9496, 24.1052], // Latvia - Riga
  LB: [33.8869, 35.5131], // Lebanon - Beirut
  LS: [-29.3103, 27.4827], // Lesotho - Maseru
  LR: [6.2907, -10.7605], // Liberia - Monrovia
  LY: [32.8872, 13.1913], // Libya - Tripoli
  LT: [54.6872, 25.2797], // Lithuania - Vilnius
  LU: [49.6117, 6.1319], // Luxembourg - Luxembourg
  MG: [-18.8792, 47.5079], // Madagascar - Antananarivo
  MW: [-13.9626, 33.7741], // Malawi - Lilongwe
  MY: [3.1390, 101.6869], // Malaysia - Kuala Lumpur
  MV: [4.1755, 73.5093], // Maldives - Malé
  ML: [12.6392, -8.0029], // Mali - Bamako
  MT: [35.8989, 14.5146], // Malta - Valletta
  MH: [7.1315, 171.1845], // Marshall Islands - Majuro
  MR: [18.0735, -15.9582], // Mauritania - Nouakchott
  MU: [-20.1609, 57.5012], // Mauritius - Port Louis
  MX: [19.4326, -99.1332], // Mexico - Mexico City
  FM: [6.9248, 158.1611], // Micronesia - Palikir
  MD: [47.0105, 28.8638], // Moldova - Chișinău
  MC: [43.7384, 7.4246], // Monaco - Monaco
  MN: [47.8864, 106.9057], // Mongolia - Ulaanbaatar
  ME: [42.7087, 19.3744], // Montenegro - Podgorica
  MA: [34.0209, -6.8416], // Morocco - Rabat
  MZ: [-25.9692, 32.5732], // Mozambique - Maputo
  MM: [19.7633, 96.0785], // Myanmar - Naypyidaw
  NA: [-22.9576, 18.4904], // Namibia - Windhoek
  NR: [-0.5228, 166.9315], // Nauru - Yaren
  NP: [27.7172, 85.3240], // Nepal - Kathmandu
  NL: [52.3676, 4.9041], // Netherlands - Amsterdam
  NZ: [-41.2865, 174.7762], // New Zealand - Wellington
  NI: [12.1150, -86.2362], // Nicaragua - Managua
  NE: [13.5116, 2.1254], // Niger - Niamey
  NG: [9.0579, 7.4951], // Nigeria - Abuja
  KP: [39.0392, 125.7625], // North Korea - Pyongyang
  MK: [41.9973, 21.4280], // North Macedonia - Skopje
  NO: [59.9139, 10.7522], // Norway - Oslo
  OM: [23.5859, 58.4059], // Oman - Muscat
  PK: [33.6844, 73.0479], // Pakistan - Islamabad
  PW: [7.5000, 134.6242], // Palau - Ngerulmud
  PA: [8.5380, -80.7821], // Panama - Panama City
  PG: [-9.4438, 147.1803], // Papua New Guinea - Port Moresby
  PY: [-25.2637, -57.5759], // Paraguay - Asunción
  PE: [-12.0464, -77.0428], // Peru - Lima
  PH: [14.5995, 120.9842], // Philippines - Manila
  PL: [52.2297, 21.0122], // Poland - Warsaw
  PT: [38.7223, -9.1393], // Portugal - Lisbon
  QA: [25.3548, 51.1839], // Qatar - Doha
  RO: [44.4268, 26.1025], // Romania - Bucharest
  RU: [55.7558, 37.6173], // Russia - Moscow
  RW: [-1.9441, 30.0619], // Rwanda - Kigali
  WS: [-13.7590, -172.1046], // Samoa - Apia
  SM: [43.9424, 12.4578], // San Marino - San Marino
  SA: [24.7136, 46.6753], // Saudi Arabia - Riyadh
  SN: [14.7167, -17.4677], // Senegal - Dakar
  RS: [44.7866, 20.4489], // Serbia - Belgrade
  SC: [-4.6796, 55.4920], // Seychelles - Victoria
  SL: [8.4657, -13.2317], // Sierra Leone - Freetown
  SG: [1.3521, 103.8198], // Singapore - Singapore
  SK: [48.1486, 17.1077], // Slovakia - Bratislava
  SI: [46.0569, 14.5058], // Slovenia - Ljubljana
  SB: [-9.4280, 159.9729], // Solomon Islands - Honiara
  SO: [2.0469, 45.3182], // Somalia - Mogadishu
  ZA: [-25.7479, 28.2293], // South Africa - Pretoria
  KR: [37.5665, 126.9780], // South Korea - Seoul
  SS: [4.8594, 31.5713], // South Sudan - Juba
  ES: [40.4168, -3.7038], // Spain - Madrid
  LK: [6.9271, 79.8612], // Sri Lanka - Colombo
  SD: [15.5007, 32.5599], // Sudan - Khartoum
  SR: [5.8520, -55.2038], // Suriname - Paramaribo
  SE: [59.3293, 18.0686], // Sweden - Stockholm
  CH: [46.9481, 7.4474], // Switzerland - Bern
  SY: [33.5138, 36.2765], // Syria - Damascus
  TW: [25.0330, 121.5654], // Taiwan - Taipei
  TJ: [38.5598, 68.7870], // Tajikistan - Dushanbe
  TZ: [-6.7924, 39.2083], // Tanzania - Dodoma
  TH: [13.7563, 100.5018], // Thailand - Bangkok
  TG: [6.1375, 1.2123], // Togo - Lomé
  TO: [-21.1789, -175.1982], // Tonga - Nuku'alofa
  TT: [10.6918, -61.2225], // Trinidad and Tobago - Port of Spain
  TN: [36.8065, 10.1815], // Tunisia - Tunis
  TR: [39.9334, 32.8597], // Turkey - Ankara
  TM: [37.9601, 58.3261], // Turkmenistan - Ashgabat
  TV: [-8.5243, 179.1942], // Tuvalu - Funafuti
  UG: [0.3476, 32.5825], // Uganda - Kampala
  UA: [50.4501, 30.5234], // Ukraine - Kyiv
  AE: [24.2990, 54.6974], // UAE - Abu Dhabi
  GB: [51.5074, -0.1278], // United Kingdom - London
  US: [38.9072, -77.0369], // United States - Washington DC
  UY: [-34.9011, -56.1645], // Uruguay - Montevideo
  UZ: [41.2995, 69.2401], // Uzbekistan - Tashkent
  VU: [-17.7334, 168.3273], // Vanuatu - Port Vila
  VE: [10.4806, -66.9036], // Venezuela - Caracas
  VN: [21.0285, 105.8542], // Vietnam - Hanoi
  YE: [15.3694, 44.1910], // Yemen - Sana'a
  ZM: [-15.3875, 28.3228], // Zambia - Lusaka
  ZW: [-17.8252, 31.0335], // Zimbabwe - Harare
};

// Function to get country coordinates
export const getCountryCoordinates = (countryCode: string): [number, number] | null => {
  const normalizedCode = countryCode.toUpperCase();
  return countryCoordinates[normalizedCode] || null;
};
