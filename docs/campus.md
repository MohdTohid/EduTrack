# Bennett University directory

The directory is an editable historical starting point. EduTrack is independent of the university. Reconfirm current room usage, map accuracy, entrance access, artwork and reuse permissions before relying on them for campus operations.

## Sources

- [Campus land-use plan, page 19](https://www.bennett.edu.in/wp-content/uploads/2024/05/7.1.5_Policy.pdf#page=19) supplies the road geometry and main campus features. The [2023 campus road map, page 10](https://www.bennett.edu.in/wp-content/uploads/2023/04/BUMUN2023.pdf#page=10) also identifies parking by A Block. Its capacity and occupancy are unknown.
- [March 2024 laboratory directory](https://www.bennett.edu.in/wp-content/uploads/2024/03/List-of-Labs.pdf) supplies 121 lab identifiers, buildings and floors. Labels are shortened and spacing in codes is normalized. P and T have no reliable coordinates on the reference map.
- The May 2024 seating plans for [A Block](https://www.bennett.edu.in/wp-content/uploads/2024/05/A-BLOCK-SEATING-PLAN-FOR-EVEN-SEMESTER-END-TERM-EXAMINATION-MAY-2024.pdf) and [B Block](https://www.bennett.edu.in/wp-content/uploads/2024/05/B-BLOCK-SEATING-PLAN-FOR-EVEN-SEMESTER-END-TERM-EXAMINATION-MAY-2024.pdf) supply 21 teaching and exam room identifiers and floors. Labels interpret the room codes. Student records and exam assignments are excluded.
- [January 2025 venue list, page 2](https://www.bennett.edu.in/wp-content/uploads/2025/03/Orientation_NAAC-PTV_07-08-Jan-2025.pdf#page=2) supplies four additional rooms and five facilities. The [library report](https://www.bennett.edu.in/wp-content/uploads/2024/03/4_21A.pdf#page=3) distinguishes the A Block libraries and New Central Library in M Block. The [infrastructure report](https://www.bennett.edu.in/wp-content/uploads/2024/04/4.3.1-A.pdf#page=11) locates the latter at ground level.
- Control points use [OpenStreetMap campus data](https://www.openstreetmap.org/way/547845046) including ways 773744296, 773744297 and 773744298. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License. The plan registration and routing geometry are in lib/plan.ts.

## How routes work

The 1520-pixel-wide land-use plan was aligned to three corresponding points near the entrance, main circle and B Block bend. The estimated coordinates are not surveyed building entrances. The app draws simplified block outlines, fields and road segments from the plan with Leaflet. It uses no paid tiles or routing API.

The route engine splits traced road segments into short edges. Dijkstra’s algorithm finds the shortest connected path between nearby road points. A starting point or destination farther than 65 metres from the road graph has no estimated route. Distance is the sum of traversed road segments. The estimate assumes 75 metres per minute and excludes walking between the pin and road, stairs and indoor travel. Some roads have restricted access. Always follow campus staff and posted signs. A room inherits its building pin unless an administrator provides coordinates.

The source plan and graph are static. Changing a pin in Admin updates the directory and route endpoints. Changes to roads, closures and building outlines require revising lib/plan.ts after checking a newer plan. A QR code opens a place card. On a loopback-only server, QR links are reachable only on the server computer. Publish over HTTPS before distributing QR codes.

The generated home and place artwork is decorative. It is neither a photograph nor a navigation reference.
