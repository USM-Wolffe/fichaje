# Automatic capture

## ADDED Requirements

### Requirement: Automatic mode only detects paper
In automatic mode the scanner SHALL accept only a card-shaped region that is brighter
than its surroundings or as white as the brightest part of the scene.

#### Scenario: Empty feeder ramp
- **WHEN** the camera sees the black ramp without a card
- **THEN** no card is detected and the scanner can observe the removal

#### Scenario: Card seen through a wide lens
- **WHEN** a white card on the ramp fills at least 15 % of the image
- **THEN** the card is detected

### Requirement: The card is still before capture
The scanner SHALL restart the 350 ms stability period whenever a detected corner moves
more than 1.2 % of the image width from where the period began.

#### Scenario: Card sliding down the ramp
- **WHEN** a card is detected continuously while it moves
- **THEN** no automatic capture occurs until it has been still for 350 ms

### Requirement: Wait for focus before capture
In automatic mode the scanner SHALL wait until the sharpness of the card edges has settled
for 400 ms near the best sharpness of the session, for at most 3.5 s of stillness.

#### Scenario: Phone focuses after the card arrives
- **WHEN** the card is still but the image is blurry or its sharpness is changing
- **THEN** no capture occurs until the sharpness settles

#### Scenario: Phone cannot focus
- **WHEN** the card has been still for 3.5 s without reaching a settled focus
- **THEN** the capture occurs anyway

### Requirement: Manual capture keeps its detector
The scanner SHALL use the previous largest-contour detection for manual captures.

#### Scenario: Manual button pressed
- **WHEN** the operator presses the capture button in manual mode
- **THEN** the image is cropped as before this change

### Requirement: Visible save confirmation
The scanner SHALL show the white flash for at least 120 ms after it appears on screen
each time an image is saved.

#### Scenario: Feeder waiting for confirmation
- **WHEN** an image is saved
- **THEN** the flash stays on screen for at least 120 ms
