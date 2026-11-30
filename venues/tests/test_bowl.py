import unittest

from venues.generators.bowl import SPECS, build


class BowlLayoutTests(unittest.TestCase):
    def setUp(self):
        self.layouts = [(spec, build(spec)) for spec in SPECS]

    def test_never_exceeds_verified_capacity(self):
        for spec, layout in self.layouts:
            self.assertLessEqual(layout["seatTotal"], spec.capacity, spec.venue_id)
            self.assertEqual(layout["seatTotal"], len(layout["seats"]))

    def test_fills_most_of_the_capacity(self):
        for spec, layout in self.layouts:
            self.assertGreater(layout["seatTotal"], spec.capacity * 0.9, spec.venue_id)

    def test_seat_ids_are_unique(self):
        for _, layout in self.layouts:
            ids = {(s[0], s[1], s[2]) for s in layout["seats"]}
            self.assertEqual(len(ids), len(layout["seats"]))

    def test_every_seat_points_at_a_section(self):
        for _, layout in self.layouts:
            n = len(layout["sections"])
            self.assertTrue(all(0 <= s[0] < n for s in layout["seats"]))

    def test_marked_as_derived(self):
        for _, layout in self.layouts:
            self.assertEqual(layout["sourceType"], "derived")


if __name__ == "__main__":
    unittest.main()
