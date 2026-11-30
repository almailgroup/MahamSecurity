import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/security_attendance_bloc.dart';
import 'logic/security_attendance_event.dart';

class SecurityAttendanceView extends StatelessWidget {
  const SecurityAttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    return BlocProvider(
      create: (context) =>
          SecurityAttendanceBloc(
              guardRepository: RepositoryProvider.of(context),
              loadingHandler: LoadingDialogHandler(context: context),
              localStorageService: DependencyHelper.instance.get(),
            )
            ..add(GuardAttendanceEvent(fromDate: getLocalPastDate(timezone, 30), toDate: getLocalCurrentDate(timezone)))
            ..add(MonthsList(context)),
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
    return Scaffold(
      appBar: CustomAppBar(title: l10n.attendance),
      body: SafeArea(
        child: BlocBuilder<SecurityAttendanceBloc, SecurityAttendanceState>(
          builder: (context, state) {
            final monthsList = state.monthsList ?? [];
            final attendanceList = state.guardAttendanceList ?? [];
            final selectMonthTab = state.selectMonthTab;
            final isNull = state.guardAttendanceList == null;
            if (state.isLoading) {
              return const Center(child: LoadingIndicator());
            }
            if (isNull) {
              return EmptyStateView<SecurityAttendanceBloc>(
                loadingWidget: const LoadingIndicator(),
                onRetry: () {
                  final commonRepository = RepositoryProvider.of<CommonRepository>(context);
                  final timezone = commonRepository.getCompanyTimeZone();
                  context.read<SecurityAttendanceBloc>().add(
                    GuardAttendanceEvent(
                      fromDate: getLocalPastDate(timezone, 30),
                      toDate: getLocalCurrentDate(timezone),
                    ),
                  );
                },
                placeholder: Padding(
                  padding: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: l10n.noAttendanceDataFoundForThisMonth,
                  ),
                ),
              );
            }
            return SecurityAttendanceContainView(
              monthList: monthsList,
              attendanceList: attendanceList,
              selectMonthTab: selectMonthTab,
              isLoading: state.isLoading,
            );
          },
        ),
      ),
    );
  }
}
