import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/menu_list.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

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
      body: Scrollbar(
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
