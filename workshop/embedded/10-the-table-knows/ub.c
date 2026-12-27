// Undefined behaviour, caught in the act. gcc -fsanitize=undefined puts a call to one of these functions in front of
// everything the C standard does not define. Usually a library catches the calls. This is a tiny one of our own,
// because gcc on Windows comes without it. Each line is reported once.
#include <stdint.h>
#include <stdio.h>

int ub_found;

typedef struct { const char *file; uint32_t line, column; } place_t;

static void report(const place_t *p, const char *what) {
    static uint32_t seen[32];
    for (int i = 0; i < ub_found && i < 32; i++) if (seen[i] == p->line) return;
    if (ub_found < 32) seen[ub_found] = p->line;
    if (++ub_found <= 6) printf("%s, line %u: undefined behaviour, %s.\n", p->file, p->line, what);
    fflush(stdout);
}

#define CATCH(name, what) \
    void __ubsan_handle_##name(void *place); \
    void __ubsan_handle_##name(void *place) { report(place, what); }
CATCH(add_overflow, "an addition of signed numbers does not fit in its type")
CATCH(sub_overflow, "a subtraction of signed numbers does not fit in its type")
CATCH(mul_overflow, "a multiplication of signed numbers does not fit in its type")
CATCH(negate_overflow, "the negative of this number does not fit in its type")
CATCH(divrem_overflow, "a division by zero, or a result that does not fit")
CATCH(shift_out_of_bounds, "a shift by too many places, or of a signed number into or past its sign bit")
CATCH(out_of_bounds, "an index outside the array")
CATCH(vla_bound_not_positive, "an array with a size of zero or less")
CATCH(load_invalid_value, "a bool or enum holds a value it cannot have")
CATCH(pointer_overflow, "a pointer was moved around the end of memory")
CATCH(nonnull_arg, "NULL was given to a function that must not get it")
CATCH(builtin_unreachable, "the program came to a place it can never reach")
CATCH(missing_return, "a function ended without a return value")
void __ubsan_handle_type_mismatch_v1(void *place, uintptr_t pointer);
void __ubsan_handle_type_mismatch_v1(void *place, uintptr_t pointer) {
    report(place, pointer ? "a pointer to an address that this type may not have, or to an object that is too small" : "something was read or written through a NULL pointer");
}
