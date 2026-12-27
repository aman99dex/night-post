#include "task.cpp"
#include <cstdlib>
#include <iostream>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string text(std::optional<int> card) { return card ? std::to_string(*card) : "nothing"; }

int main() {
    using namespace watched;
    // one clerk alone
    fresh_start();
    {
        Board board;
        need(!board.look(0), "A new board should have nothing on hook 0.");
        for (int i = 0; i < Board::hooks; ++i) need(board.hang(10 + i), "The board has 4 hooks, but it was full after " + std::to_string(i) + " cards.");
        need(!board.hang(99) && !board.hang(99), "A fifth card was accepted on a board with 4 hooks.");
        for (int i = 0; i < Board::hooks; ++i) need(board.look(i) == 10 + i, "Hook " + std::to_string(i) + " should show " + std::to_string(10 + i) + ", but it shows " + text(board.look(i)) + ".");
    }

    // two clerks at the same moment: clerk 2 comes in right after the first load of clerk 1
    fresh_start();
    {
        Board board;
        bool came = false, second = false;
        auto other = [&] {
            came = true;
            second = as_clerk(2, [&] { return board.hang(22); });
        };
        meanwhile = other;
        bool first = as_clerk(1, [&] { return board.hang(11); });
        meanwhile = nullptr;
        if (!came) other(); // no load: clerk 1 did it in one step
        need(first && second, "Two clerks each hung up one card on an empty board, but one of them was told that it is full.");
        auto a = board.look(0), b = board.look(1);
        need((a == 11 && b == 22) || (a == 22 && b == 11), "Clerk 1 asked for the free hook. Before he could take it, clerk 2 asked too and got the same one. Now hook 0 shows " + text(a) + ", hook 1 shows " + text(b) + ", and one card is lost.");
    }
    {
        // the last hook
        fresh_start();
        Board board;
        for (int i = 0; i < 3; ++i) board.hang(i);
        int hung = 0;
        bool came = false;
        auto other = [&] { came = true; hung += as_clerk(2, [&] { return board.hang(22); }); };
        meanwhile = other;
        hung += as_clerk(1, [&] { return board.hang(11); });
        meanwhile = nullptr;
        if (!came) other();
        need(hung == 1, "One hook was free and two clerks came. " + std::to_string(hung) + " of them were told that their card hangs.");
    }

    // clerk 1 writes, clerk 2 reads
    fresh_start();
    Board board;
    as_clerk(1, [&] { return board.hang(33); });
    need(trouble.empty(), trouble);
    auto seen = as_clerk(2, [&] { return board.look(0); });
    need(seen == 33, "Clerk 2 should see the card 33 on hook 0, but sees " + text(seen) + ".");
    need(trouble.empty(), trouble + "\nHe saw the flag, but the flag did not bring the card along. Which store and which load must work together, and what has to be finished before the flag goes up?");
    need(strongest == 0, "This is correct. It also uses memory_order_seq_cst " + std::to_string(strongest) + " times, on purpose or because no order was named. Use the weakest order that is enough in each place.");
    as_clerk(3, [&] { return board.hang(44); });
    as_clerk(2, [&] { return board.look(1); });
    need(trouble.empty(), trouble);
}
