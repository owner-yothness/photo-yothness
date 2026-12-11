export function temperatureToColor(temperature: number): number
export function temperatureToColor(temperature: number, isHexColorPrepared: true): string
export function temperatureToColor(temperature: number, isHexColorPrepared?: boolean): string | number {
  const min = 15;
  const max = 45;

 // temperature = (Math.max(min, Math.min(max, temperature)) - min) / (max - min);

  const baseR = .2 + (temperature * .6)
  const baseC = 1 - baseR

  let r, g, b;
  if (temperature <= 10) {
    [r, g, b] = [0.0, 0.2, 1.0];
  } else if (temperature <= 15) {
    [r, g, b] = [.2, .4, .8];
  } else if (temperature <= 20) {
    [r, g, b] = [0.0, 1.0, 0.5];
  } else if (temperature <= 25) {
    [r, g, b] = [0.5, 1.0, 0.0];
  } else if (temperature <= 30) {
    [r, g, b] = [1.0, 0.5, 0.0];
  } else {
    [r, g, b] = [1.0, 0.0, 0.0];
  }

  const toHex = (v: number) => Math.round(v * 255);

  const timeHa = (toHex(r) << 16) | (toHex(g) << 8) | toHex(b);

  if (!isHexColorPrepared) {
    return timeHa
  }


  let str = timeHa.toString(16)
  // for es5 dont use padStart
  while (str && str.length < 6) {
    str = "0" + str
  }
  return str
}

// [.2, .4, .8]
// [.8, .4, .2]