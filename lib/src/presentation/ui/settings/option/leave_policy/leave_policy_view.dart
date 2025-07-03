import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import '../../../../logic/user_profile/user_profile_bloc.dart';

class LeavePolicyView extends StatelessWidget {
  const LeavePolicyView({super.key});

  @override
  Widget build(BuildContext context) {
    return const _LeavePolicyView();
  }
}

class _LeavePolicyView extends StatelessWidget {
  const _LeavePolicyView();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final leaveTypeWidgets = <Widget>[
      MenuListWidget(
        showIcon: false,
        title: localizations.paidLeave,
        onTap:
            () => context.push(
              '${context.currentPath}/add-leave-policy',
              extra: LeavePolicyRequest(leaveType: LeavePolicy.paid.value),
            ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.unpaidLeave,
        onTap:
            () => context.push(
              '${context.currentPath}/add-leave-policy',
              extra: LeavePolicyRequest(leaveType: LeavePolicy.unpaid.value),
            ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.compOffs,
        onTap:
            () => context.push(
              '${context.currentPath}/add-leave-policy',
              extra: LeavePolicyRequest(leaveType: LeavePolicy.compOff.value),
            ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.floaterLeave,
        onTap:
            () => context.push(
              '${context.currentPath}/add-leave-policy',
              extra: LeavePolicyRequest(leaveType: LeavePolicy.floater.value),
            ),
      ),
    ];

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leavePolicy),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.leavePolicyList.key))
              ? const SizedBox.shrink()
              : Scrollbar(
                child: CustomScrollView(
                  slivers: [
                    const SliverGap(Spacing.normal),
                    buildSectionWidget(context: context, title: localizations.leaveTypes, items: leaveTypeWidgets),
                  ],
                ),
              ),
    );
  }
}
