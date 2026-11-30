import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/components/empty_view.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'appbar.dart';

/// A smart widget wrapper that handles role-based permissions seamlessly.
/// Shows [AccessDeniedView] if a supervisor user does not have required permissions.
class PermissionGuard extends StatelessWidget {
  const PermissionGuard({
    super.key,
    required this.child,
    this.permissionKey,
    this.permissionKeys,
    this.title,
    this.appBarAction,
    this.useScaffold = true,
  });

  /// Single permission key to check (e.g. `RolePermissionEnum.siteAdd.key`)
  final String? permissionKey;

  /// Multiple permission keys where ANY matching key grants access (e.g. list OR update)
  final List<String>? permissionKeys;

  /// Main widget content to render when permission is granted
  final Widget child;

  /// Optional Scaffold AppBar Title when [useScaffold] is true
  final String? title;

  /// Optional Scaffold AppBar Action buttons
  final List<Widget>? appBarAction;

  /// If true (default), wraps [AccessDeniedView] inside a Scaffold with [CustomAppBar].
  final bool useScaffold;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((v) => v.state.data);
    final userType = UserType.values.firstWhereOrNull((e) => e.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;

    bool hasAccess = !isSupervisor;
    if (isSupervisor) {
      final rolePermissionList = context.select<UserProfileBloc, List<String>>((v) => v.state.rolePermissionList);
      if (permissionKey != null) {
        hasAccess = rolePermissionList.contains(permissionKey);
      } else if (permissionKeys != null && permissionKeys!.isNotEmpty) {
        hasAccess = permissionKeys!.any(rolePermissionList.contains);
      } else {
        hasAccess = true;
      }
    }

    if (!hasAccess) {
      if (useScaffold) {
        return Scaffold(
          appBar: title != null ? CustomAppBar(title: title!, action: appBarAction ?? const []) : null,
          body: const AccessDeniedView(),
        );
      }
      return const AccessDeniedView();
    }

    return child;
  }
}

/// Extension on [BuildContext] for quick inline permission checks in widgets or callbacks
extension RolePermissionContextX on BuildContext {
  bool hasRolePermission(String key) {
    final userData = select<UserProfileBloc, UserData?>((v) => v.state.data);
    final userType = UserType.values.firstWhereOrNull((e) => e.value == userData?.userType);
    if (userType != UserType.companyRole) return true;
    final rolePermissionList = select<UserProfileBloc, List<String>>((v) => v.state.rolePermissionList);
    return rolePermissionList.contains(key);
  }
}
