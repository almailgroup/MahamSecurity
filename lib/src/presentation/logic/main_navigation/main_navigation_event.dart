import 'package:security_saas/src/utils/enum.dart';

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

class MainSocketConnect extends MainNavigationEvent {
  const MainSocketConnect();
}

class MainSocketDisConnect extends MainNavigationEvent {
  const MainSocketDisConnect();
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

class GetRolePermissionSocket extends MainNavigationEvent {
  const GetRolePermissionSocket();
}
