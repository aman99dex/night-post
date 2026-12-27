import unittest

import postage


class CostTest(unittest.TestCase):
    def test_a_light_letter(self):
        self.assertEqual(postage.cost(50), 80)

    def test_a_middle_letter(self):
        self.assertTrue(postage.cost(300), 150)

    def test_express_costs_more(self):
        self.assertGreater(postage.cost(50, express=True), postage.cost(50))


class SendTest(unittest.TestCase):
    pass


if __name__ == '__main__':
    unittest.main()
