import type { Weather } from './weather';

const CHOICES: [weather: Weather, label: string][] = [
  ['snow', 'Snow'],
  ['warm', 'Palms'],
];

/** Lets the reader correct the guess by the time zone: the weather that is shown is pressed. */
export function WeatherSwitch({ weather, onPick }: { weather: Weather; onPick: (picked: Weather) => void }) {
  return CHOICES.map(([choice, label]) => (
    <button
      key={choice}
      type="button"
      className="ny-weather"
      data-weather={choice}
      aria-label={label}
      title={label}
      aria-pressed={weather === choice}
      onClick={() => onPick(choice)}
    />
  ));
}
