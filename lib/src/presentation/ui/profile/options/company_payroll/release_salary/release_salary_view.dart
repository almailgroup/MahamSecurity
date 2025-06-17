import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

import 'logic/release_salary_bloc.dart';
import 'logic/release_salary_state.dart';

class ReleaseSalaryView extends StatelessWidget {
  final ReleaseSalaryArgs? args;

  const ReleaseSalaryView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ReleaseSalaryBloc>(
      create:
          (context) => ReleaseSalaryBloc(
            userRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            args: args,
          )..add(const GetMonthlyPayrollEvent()),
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
      appBar: const CustomAppBar(title: 'Release Salary'),
      bottomNavigationBar: BottomButtonView(
        child: ElevatedButton(
          onPressed: () {},
          style: ElevatedButtonPrimaryStyle(context),
          child: Text('Download', style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.onPrimary)),
        ),
      ),
      body: BlocBuilder<ReleaseSalaryBloc, ReleaseSalaryState>(
        builder: (context, state) {
          Log.debug(
            'state.monthlyPayrollSummaryData!.data!.guard!.guardDetails!.joinDate=>${state.monthlyPayrollSummaryData?.guard?.guardDetails?.joinDate}',
          );
          Log.debug('state.monthlyPayrollSummaryData${state.monthlyPayrollSummaryData?.notes}');
          return SingleChildScrollView(
            padding: PaddingValue.large,
            child: Column(
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: CustomDropDown(
                        labelText: 'Month',
                        items: getDropdownMonths(
                          state.monthlyPayrollSummaryData?.guard?.guardDetails?.joinDate != null
                              ? DateFormat(
                                'yyyy-MM-dd',
                              ).format(state.monthlyPayrollSummaryData?.guard?.guardDetails?.joinDate ?? DateTime.now())
                              : '',
                        ),
                        value: '',
                        onChanged: (value) {},
                        hintText: 'Select month',
                      ),
                    ),

                    const Gap(Spacing.medium),
                    Expanded(
                      child: CustomDropDown(
                        labelText: 'Year',
                        items: getDropdownMonths(
                          state.monthlyPayrollSummaryData?.guard?.guardDetails?.joinDate != null
                              ? DateFormat(
                            'yyyy-MM-dd',
                          ).format(state.monthlyPayrollSummaryData?.guard?.guardDetails?.joinDate ?? DateTime.now())
                              : '',
                        ),
                        value: 'January',
                        onChanged: (value) {},
                        hintText: 'Select Year',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
