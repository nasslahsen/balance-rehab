"""Dimensioned 2D drawing sheet (A3) of the balance board, from the CadQuery model.

Outlines come from the model by hidden-line removal; the section is cut through the model and
hatched by material; dimensions are computed from the model's parameters. Writes
build/board-drawings.svg. Run:  python drawings.py
"""

import math
from pathlib import Path

import cadquery as cq
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
from OCP.HLRAlgo import HLRAlgo_Projector
from OCP.BRepTools import BRepTools_WireExplorer
from OCP.HLRBRep import HLRBRep_Algo, HLRBRep_HLRToShape
from OCP.TopAbs import TopAbs_REVERSED

import balance_board as b

SHEET = (420.0, 297.0)          # A3 landscape, millimetres
VIEW_SCALE = 1 / 3
SECTION_SCALE = 1 / 2
DETAIL_SCALE = 1.0
INK = "#1F2328"
THIN = "#4A4F57"
HIDDEN = "#8A9097"
TEXT = 2.6                      # dimension text height, mm
FONT = "Liberation Sans, Arial, Helvetica, sans-serif"

# Projection directions: (towards the viewer, sheet x axis). Sheet y is their cross product.
FRONT = ((0, -1, 0), (1, 0, 0))   # looking along +Y, X right, Z up
SIDE = ((1, 0, 0), (0, 1, 0))     # looking along -X, Y right, Z up
TOP = ((0, 0, 1), (1, 0, 0))      # looking down, X right, Y up

HATCH = {
    "plate": "ply",
    "grip": "solid",
    "plastic": "plastic",
    "bolt": "solid",
    "wood_ring": "wood",
    "foam_cap": "foam",
}


def project(shape, direction, x_axis, hidden=False):
    """Visible (and optionally hidden) edges of `shape` as 2D polylines in model millimetres."""
    algo = HLRBRep_Algo()
    algo.Add(shape.wrapped)
    algo.Projector(HLRAlgo_Projector(gp_Ax2(gp_Pnt(0, 0, 0), gp_Dir(*direction), gp_Dir(*x_axis))))
    algo.Update()
    algo.Hide()
    result = HLRBRep_HLRToShape(algo)
    visible = [result.VCompound(), result.OutLineVCompound(), result.Rg1LineVCompound()]
    hidden_sets = [result.HCompound(), result.OutLineHCompound()] if hidden else []
    return [polylines(c) for c in visible], [polylines(c) for c in hidden_sets]


def polylines(compound):
    if compound is None or compound.IsNull():
        return []
    lines = []
    for edge in cq.Shape.cast(compound).Edges():
        count = max(2, int(edge.Length() / 1.0) + 1)
        lines.append([(p.x, p.y) for p in (edge.positionAt(i / (count - 1)) for i in range(count))])
    return lines


class View:
    """Maps model millimetres (u, v) to sheet millimetres around a sheet anchor."""

    def __init__(self, anchor_x, anchor_y, scale, origin=(0.0, 0.0)):
        self.ax, self.ay, self.s, self.origin = anchor_x, anchor_y, scale, origin

    def __call__(self, u, v):
        return self.ax + (u - self.origin[0]) * self.s, self.ay - (v - self.origin[1]) * self.s


class Sheet:
    def __init__(self):
        self.items = []

    def add(self, text):
        self.items.append(text)

    def path(self, view, line, stroke=INK, width=0.35, dash=None, fill="none", closed=False):
        points = [view(u, v) for u, v in line]
        d = "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in points) + (" Z" if closed else "")
        dash_attr = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"{dash_attr} stroke-linecap="round" stroke-linejoin="round"/>')

    def region(self, view, loops, fill, width=0.25):
        d = " ".join("M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in (view(u, v) for u, v in loop)) + " Z" for loop in loops)
        self.add(f'<path d="{d}" fill="{fill}" fill-rule="evenodd" stroke="{INK}" stroke-width="{width}" stroke-linejoin="round"/>')

    def line(self, x1, y1, x2, y2, stroke=THIN, width=0.18, dash=None):
        dash_attr = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{stroke}" stroke-width="{width}"{dash_attr}/>')

    def text(self, x, y, content, size=TEXT, anchor="middle", weight="400", rotate=None, fill=INK):
        transform = f' transform="rotate({rotate} {x:.2f} {y:.2f})"' if rotate else ""
        self.add(f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size}" font-family="{FONT}" font-weight="{weight}" text-anchor="{anchor}" fill="{fill}"{transform}>{content}</text>')

    def arrow(self, x, y, angle):
        """Filled arrowhead with its tip at (x, y), pointing along `angle` (radians)."""
        length, half = 2.6, 0.75
        bx, by = x - length * math.cos(angle), y - length * math.sin(angle)
        nx, ny = -math.sin(angle) * half, math.cos(angle) * half
        self.add(f'<path d="M{x:.2f} {y:.2f} L{bx + nx:.2f} {by + ny:.2f} L{bx - nx:.2f} {by - ny:.2f} Z" fill="{THIN}"/>')

    def dim_h(self, x1, y1, x2, y2, y, label):
        """Horizontal dimension between two sheet points, dimension line at sheet height y."""
        for x, fy in ((x1, y1), (x2, y2)):
            self.line(x, fy + (1.0 if y > fy else -1.0), x, y + (1.2 if y > fy else -1.2))
        self.line(x1, y, x2, y)
        self.arrow(x1, y, math.pi)
        self.arrow(x2, y, 0)
        self.text((x1 + x2) / 2, y - 1.0, label)

    def dim_v(self, x1, y1, x2, y2, x, label, side="left"):
        """Vertical dimension between two sheet points, dimension line at sheet abscissa x."""
        for fx, y in ((x1, y1), (x2, y2)):
            self.line(fx + (1.0 if x > fx else -1.0), y, x + (1.2 if x > fx else -1.2), y)
        self.line(x, y1, x, y2)
        top, bottom = min(y1, y2), max(y1, y2)
        if bottom - top >= 7:
            self.arrow(x, top, -math.pi / 2)
            self.arrow(x, bottom, math.pi / 2)
            tx = x - 1.0 if side == "left" else x + 3.4
            self.text(tx, (top + bottom) / 2, label, rotate=-90)
        else:  # too short for the text between the arrows: arrows outside, text beside
            self.arrow(x, top, math.pi / 2)
            self.arrow(x, bottom, -math.pi / 2)
            self.line(x, top - 4, x, top)
            self.line(x, bottom, x, bottom + 4)
            tx = x - 1.5 if side == "left" else x + 1.5
            self.text(tx, (top + bottom) / 2 + 0.9, label, anchor="end" if side == "left" else "start")

    def leader(self, x1, y1, x2, y2, label, anchor="start"):
        """Leader line with an arrow at (x1, y1) and the label after (x2, y2)."""
        self.line(x1, y1, x2, y2)
        self.arrow(x1, y1, math.atan2(y1 - y2, x1 - x2))
        shelf = 4 if anchor == "start" else -4
        self.line(x2, y2, x2 + shelf, y2)
        self.text(x2 + shelf + (0.8 if anchor == "start" else -0.8), y2 + 0.9, label, anchor=anchor)

    def title(self, x, y, name, scale):
        self.text(x, y, name, size=3.4, weight="700")
        self.text(x, y + 4.2, scale, size=2.4, fill=THIN)

    def svg(self):
        w, h = SHEET
        patterns = """
<pattern id="ply" patternUnits="userSpaceOnUse" width="1.6" height="1.6" patternTransform="rotate(45)"><rect width="1.6" height="1.6" fill="#F6ECDC"/><line x1="0" y1="0" x2="0" y2="1.6" stroke="#9A7A52" stroke-width="0.22"/></pattern>
<pattern id="wood" patternUnits="userSpaceOnUse" width="1.4" height="1.4" patternTransform="rotate(45)"><rect width="1.4" height="1.4" fill="#F1DFC6"/><line x1="0" y1="0" x2="0" y2="1.4" stroke="#8A6640" stroke-width="0.25"/></pattern>
<pattern id="foam" patternUnits="userSpaceOnUse" width="1.8" height="1.8"><rect width="1.8" height="1.8" fill="#DDE5E9"/><circle cx="0.45" cy="0.45" r="0.22" fill="#6E7F88"/><circle cx="1.35" cy="1.35" r="0.22" fill="#6E7F88"/></pattern>
<pattern id="plastic" patternUnits="userSpaceOnUse" width="1.2" height="1.2" patternTransform="rotate(45)"><rect width="1.2" height="1.2" fill="#C9CDD2"/><line x1="0" y1="0" x2="0" y2="1.2" stroke="#2A2D31" stroke-width="0.2"/><line x1="0" y1="0" x2="1.2" y2="0" stroke="#2A2D31" stroke-width="0.2"/></pattern>"""
        body = "\n".join(self.items)
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="0 0 {w} {h}"><defs>{patterns}</defs><rect width="{w}" height="{h}" fill="#FFFFFF"/>\n{body}\n</svg>'


def draw_edges(sheet, view, visible, hidden=(), width=0.35):
    for group in hidden:
        for line in group:
            sheet.path(view, line, stroke=HIDDEN, width=0.18, dash="1.6 0.9")
    for group in visible:
        for line in group:
            sheet.path(view, line, width=width)


def centre_line(sheet, x1, y1, x2, y2):
    sheet.line(x1, y1, x2, y2, stroke=THIN, width=0.13, dash="6 1.2 0.8 1.2")


def wire_points(face, wire):
    """A wire's edges walked in order and direction, as (X, Z) points."""
    points = []
    explorer = BRepTools_WireExplorer(wire.wrapped, face.wrapped)
    while explorer.More():
        edge = cq.Edge(explorer.Current())
        count = max(2, int(edge.Length() / 0.5) + 1)
        params = [i / (count - 1) for i in range(count)]
        if explorer.Orientation() == TopAbs_REVERSED:
            params.reverse()
        points.extend((p.x, p.z) for p in (edge.positionAt(t) for t in params))
        explorer.Next()
    return points


def section_faces(parts):
    """Cut faces at the Y = 0 plane, as (colour key, outline in (X, Z)), and the half model behind it."""
    keep = cq.Solid.makeBox(2000, 1000, 2000, pnt=cq.Vector(-1000, 0, -500))
    faces, halves = [], []
    for name, shape, key in parts:
        half = shape.val().intersect(keep)
        if not half.Solids():
            continue
        halves.append(half)
        for face in half.Faces():
            centre = face.Center()
            if abs(centre.y) < 1e-6 and abs(abs(face.normalAt(centre).y) - 1) < 1e-6:
                loops = [wire_points(face, wire) for wire in [face.outerWire(), *face.innerWires()]]
                faces.append((key, loops))
    return faces, cq.Compound.makeCompound(halves)


def main():
    parts = b.parts()
    model = cq.Compound.makeCompound([shape.val() for _, shape, _ in parts])
    sheet = Sheet()
    w, h = SHEET
    sheet.add(f'<rect x="10" y="10" width="{w - 20}" height="{h - 20}" fill="none" stroke="{INK}" stroke-width="0.5"/>')

    top_z = b.SEAT_HEIGHT + b.PLATE_THICKNESS + b.GRIP_THICKNESS
    plate_r = b.PLATE_DIAMETER / 2

    # Front view.
    front = View(95, 68, VIEW_SCALE)
    visible, _ = project(model, *FRONT)
    draw_edges(sheet, front, visible)
    centre_line(sheet, *front(0, -6), *front(0, top_z + 6))
    sheet.dim_h(*front(-plate_r, b.SEAT_HEIGHT), *front(plate_r, b.SEAT_HEIGHT), front(0, 0)[1] + 9, f"Ø{b.PLATE_DIAMETER:g}")
    sheet.dim_v(*front(plate_r, top_z), *front(plate_r, 0), front(plate_r, 0)[0] + 7, f"{top_z:.1f}", side="right")
    sheet.dim_v(*front(plate_r, b.SEAT_HEIGHT), *front(plate_r, 0), front(plate_r, 0)[0] + 14, f"{b.SEAT_HEIGHT:g}", side="right")
    sheet.title(95, 92, "Front view", "1:3")

    # Side view, from the right.
    side = View(290, 68, VIEW_SCALE)
    visible, _ = project(model, *SIDE)
    draw_edges(sheet, side, visible)
    centre_line(sheet, *side(0, -6), *side(0, top_z + 6))
    sheet.title(290, 92, "Side view", "1:3, seen from the right")

    # Top view, with everything under the plate dashed.
    top = View(95, 178, VIEW_SCALE)
    visible, hidden = project(model, *TOP, hidden=True)
    draw_edges(sheet, top, visible, hidden)
    centre_line(sheet, *top(-plate_r - 8, 0), *top(plate_r + 8, 0))
    centre_line(sheet, *top(0, -plate_r - 8), *top(0, plate_r + 8))
    # Section line A-A along the X axis, arrows showing the viewing direction (+Y).
    for sign in (-1, 1):
        x, y = top(sign * (plate_r + 12), 0)
        sheet.line(x - 3 * sign, y, x + 1 * sign, y, stroke=INK, width=0.6)
        sheet.line(x, y, x, y - 5, stroke=THIN, width=0.25)
        sheet.arrow(x, y - 5, -math.pi / 2)
        sheet.text(x + 2.5 * sign, y - 5.5, "A", size=3.4, weight="700")
    sx, sy = top(b.SENSOR_RADIUS, 0)
    cx, cy = top(0, 0)
    sheet.line(cx, cy, sx, sy, stroke=THIN, width=0.18)
    sheet.arrow(sx, sy, 0)
    sheet.text((cx + sx) / 2 + 6, cy + 3.4, f"R{b.SENSOR_RADIUS:g}")
    sheet.leader(*top(b.SENSOR_RADIUS * math.cos(math.radians(90)) + 6, b.SENSOR_RADIUS + 4), *top(70, plate_r + 22), f"4× HC-SR04 at 90°, facing down")
    ex, ey = top(b.ESP32_RADIUS * math.cos(math.radians(b.ESP32_ANGLE)), b.ESP32_RADIUS * math.sin(math.radians(b.ESP32_ANGLE)))
    sheet.leader(ex + 3, ey - 3, ex + 30, ey - 22, f"ESP32 at {b.ESP32_ANGLE:g}°, {b.ESP32_OVERHANG:g} mm past the rim")
    arc_r = 40 * VIEW_SCALE
    a1x, a1y = top(40, 0)
    a2x, a2y = top(40 * math.cos(math.radians(45)), 40 * math.sin(math.radians(45)))
    sheet.add(f'<path d="M{a1x:.2f} {a1y:.2f} A{arc_r:.2f} {arc_r:.2f} 0 0 0 {a2x:.2f} {a2y:.2f}" fill="none" stroke="{THIN}" stroke-width="0.18"/>')
    sheet.line(cx, cy, *top(b.ESP32_RADIUS * math.cos(math.radians(45)), b.ESP32_RADIUS * math.sin(math.radians(45))), stroke=THIN, width=0.13, dash="6 1.2 0.8 1.2")
    sheet.text(a1x + 0.5, a1y - 2.6, "45°", anchor="start")
    cw = math.radians(b.COUNTERWEIGHT_ANGLE)
    wx, wy = top(b.COUNTERWEIGHT_RADIUS * math.cos(cw), b.COUNTERWEIGHT_RADIUS * math.sin(cw))
    sheet.leader(wx - 3, wy + 3, 40, 250, "counterweight")
    sheet.title(95, 258, "Top view", "1:3, parts under the plate dashed")

    # Section A-A through the centre.
    section = View(300, 165, SECTION_SCALE)
    faces, half = section_faces(parts)
    for key, loops in faces:
        pattern = HATCH.get(key, "solid")
        sheet.region(section, loops, "#2A2D31" if pattern == "solid" else f"url(#{pattern})")
    visible, _ = project(half, *FRONT)
    draw_edges(sheet, section, visible, width=0.3)
    sheet.line(*section(-plate_r - 10, 0), *section(plate_r + 10, 0), stroke=THIN, width=0.25)
    centre_line(sheet, *section(0, -6), *section(0, top_z + 8))
    r_in, r_out = b.WOOD_RING_INNER_DIAMETER / 2, b.WOOD_RING_OUTER_DIAMETER / 2
    floor_y = section(0, 0)[1]
    sheet.dim_h(*section(-r_in, 0), *section(r_in, 0), floor_y + 7, f"Ø{b.WOOD_RING_INNER_DIAMETER:g}")
    sheet.dim_h(*section(-r_out, 0), *section(r_out, 0), floor_y + 14, f"Ø{b.WOOD_RING_OUTER_DIAMETER:g}")
    flange_z = b.SEAT_HEIGHT - b.FLANGE_THICKNESS
    sheet.dim_h(*section(-b.FLANGE_DIAMETER / 2, flange_z), *section(b.FLANGE_DIAMETER / 2, flange_z), section(0, top_z)[1] - 7, f"Ø{b.FLANGE_DIAMETER:g}")
    dome_base = b.SEAT_HEIGHT - b.FLANGE_THICKNESS
    sheet.dim_h(*section(-b.DOME_DIAMETER / 2, dome_base), *section(b.DOME_DIAMETER / 2, dome_base), section(0, top_z)[1] - 14, f"Ø{b.DOME_DIAMETER:g}")
    left = section(-plate_r, 0)[0]
    sheet.dim_v(*section(-r_out, b.WOOD_RING_HEIGHT), *section(-r_out, 0), left - 5, f"{b.WOOD_RING_HEIGHT:g}")
    sheet.dim_v(*section(-plate_r, b.SEAT_HEIGHT), *section(-plate_r, 0), left - 12, f"{b.SEAT_HEIGHT:g}")
    sheet.dim_v(*section(-20, b.BOARD_LIFT), *section(-20, 0), section(-35, 0)[0], f"{b.BOARD_LIFT:g}")
    sensor_face = b.BOARD_LIFT + b.PLATE_BOTTOM - b.SENSOR_STANDOFF - b.HC_PCB[2] - b.HC_TRANSDUCER_LENGTH
    right = section(plate_r, 0)[0]
    sheet.dim_v(*section(b.SENSOR_RADIUS + 13, sensor_face), *section(b.SENSOR_RADIUS + 13, 0), right + 6, f"{sensor_face:.1f}", side="right")
    sheet.add(f'<circle cx="{section(r_out - 7.5, 45)[0]:.2f}" cy="{section(r_out - 7.5, 45)[1]:.2f}" r="{38 * SECTION_SCALE:.2f}" fill="none" stroke="{THIN}" stroke-width="0.25" stroke-dasharray="3 1.2"/>')
    bx, by = section(r_out + 34, 14)
    sheet.text(bx, by, "B", size=3.4, weight="700")
    sheet.title(300, 190, "Section A–A", "1:2")

    # Detail B: the foam cap over the wooden ring, at full size.
    detail = View(205, 268, DETAIL_SCALE, origin=(r_in + (r_out - r_in) / 2, 0))
    for key, loops in faces:
        if key in ("wood_ring", "foam_cap") and min(u for u, _ in loops[0]) > 0:
            sheet.region(detail, loops, f"url(#{HATCH[key]})", width=0.35)
    lip, depth, foam_top = b.FOAM_LIP, b.FOAM_LIP_DEPTH, b.FOAM_TOP
    wood_h = b.WOOD_RING_HEIGHT
    sheet.line(*detail(r_in - lip - 6, 0), *detail(r_out + lip + 6, 0), stroke=THIN, width=0.25)
    y_below = detail(0, 0)[1] + 6
    sheet.dim_h(*detail(r_in - lip, wood_h - depth), *detail(r_in, wood_h - depth), y_below, f"{lip:g}")
    sheet.dim_h(*detail(r_in, 0), *detail(r_out, 0), y_below, f"{r_out - r_in:g}")
    sheet.dim_h(*detail(r_out, wood_h - depth), *detail(r_out + lip, wood_h - depth), y_below, f"{lip:g}")
    x_left = detail(r_in - lip, 0)[0] - 5
    sheet.dim_v(*detail(r_in - lip, wood_h), *detail(r_in - lip, 0), x_left, f"{wood_h:g}")
    sheet.dim_v(*detail(r_in - lip, wood_h + foam_top), *detail(r_in - lip, wood_h), x_left, f"{foam_top:g}")
    x_right = detail(r_out + lip, 0)[0] + 5
    sheet.dim_v(*detail(r_out + lip, wood_h), *detail(r_out + lip, wood_h - depth), x_right, f"{depth:g}", side="right")
    sheet.dim_v(*detail(r_out + lip, wood_h + foam_top), *detail(r_out + lip, wood_h - depth), x_right + 7, f"{foam_top + depth:g}", side="right")
    sheet.text(205, 186, "Detail B", size=3.4, weight="700")
    sheet.text(205, 190.2, "1:1, foam cap over the wooden ring", size=2.4, fill=THIN)

    # Material key and title block.
    key_x, key_y = 262, 216
    for index, (pattern, label) in enumerate((("ply", "Plywood plate"), ("plastic", "Plastic mount"), ("wood", "Wooden ring"), ("foam", "Foam cap, soft"))):
        y = key_y + index * 5.2
        sheet.add(f'<rect x="{key_x}" y="{y - 2.6}" width="6" height="3.4" fill="url(#{pattern})" stroke="{INK}" stroke-width="0.2"/>')
        sheet.text(key_x + 8, y, label, anchor="start", size=2.5)
    tb_x, tb_y, tb_w, tb_h = w - 10 - 130, h - 10 - 24, 130, 24
    sheet.add(f'<rect x="{tb_x}" y="{tb_y}" width="{tb_w}" height="{tb_h}" fill="none" stroke="{INK}" stroke-width="0.35"/>')
    sheet.line(tb_x, tb_y + 10, tb_x + tb_w, tb_y + 10, stroke=INK, width=0.25)
    sheet.line(tb_x + 65, tb_y + 10, tb_x + 65, tb_y + tb_h, stroke=INK, width=0.25)
    sheet.text(tb_x + 4, tb_y + 7, "BalanceRehab balance board", size=4.2, weight="700", anchor="start")
    sheet.text(tb_x + 4, tb_y + 15.5, "Dimensions in mm", size=2.6, anchor="start")
    sheet.text(tb_x + 4, tb_y + 20.5, "Unloaded: foam not compressed", size=2.6, anchor="start")
    sheet.text(tb_x + 69, tb_y + 15.5, "From the CadQuery model", size=2.6, anchor="start")
    sheet.text(tb_x + 69, tb_y + 20.5, "A3, sheet 1 of 1", size=2.6, anchor="start")

    out = b.OUT / "board-drawings.svg"
    out.write_text(sheet.svg())
    print("wrote", out)


if __name__ == "__main__":
    main()
