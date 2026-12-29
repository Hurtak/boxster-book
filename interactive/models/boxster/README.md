# Green and tan reference car

This is original, editable mesh geometry measured from and guided by photographs of green 987.2 cars. No photograph, street, building, scenery or other background is baked into the model.

The main reference is the 39-photo gallery of the [Williams Crawford 2.9-litre car](https://www.williamscrawford.co.uk/showroom/porsche-987-gen-ii-boxster-pdk-2009/), in dark green over tan. The user's own photographs of 10 and 12 November 2026 established the colours, the open roof and the oval headlamps. The model keeps some deliberate differences from the gallery car: clear European side repeaters, the optional 18-inch Boxster S II wheels, the optional twin sports tailpipe, a manual gear lever, the CDR-30 radio, left-hand drive and "987 2010" plates. The roof is folded, with its cloth visible in front of the painted deck. The closed roof of chapter 14, and the deck under it, were measured on [another gallery](#closed-roof-and-rear-deck-29-december-2026).

## Authoring modules

Body:

- `shape.ts` holds the painted body as a net of measured points: twenty rings from tail to nose, each running from the top centreline over the wing crest and down the flank to the sill. Cubic splines with continuous curvature join them in both directions, so reflections flow across the panels. The first and last rings collapse onto the centre plane and make the bumpers, with the front lip, part of the same surface. The front is +Z and +Y is up, so +X is the car's left: the driver's side of this left-hand-drive car.
- `outlines.ts` holds the panel gaps, lamps and openings, traced on the photographs and cast onto that surface.
- `shell.ts` lofts the net into one mirrored mesh. It cuts openings and real panel gaps along their outlines, sinks moulded reliefs such as the door pulls and arch lips, and refines triangles near those edges. Cut vertices keep the smooth surface's normals.
- `body.ts` declares the openings, panel gaps, door handles and fuel flap. It adds the wheel houses and the side intakes.
- `bumpers.ts` adds the front intakes with their vanes and radiators, the black undertray and air deflectors, the plate mounts, the diffuser inserts and the parking sensors.
- `exhaust.ts` creates the optional **twin** sports tailpipe, the pipes that feed it and the black panel around its opening. Chapter 7 uses the same tailpipe.
- `rear-deck.ts` adds the gaps of the luggage lid, the painted cover of the roof compartment as a part of its own, the folded roof and the high-mounted stop lamp in the step behind that cover.
- `belt.ts` describes the belt line: the satin trim with its joints and rubbers along both doors and round the roof cover, and the opening of the body inside them.
- `roof-shape.ts` holds the closed roof as measured points: cloth, rear window and side strips. `roof.ts` builds them, folded for the car and closed for chapter 14.
- `lights.ts` creates the headlamps, rear lamps, front light units and side repeaters. Each clear cover shares its outline with the body aperture.
- `windscreen.ts` creates the glass, its painted frame, seals, wipers, sun visors and interior mirror. The header has what the closed roof meets: a ribbed moulding, the receiver for the latch and two centring pockets. `mirror.ts` creates the door mirrors.
- `badges.ts` draws the crest and the Boxster script as geometry; `plate.ts` does the same for the registration plates.

Cabin:

- `cabin.ts` assembles the interior from the modules below. It adds the floor, mats, footwell trim and pedals, the wall behind the seats with its pillar covers and side panels, and the carpeted slope below the roll-over bar.
- `dashboard.ts` creates the dashboard with its hood, air outlets, hazard switch and three dials. Chapter 15's ducts end at its `outletBacks`.
- `steering.ts` creates the steering wheel, its column and the stalks.
- `console.ts` creates the front of the centre console: the gear plinth, its dark band, the centre stack with the climate panel, and the leather cheeks beside it. `radio.ts` places that stack and creates the CDR-30.
- `tunnel.ts` creates the console between the seats: the storage tray, the strip with its lid, the roof switch, the handbrake and the armrest.
- `gear-levers.ts` creates the manual lever for the car and the optional PDK selector for chapter 9. Both stand on the plinth described in `gear-plinth.ts`.
- `switches.ts` supplies the keys, knobs and printed legends of the console and radio.
- `doors.ts` creates the door trim, with the rubber lip that closes the slot of the lowered window.
- `upholstery.ts` creates one seat from measured sections: leather panels, seams and the black shell. `seats.ts` places it, mirrored for the passenger, and creates the belts, the roll hoops and the clear centre windbreak. `hoopOutline` also drives the protection chapter's steel frame.

Wheels and shared helpers:

- `wheel.ts` holds two wheel designs. The optional 18-inch Boxster S II serves the shared car and the brake and suspension assemblies, with different barrel depths and tyre sections front and rear. The standard 17-inch Boxster III serves chapter 12. [Wheel references](wheel-reference.md).
- `brake.ts` supplies the drilled discs and black calipers seen through the wheels, with the hoses to the brake lines. The X-ray of chapter 13 shows three of these brakes in full, next to its own detailed one at the front left.
- `surfaces.ts` supplies the material palette, rounded solids, stitched seams and curved surface helpers. `sheet()` thins rows and columns that a flat run does not need, within 0.15 mm.

The full car retains the named `body`, `interior`, `chassis`, `engine`, `gearbox`, `hydraulics`, four brake and four wheel groups used by the book's slider. The brakes stand beside `chassis`, not inside it, so a tour that replaces the chassis still shows them behind the wheels. Export preparation batches unlabelled trim, indexes repeated vertices, removes unused UV attributes and shares geometry between identical parts, such as the two wheels on an axle. `../thin-out.ts` takes out the vertices that a shape does not need: the surface moves by at most 0.01 mm and its shading by 0.3°. No face grows beyond 4 cm, because the looks measure the light at each vertex. Normals are stored as 16-bit integers (`KHR_mesh_quantization`), which three.js reads without a decoder. Named parts remain separate for interaction. The asset includes clear-coat and transparent glass materials, so its paint and glass should be reviewed in the shared renderer, with its generated studio environment.

## Review and regenerate

Edit with the [model workbench](../../README.md#model-workbench) open: run `npm run dev` and visit <http://127.0.0.1:5173/workbench/>. Then run `npm run build`, which updates the shipped models and posters as well as the book, and `npm test`. The tests check the shipped GLB's named subsystems, material colours, finite geometry, size and integration with the book.

## Photo-measured rebuild (24 December 2026)

This revision replaces the estimated body, cabin and wheel shapes. Where an older note below differs, this section takes precedence.

**Method.** Eight photographs of the gallery car were solved together as calibrated cameras. The scale comes from the published 2,415 mm wheelbase and the 520 mm plate. Points matched between views then gave the body net, and outlines were traced in one view and checked in another. Where two photographs show the same line, their casts agree within about a centimetre. The results remain photo measurements, not factory dimensions. The cabin was first matched to the gallery's interior views by eye. The [close-up review](#close-up-review-25-december-2026) has since measured it.

**Corrections to the previous model:**

- The windscreen is longer and more raked, and the seats and hoops stand farther apart from each other along the car.
- The headlamps are longer, with a wide grey bezel, a projector and a faceted high-beam bowl under one clear cover.
- The lower edge of the luggage lid sits farther forward, and the stop lamp farther back.
- The steering wheel leans the right way and sits square to its column, in front of three dials. Brake lines no longer cross the cabin.
- The wheel face, bolt wells, lip and tyre section follow the loose-wheel photographs.

**Tail and wheel openings, corrected on 25 December.** The cameras of the rear photographs did not agree with each other in that first solution, so the first tail and wheel openings were wrong. Thirteen photographs, nine of them showing the rear or side, were solved again with whole edges matched between views. They now agree within about a pixel. On their own they make the car 4.26–4.30 m long, so everything behind the rear axle is lengthened by 5 % to reach the published 4,342 mm. The tail lamps, lid, sensors, wheel openings, fuel flap and lower bumper were traced again in this solution. `../../workbench/photo-cameras.json` holds eleven of its cameras, so the [workbench](../../README.md#model-workbench) can lay those photographs over the model. In the side view the lengthened tail overshoots the photograph by up to 10 pixels.

**Fuel flap.** The flap is one oval, 238 × 146 mm, lying on the wing. It follows the outline in photographs 0756, 0763, 0769 and 0787 within about a pixel. The earlier flap was projected from the side, so its gap broke up where it met the wing crest and the bonnet.

**Checks.** The bonnet and luggage lid keep the outward crown requested in November; the exported-GLB tests still reject any inward dip. The overall size is 4,346 × 1,952 mm with mirrors and 1,798 mm across the body, against the published 4,342 × 1,952 mm and 1,801 mm. The silhouette bands in the tests were moved to the photo measurements: door shoulder, sill edge, windscreen length, hoop spacing, headlamp size, lid edge and stop-lamp position. They remain modelling guards.

**Mesh.** Columns of the body surface are spaced by how sharply it curves, so its flat facets stay within 0.25 mm of the curve along the car, and within about 0.4 mm across the narrow lips. Outlines are cut more finely where they turn a tight corner.

**Not verified.** The front was not solved again. In the new cameras its wheels, doors, repeaters and plate still match, but the front views and the side view disagree about the top of the front wings by 1–2 cm, and the headlamp's rear end may lie 1–3 cm too far back. The underside, lamp internals and hidden cabin surfaces are approximated. The gallery car is a PDK model with different alloy wheels, so its lever and wheels were not copied to the shared car.

## Sports tailpipe (25 December 2026)

At the user's request the car wears Porsche's optional twin sports tailpipe. The standard 2.9 has a single outlet, as chapter 7 explains.

**The part.** Porsche's parts catalogue lists it as **987 111 981 30**, equipment code **XLS**, for any engine: illustration 202-000, item 21, [PDF pp. 104–106](https://www.porsche-preparation.com/downloaded/pet-porsche/boxster-2009-2012-type-987.pdf#page=104). It is one unit, with two tips and a cross pipe that clamps to both silencers. Porsche's 2009 US accessories brochure photographs it twice, under the number 987 111 258 30: [PDF pp. 20–23](https://pictures.dealer.com/circleporsche/9e5a68330a0d02b7001dfe1aea78a53b.pdf#page=20). The black panel around the opening is 987 505 811 02, illustration 802-005, item 8.

**Method.** The brochure has a close-up from straight behind and a three-quarter view. Both cameras and one shared tip shape were solved together, using the 520 mm number plate for scale. The lips came out 88 mm across, 97 mm between centres, and leaning 27.5° with the bumper. The model's edges fall within about half a millimetre of the photographed lips. The liner, its eight pads and the bracket between the tips were traced on the close-up.

**Bumper.** The same close-up and the gallery's rear views corrected the opening, the panel and the diffuser inserts. Below the plate the bumper now rolls under in one curve with a soft ledge, without the former crease. Its ledge, lower edge, insert edges and corner outlines were traced in up to nine views. The side outlines match within about 3 mm. Two unequal ribs stand on each insert, at 317 and 467 mm from the centre; their profile comes from their silhouette in photograph 0792.

**Rear lamps.** The clear band sits flush with the red lens. Its reflector has lengthways grooves inside a plain bright border, as photographs 0792, 0796 and 0803 show.

**Less certain.**

- The tips are modelled 160 mm long, but the photographs allow 130–190 mm. How far they stand out behind the bumper is known to about 1 cm.
- The gallery car wears the standard single tailpipe, so only the brochure shows the tips in place. The two sources disagree by about 8 mm on the inner end of the diffuser inserts. The model follows the gallery, which shows it in nine views.
- The cross pipe's size comes from the catalogue drawing, and its height from the one edge that shows in the close-up.
- The lowest part of the bumper corners still falls 12–28 mm short of the photographs, beside the outer ends of the inserts.

## Close-up review (25 December 2026)

Every part was then compared with the photographs in close-up and from many angles, and measured again where it differed.

**Method.** The outside uses the cameras described above. The cabin has its own: its photographs were solved together through points that several of them show. The position of a part then follows from two or more photographs of it. The gallery car is right-hand drive, so the driver's side was mirrored. Three further photographs show what that car lacks:

- **Brochure:** the manual lever in Porsche's UK brochure of January 2010, [printed p. 47](https://mrsportscars.com/wp-content/uploads/2019/11/Porsche-Boxster-987-Gen-2-Sales-Brochure-UK-US-2010-2011.pdf#page=21), and its tan cabin, [printed pp. 70–71](https://mrsportscars.com/wp-content/uploads/2019/11/Porsche-Boxster-987-Gen-2-Sales-Brochure-UK-US-2010-2011.pdf#page=33).
- **Dealer:** the dashboard of a [2.9 manual at Cameron Sports Cars](https://www.cameronsportscars.com/vehicle-details/used-porsche-boxster-987-2-9-gen-2-manual-for-sale-in-chippenham-south-gloucestershire-u1674/), which chapter 15 also shows.

The last column says how closely the photographs agree. It is not a factory tolerance, and a dash means that no figure was worked out.

| Part                                    | Photographs                                                      | Result                                                                                                                                            | Agreement                                 |
| --------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Front lip, undertray                    | 0706, 0709, 0715, 0726, 0728                                     | The lip is 30–33 mm high at the sides and 24 mm in the middle. Its corner stands about 4 cm ahead of the wheel arch, with a black strip below it. | lip 1.4 px, strip 6 mm                    |
| Front intakes, plate mount              | 0706, 0708, 0709                                                 | A painted funnel about 10 cm deep leads into each outer intake. The number plate stands on a dark mount.                                          | —                                         |
| Air deflectors                          | 0709, 0715, 0726, 0728, 0756                                     | One black flap hangs ahead of each front wheel.                                                                                                   | 1 cm                                      |
| Side intakes                            | 0726, 0728, 0756, 0763, 0769, 0787                               | The silver frame sits about 4 mm inside the paint and is 50–57 mm deep. Its four blades, 5–9 mm thick, lie 13–15 mm below the surface.            | —                                         |
| Door handles                            | 0733, 0737, 0745, 0756, 0763, 0769, 0787                         | A flush plate has a slot above and below a rounded pull, with the lock at its rear end.                                                           | 12–15 mm along the car                    |
| Door mirrors                            | 0706, 0756, 0803                                                 | The left mirror is folded back in the photographs, so the right one sets the position.                                                            | a few centimetres along the car           |
| Side repeaters, front light units       | 0706, 0708, 0709, 0715, 0718, 0726                               | Outlines and inner parts were traced again.                                                                                                       | —                                         |
| Seats                                   | 0706, 0715, 0728, 0756, 0820, 0825, 0836, 0838, 0851, 0865       | Leather panels, seams and shell follow measured sections. The bolster beside the tunnel is 5–13 mm slimmer than the outer one.                    | seams 1–2 px, outlines 1–3 px, about 1 cm |
| Belts                                   | 0756, 0763, 0787, 0789, 0825, 0838, 0865                         | The webbing hangs from a guide behind the shoulder, passes through the loop on the seat and runs down beside the cushion.                         | mostly 3 px                               |
| Hoops, windbreak, cross bar             | 0706, 0715, 0728, 0756, 0763, 0787, 0789, 0803, 0825, 0834, 0838 | Each hoop has a padded front, a silver shell and a foot. A leather bar joins them below the windbreak.                                            | 1–1.5 cm                                  |
| Tunnel between the seats                | 0825, 0834, 0838, 0865, dealer                                   | Tray, strip, roof switch, handbrake and armrest replace the plain box.                                                                            | 3–5 mm                                    |
| Gear plinth, centre stack, cheeks       | 0820, 0834, 0836, 0851, 0853, 0860                               | All six photographs share one solution. The two brochure pictures of the lever confirmed it within 1–3 px.                                        | about 1 px, 3–5 mm                        |
| Manual lever and boot                   | brochure, dealer                                                 | The knob was fitted to its outline and the boot to its rim. The folds were shaped by eye.                                                         | knob 1–2 mm, rim 3 mm                     |
| PDK selector (chapter 9)                | 0820, 0834, 0836, 0851, 0860                                     | The top of the knob stands about 11 cm above its bezel.                                                                                           | —                                         |
| Dashboard, hood, air outlets            | 0820, 0834, 0836, 0860, brochure, dealer                         | The top, face and hood follow traced sections. The four outlets are equal, 77 × 86 mm.                                                            | 1–3 mm; 5–10 mm near the doors            |
| Dials                                   | 0820, 0834, 0836, 0860                                           | The middle ring has a radius of 55 mm. The outer rings, 49 mm, turn in by about 16° and tuck behind it.                                           | 1–3 mm                                    |
| Steering wheel                          | 0820, 0834, 0836, dealer                                         | The rim, flattened at the bottom, the airbag cover and the three spokes were measured from the front.                                             | rim 1–2 mm, position 3 mm                 |
| Column and stalks                       | 0820, 0834, brochure, dealer                                     | Four stalks with satin bands stand on the shroud. The left and right ones are assumed to mirror each other.                                       | 1 cm                                      |
| Footwells, pedals, visors, inner mirror | 0706, 0763, 0803, 0820, 0834, 0836, 0845, 0851, 0853, 0860       | The folded sun visors point backwards, as in the photographs.                                                                                     | 1–1.5 cm                                  |
| Wall and trim behind the seats          | 0825, 0838, 0865                                                 | Ribbed black pillar covers and leather side panels frame the carpeted wall.                                                                       | depth estimated, 3–5 cm                   |

The colours of the leather and the webbing were matched to patches of 0825 and 0838. The climate panel is the standard manual air-conditioning panel in [Porsche's handbook](../../../book/15-cabin-seating-and-climate/images/manual-ac-handbook-original.jpg), with simplified symbols.

**Joints.** The open edges of the shell were compared with their neighbours. Slits of about 1 mm remained at the tail lamps and along the rear edge of the bonnet, and the slot of each lowered window opened into the cabin. All of them are closed.

**Still approximate or left out:**

- The front wings and the rear ends of the headlamps, as described [above](#photo-measured-rebuild-24-december-2026). The body at the rear edge of each side intake stands 5–9 mm too far in.
- A second small black flap beside each air deflector is not modelled.
- The cabin floor lines up with the sill and probably lies several centimetres too high. No photograph shows enough of it to measure.
- The side of the seat cushion that faces the tunnel is partly inferred.
- The dials have ticks but no numerals. The photographed speedometer reads in miles per hour, and there was no source for the metric one.
- The stalks carry no symbols. The perforated seat centres and the steering-wheel PDK switches of the gallery car are not modelled.

## Closed roof and rear deck (29 December 2026)

Chapter 14 shows the car with its roof closed. The first version of that roof was drawn by eye and did not sit on the body. The roof is now measured, together with the deck and the belt line around it. Where another note here differs, for instance on the stop lamp, this section takes precedence.

**Method.** The main reference is a [blue 2010 Boxster 2.9](https://www.pcarmarket.com/results/2010-porsche-boxster-4). Its photographs are numbered here in the order of that gallery, and ten of them show the closed roof from all round. Their cameras were placed on the panel gaps and lamps of the car measured before, then solved again together with a net of points on the cloth. A metre of the car covers 610–1,110 pixels in them, and 2,630 in the close-up 33, so one or two pixels are 1–3 mm. The table also uses single photographs of a [grey 2010 Boxster](https://www.pcarmarket.com/results/2010-porsche-boxster-1), a [silver 2010 Boxster S](https://www.pcarmarket.com/auction/2010-porsche-boxster-s-1/), a [white 2012 Boxster](https://www.pcarmarket.com/results/2012-porsche-boxster) and the green gallery car. A dash means that no figure was worked out.

| Part                                 | Photographs                            | Result                                                                                                                                                                                                  | Agreement                                               |
| ------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Cloth                                | 01, 03, 05, 08, 10, 13, 14, 16, 18, 33 | A middle panel and one on each side are sewn together and fold over the main bow and the rear bow. The highest point lies 1,287 mm above the ground. The published height is 1,292 mm.                  | seams, folds and foot 0.4–2 px, front edge up to 3.3 px |
| Rear window                          | 08, 10, 13, 33, 57, 58                 | One rigid, slightly curved pane measures 897 × 295 mm over its moulding. Its print, lettering, heating lines and contacts follow the close-ups.                                                         | 0.5–2.1 px                                              |
| Strips over the door windows         | 03, 05, 08, 13, 14, 16, 18, 32, 44     | Each side has two pieces with a slanted gap between them. The rear one ends in a small foot of its own on the trim.                                                                                     | 0.3–2 px                                                |
| Deck, roof cover, gap of the lid     | 03, 05, 07, 08, 10, 12–16, 18, 33      | The deck is crowned across its width and up to 25 mm higher than before, about 20 mm in the middle. The edge in front of it lies 4–11 cm farther back, and the gap of the lid 3–5 cm.                   | lines 1 cm, surface 2 mm                                |
| Stop lamp                            | 10, 11, 33; green 0763, 0787           | The lamp stands upright in the step behind the roof cover, above a level hollow in the lid.                                                                                                             | —                                                       |
| Belt line                            | 03, 05, 08, 13, 14, 16, 18             | Satin trim runs along the doors, the short piece of body behind them and the roof cover, with a dark joint beside the paint and a rubber inside. Behind the doors the body is 1–2 cm lower than before. | —                                                       |
| Folded roof                          | 96; silver 26; white 79                | The front of the roof lies behind the seats, slightly tilted, with pointed corners.                                                                                                                     | 3 mm in two of them                                     |
| Header                               | grey 20                                | A ribbed black moulding, the receiver for the latch and two pockets stand along the rear edge.                                                                                                          | —                                                       |
| Roll-over bar and the slope below it | 33, 43, 58                             | The bar shows 42–46 mm of its rear face, instead of 27. A carpeted slope runs down behind it to the roof compartment, with a black channel 52 mm wide in the middle.                                    | channel 5 mm                                            |

The folding frame, latch, lining, seals, drive and drains belong to chapter 14. Its [research note](../../../book/14-roof-glass-seals-and-drainage/research.md#the-3d-roof-measured-from-photographs--29-december-2026) lists their sources.

**One roof for both.** The car and the chapter build the roof from the same two modules. `tests/roof-cloth.test.ts` holds it to the published height. The chapter also takes the painted cover with its trim and seal from the generated car, so they meet the body exactly.

**Photographs over the model.** `../../workbench/photo-cameras.json` holds these ten cameras as well. The [workbench](../../README.md#model-workbench) uses them for its entry **Generated GLB with its roof closed**.

**Less certain.**

- The photographs of the closed roof place the roll-over hoops 1.4–3 cm farther back than those of the open car. That is within the error of the two sets of cameras, so the hoops stayed where they were.
- The lower ends of the slope and its channel are out of sight. Porsche's parts catalogue probably lists the slope as the carpeted rear panel trim (illustration 807-005, item 12). Its nuts do not show in the photographs and are left out.
- The receiver and pockets of the header were measured in a single photograph.

## Revision 3 reference choices

The spoiler and its raised lid lip are omitted at the user's request, even where visible in a reference photograph. The rear bumper retains the paired outer dark inserts and exhaust opening. The source geometry and generated GLB are updated together; the shared car is used by all fifteen component tours, while their explanatory assembly geometry stays separate.

The supplied photographs drive appearance rather than a single factory option specification. The period Porsche brochure [_The new Boxster_](https://xr793.com/wp-content/uploads/2022/01/2009-Porsche-Boxster.pdf) supplies additional original reference views: printed pages 14–17 for the front/rear lighting and bumper design, 66–67 for the flattened rear hoops, 74–75 for seat forms and 80–81 for wind deflectors. Its photographs depict different equipment combinations; dimensions and trim reconstructed from them are visual approximations.

Matching before/after renders are kept locally in `dist/model-refinement/`: front, low front, head-on, side, rear, straight rear and cabin. Geometry checks cover the painted lid centrelines, mirrored lamp envelopes and the exported seat/hoop/windscreen relationship.

Close low-angle front/rear comparisons are in `dist/hood-refinement/`. The follow-up fixes the pointed lid-to-bumper joins that higher viewpoints concealed. Regression checks sample the actual front and rear edge stations as well as the inner lid surfaces; the previous GLB fails the edge check.

Front-bumper comparisons are in `dist/bumper-refinement/`. The [front-on photograph of a green 2010 Boxster](https://www.elferspot.com/en/car/porsche-boxster-2010-800009/) and the period Porsche brochure show a broad, smoothly convex panel above the number plate. The old nose profile recessed an intermediate station, introducing an S-bend that the clear-coat reflections exaggerated into an oval dent. Moving that station forward restores a continuous convex face while retaining the bonnet edge, outer bumper envelope and fitted opening outlines. Its coordinates remain visual reconstruction parameters, not factory dimensions. A regression test ray-samples the actual shipped GLB across this panel and rejects reverse curvature; the old asset fails it. Front, level, low and three-quarter renders use matching cameras and lighting.

The reconstruction is visually guided rather than scanned or manufacturer CAD. Unseen cabin surfaces, small controls and lamp internals are approximated, and different trim in the photographs cannot describe one exact factory configuration. Mechanical pipe routing and exploded-part separation remain schematic. The source and generated model are covered by the project's MIT license.

The headlamp refinement uses the [987.2 headlamp close-up from Rennlights](https://rennlights.com/product/porsche-headlight-repair-replace-cover-987-2-cayman-boxster/), the green front-on photograph above and the period Porsche lighting photographs credited in chapter 16. A full-opacity transmissive material preserves cover reflections and grazing-angle highlights; the previous 9% alpha surface made them almost disappear. The glass-like material parameters, crown and wall thickness are visual modelling choices, not measured factory optical specifications. Tests inspect the exported GLB for closed, correctly oriented lens surfaces, retained refraction, perimeter fit within the seal, and optical elements enclosed behind the cover. Matching close, side, overhead and whole-car renders are kept in `dist/headlamp-refinement/`.

## Bonnet crown refinement

The user's red 987.2 front-three-quarter photograph supplied on 12 November 2026 guides the latest bonnet revision. The previous centreline lay below the wing crests, making the bonnet curve inwards across its width. Revised centreline stations give it a shallow outward crown. A quadratic front roll removes a second reverse curve near the leading edge; the correction fades before the lamp-bearing wings. Its outgoing tangent continues into the bumper shoulder, with the first upper-bumper station adjusted to preserve the convex nose.

Matching views in `dist/bonnet-refinement/` keep the paint, studio lighting and cameras unchanged. The exported-GLB regression checks the bonnet across its width and along its front roll; existing checks retain the bumper curvature and headlamp fit. These are photo-guided surfaces rather than measured factory contours.

## Side-profile refinement

The user's side-by-side reference supplied on 12 November 2026 and the [larger green side photograph](https://s1.cdn.autoevolution.com/images/gallery/PORSCHE-Boxster--987--3819_5.jpg) guide the silhouette. Published dimensions were checked separately against Porsche's January 2010 UK brochure, [printed pp. 126–127](https://mrsportscars.com/wp-content/uploads/2019/11/Porsche-Boxster-987-Gen-2-Sales-Brochure-UK-US-2010-2011.pdf#page=59): 4,342 mm length, 1,801 mm body width, 1,952 mm with mirrors and 2,415 mm wheelbase. The 1,292 mm catalogue height includes the raised roof; it is not a height target for the open model. Perspective photographs are not used to rescale the wheelbase or tyres.

The old outer flank extended to the low underfloor, giving the doors a slab-like profile. The rocker now turns in above a narrow dark undertray edge, with a separate bead and a higher door-bottom seam. Raised front wings and rear haunches restore the upper silhouette, lifting the bonnet's centre and crests together to retain its outward crown. The rear arch clearance is reduced; axle and wheel positions remain fixed. The door handles, side inlets and mirrors follow the higher shoulders. The windscreen has a more upright rake, and the roll hoops sit closer behind the head restraints.

Shared frame and hoop factories also position the roof latch, glass/aerial, protection structure and belt guides. Updated posters use those same installed parts. Before/after views in `dist/side-proportions/` retain matching cameras, materials and lighting; the level side comparison uses a long focal length to minimise perspective distortion. Exported-GLB tests protect the overall envelopes and axle spacing, plus broad photo-guided shoulder, rocker, windscreen and hoop-spacing bands. Those silhouette bands are modelling guards, not Porsche fitting dimensions.

## Rear profile and rollover-hoop refinement

The user's rear comparison supplied on 12 November 2026 was traced to the [Williams Crawford green 2009 Boxster gallery](https://www.williamscrawford.co.uk/showroom/porsche-987-gen-ii-boxster-pdk-2009/). Its straight rear and low quarter views guide the tapered luggage lid, near-horizontal lower seam, rounded lower corners, painted roof-compartment cover and flattened hoop tops. The larger [period green rear photograph](https://pictures.motorheads.com/IMG/jpg/202307/2009-porsche-boxster-2-2.jpg) supplies a complementary view of the silver/tan hoop trim and clear centre panel. Gallery photographs are visual references, not factory dimensions or evidence of the reference car's exact equipment.

The luggage-lid outline wraps down onto the rear shoulder between the lamps. The rear roll continues the lid's shallow crown. Close rear photographs of the reference car show the high-mounted stop light under the painted lip at the front of the luggage lid. A tapered pocket in the lid surface follows those photos. The clear lens and its seal share the pocket wall. Porsche PET **905-005**, item **10**, establishes the lamp's identity. [Parts catalogue, p. 557](../../../book/16-lighting-electrical-systems-and-security/part-reference/pet-905-005-p557.png).

The cabin and rear photos show each hoop's round shoulders and sloping legs. The tan cover wraps to the side returns, where it meets the silver rear shell. The mesh openings follow the hoop curves. The centre windbreak fits between the hoops with a clear upper edge. Porsche PET **812-001** identifies the mesh side inserts and clear centre windbreak. The shared outline also drives the protection chapter's schematic steel frame. The contour measurements are visual estimates. [Parts catalogue, p. 421](../../../book/14-roof-glass-seals-and-drainage/part-reference/pet-812-001-p421.png).

## Facelift body and glazing refinement

The front-on, side and low three-quarter photographs of the [Williams Crawford 2.9-litre car](https://www.williamscrawford.co.uk/showroom/porsche-987-gen-ii-boxster-pdk-2009/) (gallery images 0706, 0728 and 0715) guide the headlamp outline, lower grilles and windscreen. The [green 2010 Boxster gallery](https://carsandbids.com/auctions/r4Yw2Wvn/2010-porsche-boxster) and Porsche's [2010 studio photograph](https://www.centuryu.com/uploads/1/4/4/6/144698822/2010_boxster.pdf#page=12) corroborate the contours. The wheel centres and catalogue wheelbase anchor the perspective comparison. The galleries show individual equipment choices, and the photographs are reference material for the original mesh.

Raised front wings frame the shallow bonnet. The sloping covers follow a diagonal outline with outboard main reflectors, inboard secondary optics and a continuous bright inner surround. Lower grille vanes sit inside the openings and the painted bumper lips wrap around the corners. In profile, a tapered rocker, recessed silver side intake and swept windscreen replace the former rectangular shapes. All dimensions used to shape the panels and trim are visual estimates. Matched renders are kept locally in `dist/model-photo-refinement/`.
