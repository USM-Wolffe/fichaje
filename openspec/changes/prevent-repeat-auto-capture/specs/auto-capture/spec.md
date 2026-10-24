# Automatic capture

## ADDED Requirements

### Requirement: One capture per continuous presence
The scanner SHALL capture at most once while a document remains continuously detected.

#### Scenario: The same card stays under the camera
- **WHEN** a detected card remains visible beyond the cooldown after an automatic capture
- **THEN** no additional automatic capture occurs until removal is observed

### Requirement: Stable absence rearms capture
The scanner SHALL require 350 ms of continuous absence before rearming, and SHALL
preserve the existing 350 ms detection stability and 2000 ms minimum cooldown.

#### Scenario: Brief detector flicker
- **WHEN** detection is lost for less than 350 ms after capture and returns
- **THEN** the previous capture remains locked

#### Scenario: Another card is placed after removal
- **WHEN** absence lasts at least 350 ms and a card is then detected continuously for
  350 ms after the cooldown expires
- **THEN** one new automatic capture occurs

#### Scenario: Removal while saving
- **WHEN** stable absence is observed while a captured image is still being saved
- **THEN** the scanner rearms but does not capture again while busy

### Requirement: Manual mode does not bypass the automatic latch
The scanner SHALL keep the automatic capture latch across automatic-mode toggles
within a mounted camera session, while leaving manual capture available.

#### Scenario: Automatic mode toggled with the same card visible
- **WHEN** automatic mode is disabled and reenabled without stable absence
- **THEN** that card is not automatically captured again

### Requirement: Explain the waiting state
The scanner SHALL show an instruction to remove the card when automatic capture is
waiting for absence and the image is no longer being saved.

#### Scenario: Operator leaves the captured card in place
- **WHEN** a capture has fired and saving is complete while automatic mode remains enabled
- **THEN** the camera controls instruct the operator to remove the card
