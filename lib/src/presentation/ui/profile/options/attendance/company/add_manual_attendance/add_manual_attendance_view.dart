import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

enum CheckTimeType { checkIn, checkOut }

class AddManualAttendanceView extends StatelessWidget {
  const AddManualAttendanceView({super.key, this.args});

  final ViewAttendanceInfoArgs? args;

  void _onAddAttendance(BuildContext context, AddManualAttendanceState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).manualAttendanceCreatedSuccessfully);
      if (context.mounted) {
        context.pop(
          state.args?.moduleType == AttendanceActionType.fromViewInfo.value
              ? {
                  'checkIn': convertToIso(
                    state.selectDate.value,
                    state.checkInTime.value.convertToHHmmFormat(
                      inputFormat: DateFormat('h:mm a'),
                      outputFormat: DateFormat('HH:mm'),
                    ),
                  ),
                  'checkOut': convertToIso(
                    state.selectDate.value,
                    state.checkOutTime.value.convertToHHmmFormat(
                      inputFormat: DateFormat('h:mm a'),
                      outputFormat: DateFormat('HH:mm'),
                    ),
                  ),
                  'attendanceId': state.attendanceId,
                }
              : null,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddManualAttendanceBloc(
        loadingHandler: LoadingDialogHandler(context: context),
        attendanceRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        args: args,
      )..add(FetchGuardList()),
      child: BlocListener<AddManualAttendanceBloc, AddManualAttendanceState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onAddAttendance,
        child: const _CreateManualAttendanceView(),
      ),
    );
  }
}

class _CreateManualAttendanceView extends StatefulWidget {
  const _CreateManualAttendanceView();

  @override
  State<_CreateManualAttendanceView> createState() => _CreateManualAttendanceViewState();
}

class _CreateManualAttendanceViewState extends State<_CreateManualAttendanceView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.addAttendance),
      bottomNavigationBar: BlocSelector<AddManualAttendanceBloc, AddManualAttendanceState, bool>(
        selector: (state) => state.isValid,
        builder: (context, isValid) {
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !isValid ? null : () => context.read<AddManualAttendanceBloc>().add(AddManualAttendance()),
              child: Text(l10n.create, style: TextStyle(color: context.colorScheme.onPrimary)),
            ),
          );
        },
      ),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocBuilder<AddManualAttendanceBloc, AddManualAttendanceState>(
          builder: (context, state) => const AddManualAttendanceForm(),
        ),
      ),
    );
  }
}
