"""One armchair of the Relieve cinema. The eyes of whoever sits on it are over the origin, looking to -z."""
import math

from relieve_shapes import Shape, box, ring
from relieve_shapes import cushion as stuffed_block

SEAT_WIDTH = 0.92
WIDE = 0.6
ARM = (SEAT_WIDTH - WIDE) / 2


def seat(is_near):
    """The far ones have the same shape with fewer faces."""
    shape = Shape()

    def cushion(*args, **options):
        stuffed_block(*args[:5], args[5] if is_near else (1, 1, 1), **options)

    lean = math.radians(13)
    # Cushion, with its front roll, and the panel under it.
    cushion(shape, (WIDE, 0.17, 0.5), (0, 0.4, -0.16), 'leather', 0.05, (4, 2, 4), lean=math.radians(4), puff=0.025)
    cushion(shape, (WIDE, 0.13, 0.13), (0, 0.395, -0.44), 'leather', 0.06, (4, 1, 1), puff=0.01)
    cushion(shape, (WIDE - 0.02, 0.26, 0.07), (0, 0.2, -0.43), 'leather', 0.03, (4, 2, 1), puff=0.01)

    # The back is three stuffed parts, one over the other.
    def back(height, up, depth, puff):
        y = 0.46 + up * math.cos(lean)
        z = 0.2 + up * math.sin(lean)
        cushion(shape, (WIDE, height, depth), (0, y, z), 'leather', 0.05, (4, 2, 1), lean=lean, puff=puff)

    back(0.27, 0.12, 0.17, 0.03)
    back(0.25, 0.375, 0.15, 0.025)
    back(0.2, 0.6, 0.18, 0.035)
    # The shell behind. The far ones only need its outline.
    cushion(shape, (WIDE + 0.05, 0.84, 0.09), (0, 0.735, 0.39), 'plastic', 0.045, (3, 3, 1), lean=lean, puff=0.012)
    # Arms: leather on top, walnut on the sides, and a brass cup holder.
    for side in (-1, 1):
        x = side * (WIDE + ARM) / 2
        cushion(shape, (ARM - 0.01, 0.07, 0.56), (x, 0.625, -0.13), 'leather', 0.03, (2, 1, 4), puff=0.008)
        box(shape, (ARM - 0.03, 0.56, 0.62), (x, 0.31, -0.1), 'walnut', 'z', skip='-y +y')
        if is_near:
            ring(shape, 0.048, 0.04, 0.02, (x, 0.662, -0.33), 'brass', 14)
    box(shape, (WIDE - 0.04, 0.3, 0.5), (0, 0.17, -0.12), 'black', skip='-y +y -z')
    return shape
