import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/security_attendance_bloc.dart';
import 'logic/security_attendance_event.dart';

class SecurityAttendanceView extends StatelessWidget {
  const SecurityAttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) =>
              SecurityAttendanceBloc(
                  guardRepository: RepositoryProvider.of(context),
                  loadingHandler: LoadingDialogHandler(context: context),
                )
                ..add(
                  GuardAttendanceEvent(
                    fromDate: DateTime.now().subtract(const Duration(days: 30)).toLocalString('yyyy-MM-dd'),
                    toDate: DateTime.now().toLocalString('yyyy-MM-dd'),
                  ),
                )
                ..add(MonthsList()),
      child: const _SecurityAttendanceView(),
    );
  }
}

class _SecurityAttendanceView extends StatefulWidget {
  const _SecurityAttendanceView();

  @override
  State<_SecurityAttendanceView> createState() => _SecurityAttendanceViewState();
}

class _SecurityAttendanceViewState extends State<_SecurityAttendanceView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final monthsList = context.select<SecurityAttendanceBloc, List<String>>((value) => value.state.monthsList ?? []);
    final attendanceList = context.select<SecurityAttendanceBloc, List<GuardAttendanceData>>(
      (value) => value.state.guardAttendanceList ?? [],
    );
    final selectMonthTab = context.select<SecurityAttendanceBloc, int>((value) => value.state.selectMonthTab);
    return Scaffold(
      appBar: CustomAppBar(title: l10n.attendance),
      body: SafeArea(
        child: SecurityAttendanceContainView(
          monthList: monthsList,
          attendanceList: attendanceList,
          selectMonthTab: selectMonthTab,
        ),
      ),
    );
  }
}
