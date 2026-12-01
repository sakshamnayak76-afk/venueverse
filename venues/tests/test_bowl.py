import unittest

from venues.generators.bowl import SPECS, build


class BowlLayoutTests(unittest.TestCase):
    def setUp(self):
        self.layouts = [(spec, build(spec)) for spec in SPECS]

    def test_never_exceeds_verified_capacity(self):
        for spec, layout in self.layouts:
            seated = sum(s["seatCount"] for s in layout["sections"] if not s["standing"])
            self.assertLessEqual(seated, spec.capacity, spec.venue_id)  # seats vs published seating capacity
            self.assertLessEqual(layout["seatTotal"], spec.max_total or spec.capacity, spec.venue_id)
            self.assertEqual(layout["seatTotal"], len(layout["seats"]))

    def test_fills_most_of_the_capacity(self):
        for spec, layout in self.layouts:
            seated = sum(s["seatCount"] for s in layout["sections"] if not s["standing"])
            self.assertGreater(seated, spec.capacity * 0.9, spec.venue_id)

    def test_salt_lake_vip_box_has_240_seats(self):
        layout = next(lay for spec, lay in self.layouts if spec.venue_id == "salt-lake-stadium")
        self.assertEqual(sum(s["seatCount"] for s in layout["sections"] if s["tier"] == "VIP box"), 240)

    def test_concert_standing_zones_face_the_stage(self):
        spec, layout = next((sp, lay) for sp, lay in self.layouts if sp.venue_id == "jln-stadium-delhi")
        zones = [s for s in layout["sections"] if s["standing"]]
        self.assertEqual({z["tier"] for z in zones}, {"Fan pit", "Field standing"})
        standing_ids = {layout["sections"].index(z) for z in zones}
        spots = [s for s in layout["seats"] if s[0] in standing_ids]
        self.assertTrue(all(s[1] == "GA" and s[4] == 0 for s in spots))  # on the field, entry tickets
        self.assertTrue(all(s[3] > spec.focus[0] for s in spots))       # all in front of the stage

    def test_seat_ids_are_unique(self):
        for _, layout in self.layouts:
            ids = {(s[0], s[1], s[2]) for s in layout["seats"]}
            self.assertEqual(len(ids), len(layout["seats"]))

    def test_every_seat_points_at_a_section(self):
        for _, layout in self.layouts:
            n = len(layout["sections"])
            self.assertTrue(all(0 <= s[0] < n for s in layout["seats"]))

    def test_corporate_boxes_hold_at_most_25(self):
        layout = next(lay for spec, lay in self.layouts if spec.venue_id == "narendra-modi-stadium")
        boxes = [s for s in layout["sections"] if s["tier"] == "Corporate box"]
        self.assertEqual(len(boxes), 76)  # published: 76 corporate boxes
        self.assertTrue(all(0 < s["seatCount"] <= 25 for s in boxes))

    def test_pavilion_blocks_are_premium(self):
        layout = next(lay for spec, lay in self.layouts if spec.venue_id == "narendra-modi-stadium")
        pavilion = [s for s in layout["sections"] if s["tier"] == "Pavilion"]
        self.assertTrue(pavilion and all(s["premium"] for s in pavilion))

    def test_marked_as_derived(self):
        for _, layout in self.layouts:
            self.assertEqual(layout["sourceType"], "derived")


if __name__ == "__main__":
    unittest.main()
