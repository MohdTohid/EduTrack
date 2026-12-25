# Campus artwork

The home page and place cards use generated illustrations. For room names and directions, follow the [directory sources](campus.md).

[![Campus illustration](../public/campus.webp)](../public/campus.webp)

## Home page

Keep the building on the right of [campus.webp](../public/campus.webp). The heading and search field sit over the sky on desktop. Check the crop on a narrow phone screen as well. The mobile layout adds a vertical fade behind the heading.

## Place cards

[places.webp](../public/places.webp) contains four equal panels. The background positions in [globals.css](../app/globals.css) select a panel for each card.

| | Left | Right |
| --- | --- | --- |
| Top | Academic block · `.art1` | Library · `.art2` |
| Bottom | Sports field · `.art3` | Café · `.art4` |

Keep the panels flush against one another so the cards don’t pick up a border. Place names belong in the interface, where people can search and read them.

## README screenshots

The [screenshots](images/) show the app with the sample directory. To refresh them, use the home screen and the B-LA-104 example from the [README](../README.md). Capture a signed-out session so the pictures contain no personal details.
