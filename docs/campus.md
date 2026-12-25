# Bennett University directory

The [room finder](https://edutrack-bennett.onrender.com/#rooms) starts with 146 rooms from university documents published between 2023 and 2025. Room assignments can change each term. If the sign on a door differs from the listing, [report the room code and floor](https://github.com/MohdTohid/EduTrack/issues/new?template=campus-correction.md). Leave student details out of the report.

## Where the names and locations came from

- [Campus land-use plan, page 19](https://www.bennett.edu.in/wp-content/uploads/2024/05/7.1.5_Policy.pdf#page=19) supplies the road geometry and main campus features. The [2023 campus road map, page 10](https://www.bennett.edu.in/wp-content/uploads/2023/04/BUMUN2023.pdf#page=10) also identifies parking by A Block. Its capacity and occupancy are unknown.
- [March 2024 laboratory directory](https://www.bennett.edu.in/wp-content/uploads/2024/03/List-of-Labs.pdf) supplies 121 lab identifiers, buildings and floors. Labels are shortened and spacing in codes is normalized. P and T have no reliable coordinates on the reference map.
- The May 2024 seating plans for [A Block](https://www.bennett.edu.in/wp-content/uploads/2024/05/A-BLOCK-SEATING-PLAN-FOR-EVEN-SEMESTER-END-TERM-EXAMINATION-MAY-2024.pdf) and [B Block](https://www.bennett.edu.in/wp-content/uploads/2024/05/B-BLOCK-SEATING-PLAN-FOR-EVEN-SEMESTER-END-TERM-EXAMINATION-MAY-2024.pdf) supply 21 teaching and exam room identifiers and floors. Labels interpret the room codes. Student records and exam assignments are excluded.
- [January 2025 venue list, page 2](https://www.bennett.edu.in/wp-content/uploads/2025/03/Orientation_NAAC-PTV_07-08-Jan-2025.pdf#page=2) supplies four additional rooms and five facilities. The [library report](https://www.bennett.edu.in/wp-content/uploads/2024/03/4_21A.pdf#page=3) distinguishes the A Block libraries and New Central Library in M Block. The [infrastructure report](https://www.bennett.edu.in/wp-content/uploads/2024/04/4.3.1-A.pdf#page=11) locates the latter at ground level.
- Control points use [OpenStreetMap campus data](https://www.openstreetmap.org/way/547845046) including ways 773744296, 773744297 and 773744298. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License. The outlines and paths are in [lib/plan.ts](../lib/plan.ts).

## Reading a route

Try the [walk to the Drone Innovation Lab](https://edutrack-bennett.onrender.com/#map/lab-b-la-104). The route starts at Main Entrance and follows mapped roads towards B Block. Most rooms use the pin for their building. An administrator can give a particular room its own coordinates.

The [route calculation](../lib/routing.ts) splits the roads into short segments and uses Dijkstra’s algorithm to find the shortest connected path. If either end is more than 65 metres from the nearest mapped road point, EduTrack leaves the route blank.

Walking time assumes 75 metres per minute. It covers the road segments only. Allow extra time between the road and the entrance, and for stairs and corridors. Check signs for access restrictions and temporary closures.

## Updating the map

The campus plan was aligned using three points near the entrance, main circle and B Block bend. Pins are estimates. P and T Blocks still need reliable coordinates.

- To correct a location, update its pin in Admin.
- To change a path or building outline, verify it on site and edit [the campus plan](../lib/plan.ts).
- To print a QR code, use **Share** from the [live app](https://edutrack-bennett.onrender.com/). A code made on localhost points back to the device that scans it.

EduTrack is independent of the university. The [illustrations](artwork.md) are decorative. Check current access, accuracy and reuse permissions before using this material for campus operations.
