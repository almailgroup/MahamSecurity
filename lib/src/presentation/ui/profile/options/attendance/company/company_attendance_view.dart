import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'logic/company_attendance_bloc.dart';
import 'logic/company_attendance_event.dart';

class CompanyAttendanceView extends StatelessWidget {
  const CompanyAttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CompanyAttendanceBloc()..add(CompanyAttendanceList()),
      child: const _CompanyAttendanceView(),
    );
  }
}

class _CompanyAttendanceView extends StatefulWidget {
  const _CompanyAttendanceView();

  @override
  State<_CompanyAttendanceView> createState() => _CompanyAttendanceViewState();
}

class _CompanyAttendanceViewState extends State<_CompanyAttendanceView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;

    return Scaffold(appBar: CustomAppBar(title: l10n.attendance), body: const SafeArea(child: SizedBox()));
  }
}
