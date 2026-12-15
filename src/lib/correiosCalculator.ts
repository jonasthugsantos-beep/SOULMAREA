import type { ShippingQuote } from '../types';

export const DEFAULT_ORIGIN_CEP = '01001000';

interface CepZoneInfo {
  uf: string;
  region: 'SP_CAP' | 'SP_INT' | 'SE' | 'S' | 'NE' | 'CO' | 'N';
  lat: number;
  lng: number;
  isMetro: boolean;
}

function getZoneFromCep(cleanCep: string): CepZoneInfo {
  const prefix2 = Number(cleanCep.slice(0, 2));

  // Grande São Paulo (01-09)
  if (prefix2 >= 1 && prefix2 <= 9) {
    return { uf: 'SP', region: 'SP_CAP', lat: -23.55, lng: -46.63, isMetro: true };
  }
  // Interior SP (11-19)
  if (prefix2 >= 11 && prefix2 <= 19) {
    return { uf: 'SP', region: 'SP_INT', lat: -22.9, lng: -47.06, isMetro: false };
  }
  // Rio de Janeiro (20-23 metro, 24-28 interior)
  if (prefix2 >= 20 && prefix2 <= 28) {
    return {
      uf: 'RJ',
      region: 'SE',
      lat: -22.91,
      lng: -43.17,
      isMetro: prefix2 <= 24,
    };
  }
  // Espírito Santo (29)
  if (prefix2 === 29) {
    return { uf: 'ES', region: 'SE', lat: -20.32, lng: -40.34, isMetro: true };
  }
  // Minas Gerais (30-31 BH, 32-39 interior)
  if (prefix2 >= 30 && prefix2 <= 39) {
    return {
      uf: 'MG',
      region: 'SE',
      lat: -19.92,
      lng: -43.94,
      isMetro: prefix2 <= 32,
    };
  }
  // Bahia (40-48)
  if (prefix2 >= 40 && prefix2 <= 48) {
    return {
      uf: 'BA',
      region: 'NE',
      lat: -12.97,
      lng: -38.5,
      isMetro: prefix2 <= 42,
    };
  }
  // Sergipe (49)
  if (prefix2 === 49) {
    return { uf: 'SE', region: 'NE', lat: -10.95, lng: -37.07, isMetro: true };
  }
  // Pernambuco (50-56)
  if (prefix2 >= 50 && prefix2 <= 56) {
    return {
      uf: 'PE',
      region: 'NE',
      lat: -8.05,
      lng: -34.88,
      isMetro: prefix2 <= 54,
    };
  }
  // Alagoas (57)
  if (prefix2 === 57) {
    return { uf: 'AL', region: 'NE', lat: -9.67, lng: -35.74, isMetro: true };
  }
  // Paraíba (58)
  if (prefix2 === 58) {
    return { uf: 'PB', region: 'NE', lat: -7.12, lng: -34.86, isMetro: true };
  }
  // Rio Grande do Norte (59)
  if (prefix2 === 59) {
    return { uf: 'RN', region: 'NE', lat: -5.79, lng: -35.21, isMetro: true };
  }
  // Ceará (60-63)
  if (prefix2 >= 60 && prefix2 <= 63) {
    return {
      uf: 'CE',
      region: 'NE',
      lat: -3.73,
      lng: -38.52,
      isMetro: prefix2 <= 61,
    };
  }
  // Piauí (64)
  if (prefix2 === 64) {
    return { uf: 'PI', region: 'NE', lat: -5.09, lng: -42.8, isMetro: false };
  }
  // Maranhão (65)
  if (prefix2 === 65) {
    return { uf: 'MA', region: 'NE', lat: -2.53, lng: -44.3, isMetro: false };
  }
  // Pará (66-68) & Amapá (689)
  if (prefix2 >= 66 && prefix2 <= 68) {
    const prefix3 = Number(cleanCep.slice(0, 3));
    if (prefix3 === 689) {
      return { uf: 'AP', region: 'N', lat: 0.03, lng: -51.07, isMetro: false };
    }
    return {
      uf: 'PA',
      region: 'N',
      lat: -1.46,
      lng: -48.5,
      isMetro: prefix2 === 66,
    };
  }
  // Amazonas / Roraima / Acre / Rondônia (69)
  if (prefix2 === 69) {
    const prefix3 = Number(cleanCep.slice(0, 3));
    if (prefix3 === 693) {
      return { uf: 'RR', region: 'N', lat: 2.82, lng: -60.67, isMetro: false };
    }
    if (prefix3 === 699) {
      return { uf: 'AC', region: 'N', lat: -9.97, lng: -67.81, isMetro: false };
    }
    return { uf: 'AM', region: 'N', lat: -3.12, lng: -60.02, isMetro: prefix3 <= 691 };
  }
  // DF (70-73) & GO (74-76) & TO (77)
  if (prefix2 >= 70 && prefix2 <= 73) {
    return { uf: 'DF', region: 'CO', lat: -15.79, lng: -47.88, isMetro: true };
  }
  if (prefix2 >= 74 && prefix2 <= 76) {
    const prefix3 = Number(cleanCep.slice(0, 3));
    if (prefix3 >= 768 && prefix3 <= 769) {
      return { uf: 'RO', region: 'N', lat: -8.76, lng: -63.9, isMetro: false };
    }
    return { uf: 'GO', region: 'CO', lat: -16.68, lng: -49.26, isMetro: prefix2 === 74 };
  }
  if (prefix2 === 77) {
    return { uf: 'TO', region: 'N', lat: -10.18, lng: -48.33, isMetro: false };
  }
  // Mato Grosso (78)
  if (prefix2 === 78) {
    return { uf: 'MT', region: 'CO', lat: -15.6, lng: -56.1, isMetro: false };
  }
  // Mato Grosso do Sul (79)
  if (prefix2 === 79) {
    return { uf: 'MS', region: 'CO', lat: -20.47, lng: -54.62, isMetro: false };
  }
  // Paraná (80-87)
  if (prefix2 >= 80 && prefix2 <= 87) {
    return {
      uf: 'PR',
      region: 'S',
      lat: -25.43,
      lng: -49.27,
      isMetro: prefix2 <= 83,
    };
  }
  // Santa Catarina (88-89)
  if (prefix2 >= 88 && prefix2 <= 89) {
    return {
      uf: 'SC',
      region: 'S',
      lat: -27.59,
      lng: -48.55,
      isMetro: prefix2 === 88,
    };
  }
  // Rio Grande do Sul (90-99)
  return {
    uf: 'RS',
    region: 'S',
    lat: -30.03,
    lng: -51.23,
    isMetro: prefix2 <= 94,
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isValidBrazilianCep(cep: string): boolean {
  const clean = cep.replace(/\D/g, '');
  return /^\d{8}$/.test(clean) && clean !== '00000000';
}

export function calculateCorreiosQuotes(params: {
  destinationCep: string;
  originCep?: string;
  itemsCount?: number;
  subtotal?: number;
  pacEnabled?: boolean;
  sedexEnabled?: boolean;
}): ShippingQuote[] {
  const cleanDest = params.destinationCep.replace(/\D/g, '');
  if (!isValidBrazilianCep(cleanDest)) {
    return [];
  }

  const rawOrig = (params.originCep || '').replace(/\D/g, '');
  const cleanOrig = isValidBrazilianCep(rawOrig) ? rawOrig : DEFAULT_ORIGIN_CEP;

  const origZone = getZoneFromCep(cleanOrig);
  const destZone = getZoneFromCep(cleanDest);

  const samePrefix3 = cleanOrig.slice(0, 3) === cleanDest.slice(0, 3);
  const sameUf = origZone.uf === destZone.uf;
  const distanceKm = samePrefix3
    ? 12
    : haversineKm(origZone.lat, origZone.lng, destZone.lat, destZone.lng);

  const qty = Math.max(1, Math.min(40, Math.round(Number(params.itemsCount) || 1)));
  // Peças de moda praia ~320g cada + caixa/embalagem editorial 160g
  const weightKg = Number((qty * 0.32 + 0.16).toFixed(2));
  const extraHalfKg = Math.max(0, Math.ceil((weightKg - 0.5) / 0.5));

  // Seguro Ad Valorem Correios (1% sobre excedente acima de R$ 50, teto R$ 18)
  const subtotal = Math.max(0, Number(params.subtotal) || 0);
  const adValorem = Math.min(18, Math.max(0, (subtotal - 50) * 0.008));

  const interiorSurchargePac = destZone.isMetro ? 0 : 3.4;
  const interiorSurchargeSedex = destZone.isMetro ? 0 : 5.2;
  const interiorDaysExtra = destZone.isMetro ? 0 : 1;

  let pacBase: number;
  let pacStep: number;
  let pacDays: number;

  let sedexBase: number;
  let sedexStep: number;
  let sedexDays: number;

  if (samePrefix3 || (distanceKm < 65 && origZone.region === destZone.region)) {
    // Mesma cidade / região metropolitana imediata
    pacBase = 18.9;
    pacStep = 1.8;
    pacDays = 3;
    sedexBase = 21.9;
    sedexStep = 2.4;
    sedexDays = samePrefix3 ? 1 : 2;
  } else if (sameUf || distanceKm < 420) {
    // Estadual ou curta distância regional (ex: SP <-> RJ / Sul de MG / PR Norte)
    pacBase = 22.9;
    pacStep = 2.4;
    pacDays = 5 + interiorDaysExtra;
    sedexBase = 31.9;
    sedexStep = 3.6;
    sedexDays = 2 + interiorDaysExtra;
  } else if (distanceKm < 1050) {
    // Interestadual Sudeste <-> Sul / DF / Centro-Sul
    pacBase = 27.9;
    pacStep = 3.1;
    pacDays = 7 + interiorDaysExtra;
    sedexBase = 46.9;
    sedexStep = 5.4;
    sedexDays = 3 + interiorDaysExtra;
  } else if (distanceKm < 2100) {
    // Interestadual Nordeste / Centro-Oeste Norte
    pacBase = 36.9;
    pacStep = 4.2;
    pacDays = 10 + interiorDaysExtra;
    sedexBase = 68.9;
    sedexStep = 7.9;
    sedexDays = 4 + interiorDaysExtra;
  } else {
    // Região Norte / Longa distância nacional
    pacBase = 48.9;
    pacStep = 5.5;
    pacDays = 14 + interiorDaysExtra;
    sedexBase = 92.9;
    sedexStep = 10.5;
    sedexDays = 6 + interiorDaysExtra;
  }

  const formatPrice = (val: number) => Number(val.toFixed(2));

  const quotes: ShippingQuote[] = [];

  if (params.pacEnabled !== false) {
    quotes.push({
      id: 'correios-pac',
      carrier: 'Correios',
      service: 'PAC',
      price: formatPrice(pacBase + extraHalfKg * pacStep + interiorSurchargePac + adValorem * 0.6),
      estimatedDays: pacDays,
    });
  }

  if (params.sedexEnabled !== false) {
    quotes.push({
      id: 'correios-sedex',
      carrier: 'Correios',
      service: 'SEDEX',
      price: formatPrice(
        sedexBase + extraHalfKg * sedexStep + interiorSurchargeSedex + adValorem
      ),
      estimatedDays: sedexDays,
    });
  }

  return quotes;
}
