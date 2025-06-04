import 'package:equatable/equatable.dart';

abstract class SosEvent extends Equatable {
  const SosEvent();

  @override
  List<Object?> get props => [];
}

/// Fired internally when accelerometer detects 3 shakes quickly.
class ShakeDetected extends SosEvent {
  const ShakeDetected();
}

/// Fired when user taps “Stop Alarm” button.
class ManualStop extends SosEvent {
  const ManualStop();
}

/// Internal event: countdown tick (every second)
class Tick extends SosEvent {
  const Tick();
}
