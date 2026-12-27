// The pretend chip, see chip.h. How it works: the pages at 0x40000000 are closed, so every access is a page fault.
// The handler opens the page, lets exactly one instruction through (the trap flag of the processor) and closes it again.
#ifndef __x86_64__
#error "The pretend chip needs an x86-64 computer."
#endif
#define _GNU_SOURCE
#include "chip.h"
#ifndef _WIN32
#include <signal.h>
#include <sys/mman.h>
#include <ucontext.h>
#else
// The four things we need from windows.h. Reading all of it takes the compiler seconds.
#define WINAPI __attribute__((ms_abi))
__declspec(dllimport) void *WINAPI VirtualAlloc(void *at, uint64_t size, uint32_t kind, uint32_t protect);
__declspec(dllimport) int WINAPI VirtualProtect(void *at, uint64_t size, uint32_t protect, uint32_t *old);
__declspec(dllimport) void *WINAPI AddVectoredExceptionHandler(uint32_t first, long(WINAPI *handler)(void *));
typedef struct { uint32_t code, flags; void *next, *address; uint32_t count, pad; uint64_t info[2]; } record_t;
typedef struct { record_t *record; uint8_t *context; } pointers_t;
enum { NO_ACCESS = 1, READ_WRITE = 4, RESERVE_AND_COMMIT = 0x3000, FLAGS = 0x44, RSP = 0x98, RIP = 0xF8 };
#endif
#include <stdio.h>
#include <stdlib.h>

#define BASE 0x40000000u
#define SIZE 0x30000u
#define PAGE 0x1000u
#define TRAP 0x100

uint32_t (*chip_read)(uint32_t, bool);
void (*chip_write)(uint32_t, uint32_t);
long chip_masked_steps;

static volatile uint32_t primask;
static volatile bool stop_now, stepping;
static volatile long steps, fire_at, step_limit;
static void (*volatile pending)(void);
static volatile int inside;   // > 0 while an interrupt routine runs
static struct { volatile bool on, write; uint32_t at; } door;  // the one access that is going through
static void *way_out[5];

void __disable_irq(void) { primask = 1; }
void __enable_irq(void) { primask = 0; }
uint32_t __get_PRIMASK(void) { return primask; }
void __set_PRIMASK(uint32_t p) { primask = p & 1; }
void chip_stop(void) { stop_now = true; }

static void open_page(uint32_t at, bool open) {
    void *page = (void *)(uintptr_t)(at & ~(PAGE - 1));
#ifdef _WIN32
    uint32_t old;
    VirtualProtect(page, PAGE, open ? READ_WRITE : NO_ACCESS, &old);
#else
    mprotect(page, PAGE, open ? PROT_READ | PROT_WRITE : PROT_NONE);
#endif
}

static _Noreturn void leave(void) { __builtin_longjmp(way_out, 1); }

typedef struct { uint64_t ip, sp, flags; } cpu_t;

// The program touched a closed page. True when it is one of our registers.
static bool on_fault(cpu_t *cpu, uint64_t at, bool write) {
    if (at < BASE || at >= BASE + SIZE || door.on) return false;
    door.on = true; door.write = write; door.at = (uint32_t)at & ~3u;
    uint32_t value = chip_read(door.at, !write);
    open_page(door.at, true);
    *(volatile uint32_t *)(uintptr_t)door.at = value;
    cpu->flags |= TRAP;
    return true;
}

// One instruction is done.
static bool on_step(cpu_t *cpu) {
    if (door.on) {
        uint32_t at = door.at, value = *(volatile uint32_t *)(uintptr_t)at;
        open_page(at, false);
        door.on = false;
        if (door.write) chip_write(at, value);
    }
    cpu->flags &= ~(uint64_t)TRAP;
    if (stepping && !inside) {
        cpu->flags |= TRAP;
        steps++;
        if (primask) chip_masked_steps++;
        if (pending && !primask && steps >= fire_at) {
            void (*isr)(void) = pending;
            pending = NULL;
            inside++; isr(); inside--;
        }
        if (steps > step_limit) stop_now = true;
    }
    if (stop_now && !inside) {
        stop_now = stepping = false;
        cpu->flags &= ~(uint64_t)TRAP;
        cpu->ip = (uint64_t)(uintptr_t)leave;
        cpu->sp = ((cpu->sp - 512) & ~15ull) - 8;
    }
    return true;
}

#ifdef _WIN32
static long WINAPI handler(void *p) {
    record_t *r = ((pointers_t *)p)->record;
    uint8_t *c = ((pointers_t *)p)->context;
    uint64_t *ip = (uint64_t *)(c + RIP), *sp = (uint64_t *)(c + RSP);
    uint32_t *flags = (uint32_t *)(c + FLAGS);
    cpu_t cpu = {*ip, *sp, *flags};
    bool ours = false;
    if (r->code == 0xC0000005) ours = on_fault(&cpu, r->info[1], r->info[0] == 1);   // access violation
    if (r->code == 0x80000004) ours = on_step(&cpu);                                  // single step
    if (!ours) return 0;
    *ip = cpu.ip; *sp = cpu.sp; *flags = (uint32_t)cpu.flags;
    return -1;   // go on
}
#else
static void handler(int sig, siginfo_t *info, void *context) {
    greg_t *g = ((ucontext_t *)context)->uc_mcontext.gregs;
    cpu_t cpu = {(uint64_t)g[REG_RIP], (uint64_t)g[REG_RSP], (uint64_t)g[REG_EFL]};
    bool ours = sig == SIGTRAP ? on_step(&cpu) : on_fault(&cpu, (uint64_t)(uintptr_t)info->si_addr, g[REG_ERR] & 2);
    if (!ours) { signal(sig, SIG_DFL); return; }
    g[REG_RIP] = (greg_t)cpu.ip; g[REG_RSP] = (greg_t)cpu.sp; g[REG_EFL] = (greg_t)cpu.flags;
}
#endif

void chip_start(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    void *want = (void *)(uintptr_t)BASE;
#ifdef _WIN32
    void *got = VirtualAlloc(want, SIZE, RESERVE_AND_COMMIT, NO_ACCESS);
    AddVectoredExceptionHandler(1, handler);
#else
    void *got = mmap(want, SIZE, PROT_NONE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_FIXED_NOREPLACE, -1, 0);
    struct sigaction a = {0};
    a.sa_sigaction = handler;
    a.sa_flags = SA_SIGINFO | SA_NODEFER;
    sigaction(SIGSEGV, &a, NULL); sigaction(SIGBUS, &a, NULL); sigaction(SIGTRAP, &a, NULL);
#endif
    if (got != want) { puts("The addresses of the registers are in use on this computer. Please save once more."); exit(77); }
}

__attribute__((noinline)) long chip_run(void (*code)(void), void (*isr)(void), long at, long limit) {
    primask = 0; stop_now = false; inside = 0; steps = 0; chip_masked_steps = 0;
    fire_at = at; step_limit = limit; pending = isr;
    if (__builtin_setjmp(way_out)) { stepping = false; pending = NULL; return -1; }
    if (limit > 0) {
        stepping = true;
        __asm__ volatile("pushfq\n\torq $0x100, (%%rsp)\n\tpopfq" ::: "cc", "memory");
    }
    code();
    stepping = false;   // the next trap clears the flag
    if (pending) { isr = pending; pending = NULL; if (!primask) isr(); }
    return steps;
}
