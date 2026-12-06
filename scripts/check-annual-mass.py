"""Compare every supported doubling interval against a decimal annual recurrence."""
import json
from decimal import Decimal, localcontext
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MERCURY_KG = Decimal("3.3010e23")
INITIAL_KG_PER_YEAR = Decimal("1e9")
RELATIVE_TOLERANCE = Decimal("1e-13")

# Sample the same module that ships to browsers. The reference below is independent.
SAMPLER = """
import { defaults, simulate } from './site/model.js';
for (let doubling = 1; doubling <= 50; doubling++) {
  const { years } = simulate({ ...defaults, doubling });
  console.log(JSON.stringify(years.map(row => row.harvested)));
}
"""


def reference_series(doubling):
    growth = Decimal(2).ln() / doubling
    factor = growth.exp()
    increment = INITIAL_KG_PER_YEAR * (factor - 1) / growth
    harvested = Decimal(0)
    yield harvested
    while harvested < MERCURY_KG:
        harvested = min(MERCURY_KG, harvested + increment)
        yield harvested
        increment *= factor


def main():
    output = subprocess.check_output(
        ["node", "--input-type=module", "-e", SAMPLER], cwd=ROOT, text=True
    ).splitlines()
    if len(output) != 50:
        raise ValueError(f"Expected 50 scenarios, received {len(output)}")

    count = 0
    worst = Decimal(0)
    with localcontext() as context:
        context.prec = 60
        for doubling, line in enumerate(output, start=1):
            samples = json.loads(line, parse_float=Decimal, parse_int=Decimal)
            previous = Decimal(0)
            for year, (actual, expected) in enumerate(zip(samples, reference_series(doubling), strict=True)):
                error = abs(actual - expected) / expected if expected else abs(actual)
                if error > RELATIVE_TOLERANCE or not previous <= actual <= MERCURY_KG:
                    raise ValueError(f"D={doubling}, year={year}: got {actual}, expected {expected}")
                if (actual == MERCURY_KG) != (expected == MERCURY_KG):
                    raise ValueError(f"Depletion mismatch at D={doubling}, year={year}")
                previous = actual
                worst = max(worst, error)
                count += 1
    print(f"Verified {count} annual samples over 50 doubling intervals; max relative error {worst:.3E}.")


if __name__ == "__main__":
    main()
