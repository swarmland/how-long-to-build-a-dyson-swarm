# Public simulator release candidate

The next milestone is a public, documented release of the Mercury swarm simulator. This candidate packages the static files checked by CI. Its COMMIT file identifies the source revision.

## Verify and run locally

Extract the ZIP and open **offline.html** in a browser. It includes the simulator, styles and model in one file and works without a server or network connection.

To verify the extracted files, run `sha256sum -c SHA256SUMS` (Linux) or `shasum -a 256 -c SHA256SUMS` (macOS). To try the hosted entry point locally, start `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000/. The app uses local files and requires no account.

The default build reaches its area target in model year 403. To reproduce year 826, set factory doubling time to 20 years, launch efficiency to 30%, and collector thickness to 200 μm. You can also open the [offline 826-year scenario](offline.html#doubling=20&efficiency=30&thickness=200) from the extracted directory. When serving the extracted files over HTTP, open the [hosted 826-year scenario](./?doubling=20&efficiency=30&thickness=200) relative to that directory. Under “Year-by-year results”, download the CSV to inspect the annual mass and area values. The [model notes](model.md) include the equations, units, scenario assumptions, physical sources and a worked mass-budget comparison.

## Next milestone acceptance

After the chart milestone merges, build a candidate from the accepted commit and publish its verified files at a stable HTTPS address. From a fresh, signed-out browser, verify the default chart and the 826-year scenario, change each slider and download the annual data. Check the served file hashes against the release manifest. Record the public URL, source commit and verification results in the project. The CI artifact is the staging deliverable. Public release acceptance requires the live URL checks.

From the source checkout, run `python3 scripts/verify-served-release.py path/to/ci-release.zip https://your-host.example/swarm/` with Python 3.11 or later. The verifier downloads every packaged file from that directory and compares its bytes with the corresponding entry in the trusted CI ZIP.
