# Chapter 02 image credits

These are contemporary Porsche photographs extracted as their original JPEG image objects from Porsche-authored PDF brochures. Copyright remains with Dr. Ing. h.c. F. Porsche AG. Collector hosting does not transfer the rights; the book's MIT licence does not apply to these photographs. They are retained locally for the requested personal-reading draft.

The chapter's separate [factory parts-reference archive](../part-reference/README.md) contains 13 unaltered full-page renderings from Porsche PET 987209, dated 19 July 2018. Its source, hash, exact PDF/plate/item locators, applicability and copyright limits are recorded there. These factory excerpts are also excluded from the MIT licence.

## `2009-launch-boxster-s.jpg`

- Subject: red facelift **Boxster S**, side profile. It is a comparison car, not the book's reference 2.9.
- Origin: Porsche, *The new Boxster*, UK edition **08/08**, WVK 314 725 09 GB/UK, © Porsche AG 2008.
- Location: PDF page 6 of 63, unnumbered photographic spread between printed pp. 10 and 12.
- Exact source: <https://porschecarshistory.com/wp-content/old/brochures5/26/2009%20987%20Boxster%20UK.pdf#page=6>.
- Downloaded and verified 10 November 2026. Extracted with `pdfimages -f 6 -l 6 -j`; original JPEG retained without crop, text overlay, colour alteration or recompression. Brochure contains the photograph across its whole spread; the exported object contains no brochure text.
- Limits: visible wheels, brakes and trim do not establish 2.9 standard equipment or another car's options.

## `2010-spyder-rear.jpg`

- Subject: rear view of the **Boxster Spyder**, showing rear-deck forms, open cabin and model script.
- Origin: Porsche, *The Boxster Spyder*, UK edition **01/10**, WSLB1101000225 GB/UK, © Porsche AG 2010.
- Location: printed p. 15, right-hand photograph on PDF page 6 of 24.
- Exact source: <https://porschecarshistory.com/wp-content/old/brochures2/93/2010%20987%20Boxster%20Spyder.pdf#page=6>.
- Original locally archived brochure was independently checked against the online Porsche-authored edition on 10 November 2026. Extracted with `pdfimages -f 6 -l 6 -j`; image object `001` retained unchanged, without crop or recompression.
- Limits: this illustrates the Spyder body comparison. The photograph does not establish a market launch date or hidden factory equipment.


## Visual review additions — 13 November 2026

`ImageComparison` with four separately imported original photographs

The front comparison uses the unchanged predecessor Porsche JPEG from *Boxster*, 05/07, WVK 310 320 08 E/WW, PDF5 object16 (printed10), and the existing 2010 ordinary Boxster front photograph. The predecessor front is mirrored only by CSS to match the revised car’s direction; this is stated in the caption. Original source: https://xr793.com/wp-content/uploads/2022/01/2008-Porsche-Boxter.pdf . The earlier low-resolution rear-light crops have been replaced by the original-resolution photographs documented below. The React layout keeps all four image files separate. Angles and options differ, so these show styling rather than photogrammetry.

Factory material retains Porsche’s original rights; React composition/labels and original teaching drawings are original project work. No generative alteration of documentary photographs.

## Original-resolution rear photographs — 13 November 2026

These replace the small rear-light crops. Downloaded unchanged from the original-file links; the React viewport crops the display and mirrors the predecessor rear-light photograph horizontally to match the revised lamp’s direction. The file pages identify the photographer, date and reuse terms. Visible styling is compared with Porsche’s period publications; these photographs alone do not prove original equipment on an individual vehicle.

### `9871-rear-original.jpg` · retired 986 reference

- Subject: 986, not 987.1. This file is no longer published in the comparison. Title: *Porsche Boxster rear 20070323.jpg*. Photographer: Rudolf Stricker.
- Source and reuse terms: [Public domain](https://commons.wikimedia.org/wiki/File:Porsche_Boxster_rear_20070323.jpg).
- Original file: <https://upload.wikimedia.org/wikipedia/commons/9/9d/Porsche_Boxster_rear_20070323.jpg>. Dimensions: 1880 × 994.
- SHA-256: `4588db5092d2a5791057120aa26350390de6e1189925949a63f521593e73c64d`.
- Preparation: original downloaded JPEG retained byte-for-byte. No pixel crop, compositing or annotation baked into the file.

### `9872-rear-original.jpg`

- Title: *Porsche Boxster (987) Facelift rear 20100724.jpg*. Photographer: M 93.
- Source and reuse terms: [Attribution licence (credit the photographer)](https://commons.wikimedia.org/wiki/File:Porsche_Boxster_(987)_Facelift_rear_20100724.jpg).
- Original file: <https://upload.wikimedia.org/wikipedia/commons/d/d2/Porsche_Boxster_%28987%29_Facelift_rear_20100724.jpg>. Dimensions: 2182 × 1236.
- SHA-256: `ae681a8138e68c758bcdcd1fa46e5443b01212a265d28bb0f51ba20d99253baf`.
- Preparation: original downloaded JPEG retained byte-for-byte. No pixel crop, compositing or annotation baked into the file.

## Final review correction — 14 November 2026

The comparison now uses the verified factory 987.1 lamp, `9871-tail-lamp-period.jpg`, extracted unchanged from Porsche *Boxster*, 05/07, printed p. 17 / PDF p. 7, object 23, 525 × 260 pixels; SHA-256 `20fd63bf2995b5587256c6319b08cd3a738cc74fb3a070ae1f48352d6f526f77`. React mirrors it for the comparison. The former `9871-rear-original.jpg` is a 986 reference and is no longer used or claimed to depict a 987.1. The predecessor front is PDF p. 5 object 16, not object 17.
