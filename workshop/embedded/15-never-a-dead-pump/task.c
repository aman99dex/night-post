#include "board.h"

int boot_choose(void) {
    if (slot(0)->version > slot(1)->version) return 0;
    return 1;
}
