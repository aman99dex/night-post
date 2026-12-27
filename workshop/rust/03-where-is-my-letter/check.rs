#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    fn road(cart: u32, tries: u32) -> State {
        State::OnTheRoad { cart, tries }
    }
    fn back(reason: &str) -> State {
        State::Returned { reason: reason.to_string() }
    }
    #[track_caller]
    fn check(state: State, event: Event, want: State) {
        let got = step(state.clone(), event.clone());
        assert_eq!(got, want, "wrong state after {event:?} when the letter was {state:?}");
    }

    #[test]
    fn a_notices() {
        assert_eq!(notice(&State::Waiting), "waiting in the office");
        assert_eq!(notice(&road(7, 1)), "on cart 7");
        assert_eq!(notice(&State::Delivered { minute: 40 }), "delivered at minute 40");
        assert_eq!(notice(&back("refused")), "sent back: refused");
        assert_eq!(notice(&back("nobody home")), "sent back: nobody home");
    }

    #[test]
    fn b_a_good_day() {
        check(State::Waiting, Event::Loaded { cart: 7 }, road(7, 0));
        check(road(7, 0), Event::HandedOver { minute: 40 }, State::Delivered { minute: 40 });
        check(road(7, 2), Event::HandedOver { minute: 41 }, State::Delivered { minute: 41 });
    }

    #[test]
    fn c_a_bad_day() {
        check(road(7, 0), Event::NobodyHome, road(7, 1));
        check(road(7, 1), Event::NobodyHome, road(7, 2));
        check(road(7, 2), Event::NobodyHome, back("nobody home"));
        check(road(7, 0), Event::Refused, back("refused"));
        check(road(7, 2), Event::Refused, back("refused"));
    }

    #[test]
    fn d_events_that_do_not_fit_change_nothing() {
        let loaded = Event::Loaded { cart: 9 };
        let handed = Event::HandedOver { minute: 99 };
        for event in [Event::NobodyHome, Event::Refused, handed.clone()] {
            check(State::Waiting, event, State::Waiting);
        }
        check(road(7, 1), loaded.clone(), road(7, 1));
        for state in [State::Delivered { minute: 5 }, back("refused")] {
            for event in [loaded.clone(), Event::NobodyHome, Event::Refused, handed.clone()] {
                check(state.clone(), event, state.clone());
            }
        }
    }
}
