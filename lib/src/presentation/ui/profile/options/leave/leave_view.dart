import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/company_leave_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/site_supervisor_leave_screen.dart';
import 'package:security_saas/src/utils/enum.dart';

class LeaveView extends StatelessWidget {
  const LeaveView({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return switch (userType) {
      null => const SizedBox(),
      UserType.admin => throw UnimplementedError(),
      UserType.subAdmin => throw UnimplementedError(),
      UserType.company => CompanyLeaveScreen(initialSite: initialSite),
      UserType.companyRole => CompanyLeaveScreen(initialSite: initialSite),
      UserType.guard => const SecurityLeaveScreen(),
      UserType.siteManagement => throw UnimplementedError(),
      UserType.siteSupervisor => SiteSupervisorLeaveScreen(initialSite: initialSite),
    };
  }
}
