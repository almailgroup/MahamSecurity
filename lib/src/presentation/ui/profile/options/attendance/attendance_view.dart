import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/company_attendance_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/security_attendance_view.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceView extends StatelessWidget {
  const AttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return switch (userType) {
      null => const SizedBox(),
      UserType.admin => throw UnimplementedError(),
      UserType.subAdmin => throw UnimplementedError(),
      UserType.company => const CompanyAttendanceView(),
      UserType.supervisor => const CompanyAttendanceView(),
      UserType.guard => const SecurityAttendanceView(),
      UserType.patrolling => throw UnimplementedError(),
      UserType.maintenance => throw UnimplementedError(),
      UserType.sites => throw UnimplementedError(),
    };
  }
}
