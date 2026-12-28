# Review the Seed Eco-Home 4 generators

Open [Roof Joists](https://opensourceecology.github.io/iconic-tutor/generators.html?module=ICHL-268). Compare the sheets to the house plans. Change joist spacing from 24 to 16 inches and choose **Redraw**. The reference currently shows 31 pieces and the closer spacing gives 42. These are review drawings. Do not build from them.

Open **Compare families** to search by ICHL number, filter to held modules or inspect the default views, outlines, holes, joint rules and open questions. Each row describes one example. A zero for holes means the default pieces have no explicit hole polygons. Openings framed by separate members can still exist. Follow **Generator source** to inspect how each family turns its inputs into pieces. Use the decision queue for answers to the recorded questions.

For a missing configuration, choose the closest supported design. Describe the needed rule and the specific view or part it should change. Include an example and source where possible. Add an expected piece count only if known. Choose **Download review case** and share the JSON with the maintainer. The file includes the module, all current parameter values, your request and any count expectation. The page does not submit it or change any generator.

## Reproduce an edge case

Use **Replay a case** to open the downloaded file in the browser. For assembly validation as well as layout checks, run the following from the repository root.

```sh
node scripts/check_generator_case.mjs ICHL-268-case.json
node scripts/check_family.mjs light-frame-panel ICHL-268
```

The first command checks the saved combination of inputs against the current generator, validates the assembly and sheet layout, and fails if a supplied piece count differs. Review the written expectation separately. The second compares the default design with the house model where available, exercises each parameter limit individually and writes the reference sheets to reports/modules. Neither check certifies construction safety.
