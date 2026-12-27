package lowmere

import "errors"

var (
	ErrLength = errors.New("the length must be more than 0")
	ErrNights = errors.New("the number of nights must be more than 0")
)

// Fee tells what a ship pays for its berth, in coins.
//
//   - a ship of up to 10 metres pays 5 coins a night
//   - up to 30 metres: 12 coins a night
//   - longer: 30 coins a night
//   - who stays 7 nights or more pays 10 percent less for the whole stay, rounded down to full coins
//   - a length of 0 or less is ErrLength, a number of nights of 0 or less is ErrNights. Then the fee is 0.
//     When both are wrong, it is ErrLength.
func Fee(metres, nights int) (int, error) {
	if metres <= 0 {
		return 0, ErrLength
	}
	if nights <= 0 {
		return 0, ErrNights
	}
	night := 30
	switch {
	case metres <= 10:
		night = 5
	case metres <= 30:
		night = 12
	}
	fee := night * nights
	if nights >= 7 {
		fee = fee * 9 / 10
	}
	return fee, nil
}
