"""BalanceRehab balance board, parametric CadQuery model.

The balance board (plywood plate on a ribbed plastic mount and dome) rests on a foam cap over
a wooden ring. Under the plate: four HC-SR04 sensors looking down at the floor, an ESP32 at the
rim and a coin counterweight on the other side.

Millimetres, Z up, floor at Z = 0. Writes the assembled and exploded scenes as glTF to build/
for rendering. Needs CadQuery 2.x:  pip install cadquery && python balance_board.py
"""

import math
from pathlib import Path

import cadquery as cq

# --- Balance board ----------------------------------------------------------------------------
PLATE_DIAMETER = 395.0          # 39.5 cm, from the sketches
PLATE_THICKNESS = 10.0          # 1 cm, from the sketches
BOARD_HEIGHT = 75.0             # bottom of the dome to top of the plate, 7.5 cm
VENEER = 0.8                    # face veneers: light wood on top, brown underneath
GRIP_THICKNESS = 0.6            # anti-slip sheet on top, assumed
# Sizes below are measured on photos of the board, scaled by the plate's diameter.
GRIP_RIM = 10.0                 # bare wood left around the grip
GRIP_CENTRE_DIAMETER = 113.0    # bare wood disc in the middle
GRIP_STRIP_WIDTH = 15.5         # six bare wood strips
GRIP_STRIP_START = 72.0         # they stop this far from the centre, short of the disc
GRIP_STRIP_COUNT = 6
GRIP_STRIP_ANGLE = 70.0         # first strip, 25 degrees from the ESP32
FLANGE_DIAMETER = 176.0         # flat black mount
FLANGE_THICKNESS = 4.0          # assumed
DOME_DIAMETER = 116.0           # drum under the flange, closed by a shallow curved face
DOME_TAPER = 2.0                # how much narrower the drum gets on each side, assumed
DOME_CURVE = 12.0               # depth of the curved face
RIB_COUNT = 8                   # fins from the drum to the flange's edge, between the screws
RIB_THICKNESS = 3.0
RIB_ROOT_HEIGHT = 30.0
BOLT_COUNT = 8
BOLT_CIRCLE_DIAMETER = 148.0
BOLT_HEAD_DIAMETER = 9.0

# --- Support added under the board (cross-section sketch) ------------------------------------
WOOD_RING_OUTER_DIAMETER = 250.0  # 25 cm
WOOD_RING_INNER_DIAMETER = 220.0  # 22 cm, so 1.5 cm walls
WOOD_RING_HEIGHT = 40.0           # 4 cm, standing on the floor
FOAM_LIP = 10.0                   # foam lips 1 cm thick, inside and outside the wood
FOAM_LIP_DEPTH = 20.0             # lips hang 2 cm down the wood
FOAM_TOP = 30.0                   # 3 cm of foam above the wood's top edge
WOOD_RING_FILLET = 1.5

# --- Electronics -------------------------------------------------------------------------------
SENSOR_NAMES = ("right", "front", "left", "rear")  # at 0, 90, 180 and 270 degrees, as in the firmware
SENSOR_COUNT = 4                # HC-SR04, 90 degrees apart, transducers facing the floor, header inward
RIM_GAP = 10.0                  # outer edge of each sensor to the board's edge, from the photo
SENSOR_RADIUS = PLATE_DIAMETER / 2 - RIM_GAP - 10.0  # board centre; its outer edge is 10 mm out
SENSOR_STANDOFF = 10.0          # gap between plate and sensor board, assumed
ESP32_ANGLE = 45.0              # between two sensors
ESP32_OVERHANG = 5.0            # just the USB end past the board's edge; the rings below are clear either way
ESP32_RADIUS = PLATE_DIAMETER / 2 + ESP32_OVERHANG - 28.0  # 28 mm: board centre to the tip of the USB socket
ESP32_STANDOFF = 5.0
COIN_COUNT = 3                  # counterweight glued under the plate
COIN_DIAMETER = 25.75           # 2-euro coin
COIN_THICKNESS = 2.2
COUNTERWEIGHT_ANGLE = 254.0     # beside the rear sensor
COUNTERWEIGHT_RADIUS = 180.0
COIN_OFFSETS = ((0.0, 0.0), (1.8, 0.9), (-0.6, 2.2))  # each coin slightly out of line

HC_PCB = (45.0, 20.0, 1.6)      # HC-SR04 board, datasheet outline
HC_TRANSDUCER_DIAMETER = 16.0
HC_TRANSDUCER_LENGTH = 12.0
HC_TRANSDUCER_SPACING = 26.0
ESP_PCB = (55.0, 28.0, 1.6)     # ESP32 DevKitC, approximate outline
ESP_MODULE = (25.5, 18.0, 0.8)
ESP_SHIELD = (17.0, 16.0, 3.0)
ESP_HEADER = (50.0, 2.5, 8.5)

# The board is modelled standing on its dome (Z = 0) and then lifted onto the foam cap.
PLATE_BOTTOM = BOARD_HEIGHT - PLATE_THICKNESS
DOME_HEIGHT = PLATE_BOTTOM - FLANGE_THICKNESS  # the dome reaches the floor when standing on it
SEAT_HEIGHT = WOOD_RING_HEIGHT + FOAM_TOP           # floor to the underside of the plate
BOARD_LIFT = SEAT_HEIGHT - PLATE_BOTTOM             # gap left under the dome

OUT = Path(__file__).parent / "build"


def cylinder(diameter, height, z=0.0):
    return cq.Workplane("XY").circle(diameter / 2).extrude(height).translate((0, 0, z))


# --- Balance board ----------------------------------------------------------------------------

def board_plate():
    """Plywood core between two veneers, as (core, top, bottom)."""
    top = cylinder(PLATE_DIAMETER, VENEER, BOARD_HEIGHT - VENEER).edges(">Z").fillet(0.6)
    bottom = cylinder(PLATE_DIAMETER, VENEER, PLATE_BOTTOM).edges("<Z").fillet(0.6)
    return cylinder(PLATE_DIAMETER, PLATE_THICKNESS - 2 * VENEER, PLATE_BOTTOM + VENEER), top, bottom


def board_grip():
    """Anti-slip sheet: a disc with the centre and six radial strips left as bare wood."""
    outer = PLATE_DIAMETER - 2 * GRIP_RIM
    grip = cylinder(outer, GRIP_THICKNESS).cut(cylinder(GRIP_CENTRE_DIAMETER, GRIP_THICKNESS))
    for index in range(GRIP_STRIP_COUNT):
        strip = cq.Workplane("XY").box(outer / 2, GRIP_STRIP_WIDTH, GRIP_THICKNESS * 3, centered=(False, True, True)).translate((GRIP_STRIP_START, 0, 0))
        grip = grip.cut(strip.rotate((0, 0, 0), (0, 0, 1), GRIP_STRIP_ANGLE + index * 360 / GRIP_STRIP_COUNT))
    return grip.translate((0, 0, BOARD_HEIGHT))


def board_dome():
    """Black plastic mount: flat flange under the plate, fins, and a drum with a shallow curved face."""
    flange_z = PLATE_BOTTOM - FLANGE_THICKNESS
    flange = cylinder(FLANGE_DIAMETER, FLANGE_THICKNESS, flange_z).edges("<Z").fillet(1.2)
    radius = DOME_DIAMETER / 2
    drum = (cq.Workplane("XZ").moveTo(0, 0).threePointArc(*_curved_face(radius - DOME_TAPER))
            .lineTo(radius, flange_z + 0.5).lineTo(0, flange_z + 0.5).close().revolve(360, (0, 0, 0), (0, 1, 0)))
    body = flange.union(drum)
    rib_profile = [
        (radius - DOME_TAPER - 1, flange_z + 0.5),
        (FLANGE_DIAMETER / 2 - 1, flange_z + 0.5),
        (FLANGE_DIAMETER / 2 - 1, flange_z - 1.5),
        (radius - DOME_TAPER - 1, flange_z - RIB_ROOT_HEIGHT),
    ]
    for index in range(RIB_COUNT):
        rib = cq.Workplane("XZ").polyline(rib_profile).close().extrude(RIB_THICKNESS / 2, both=True)
        body = body.union(rib.rotate((0, 0, 0), (0, 0, 1), 180 / RIB_COUNT + index * 360 / RIB_COUNT))
    return body


def _curved_face(radius):
    """Middle and end of the arc from the lowest point to the drum's edge."""
    sphere = (radius**2 + DOME_CURVE**2) / (2 * DOME_CURVE)
    half = math.asin(radius / sphere) / 2
    return (sphere * math.sin(half), sphere * (1 - math.cos(half))), (radius, DOME_CURVE)


def board_bolts():
    """Pan-head screws under the flange, with a cross recess."""
    bolts = None
    for index in range(BOLT_COUNT):
        angle = math.radians(index * 360 / BOLT_COUNT)
        z = PLATE_BOTTOM - FLANGE_THICKNESS - 2.2
        head = cylinder(BOLT_HEAD_DIAMETER, 2.2, z).edges("<Z").fillet(0.9)
        for turn in (0, 90):
            slot = cq.Workplane("XY").box(BOLT_HEAD_DIAMETER * 0.6, 0.9, 1.6).translate((0, 0, z)).rotate((0, 0, 0), (0, 0, 1), turn)
            head = head.cut(slot)
        head = head.rotate((0, 0, 0), (0, 0, 1), math.degrees(angle) + 45)
        head = head.translate((BOLT_CIRCLE_DIAMETER / 2 * math.cos(angle), BOLT_CIRCLE_DIAMETER / 2 * math.sin(angle), 0))
        bolts = head if bolts is None else bolts.union(head)
    return bolts


def counterweight():
    """A small stack of coins, slightly out of line like a real stack."""
    coins = []
    for index in range(COIN_COUNT):
        z = PLATE_BOTTOM - (index + 1) * COIN_THICKNESS
        coin = cylinder(COIN_DIAMETER, COIN_THICKNESS - 0.08, z).edges().fillet(0.45)
        coins.append(coin.translate((*COIN_OFFSETS[index], 0)))
    return coins


# --- Support under the board ---------------------------------------------------------------

def wood_ring():
    ring = cq.Workplane("XY").circle(WOOD_RING_OUTER_DIAMETER / 2).circle(WOOD_RING_INNER_DIAMETER / 2).extrude(WOOD_RING_HEIGHT)
    return ring.edges().fillet(WOOD_RING_FILLET)


def foam_cap():
    """Inverted-U foam channel swept around the top edge of the wooden ring."""
    inner, outer = WOOD_RING_INNER_DIAMETER / 2, WOOD_RING_OUTER_DIAMETER / 2
    top, lip_bottom = WOOD_RING_HEIGHT + FOAM_TOP, WOOD_RING_HEIGHT - FOAM_LIP_DEPTH
    profile = [
        (inner - FOAM_LIP, lip_bottom),
        (inner, lip_bottom),
        (inner, WOOD_RING_HEIGHT),
        (outer, WOOD_RING_HEIGHT),
        (outer, lip_bottom),
        (outer + FOAM_LIP, lip_bottom),
        (outer + FOAM_LIP, top),
        (inner - FOAM_LIP, top),
    ]
    cap = cq.Workplane("XZ").polyline(profile).close().revolve(360, (0, 0, 0), (0, 1, 0))
    # Soft rounded outer corners, as cut foam has.
    return cap.edges(cq.selectors.BoxSelector((-200, -200, top - 1), (200, 200, top + 1))).fillet(4.0)


# --- Electronics (local coordinates, mounted under the plate) ---------------------------------

def hc_sr04():
    """Board flat (XY), transducers pointing down (-Z), pin header on the +Y edge."""
    width, depth, thickness = HC_PCB
    pcb = cq.Workplane("XY").box(width, depth, thickness)
    transducers = None
    faces = None
    for x in (-HC_TRANSDUCER_SPACING / 2, HC_TRANSDUCER_SPACING / 2):
        can = cylinder(HC_TRANSDUCER_DIAMETER, HC_TRANSDUCER_LENGTH, -thickness / 2 - HC_TRANSDUCER_LENGTH).translate((x, 0, 0))
        face = cylinder(HC_TRANSDUCER_DIAMETER - 4.4, 0.6, -thickness / 2 - HC_TRANSDUCER_LENGTH - 0.6).translate((x, 0, 0))
        transducers = can if transducers is None else transducers.union(can)
        faces = face if faces is None else faces.union(face)
    header = cq.Workplane("XY").box(10.5, 8.5, 2.5).translate((0, depth / 2 + 4.25, thickness / 2 + 1.25))
    standoffs = None
    for x in (-width / 2 + 3, width / 2 - 3):
        post = cylinder(4.0, SENSOR_STANDOFF, thickness / 2).translate((x, -depth / 2 + 3, 0))
        standoffs = post if standoffs is None else standoffs.union(post)
    return {"pcb": pcb, "transducer": transducers, "mesh": faces, "header": header, "standoff": standoffs}


def esp32():
    """Board flat, components facing down (-Z), USB end at +X."""
    length, width, thickness = ESP_PCB
    pcb = cq.Workplane("XY").box(length, width, thickness)
    module = cq.Workplane("XY").box(*ESP_MODULE).translate((-length / 2 + ESP_MODULE[0] / 2, 0, -thickness / 2 - ESP_MODULE[2] / 2))
    shield = cq.Workplane("XY").box(*ESP_SHIELD).translate((-length / 2 + 15.5, 0, -thickness / 2 - ESP_MODULE[2] - ESP_SHIELD[2] / 2))
    usb = cq.Workplane("XY").box(6.0, 8.0, 3.0).translate((length / 2 - 2.5, 0, -thickness / 2 - 1.5))
    headers = cq.Workplane("XY")
    for y in (-width / 2 + 1.5, width / 2 - 1.5):
        headers = headers.union(cq.Workplane("XY").box(*ESP_HEADER).translate((1.5, y, -thickness / 2 - ESP_HEADER[2] / 2)))
    standoffs = None
    # Outer pair just inside the rim, since the end of the board overhangs the edge.
    for x in (-length / 2 + 3, min(length / 2 - 3, PLATE_DIAMETER / 2 - 3 - ESP32_RADIUS)):
        for y in (-width / 2 + 3, width / 2 - 3):
            post = cylinder(3.5, ESP32_STANDOFF, thickness / 2).translate((x, y, 0))
            standoffs = post if standoffs is None else standoffs.union(post)
    return {"pcb": pcb, "module": module, "shield": shield, "usb": usb, "header": headers, "standoff": standoffs}


def place(shape, angle_deg, radius, z, extra_radius=0.0, extra_z=0.0):
    """Local +Y becomes the outward radial direction at `angle_deg`."""
    return shape.rotate((0, 0, 0), (0, 0, 1), angle_deg - 90).translate(
        (
            (radius + extra_radius) * math.cos(math.radians(angle_deg)),
            (radius + extra_radius) * math.sin(math.radians(angle_deg)),
            z + extra_z,
        )
    )


COLORS = {
    "plate": (0.90, 0.82, 0.68),
    "grip": (0.20, 0.20, 0.20),
    "plastic": (0.08, 0.08, 0.09),
    "bolt": (0.75, 0.76, 0.78),
    "coin": (0.62, 0.63, 0.64),
    "wood_ring": (0.77, 0.60, 0.42),
    "foam_cap": (0.47, 0.53, 0.56),
    "sensor_pcb": (0.12, 0.37, 0.66),
    "sensor_transducer": (0.80, 0.81, 0.82),
    "sensor_mesh": (0.15, 0.15, 0.16),
    "header": (0.10, 0.10, 0.10),
    "standoff": (0.85, 0.85, 0.82),
    "esp_pcb": (0.10, 0.12, 0.16),
    "esp_module": (0.12, 0.30, 0.55),
    "esp_shield": (0.78, 0.79, 0.80),
    "esp_usb": (0.75, 0.76, 0.77),
}


def parts(exploded=False):
    """Every part as (name, shape, colour key); `exploded` lifts the parts apart in build order."""
    lift = {"wood": 0.0, "foam": 70.0, "electronics": 150.0, "board": 250.0} if exploded else dict.fromkeys(("wood", "foam", "electronics", "board"), 0.0)
    spread = 70.0 if exploded else 0.0
    found = []

    def add(name, shape, color_key):
        found.append((name, shape, color_key))

    board_z = BOARD_LIFT + lift["board"]
    for name, shape in zip(("board_plate", "board_plate_top", "board_plate_bottom"), board_plate()):
        add(name, shape.translate((0, 0, board_z)), "plate")
    add("board_grip", board_grip().translate((0, 0, board_z)), "grip")
    add("board_dome", board_dome().translate((0, 0, board_z)), "plastic")
    add("board_bolts", board_bolts().translate((0, 0, board_z)), "bolt")
    add("ring_wood", wood_ring().translate((0, 0, lift["wood"])), "wood_ring")
    add("foam_cap", foam_cap().translate((0, 0, lift["foam"])), "foam_cap")

    electronics_z = BOARD_LIFT + lift["electronics"]
    sensor_z = PLATE_BOTTOM - SENSOR_STANDOFF - HC_PCB[2] / 2
    for index in range(SENSOR_COUNT):
        angle = index * 360 / SENSOR_COUNT
        parts = hc_sr04()
        for part, key in (("pcb", "sensor_pcb"), ("transducer", "sensor_transducer"), ("mesh", "sensor_mesh"), ("header", "header"), ("standoff", "standoff")):
            # Turned 180 degrees about its vertical axis: pin header toward the centre, where the wiring runs.
            shape = parts[part].rotate((0, 0, 0), (0, 0, 1), 180)
            add(f"sensor_{SENSOR_NAMES[index]}_{part}", place(shape, angle, SENSOR_RADIUS, sensor_z, spread, electronics_z), key)

    esp_z = PLATE_BOTTOM - ESP32_STANDOFF - ESP_PCB[2] / 2
    parts = esp32()
    for part, key in (("pcb", "esp_pcb"), ("module", "esp_module"), ("shield", "esp_shield"), ("usb", "esp_usb"), ("header", "header"), ("standoff", "standoff")):
        shape = parts[part].rotate((0, 0, 0), (0, 0, 1), 90)  # USB end outward once placed
        add(f"esp32_{part}", place(shape, ESP32_ANGLE, ESP32_RADIUS, esp_z, spread, electronics_z), key)
    for index, coin in enumerate(counterweight()):
        add(f"counterweight_coin{index}", place(coin, COUNTERWEIGHT_ANGLE, COUNTERWEIGHT_RADIUS, 0, spread, electronics_z), "coin")
    return found


def assembly(exploded=False):
    assy = cq.Assembly(name="balance_board")
    for name, shape, color_key in parts(exploded):
        assy.add(shape, name=name, color=cq.Color(*COLORS[color_key]))
    return assy


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, exploded in (("assembled", False), ("exploded", True)):
        assembly(exploded).export(str(OUT / f"{name}.glb"), tolerance=0.05, angularTolerance=0.08)
        print("wrote", OUT / f"{name}.glb")
    sensor_face = BOARD_LIFT + PLATE_BOTTOM - SENSOR_STANDOFF - HC_PCB[2] - HC_TRANSDUCER_LENGTH
    print(f"plate underside {SEAT_HEIGHT:.0f} mm, overall height {SEAT_HEIGHT + PLATE_THICKNESS + GRIP_THICKNESS:.1f} mm, "
          f"dome clears the floor by {BOARD_LIFT:.1f} mm, transducer faces {sensor_face:.1f} mm above the floor")
