import unittest

import postage
from postage import Fog, cost, send


class CostTest(unittest.TestCase):
    def test_both_sides_of_every_limit(self):
        for grams, pence in [(1, 80), (100, 80), (101, 150), (500, 150), (501, 300), (2000, 300)]:
            with self.subTest(grams=grams):
                self.assertEqual(cost(grams), pence)

    def test_the_table(self):
        self.assertEqual(postage.CLASSES, [(100, 80), (500, 150), (2000, 300)])

    def test_express_adds_200(self):
        self.assertEqual(cost(100, express=True), 280)
        self.assertEqual(cost(2000, express=True), 500)

    def test_impossible_weights(self):
        for grams in (-1, 0, 2001):
            with self.subTest(grams=grams), self.assertRaises(ValueError):
                cost(grams)


class Crow:
    """Raises the given errors one by one. None means a good flight."""

    def __init__(self, *flights):
        self.flights = list(flights)
        self.letters = []

    def fly(self, letter):
        self.letters.append(letter)
        if error := self.flights.pop(0):
            raise error


class SendTest(unittest.TestCase):
    def test_clear_sky(self):
        crow = Crow(None)
        self.assertEqual(send('to Pim', crow), 1)
        self.assertEqual(crow.letters, ['to Pim'])

    def test_the_last_flight_works(self):
        crow = Crow(Fog(), Fog(), None)
        self.assertEqual(send('to Pim', crow), 3)
        self.assertEqual(crow.letters, ['to Pim'] * 3)

    def test_fog_all_night(self):
        crow = Crow(*[Fog() for _ in range(9)])
        with self.assertRaises(postage.Fog):
            send('to Pim', crow)
        self.assertEqual(len(crow.letters), 3)

    def test_other_errors_are_not_tried_again(self):
        crow = Crow(KeyError('no such crow'), None)
        with self.assertRaises(KeyError):
            send('to Pim', crow)
        self.assertEqual(len(crow.letters), 1)


if __name__ == '__main__':
    unittest.main()
