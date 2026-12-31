export type Weather = 'snow' | 'warm';

/** Zones of these areas are warm as a whole. */
const WARM_AREAS = ['Africa', 'Australia', 'Indian', 'Pacific', 'America/Argentina'];

// Old names are listed too: a browser may give `America/Buenos_Aires` for `America/Argentina/Buenos_Aires`.
const WARM_CITIES = {
  Atlantic: ['Canary', 'Cape_Verde', 'St_Helena'],
  Asia: [
    'Aden', 'Bahrain', 'Bangkok', 'Brunei', 'Calcutta', 'Colombo', 'Dhaka', 'Dili', 'Dubai', 'Ho_Chi_Minh', 'Hong_Kong',
    'Jakarta', 'Jayapura', 'Karachi', 'Kolkata', 'Kuala_Lumpur', 'Kuching', 'Kuwait', 'Macau', 'Makassar', 'Manila',
    'Muscat', 'Phnom_Penh', 'Pontianak', 'Qatar', 'Rangoon', 'Riyadh', 'Saigon', 'Singapore', 'Taipei', 'Vientiane',
    'Yangon',
  ],
  America: [
    'Anguilla', 'Antigua', 'Araguaina', 'Aruba', 'Asuncion', 'Bahia', 'Bahia_Banderas', 'Barbados', 'Belem', 'Belize',
    'Boa_Vista', 'Bogota', 'Buenos_Aires', 'Campo_Grande', 'Cancun', 'Caracas', 'Catamarca', 'Cayenne', 'Cayman',
    'Cordoba', 'Costa_Rica', 'Coyhaique', 'Cuiaba', 'Curacao', 'Dominica', 'Eirunepe', 'El_Salvador', 'Fortaleza',
    'Grand_Turk', 'Grenada', 'Guadeloupe', 'Guatemala', 'Guayaquil', 'Guyana', 'Havana', 'Hermosillo', 'Jamaica',
    'Jujuy', 'Kralendijk', 'La_Paz', 'Lima', 'Lower_Princes', 'Maceio', 'Managua', 'Manaus', 'Marigot', 'Martinique',
    'Matamoros', 'Mazatlan', 'Mendoza', 'Merida', 'Mexico_City', 'Monterrey', 'Montevideo', 'Montserrat', 'Nassau',
    'Noronha', 'Panama', 'Paramaribo', 'Port-au-Prince', 'Port_of_Spain', 'Porto_Velho', 'Puerto_Rico', 'Punta_Arenas',
    'Recife', 'Rio_Branco', 'Santarem', 'Santiago', 'Santo_Domingo', 'Sao_Paulo', 'St_Barthelemy', 'St_Kitts',
    'St_Lucia', 'St_Thomas', 'St_Vincent', 'Tegucigalpa', 'Tortola',
  ],
};

const WARM_ZONES = new Set(Object.entries(WARM_CITIES).flatMap(([area, cities]) => cities.map((city) => `${area}/${city}`)));

/**
 * The weather of the New Year by the time zone of the browser, without a question and without the network. The zones
 * listed here are warm; every other one, `UTC` and an unknown one are snowy. A zone may hold both winters:
 * `America/New_York` covers New York and Florida, and it is snowy.
 */
export function guessWeather(zone: string | undefined): Weather {
  if (zone === undefined) return 'snow';
  return WARM_ZONES.has(zone) || WARM_AREAS.some((area) => zone.startsWith(`${area}/`)) ? 'warm' : 'snow';
}
