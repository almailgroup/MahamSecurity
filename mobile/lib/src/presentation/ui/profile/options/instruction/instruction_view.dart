import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/utils/enum.dart';

class InstructionView extends StatelessWidget {
  const InstructionView({super.key, this.showLeading = true});

  final bool showLeading;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return switch (userType) {
      null => const SizedBox(),
      UserType.admin => throw UnimplementedError(),
      UserType.subAdmin => throw UnimplementedError(),
      UserType.company => CompanyInstructionView(showLeading: showLeading),
      UserType.companyRole => CompanyInstructionView(showLeading: showLeading),
      UserType.guard => throw UnimplementedError(),
      UserType.siteManagement => throw UnimplementedError(),
      UserType.siteSupervisor => CompanyInstructionView(showLeading: showLeading),
    };
  }
}
