# Chapter 05 research: engine construction and valve gear

Checked 10 November 2026. Baseline: European/UK model-year 2010 Boxster 987.2 2.9. Porsche-authored publications are the technical authorities; a seller's own photographs document only the photographed donor. No workshop procedure or parts-interchange claim is inferred from the diagrams.

## Primary evidence and decisions

| Question | Evidence and chapter decision |
| --- | --- |
| Engine identity | Porsche Cars North America, *2009 Technik Introduction — All Boxster/Cayman Models*, edition 2/09 (PNA 987 021 09), printed Engine p. 4 / [ManualsLib viewer p. 10](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=10), gives Boxster MA120, S MA121, Cayman MA120C and Cayman S MA121C. Preserve those distinct labels; do not assign undocumented special-model suffixes. |
| 2010 European output | Porsche *The Boxster*, 01/10 UK edition, printed pp. 126–127: 2,893 cm³; 188 kW / 255 hp DIN at 6,400 rpm; 290 Nm at 4,400–6,000 rpm; 11.5:1. [Original PDF](https://mrsportscars.com/wp-content/uploads/2019/11/Porsche-Boxster-987-Gen-2-Sales-Brochure-UK-US-2010-2011.pdf). Book expresses DIN metric horsepower as PS, without silently calling it bhp. |
| Bore/stroke | Technical introduction p. 4 gives 89 × 77.5 mm. Calculation 6 × π/4 × 89² × 77.5 / 1,000 = 2,892.83 cm³ agrees with 2,893. The [PCNA 2010 sheet, p. 1](https://newsroom.porsche.com/dam/jcr:e5abc517-c680-47c0-974f-b84aefde568f/2010-Boxster-Specifications.pdf) instead prints 88 mm: not adopted because it conflicts with the dedicated training document and capacity. The later [2012 sheet](https://newsroom.porsche.com/dam/jcr:f533d37f-82ef-4c9c-90cc-56b43185a8de/2012_Boxster_Specs.pdf) gives 89 mm for the base model. |
| Injection | The 2010/2012 PCNA sheets separate base sequential multipoint injection from S DFI. Porsche training printed Fuel/ignition p. 59 / [viewer p. 65](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=65) locates the 2.9 injectors in the intake-port flange area. No “all 987.2 engines are DFI” claim. |
| Crankcase | Training printed Engine p. 7 / [viewer p. 13](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=13): vertically split two-part Alusil crankcase, exposed silicon running surface, no cast-in iron sleeves. |
| Rotating components | Training printed Engine pp. 9–11 / [viewer p. 15](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=15), [p. 16](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=16), [p. 17](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=17): forged crankshaft with eight bearing locations, forged fracture-split rods, forged light-alloy pistons; base and DFI piston crown forms differ. |
| Heads | Training printed Engine p. 14 / [viewer p. 20](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=20): one-piece head without separate hydraulic-tappet guide housing; base/S valve sizes differ. PCNA 2010 sheet confirms four cams, four valves/cylinder and hydraulic clearance compensation. |
| No intermediate shaft | Training printed Engine p. 17 / [viewer p. 23](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=23) explicitly removes the former shaft and identifies two chains, guide/tension rails and two hydraulic oil-fed tensioners. January 2010 brochure printed p. 39 still mentions intermediate shafts in generic servicing text. Dedicated technical evidence takes precedence. No conclusion about elimination of all engine failures follows. |
| VarioCam Plus applicability | UK 01/10 brochure printed p. 8 expressly identifies VarioCam Plus on the 2.9; printed p. 36 describes stepless inlet timing and two-stage inlet lift. The “Boxster S and Boxster” caption on the facing page identifies a car photograph, not the valve-gear illustration. PCNA 2010/2012 tables agree. |
| Exact inlet lifts | Training “Camshafts”, printed Engine p. 16 / [viewer p. 22](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=22): **2.9 = 3.6/10.0 mm**, **3.4 = 3.6/10.5 mm**. The chapter's lift plot uses the 2.9 values. Equal curve durations are an explicitly labelled conceptual simplification. No measured opening-angle curve is reproduced. |
| Phase range | Training printed Engine p. 18 / [viewer p. 24](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html?page=24): vane-type electro-hydraulic control; 40° **crank-angle** range; controller uses measured/desired angles and speed/load/temperature. This is not a 40° cam-angle claim. |
| 2010 options | 01/10 UK catalogue printed pp. 38, 42–47, 56–57, 107: sports exhaust, PDK, Sport Chrono. Ordinary engine's advertised output remains 188 kW. Catalogue does not present internal engine configurations as 2.9 options. This does not exhaust every special-order possibility. |
| Other 2.9 years | [UK launch brochure](https://porschecarshistory.com/wp-content/old/brochures5/26/2009%20987%20Boxster%20UK.pdf), 08/08, printed pp. 126–127, establishes the same headline engine specification at launch. PCNA 2012 sheet corroborates core mechanical specification later; no complete annual UK internal-change/part-number history recovered. |
| Related models | UK S tables and training give 3,436 cm³, 97 × 77.5 mm, 12.5:1, 228 kW/310 PS and 360 Nm. [UK Spyder brochure](https://porschecarshistory.com/wp-content/old/brochures2/93/2010%20987%20Boxster%20Spyder.pdf#page=19), printed pp. 24–26 and technical table p. 41 / PDF p. 19, and [Porsche Netherlands Black Edition release, 2 February 2011](https://nieuws.porsche.nl/slechts-987-exemplaren-rijk-uitgeruste-boxster-s-black-edition/), support 235 kW/320 PS at 7,200 rpm and 370 Nm at 4,750 rpm. No complete parts commonality inferred. |

## Generic mechanics sources

- Porsche Newsroom, [The flat engine tradition](https://newsroom.porsche.com/en_US/technology/porsche-flat-engine-sports-car-tradition-design-principle-internal-combustion-engine-lightweight-power-dynamic-15767.html), 3 July 2018: opposed staggered cylinders, balance and low installation. Later pictured engines are not used as the 2010 reference.
- NASA Glenn, [Internal Combustion Engine Stages](https://www.grc.nasa.gov/WWW/K-12/airplane/engstage.html) and [Combustion Chamber](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/combustion-chamber/): basic four-stroke operation, gas pressure and piston. Their Wright engine is a mechanism teaching source, not Porsche fitment evidence.
- NASA Glenn, [Bore and Stroke](https://www.grc.nasa.gov/WWW/K-12/BGP/stroke.html) and [Engine Thermodynamic Analysis](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/engine-thermodynamic-analysis/): displacement and compression-volume definitions; cycle work and power. Chapter's torque/rpm conversion and numerical examples are calculations, not a measured output curve.

## Visual evidence and simplifications

Two local photographs, both visually inspected: Redline's 2009 Cayman 2.9 donor assembly and Porsche's period Boxster S 3.4 accessory-end photograph. See [image credits](images/credits.md) for originals, identification and copyright distinction. The first illustrates related 2.9 architecture; the second is explicitly a 3.4 comparison.

Original diagrams: `images/engine-layout.svg`, `images/timing-drive.svg`, `engine-four-stroke`, `engine-timing-lift`. Plan geometry and chain connections are schematic, not CAD or disassembly/routing instructions. Four-stroke valve events are idealised; the timing/lift curve is teaching geometry with documented peaks, not an ECU map. No autoplay. Native sliders, text explanations and persistent state are provided.

## Unresolved boundaries

- No full 2009–2012 UK revision/engine-number-breakpoint history or current Porsche parts supersession comparison was established.
- No special-model internal component inventory or engine-code suffix equivalence is claimed.
- Neither brochure illustrations nor similar architecture establish complete engine, cylinder-head, piston or controller interchangeability.
- No failure rate, preventive replacement schedule, timing-setting procedure or diagnostic conclusion is supplied.

## Car-to-engine 3D explorer

`diagrams/engine-explorer/` locates the reference 2.9 behind the seats, ahead of the rear axle, then separates eight assemblies: sectioned crankcase, crankshaft, six pistons/rods, two heads, four camshafts, intake and exhaust manifolds. The model retains six separate crankpins, staggered banks, horizontal bores, two cams per head and four valves per cylinder. Curved intake runners approach the heads from above; exhaust branches leave below. Two timing chains are described as a connection but deliberately omitted geometrically so this cutaway does not invent their physical route.

Evidence checked 10 November 2026: Porsche's [flat-engine account](https://newsroom.porsche.com/en_US/technology/porsche-flat-engine-sports-car-tradition-design-principle-internal-combustion-engine-lightweight-power-dynamic-15767.html) freshly confirms the opposed, offset banks. Freshly indexed Porsche [2009 Technik Introduction](https://www.manualslib.com/manual/3550487/Porsche-Boxster-2009.html), printed Engine pp. 9–18 / viewer pp. 15–24, confirms crank/rod/head/cam/chain architecture; Fuel and ignition p. 59 / viewer p. 65 confirms the 2.9 bank-specific inlet runners. The direct viewer page requests failed, so the check uses indexed primary-document text, not a claimed new visual inspection of those pages. The existing local related-Cayman 2.9 engine photograph was inspected for the upper intake and lower crankcase context; it does not establish exact Boxster dimensions.

The cylinder rings depict sections through an integrated casting, not separate air-cooled barrels or removable iron liners. Crank angles, rod positions, head/valve shapes and runner/manifold routes are illustrative. Cooling jackets, solid casting walls, timing chains, covers, wiring and accessories are omitted; open frames are cutaways, not the exterior of the castings. Separation is a display aid, not piston movement, timing-setting information or a workshop disassembly sequence. Static generated poster and shared browser/lifecycle checks are integrated by the book-wide renderer.

## Independent text and source audit — 10 November 2026

Reviewed every paragraph, table, caption, alt text, footnote, credit, diagram label and chapter-local model/UI description. Corrected the Spyder numerical-table locator to printed p. 41 / PDF p. 19, rather than the family comparison on pp. 42–43. Corrected the VarioCam source note: base-model applicability is explicit on UK 01/10 p. 8; the “Boxster S and Boxster” caption on p. 37 belongs to the car photograph. The injector sentence now follows training Fuel and ignition p. 59 precisely by locating the injectors at the intake-port flange area. Added direct injection-type and Cayman citations and removed the obsolete count of four SVGs from the credits.

Independently re-read the Porsche training text, not the previous research notes: printed Engine pp. 4, 7, 9–11, 14, 16–18 and Fuel and ignition p. 59, via the ManualsLib contents links and the [Scribd copy](https://www.scribd.com/document/972719474/Boxster-2009). The title/copyright page identifies PCNA edition 2/09, PNA 987 021 09, adapted from Porsche AG material; its market caveat is respected. The engine data, Alusil/forged-component construction, head design, no-IMS chain architecture and exact lift/phase units were retained. No training page images were newly inspected: these checks used the complete relevant extracted page text.

Freshly checked the linked UK 01/10, UK 08/08, UK Spyder 01/10, PCNA 2010/2012 and official Dutch Black Edition sources, together with Porsche's flat-engine explanation and all four NASA teaching pages. Visually inspected local renders of UK 01/10 pp. 26–27 and 36–37, its 01/10 GB/UK colophon, and Spyder p. 41. Re-inspected both local photographs; the donor page still identifies the first as a 2009 Cayman. The original CDN image URL could not be fetched through the web tool, so the image check used the already stored photograph and the accessible donor page.

Independent calculations give 2,892.83 cm³, 182.21 kW at 290 Nm/6,000 rpm and 280.51 Nm at 188 kW/6,400 rpm, confirming the chapter's rounded examples. No factual changes were needed in the JS/model text, static diagrams or generated posters. Existing limits remain: this is not a complete annual UK revision history, special-model parts inventory, interchangeability determination or condition diagnosis.

Parent integration: added the accessible Porsche-authored training-text copy beside the precise ManualsLib locator, retaining the original printed-page reference and PCNA publication identity. Individual viewer requests can be blocked even when the original text remains accessible.

## Coverage and consolidation — 10 November 2026

### Accessory-drive addition

The full Porsche-authored training text was read at printed12–13: double-sided six-groove poly-V belt, hydraulic tensioner and damping. Printed19 identifies the bank4–6 exhaust-cam vacuum-pump drive. PET101-010, PDF37–38, corroborates the alternator, steering-pump, compressor and water-pump pulleys. New `images/accessory-drive.svg` is a functional drive map, not exact pulley/wrap geometry. Worked displacement/power arithmetic is preserved in an optional disclosure; no engine rating changed.

## Factory parts drawing audit — 10 November 2026

The real Porsche PET 987209/P33 catalogue, snapshot 19 July 2018, was checked directly against this chapter's prose, every static SVG and every interactive module/model. [Factory references](part-reference/README.md) preserve 29 complete PNG pages, the exact source URL/hash, each plate/item locator and model/PR filters. [Verification](part-reference/verification.md) enumerates all six SVGs, all three interactive IDs, all eight explorer groups, all 11 connections, four tour stages, both photographs and every component-topic group. Twelve factory assembly drawings were visually inspected, rather than treating extracted item names as a substitute for the images.

Factory-backed improvements: PET 102-005 visibly shows a three-ring piston pack and pin-securing rings; 102-000 supplies the rod bearing shells; 103-000 supplies head gaskets and separate sealed covers; 103-010 supplies hydraulic tappets, two inlet cam adjuster units and two fixed exhaust sprockets. These now have short explanatory prose and corresponding simplified 3D detail where useful. The model retains its eight selectable groups and deliberately omits all chain routes. Spring symbols show return function, not factory nested-spring profiles or dimensions.

PET 103-015 distinguishes **two cam-drive chains** (item 1, quantity two) from the **separate oil-pump chain** (item 12, quantity one, with guide/blade items 13/14). The prose, static timing-drive map and explorer note now make that separation explicit; “two tensioners total” is narrowed to the two hydraulic cam-chain tensioners. The oil-pump blade is not invented as a third hydraulic cam tensioner.

PET 202-000, drawing p. 104 and items 1–6 on p. 105, shows catalyst bodies within the bank manifold assemblies. Corrected the explorer's previous wording that placed those catalysts downstream outside its cutaway; added the two catalyst bodies at the branch merges. Silencers remain outside this construction model. PET 101-010/102-000 and freshly checked Porsche training Engine pp. 12–13 support the added crank-pulley torsional vibration damper in the functional accessory map.

Fresh primary-document text check: Porsche *2009 Technik Introduction*, PNA 987 021 09, 2/09, via its [accessible original-text copy](https://www.scribd.com/document/972719474/Boxster-2009), Engine pp. 9, 12–19 confirms the pulley-side drive, tappet/head/cover construction, lift and phase units, hydraulic chain tensioners and exhaust-cam-driven vacuum pump. Direct ManualsLib page 22–24 requests were inaccessible in this pass. No new training-page visual inspection is claimed; the newly inspected real factory line drawings are the saved PET pages.

Replacement-part distinctions between A120 and A121 now support the comparison paragraph for crankcases, pistons, heads and cams. PET's A120/A121 naming is not silently substituted for training's MA120/MA121 or Cayman suffixes. The 2018 snapshot cannot prove original UK option availability, all running changes or complete special-model/Cayman interchangeability. Existing dated brochure authorities and those unresolved boundaries remain.


## Visual review integration — 13 November 2026

The shared React figure displays a layout crop of the saved PET101-010 p37 drawing:7 belt,8 alternator,9 power-steering pump pulley,10 A/C compressor pulley,11 crank pulley,12 coolant-pump pulley,1–3 tensioner/rollers; the actual callout drawing replaces guessed belt geometry. The revised tappet comparison and its archived source images are documented below. See [image credits](images/credits.md) for asset provenance. Existing factual qualifications remain.

## Tappet proportion and detail revision — 14 November 2026

The former rectangular, two-profile `variocam-tappet.svg` has been replaced by paired cylindrical cutaways (`variocam-tappet-uncoupled.svg` / `variocam-tappet-coupled.svg`) and two original Wolf Auto Parts photographs of listed inlet tappet **9A1 105 070 03**, stock PS60678. The external envelope and central-pad ratio follow the visible part; the factory UK 01/10 VarioCam illustration establishes three neighbouring cam tracks. The new sections distinguish the outer ring, inner tappet, lateral coupling pin, internal return spring and hydraulic clearance compensation. The valve stem is broken off graphically so a compressed full valve is not presented as a scale part.

All originals, source URLs, native dimensions, processing, hashes and the comparison with PET 103-010 and Porsche training are recorded in [the refinement reference](part-reference/tappet-refinement/README.md). Photographs remain unchanged; crops are layout viewports. Both modes use the same body proportions and show a common base-circle position, not their peak displacements. The baseline **3.6 / 10.0 mm** figures remain unchanged. The older P001 cutaway supplies only mechanism context; unknown MA120 clearances, oil drillings and internal dimensions remain explicitly schematic. Detailed comparisons stack on phones and remain side by side on wider screens.

## Final review implementation — 14 November 2026

Corrected the PET 101-010 key to 9 steering pump / 10 compressor / 12 coolant pump across manuscript and credits/research. Added bounded parts-figure printing, corrected the rod-cap/bearing-shell account, defined base circle and kept chain drive → phase/lift continuous before the accessory section.

Implementation follows the consolidated final review at revision `1adc73bfe108f885887b611c4d3668e975fb358b`. Original photographs and factory reference sheets remain unretouched. Schematic changes do not establish factory CAD dimensions or original option interchangeability. Complete annual ordinary-model UK 2011–2012 ordering evidence remains unresolved.
