import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/data/data.dart';

final class UserProfileState extends DataState<UserData> {
  const UserProfileState({
    super.data,
    super.error,
    super.loading,
    required this.isUserAuthorized,
    this.rolePermissionList = const [],
  });

  final bool isUserAuthorized;
  final List<String> rolePermissionList;

  @override
  List<Object?> get props => [data, error, loading, isUserAuthorized, rolePermissionList];

  @override
  UserProfileState copyWith({
    UserData? data,
    Object? error,
    bool? loading,
    bool? isUserAuthorized,
    List<String>? rolePermissionList,
  }) {
    return UserProfileState(
      data: data ?? this.data,
      error: error ?? this.error,
      loading: loading ?? this.loading,
      isUserAuthorized: isUserAuthorized ?? this.isUserAuthorized,
      rolePermissionList: rolePermissionList ?? this.rolePermissionList,
    );
  }
}
