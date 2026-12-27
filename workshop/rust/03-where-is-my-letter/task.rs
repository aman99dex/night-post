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
    }
}

// What the state is after an event.
fn step(state: State, event: Event) -> State {
    match event {
        Event::Loaded { cart } => State::OnTheRoad { cart, tries: 0 },
        Event::HandedOver { minute } => State::Delivered { minute },
        _ => state,
    }
}
