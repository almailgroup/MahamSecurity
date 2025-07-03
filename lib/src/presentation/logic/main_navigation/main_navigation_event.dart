import 'main_navigation_state.dart';

sealed class MainNavigationEvent {
  const MainNavigationEvent();
}

class MainNavigationDestinationChanged extends MainNavigationEvent {
  const MainNavigationDestinationChanged(this.destination);

  final MainNavDestination destination;
}

class MainNavigationBackPressed extends MainNavigationEvent {
  const MainNavigationBackPressed();
}

class SocketConnect extends MainNavigationEvent {
  const SocketConnect();
}

class UserInactiveSocket extends MainNavigationEvent {
  const UserInactiveSocket();
}

class GetCurrentLocation extends MainNavigationEvent {
  const GetCurrentLocation();
}

class GetNotificationCount extends MainNavigationEvent {
  final int count;
  const GetNotificationCount(this.count);
}
