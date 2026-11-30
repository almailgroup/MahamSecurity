import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/security_attendance_view.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceView extends StatelessWidget {
  const AttendanceView({super.key, this.initialSite, this.personalAttendance = false});

  final SiteData? initialSite;

  /// Opens the logged-in user's own attendance history, the same screen guards use.
  final bool personalAttendance;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return switch (userType) {
      null => const SizedBox(),
      UserType.admin => throw UnimplementedError(),
      UserType.subAdmin => throw UnimplementedError(),
      UserType.company => CompanyAttendanceView(initialSite: initialSite),
      UserType.companyRole => CompanyAttendanceView(initialSite: initialSite),
      UserType.guard => const SecurityAttendanceView(),
      UserType.siteManagement => throw UnimplementedError(),
      UserType.siteSupervisor => personalAttendance
          ? const SecurityAttendanceView()
          : CompanyAttendanceView(initialSite: initialSite),
    };
  }
}
