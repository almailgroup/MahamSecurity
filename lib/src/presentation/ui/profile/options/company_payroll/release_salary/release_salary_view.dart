import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'create_pay_slip/widgets/widgets.dart';
import 'logic/release_salary_bloc.dart';
import 'logic/release_salary_state.dart';

class ReleaseSalaryView extends StatelessWidget {
  final ReleaseSalaryArgs? args;

  const ReleaseSalaryView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ReleaseSalaryBloc>(
      create:
          (context) =>
              ReleaseSalaryBloc(
                  userRepository: RepositoryProvider.of(context),
                  args: args,
                  localStorageService: DependencyHelper.instance.get(),
                  appEnvironment: DependencyHelper.instance.get(),
                )
                ..add(const MonthYearEvent())
                ..add(GetMonthlyPayrollEvent(year: DateTime.now().year, month: DateTime.now().month - 1)),
      child: const _ReleaseSalaryView(),
    );
  }
}

class _ReleaseSalaryView extends StatefulWidget {
  const _ReleaseSalaryView();

  @override
  State<_ReleaseSalaryView> createState() => _ReleaseSalaryViewState();
}

class _ReleaseSalaryViewState extends State<_ReleaseSalaryView> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).paySlip),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<
          ReleaseSalaryBloc,
          ReleaseSalaryState,
          ({String yearValue, MonthlyPayrollSummaryData? data, String month, bool isDownloading, bool isLoading})
        >(
          selector:
              (state) => (
                yearValue: state.yearValue ?? '',
                data: state.monthlyPayrollSummaryData,
                month: state.monthValue.toString(),
                isDownloading: state.isDownloading ?? false,
                isLoading: state.isLoading ?? true,
              ),
          builder: (context, state) {
            final joinDate = state.data?.guard?.guardDetails?.joinDate;
            final now = DateTime.now();
            DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
            DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
            DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);

            if (joinDateOnly.isAfter(currentDateOnly)) {
              return const SizedBox.shrink();
            } else if (joinDateOnly.isAfter(previousMonthStart)) {
              return const SizedBox.shrink();
            }
            return state.isLoading
                ? const SizedBox.shrink()
                : ElevatedButton(
                  onPressed: () {
                    final month =
                        Month.values
                            .firstWhereOrNull((element) => element.label.toLowerCase() == state.month.toLowerCase())
                            ?.value;
                    if ((state.data?.isSalaryGiven ?? false)) {
                      storagePermission(context, () {
                        context.read<ReleaseSalaryBloc>().add(
                          DownloadPaySlipEvent(
                            onTapFailed:
                                () => showErrorMessage(
                                  context: context,
                                  content: AppLocalizations.of(context).downloadFailed,
                                ),
                            onTapSuccess:
                                () => showSuccessMessage(
                                  context: context,
                                  content: AppLocalizations.of(context).transactionInvoiceDownloaded,
                                ),
                          ),
                        );
                      });
                    } else {
                      context
                          .push(
                            '${context.currentPath}/create-pay-slip',
                            extra: CreatePaySlipArgs(
                              guardId: state.data?.guard?.id,
                              month: month,
                              year: state.yearValue.toInt(),
                            ),
                          )
                          .then((value) {
                            if (value == true && context.mounted) {
                              context.read<ReleaseSalaryBloc>().add(
                                GetMonthlyPayrollEvent(month: month, year: state.yearValue.toInt()),
                              );
                            }
                          });
                    }
                  },
                  style: ElevatedButtonPrimaryStyle(context),
                  child:
                      (state.isDownloading)
                          ? SizedBox.square(
                            dimension: 17,
                            child: CircularProgressIndicator(color: context.colorScheme.surface),
                          )
                          : Text(
                            (state.data?.isSalaryGiven ?? false)
                                ? AppLocalizations.of(context).download
                                : AppLocalizations.of(context).createPaySlip,
                            style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.onPrimary),
                          ),
                );
          },
        ),
      ),
      body: const SingleChildScrollView(padding: PaddingValue.large, child: ReleaseSalaryContain()),
    );
  }
}
