sealed class HomeEvent {
  const HomeEvent();
}

final class CheckInEvent extends HomeEvent {
  const CheckInEvent();
}

class TimerTicked extends HomeEvent {
  const TimerTicked();
}
class CurrentLocation extends HomeEvent {
  const CurrentLocation();
}
