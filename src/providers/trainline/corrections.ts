import type { LngLat } from '../../core/journey.ts';

// Mistakes in Trainline's list, by its id. How they were found: docs/in-depth/data-sources.md.
//
// The positions and names in this file are data, not code. They are not under the MIT licence of the project, but under the
// Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/, like the two databases they come from:
// © OpenStreetMap contributors, https://www.openstreetmap.org/copyright
// Trainline stations, https://github.com/trainline-eu/stations

/** Station positions that are over 1 km off, or away from any track. The right ones come from OpenStreetMap (ODbL). */
export const POSITIONS: Record<string, LngLat> = {
  6606: [-2.4547, 36.835], // Almería
  23693: [-2.1675, 42.8933], // Altsasu Pueblo
  23699: [1.079, 41.6464], // Anglesola
  23758: [0.7816, 41.6318], // Bell-Lloc d’Urgell
  6565: [1.0453, 41.0811], // Cambrils
  23842: [-6.3257, 39.8121], // Casas de Millán
  23847: [0.968, 41.6374], // Castellnou de Seana
  23942: [-0.7063, 38.269], // Elx Carrús
  6562: [-0.6951, 38.2718], // Elx Parc
  24006: [0.9309, 41.6359], // Golmes
  6560: [-6.9449, 37.2526], // Huelva
  24054: [0.9124, 40.9996], // L’Hospitalet de l’Infant
  24056: [-5.5662, 42.616], // La Asunción/Universidad
  24077: [-2.8302, 42.7652], // La Puebla de Arganzon
  24099: [-6.0952, 36.9115], // Lebrija
  24114: [-3.9826, 42.988], // Llano
  6416: [-4.1357, 37.1751], // Loja
  24128: [-4.0753, 42.9103], // Los Carabeos
  24149: [-2.8673, 42.7427], // Manzanos
  24157: [-5.5222, 42.8411], // Matallana
  24176: [0.8969, 41.632], // Mollerussa
  24186: [-4.6466, 39.9608], // Montearagón
  24188: [-4.0427, 42.9321], // Montes Claros
  24230: [-5.1862, 39.9219], // Oropesa de Toledo
  24256: [-3.7378, 43.0123], // Pedrosa
  24341: [-3.8093, 43.019], // Robredo Ahedo
  24342: [1.4552, 41.1864], // Roda de Mar
  24356: [-4.3861, 42.8513], // Salinas de Pisuerga
  24381: [1.4206, 41.6558], // Sant Guim de Freixenet
  24384: [1.4863, 41.7013], // Sant Martí Sesgueioles
  24402: [-4.7418, 42.802], // Santibáñez de la Peña
  24412: [1.5741, 41.7479], // Seguers-Sant Pere Sallavinera
  24429: [-3.8449, 43.0058], // Soncillo
  24497: [-5.071, 42.7679], // Valle de Las Casas
  75094: [-4.9138, 37.848], // Villarrubia de Córdoba
  24562: [-4.6861, 42.8186], // Villaverde Tarilonte
  24563: [-0.8739, 38.5843], // Villena AVE
  838: [6.3724, 49.4589], // Apach
  2203: [-2.0738, 47.3148], // Donges
  542: [6.5695, 48.1088], // Pouxeux
  74738: [-0.6023, 44.8158], // Talence-Médoquine
  2268: [-1.0937, 47.0328], // Torfou
  20185: [12.6636, 42.7262], // Baiano di Spoleto
  19428: [16.8234, 41.1293], // Bari Zona Industriale
  34796: [14.143, 42.3728], // Chieti Madonna delle Piane
  20184: [13.459, 41.8706], // Civita d’Antino-Morino
  19189: [13.6078, 41.7567], // Compre San Vincenzo
  20906: [13.3775, 41.9647], // Cupone
  20073: [10.0917, 44.2028], // Fivizzano-Gassano
  20080: [13.8639, 41.4469], // Fontanarosa-Cervaro
  20151: [16.7192, 41.0152], // Grumo Appula
  19707: [13.4881, 41.852], // Morrea-Castronovo-Rendinara
  34797: [13.7555, 42.682], // Nepezzano-Piano d’Accio
  20049: [13.8763, 42.7066], // Notaresco
  19673: [10.1411, 44.7123], // Ozzano Taro
  19699: [13.4643, 42.3348], // Paganica
  19909: [10.5314, 42.9249], // Piombino
  20893: [10.5445, 42.9286], // Piombino Marittima
  20492: [12.5255, 44.0706], // Rimini Fiera
  20364: [13.1439, 42.3882], // Rocca di Corno
  20455: [11.4971, 43.8406], // Scopeti
  20270: [7.0521, 45.1384], // Susa
  20426: [14.3632, 40.7875], // Torre del Greco
  20611: [13.2348, 46.1591], // Tricesimo San Pelagio
  20407: [13.756, 37.7089], // Valledolmo
  20576: [16.4907, 39.8106], // Villapiana Lido
  24025: [-3.7666, 43.401], // Heras
  68044: [16.7852, 41.0718], // Bari Modugno
};

/** Heras is in Cantabria. The list has its code with the name and position of a village 296 km away. */
export const NAMES: Record<string, string> = { 24025: 'Heras' };

/** Names that people type, and that are missing in the list. */
export const ALIASES: Record<string, string[]> = {
  6667: ['Madrid Puerta de Atocha'],
  8434: ['Firenze SMN'],
};

/** Main stations that are not marked in the list. */
export const MAIN = new Set(['8225']); // Edinburgh Waverley
