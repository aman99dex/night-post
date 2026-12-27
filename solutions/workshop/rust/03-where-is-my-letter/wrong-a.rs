// Makes the compiler quiet with a wildcard.
#[derive(Debug, Clone, PartialEq)]
enum State {
    Waiting,
    OnTheRoad { cart: u32, tries: u32 },
    Delivered { minute: u32 },
    Returned { reason: String },
}

#[derive(Debug, Clone, PartialEq)]
enum Event {
    Loaded { cart: u32 },
    NobodyHome,
    Refused,
    HandedOver { minute: u32 },
}

// One line for the person at the counter.
fn notice(state: &State) -> String {
    match state {
        State::Waiting => "waiting in the office".to_string(),
        State::OnTheRoad { cart, .. } => format!("on cart {cart}"),
        State::Delivered { minute } => format!("delivered at minute {minute}"),
        _ => "unknown".to_string(),
    }
}

// What the state is after an event.
fn step(state: State, event: Event) -> State {
    match (state, event) {
        (State::Waiting, Event::Loaded { cart }) => State::OnTheRoad { cart, tries: 0 },
        (State::OnTheRoad { .. }, Event::HandedOver { minute }) => State::Delivered { minute },
        (State::OnTheRoad { cart, tries }, Event::NobodyHome) if tries < 2 => State::OnTheRoad { cart, tries: tries + 1 },
        (State::OnTheRoad { .. }, Event::NobodyHome) => State::Returned { reason: "nobody home".to_string() },
        (State::OnTheRoad { .. }, Event::Refused) => State::Returned { reason: "refused".to_string() },
        (state, _) => state,
    }
}
