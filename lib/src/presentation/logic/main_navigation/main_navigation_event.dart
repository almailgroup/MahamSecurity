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

