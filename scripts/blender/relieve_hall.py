"""The hall of the Relieve cinema: tiers, walls, ceiling, curtains and lamps. Same figures as `domain/room/room-plan.ts`."""
import math

from relieve_shapes import Shape, box, cushion, grid, quad

PLAN = {'rows': 6, 'seatsPerRow': 11, 'seatWidth': 0.92, 'rowDepth': 1.4, 'riser': 0.42, 'firstRowZ': 6, 'rowRadius': 24, 'eyeHeight': 1.18}
HALF_WIDTH = 6.8
FRONT, BACK, CEILING = -0.9, 14.2, 7.4
SCREEN_RADIUS = 20
AISLE = 5.2
#: From where the legs go to where the row ahead has its back.
FRONT_OF_ROW = 0.78
BAYS = 7


def sag(x):
    return PLAN['rowRadius'] - math.sqrt(PLAN['rowRadius'] ** 2 - x * x)


def edge_z(row, x):
    return PLAN['firstRowZ'] + row * PLAN['rowDepth'] - FRONT_OF_ROW - sag(x)


def floor_at(z, x):
    """Height of the carpet under a point."""
    rows = [row for row in range(1, PLAN['rows']) if z >= edge_z(row, x)]
    return PLAN['riser'] * (rows[-1] if rows else 0)


def tiers(shape, lamps):
    columns = 28
    xs = [-HALF_WIDTH + 2 * HALF_WIDTH * i / columns for i in range(columns + 1)]
    for row in range(PLAN['rows']):
        y = row * PLAN['riser']
        for x0, x1 in zip(xs, xs[1:]):
            near = [FRONT, FRONT] if row == 0 else [edge_z(row, x0), edge_z(row, x1)]
            far = [BACK, BACK] if row == PLAN['rows'] - 1 else [edge_z(row + 1, x0), edge_z(row + 1, x1)]
            quad(shape, [(x0, y, near[0]), (x1, y, near[1]), (x1, y, far[1]), (x0, y, far[0])], 'carpet', (0, 1, 0))
            if row == 0:
                continue
            low = y - PLAN['riser']
            quad(shape, [(x0, low, near[0]), (x1, low, near[1]), (x1, y, near[1]), (x0, y, near[0])], 'carpet', (0, 0, -1), smooth=True)
            # Brass nose on the edge.
            quad(shape, [(x0, y - 0.03, near[0] - 0.012), (x1, y - 0.03, near[1] - 0.012), (x1, y + 0.004, near[1] - 0.012), (x0, y + 0.004, near[0] - 0.012)], 'brass', (0, 0, -1))
            quad(shape, [(x0, y + 0.004, near[0] - 0.012), (x1, y + 0.004, near[1] - 0.012), (x1, y + 0.004, near[1] + 0.03), (x0, y + 0.004, near[0] + 0.03)], 'brass', (0, 1, 0))
        if row == 0:
            continue
        # Half a step in each aisle, with a light under both noses.
        for side in (-1, 1):
            inner, outer = side * AISLE, side * HALF_WIDTH
            middle = (inner + outer) / 2
            z = edge_z(row, middle)
            turn = side * math.asin(middle * side / PLAN['rowRadius'])
            box(shape, (HALF_WIDTH - AISLE + 0.1, PLAN['riser'] / 2, 0.36), (middle, y - PLAN['riser'] * 0.75, z - 0.18), 'carpet', skip='-y +z', turn=turn)
            for up, out in ((0.03, 0.02), (0.03 + PLAN['riser'] / 2, 0.38)):
                spot = (middle, y - up - 0.012, z - out)
                box(shape, (0.95, 0.012, 0.014), spot, 'step', skip='+z', turn=turn)
                lamps['steps'].append(((spot[0], spot[1] - 0.01, spot[2] - 0.03), turn))


def side_wall(shape, lamps, side):
    x = side * HALF_WIDTH
    length = (BACK - FRONT - 1.7) / BAYS
    start = FRONT + 1.7
    quad(shape, [(x, 0, FRONT), (x, 0, BACK), (x, CEILING, BACK), (x, CEILING, FRONT)], 'black', (-side, 0, 0), 'y')
    for bay in range(BAYS):
        z0, z1 = start + bay * length, start + (bay + 1) * length
        base = floor_at((z0 + z1) / 2, x * 0.95)
        low, high = base + 0.95, CEILING - 0.35
        # Saw teeth: each panel comes out towards the screen, so the back rows don't hear an echo.
        near, far = x - side * 0.3, x - side * 0.1
        quad(shape, [(near, low, z0 + 0.09), (far, low, z1), (far, high, z1), (near, high, z0 + 0.09)], 'fabric', (-side, 0, 0.1), 'y')
        # Three seams in the fabric.
        for k in (1, 2, 3):
            y = low + (high - low) * k / 4
            quad(shape, [(near - side * 0.002, y - 0.008, z0 + 0.09), (far - side * 0.002, y - 0.008, z1), (far - side * 0.002, y + 0.008, z1), (near - side * 0.002, y + 0.008, z0 + 0.09)], 'black', (-side, 0, 0.1), 'y')
        box(shape, (0.36, CEILING, 0.09), (x - side * 0.18, CEILING / 2, z0 + 0.045), 'walnut', 'y', skip='-y +y')
        box(shape, (0.02, CEILING, 0.02), (x - side * 0.365, CEILING / 2, z0 + 0.045), 'brass', 'y', skip='-y +y')
        # Walnut skirting under the panel, with its rail.
        box(shape, (0.1, 0.95 + 0.42, z1 - z0 - 0.09), (x - side * 0.1, base + 0.475 - 0.21, (z0 + z1 + 0.09) / 2), 'walnut', 'z', skip='-y +y -z +z')
        box(shape, (0.34, 0.05, z1 - z0 - 0.09), (x - side * 0.15, low, (z0 + z1 + 0.09) / 2), 'walnut', 'z', skip='-z +z')
        middle = (z0 + z1) / 2 + 0.05
        wall = (near + far) / 2
        if bay % 2 == 0:
            sconce(shape, lamps, (wall - side * 0.09, low + 1.35, middle), side)
        else:
            speaker(shape, (wall - side * 0.17, 4.9 + base * 0.35, middle), side)


def sconce(shape, lamps, center, side):
    """Two half cylinders of brass, open up and down, with the light inside."""
    x, y, z = center
    for low, high in ((0.03, 0.3), (-0.3, -0.03)):
        def point(u, v, low=low, high=high):
            angle = math.pi * u
            return (x + side * 0.05 - side * 0.09 * math.sin(angle), y + low + (high - low) * v, z + 0.09 * math.cos(angle))
        grid(shape, point, 12, 1, 'brass', lambda u, v: (v * 0.27, u * 0.28), (-side, 0, 0))
    box(shape, (0.05, 0.66, 0.1), (x + side * 0.06, y, z), 'brass', 'y')
    for up in (-1, 1):
        rim = y + up * 0.292
        fan = [(x + side * 0.05 - side * 0.082 * math.sin(math.pi * k / 8), rim, z + 0.082 * math.cos(math.pi * k / 8)) for k in range(9)]
        quad(shape, fan, 'lamp', (0, up, 0))
        lamps['sconces'].append(((x - side * 0.03, y + up * 0.31, z), up))


def speaker(shape, center, side):
    x, y, z = center
    lean, turn = 0.0, side * 0.12
    box(shape, (0.26, 0.62, 0.42), (x, y, z), 'plastic', 'y', turn=turn, lean=lean)
    box(shape, (0.02, 0.56, 0.36), (x - side * 0.14, y, z - 0.0), 'black', 'y', turn=turn)
    box(shape, (0.12, 0.1, 0.1), (x + side * 0.16, y, z), 'plastic')


def back_wall(shape, lamps):
    columns = 6
    width = 2 * HALF_WIDTH / columns
    base = (PLAN['rows'] - 1) * PLAN['riser']
    quad(shape, [(-HALF_WIDTH, 0, BACK), (HALF_WIDTH, 0, BACK), (HALF_WIDTH, CEILING, BACK), (-HALF_WIDTH, CEILING, BACK)], 'black', (0, 0, -1), 'y')
    for i in range(columns):
        x = -HALF_WIDTH + (i + 0.5) * width
        cushion(shape, (width - 0.12, CEILING - base - 1.5, 0.12), (x, base + 1 + (CEILING - base - 1.5) / 2, BACK - 0.08), 'fabric', 0.03, (3, 4, 1), puff=0.02)
    for i in range(columns + 1):
        box(shape, (0.08, CEILING - base, 0.2), (-HALF_WIDTH + i * width, (CEILING + base) / 2, BACK - 0.1), 'walnut', 'y', skip='-y +y +z')
    box(shape, (2 * HALF_WIDTH, 0.95, 0.1), (0, base + 0.475, BACK - 0.05), 'walnut', 'x', skip='-y +z')
    box(shape, (2 * HALF_WIDTH, 0.05, 0.22), (0, base + 0.96, BACK - 0.1), 'walnut', 'x', skip='+z')
    # Window of the projection room.
    box(shape, (1.1, 0.5, 0.06), (0, 6.2, BACK - 0.19), 'walnut', 'x', skip='+z')
    box(shape, (0.9, 0.32, 0.02), (0, 6.2, BACK - 0.225), 'black', 'x', skip='+z')


def ceiling(shape, lamps):
    quad(shape, [(-HALF_WIDTH, CEILING, FRONT), (HALF_WIDTH, CEILING, FRONT), (HALF_WIDTH, CEILING, BACK), (-HALF_WIDTH, CEILING, BACK)], 'black', (0, -1, 0))
    z = 1.3
    while z < BACK - 0.1:
        box(shape, (2 * HALF_WIDTH - 0.7, 0.14, 0.06), (0, CEILING - 0.17, z), 'walnut', 'x', skip='+y -x +x')
        z += 0.2
    for side in (-1, 1):
        box(shape, (0.35, 0.3, BACK - FRONT), (side * (HALF_WIDTH - 0.175), CEILING - 0.15, (BACK + FRONT) / 2), 'walnut', 'z', skip='+y -z +z')
    for x in (-4.2, -1.4, 1.4, 4.2):
        for z in (4, 7.4, 10.8):
            points = [(x + 0.07 * math.cos(math.pi * k / 6), CEILING - 0.243, z + 0.07 * math.sin(math.pi * k / 6)) for k in range(12)]
            quad(shape, points, 'lamp', (0, -1, 0))
            lamps['spots'].append((x, CEILING - 0.27, z))


def screen_wall(shape):
    # Black cloth behind the picture and around it.
    def cloth(u, v):
        angle = (u - 0.5) * 10.9 / SCREEN_RADIUS
        return (SCREEN_RADIUS * math.sin(angle), 0.55 + v * 6.6, SCREEN_RADIUS - SCREEN_RADIUS * math.cos(angle) - 0.06)
    grid(shape, cloth, 24, 1, 'velvet', lambda u, v: (v * 6.6, u * 10.9), (0, 0, 1))
    quad(shape, [(-HALF_WIDTH, 0, FRONT), (HALF_WIDTH, 0, FRONT), (HALF_WIDTH, CEILING, FRONT), (-HALF_WIDTH, CEILING, FRONT)], 'black', (0, 0, 1), 'y')
    # Low stage of walnut with a brass line.
    def front(u, v):
        angle = (u - 0.5) * 13.7 / SCREEN_RADIUS
        return (SCREEN_RADIUS * math.sin(angle), v * 0.55, SCREEN_RADIUS + 0.45 - SCREEN_RADIUS * math.cos(angle))
    grid(shape, front, 24, 1, 'walnut', lambda u, v: (u * 13.7, v * 0.55), (0, 0, 1))
    grid(shape, lambda u, v: tuple(a + b for a, b in zip(front(u, 1), (0, 0, -v * 1.2))), 24, 1, 'black', lambda u, v: (u * 13.7, v * 1.2), (0, 1, 0))
    grid(shape, lambda u, v: tuple(a + b for a, b in zip(front(u, 0.93 + v * 0.05), (0, 0, 0.006))), 24, 1, 'brass', lambda u, v: (u * 13.7, v * 0.03), (0, 0, 1))
    for side in (-1, 1):
        curtain(shape, side)
    # Pelmet: the same cloth in short pleats.
    def pelmet(u, v):
        x = (u - 0.5) * 2 * HALF_WIDTH
        fold = 0.045 * math.sin(x * 2 * math.pi / 0.24)
        return (x, CEILING - 0.02 - v * (0.62 + 0.06 * math.cos(x * 2 * math.pi / 1.7)), 1.12 + fold * (0.3 + 0.7 * v))
    grid(shape, pelmet, 340, 2, 'curtain', lambda u, v: (v * 0.6, u * 14), (0, 0, 1))


def curtain(shape, side):
    folds, width = 9, 1.55
    def point(u, v):
        x = 5.28 + u * width
        phase = u * folds * 2 * math.pi
        deep = 0.1 + 0.03 * math.sin(phase * 0.37 + side)
        # Pleats open a little towards the floor.
        fold = deep * (0.75 + 0.35 * v) * math.sin(phase + 0.35 * math.sin(phase * 0.5) + 0.25 * v)
        return (side * (x + 0.02 * math.cos(phase)), CEILING - 0.05 - v * (CEILING - 0.6), 0.78 + fold)
    grid(shape, point, folds * 10, 6, 'curtain', lambda u, v: (v * 6.8, u * 3), (0, 0, 1))


def hall():
    shape = Shape()
    lamps = {'steps': [], 'sconces': [], 'spots': []}
    tiers(shape, lamps)
    for side in (-1, 1):
        side_wall(shape, lamps, side)
    back_wall(shape, lamps)
    ceiling(shape, lamps)
    screen_wall(shape)
    return shape, lamps


def seat_places():
    """Where the eyes of each viewer go, on their floor: x, y, z and the turn around y. Row by row."""
    places = []
    for row in range(PLAN['rows']):
        for column in range(PLAN['seatsPerRow']):
            x = (column - (PLAN['seatsPerRow'] - 1) / 2) * PLAN['seatWidth']
            places.append((x, row * PLAN['riser'], PLAN['firstRowZ'] + row * PLAN['rowDepth'] - sag(x), math.asin(x / PLAN['rowRadius'])))
    return places
