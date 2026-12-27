from lab import check

check(explain='The check uses Biggest with int, string, float64 and with `type Stones int`,\n'
              'SortedKeys with map[string]int, map[int]bool and map[Stones]string,\n'
              'and shelves like NewShelf[string, int](2) and NewShelf[Berth, []string](3), where Berth is a struct.\n'
              'Change the signatures in task.go so that all of these fit. Without `any` in the results.',
      well='One shelf, any key, any thing on it, and the compiler knows what you take down.')
