import 'package:flutter/foundation.dart';
import 'package:security_saas/src/data/data.dart';

@immutable
sealed class UserProfileEvent {
  const UserProfileEvent();
}

class FetchUserProfile extends UserProfileEvent {
  const FetchUserProfile();
}

class UserProfileUpdated extends UserProfileEvent {
  const UserProfileUpdated(this.userData);

  final UserData? userData;
}

class UserLoggedIn extends UserProfileEvent {
  const UserLoggedIn(this.userData);

  final UserData userData;
}

class UserLoggedOut extends UserProfileEvent {
  const UserLoggedOut();
}

class GetCurrentUser extends UserProfileEvent {
  const GetCurrentUser();
}

class GetRolePermission extends UserProfileEvent {
  const GetRolePermission();
}
